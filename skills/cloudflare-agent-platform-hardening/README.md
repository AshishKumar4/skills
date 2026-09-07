# Cloudflare platform hardening

This repository contains a coding-agent skill for finding production bugs in systems built with Cloudflare Workers, Durable Objects, R2, Containers, Sandbox, Agents SDK, MCP, realtime clients, and AI providers.

The skill reviews current code paths rather than assuming that tests, comments, or intended design prove production behavior. It looks for lost or duplicated durable work, stale asynchronous completion, unsafe recovery, partial writes, credential leaks, unbounded resource use, client state drift, provider incompatibilities, and deployment bypasses.

The review starts with the target repository's own code and failure hypotheses. Historical failure patterns are loaded afterward as prompts, not expected answers. Candidates are traced through callers, consumers, retries, cleanup, configuration, tests, and cross-component seams before they are reported.

`SKILL.md` is the agent entrypoint. The `references` directory contains the production questions and failure patterns it loads when relevant.

No comparison-project source, production history, internal infrastructure, private hostnames, account identifiers, credentials, commit hashes, employee data, or local filesystem paths are included.