/**
 * Dump each outbound provider payload to `$OMP_PAYLOAD_DUMP_DIR`.
 *
 * Inert unless that variable is set, so the extension can stay installed
 * without affecting normal sessions. Used to verify prompt-cache breakpoint
 * placement and TTLs on the wire.
 */
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
import * as fs from "node:fs";
import * as path from "node:path";

export default function (pi: ExtensionAPI) {
	const dir = process.env.OMP_PAYLOAD_DUMP_DIR;
	if (!dir) return;
	fs.mkdirSync(dir, { recursive: true });
	let seq = 0;
	// Each turn of a scripted run is its own process, so a bare counter would
	// overwrite the previous turn's dump. Order by wall clock, then pid.
	const run = `${Date.now()}-${process.pid}`;
	pi.on("before_provider_request", async event => {
		const file = path.join(dir, `req-${run}-${String(seq++).padStart(3, "0")}.json`);
		try {
			fs.writeFileSync(file, JSON.stringify(event.payload, null, 1));
		} catch (error) {
			fs.writeFileSync(`${file}.err`, String(error));
		}
		return undefined;
	});
}
