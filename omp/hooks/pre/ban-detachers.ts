import type { HookAPI } from "@oh-my-pi/pi-coding-agent/extensibility/hooks";

// A run detached from the harness never wakes the agent's reactive `wait` tool.
const DETACHERS = new Set(["setsid", "nohup", "disown"]);

/** The command word of each shell statement in `command`, with its quotes removed. */
function commandWords(command: string): string[] {
  const words: string[] = [];
  let word = "", quote = "", started = false, done = false;
  const end = () => { if (word) words.push(word); word = ""; started = false; done = false; };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === quote) quote = "";
      else if (!done) { word += c; started = true; }
      continue;
    }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (";&|\n(`".includes(c) || (c === "$" && command[i + 1] === "(")) { end(); continue; }
    if (/\s/.test(c)) {
      // An assignment before the command word (A=1 cmd) is not the command.
      if (started && !done) { if (/^\w+=/.test(word)) { word = ""; started = false; } else done = true; }
      continue;
    }
    if (!done) { word += c; started = true; }
  }
  end();
  return words;
}

export default function hook(pi: HookAPI): void {
  pi.on("tool_call", async (event) => {
    if (String(event.toolName).toLowerCase() !== "bash") return;
    // A statement run on a remote host through ssh is that host's; its words are ssh's arguments, not commands here.
    if (commandWords(String(event.input.command ?? "")).some((word) => DETACHERS.has(word))) {
      return {
        block: true,
        reason: "Detached runs (setsid, nohup, disown) are banned: their completion never wakes `wait`. "
          + "Use the Bash tool's run_in_background instead.",
      };
    }
  });
}
