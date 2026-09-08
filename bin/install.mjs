#!/usr/bin/env node
// Link this repository into every installed harness, driven by install-manifest.json.
//
// The repository is the only source of truth. Every harness path becomes a
// symlink into it, so an edit here is live everywhere at once and nothing is
// copied back. Replaced files are moved into a journaled backup, never deleted.
//
//   node bin/install.mjs            plan only (nothing changes)
//   node bin/install.mjs --apply    apply the plan
//   node bin/install.mjs --verify   exit non-zero if any link is missing or wrong
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const home = os.homedir();
const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const verifyOnly = args.has("--verify");
const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, "install-manifest.json"), "utf8"));
const stateDir = path.join(home, ".local", "state", "agent-rules");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(stateDir, `backup-${stamp}`);

const skillNames = fs
	.readdirSync(path.join(repoRoot, "skills"))
	.filter((name) => fs.existsSync(path.join(repoRoot, "skills", name, "SKILL.md")))
	.sort();

/** @type {{kind: string, path: string, target?: string, previous?: string}[]} */
const plan = [];
/** Paths that must not exist but cannot be removed, inside a root a harness reads. */
const problems = [];
/** Paths left alone in a root no installed harness reads: nothing loads them. */
const notes = [];

function lstatOrNull(p) {
	try {
		return fs.lstatSync(p);
	} catch {
		return null;
	}
}

function realpathOrNull(p) {
	try {
		return fs.realpathSync(p);
	} catch {
		return null;
	}
}

function pointsInsideRepo(p) {
	const real = realpathOrNull(p);
	return real !== null && (real === repoRoot || real.startsWith(repoRoot + path.sep));
}

/** A link this installer or its copy-based predecessor created: it resolves into the repo or ~/.agents/skills. */
function ownedLink(p) {
	const st = lstatOrNull(p);
	if (!st?.isSymbolicLink()) return false;
	const raw = fs.readlinkSync(p);
	const resolved = path.resolve(path.dirname(p), raw);
	const agentsSkills = path.join(home, ".agents", "skills");
	return (
		pointsInsideRepo(p) ||
		resolved === agentsSkills ||
		resolved.startsWith(agentsSkills + path.sep) ||
		realpathOrNull(p) === null
	);
}

function wantLink(linkPath, target) {
	const st = lstatOrNull(linkPath);
	if (st?.isSymbolicLink() && realpathOrNull(linkPath) === realpathOrNull(target)) return;
	plan.push({ kind: st ? "replace" : "link", path: linkPath, target, previous: st ? describe(linkPath, st) : undefined });
}

/**
 * Plan the removal of a path this installer created. Only a link it owns is
 * removable: a real file or directory at that path belongs to the harness (a
 * Codex `.system` tree is regenerated from its binary, so removing it would
 * loop), and a link pointing elsewhere belongs to the user.
 */
function wantAbsent(p, reason, { loaded = true } = {}) {
	const st = lstatOrNull(p);
	if (!st) return;
	if (!st.isSymbolicLink()) {
		(loaded ? problems : notes).push(
			`${p}: ${st.isDirectory() ? "directory" : "file"} not created by this installer, left in place (${reason})`,
		);
		return;
	}
	if (!ownedLink(p)) {
		(loaded ? problems : notes).push(`${p}: foreign symlink, left in place (${reason})`);
		return;
	}
	plan.push({ kind: "remove", path: p, previous: describe(p, st), reason });
}

function describe(p, st) {
	if (st.isSymbolicLink()) return `symlink -> ${fs.readlinkSync(p)}`;
	if (st.isDirectory()) return "directory";
	return `file (${st.size} bytes)`;
}

function harnessInstalled(spec) {
	if (spec.commands?.some((cmd) => findOnPath(cmd))) return true;
	if (spec.files?.some((rel) => fs.existsSync(path.join(home, rel)))) return true;
	if (spec.extensions?.length) {
		const roots = [path.join(home, ".vscode", "extensions"), path.join(home, ".vscode-server", "extensions")];
		return roots.some((root) => {
			if (!fs.existsSync(root)) return false;
			const names = fs.readdirSync(root);
			return spec.extensions.some((prefix) => names.some((name) => name.startsWith(prefix)));
		});
	}
	return false;
}

function findOnPath(cmd) {
	return (process.env.PATH ?? "")
		.split(path.delimiter)
		.some((dir) => dir && fs.existsSync(path.join(dir, cmd)));
}

function resolveNames(names) {
	if (names === "all") return skillNames;
	const missing = names.filter((name) => !skillNames.includes(name));
	if (missing.length) problems.push(`manifest names skills not in repo: ${missing.join(", ")}`);
	return names.filter((name) => skillNames.includes(name));
}

// 1. Canonical skill location every harness reads: ~/.agents/skills/<name> -> repo.
const agentsSkills = path.join(home, ".agents", "skills");
for (const name of skillNames) wantLink(path.join(agentsSkills, name), path.join(repoRoot, "skills", name));
for (const retired of manifest.retiredSkills) wantAbsent(path.join(agentsSkills, retired), "retired skill");

// 2. Per-harness global instructions and skill roots, only for installed harnesses.
const installed = {};
for (const [id, spec] of Object.entries(manifest.harnesses)) {
	installed[id] = harnessInstalled(spec);
	if (!installed[id]) continue;
	if (spec.global) wantLink(path.join(home, spec.global), path.join(repoRoot, spec.source));
	for (const root of spec.skillRoots ?? []) {
		const wanted = new Set(resolveNames(root.names));
		const rootPath = path.join(home, root.path);
		for (const name of wanted) wantLink(path.join(rootPath, name), path.join(repoRoot, "skills", name));
		if (fs.existsSync(rootPath)) {
			for (const entry of fs.readdirSync(rootPath)) {
				if (!wanted.has(entry)) wantAbsent(path.join(rootPath, entry), `${id} does not select ${entry}`);
			}
		}
	}
}

// 3. Roots that only ever held installer links: harness reads ~/.agents/skills natively, or is not installed.
const keepRoots = new Set(
	Object.entries(manifest.harnesses)
		.filter(([id]) => installed[id])
		.flatMap(([, spec]) => (spec.skillRoots ?? []).map((root) => root.path)),
);
for (const rel of new Set([...manifest.legacySkillRoots, ...manifest.redundantSkillRoots])) {
	if (keepRoots.has(rel)) continue;
	const rootPath = path.join(home, rel);
	if (!fs.existsSync(rootPath)) continue;
	for (const entry of fs.readdirSync(rootPath)) {
		wantAbsent(path.join(rootPath, entry), `${rel} is not read by an installed harness`, { loaded: false });
	}
	plan.push({ kind: "prune-empty", path: rootPath });
}

// 4. Host-specific configuration that only the host's own config format can express.
const hostPlanPath = path.join(repoRoot, "host-overrides", "install-plan.json");
const hostPlan = fs.existsSync(hostPlanPath) ? JSON.parse(fs.readFileSync(hostPlanPath, "utf8")) : { hosts: [] };
for (const host of hostPlan.hosts) {
	if (host.id !== "codex" || !installed.codex) continue;
	plan.push({ kind: "codex-config", path: host.configFile, ops: host.ops });
}

function report() {
	const counts = plan.reduce((acc, step) => ((acc[step.kind] = (acc[step.kind] ?? 0) + 1), acc), {});
	console.log(`repo: ${repoRoot}`);
	console.log(`skills: ${skillNames.length}`);
	console.log(`installed harnesses: ${Object.entries(installed).filter(([, ok]) => ok).map(([id]) => id).join(", ") || "none"}`);
	console.log(`plan: ${JSON.stringify(counts)}`);
	for (const step of plan) {
		const detail = step.target ? ` -> ${step.target}` : step.reason ? ` (${step.reason})` : "";
		console.log(`  ${step.kind.padEnd(12)} ${step.path}${detail}${step.previous ? ` [was ${step.previous}]` : ""}`);
	}
	for (const problem of problems) console.log(`  WARN ${problem}`);
	for (const note of notes) console.log(`  NOTE ${note}`);
}

function backup(p) {
	const dest = path.join(backupDir, path.relative(home, p));
	fs.mkdirSync(path.dirname(dest), { recursive: true });
	fs.renameSync(p, dest);
	return dest;
}

function applyCodexConfig(step) {
	const original = fs.readFileSync(step.path, "utf8");
	let text = original;
	for (const op of step.ops) {
		if (op.kind === "no-op" || op.kind === "keep") continue;
		const selector = op.removeSelector?.path;
		if (!selector) continue;
		const block = new RegExp(`\\[\\[skills\\.config\\]\\]\\npath = "${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"\\nenabled = (true|false)\\n`);
		if (!block.test(text)) {
			problems.push(`${step.path}: expected entry for ${selector} not found; skipped`);
			continue;
		}
		const replacement =
			op.kind === "replace-entry"
				? `[[skills.config]]\nname = "${op.addEntry.name}"\nenabled = ${op.addEntry.enabled}\n`
				: "";
		text = text.replace(block, replacement);
	}
	if (text === original) return;
	const journal = backup(step.path);
	fs.writeFileSync(step.path, text.replace(/\n{3,}/g, "\n\n"));
	console.log(`  rewrote ${step.path} (previous at ${journal})`);
}

function applyPlan() {
	const changing = plan.filter((step) => step.kind === "link" || step.kind === "replace" || step.kind === "remove");
	if (changing.length === 0 && !plan.some((step) => step.kind === "codex-config")) {
		console.log("already current; nothing to change");
		return;
	}
	if (changing.length > 0) fs.mkdirSync(backupDir, { recursive: true });
	const journal = [];
	for (const step of plan) {
		if (step.kind === "codex-config") {
			applyCodexConfig(step);
			continue;
		}
		if (step.kind === "prune-empty") {
			try {
				if (fs.readdirSync(step.path).length === 0) fs.rmdirSync(step.path);
				const parent = path.dirname(step.path);
				if (parent !== home && fs.readdirSync(parent).length === 0) fs.rmdirSync(parent);
			} catch {
				// A non-empty root stays; it holds something this installer does not own.
			}
			continue;
		}
		if (step.kind === "remove" || step.kind === "replace") {
			const st = lstatOrNull(step.path);
			if (st?.isSymbolicLink()) fs.unlinkSync(step.path);
			else if (st) journal.push({ path: step.path, backup: backup(step.path) });
		}
		if (step.kind === "link" || step.kind === "replace") {
			fs.mkdirSync(path.dirname(step.path), { recursive: true });
			fs.symlinkSync(step.target, step.path);
		}
	}
	if (!fs.existsSync(backupDir)) {
		console.log("already current; only host configuration was consulted");
		return;
	}
	fs.writeFileSync(path.join(backupDir, "journal.json"), JSON.stringify({ repoRoot, plan, journal }, null, 2));
	console.log(`applied; replaced files moved under ${backupDir}`);
}

report();
if (verifyOnly) {
	const pending = plan.filter((step) => step.kind !== "prune-empty" && step.kind !== "codex-config");
	if (pending.length || problems.length) {
		console.log(`verify: ${pending.length} pending step(s), ${problems.length} problem(s)`);
		process.exit(1);
	}
	console.log(`verify: OK${notes.length ? ` (${notes.length} host-owned path(s) left alone)` : ""}`);
} else if (apply) {
	applyPlan();
} else {
	console.log("plan only; re-run with --apply to change anything");
}
