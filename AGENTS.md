# Apptron Online

This is a buildless static ES-module site. Keep every site URL relative so it
works at `/apptron/` on GitHub Pages and at any localhost subpath.

- Read `docs/plan.md` and `docs/implementation.md` for architecture and remaining
  external setup. The work list is `TASKS.md` (see "Work tracking"). Do not replace the real VM with a terminal simulation.
- `upstream/apptron` is a pinned submodule. Do not edit its tracked files. Put
  necessary upstream fixes in `patches/` and apply them in the runtime build.
- Runtime binaries and build outputs belong in ignored `runtime/` and `.build/`.
  Never commit them. Check manifests and SHA-256s; never invent a release or hash.
- Node 22+ is supported. Browser code uses native ES modules. Dependencies under
  `vendor/` are pinned in `package-lock.json` and include license notices.
- Run `npm test` for parser, storage, archive and sharing changes; use relevant
  Playwright checks for UI changes. `npm run test:boot` needs a complete runtime.
- The worker entry is `data-sw.js` at the site root; handlers are under `src/`.
  Match the pinned Wanix API: `readDir` returns name strings and `stat`/`lstat`
  return `Mode`, `Size`, `IsDir`, `ModTime` (Go file-mode bits).
- Do not turn on VM networking by default or put relay settings in share links.
  HashBin saves are quoted and confirmed on hashbin.org through HashBin Publish (pinned SDK); never reintroduce HashBin tokens on this origin, which runs untrusted VMs. Isolated editors must use the redirect handoff.
- Publication is controlled by the owner's `APPTRON_DEPLOY_ENABLED` repository
  variable. The owner has requested GitHub Pages deployment in this chat.

## URL identity and draft recovery

Explicit program, source, example and CID URLs always load their document, independent of browser drafts. Never gate URL loading on a replacement confirmation. The bare homepage opens the default document. Preserve local drafts separately with LocalDrafts and offer Resume saved work. Opening or running a URL must not overwrite saved work; edits retain the previous draft for recovery. Keep stale-load guards and execution isolation.

## Work tracking

Work is tracked in [TASKS.md](TASKS.md), a
[Tasklines](https://github.com/curtcox/todo/blob/v0.2.0/docs/formats/tasklines.md) list:
the only record of what is done, in progress and left.
Plans in `todo/` hold the design; their tasks link to them.
Run the command line as `npx tasklines` (below as `tl`).
Use it instead of editing the list by hand when it can make the change: its edits are read back and refused if anything else would change.

1. At the start, `tl next --who claude` lists what you can do (a hook prints it).
   `tl show REF` explains a task.
2. Before working on a listed task, claim it: `tl start REF --who claude`. Commit
   the claim on its own.
3. Add a note for the next session only when there is something it needs:
   `tl note REF "…"`, one line.
4. Finish with evidence, in the commit with the work: `tl done REF --note "…"`.
   Or give it back with a reason: `tl release REF --who claude --note "…"`. Name
   the task's `^id` in the commit message.
5. New work found along the way: `tl add "Title" [fields]`, with `after:` or
   `needs:` if it waits on something. Don't start it unless asked.

- When the owner answers a decision task in a session, tick it and quote the answer. "Not now"
  is an answer too: `tl defer REF --until DATE`, or `--after NAME` for what it waits for.
- `[/]` means someone is working on it now. When work stops, release it and say what is left.
- Put notes in single quotes, or the shell replaces `$` and backquotes.
- Never tick a task assigned to someone else, or tagged `#external`; add a note
  instead. Tasks needing secrets, dashboards, payment or legal decisions are
  `who:curt`: prepare what can be prepared in code, then say what is left.
- Never use `--force` to get past a refusal without saying why in a note.
- Steps within one session stay in the session's own todo list, not here.
- Never put secrets in the list. Name what is needed: `needs:"npm token"`.
- CI runs `tl check --strict`, so the list must stay free of warnings.

## Ecosystem principles

This repository is part of the 256t ecosystem and follows
[PRINCIPLES.md](https://github.com/curtcox/Tools-for-pages-with-state-in-URL-fragments/blob/main/PRINCIPLES.md).
Where these instructions and the principles disagree, the principles win unless a deviation below
says otherwise. Do not add an undeclared deviation: if a task needs one, ask the owner, and record
it here once approved (PRINCIPLES.md §13).

### Deviations

From the first audit against the default branch on 2026-12-09. Each entry is backed by evidence in
this repository; rules not yet checked are listed separately. Remove an entry when it is fixed.

- **§3.2.1** `src/page-policy.js` enables AI in the CSP only for two hard-coded origins
  (`https://apptron.hashbin.page/` and `https://curtcox.github.io/apptron/`) and ignores
  `ai.deployments` in `fragment-kit.config.json`. A fork therefore cannot turn on AI through
  configuration. Plan: build the AI frame and connect sources from `config.ai.deployments[base]`. Task: `^ai-config`.
- **§3.2.1, §6.4** The retrieval provider is hard-coded: overlays are fetched from `https://256t.us/`
  (`src/apptron-host.js`), and saved-overlay links are built the same way (`src/hashbin-panel.js`).
  Plan: read the content base from config, which needs a kit-level setting first. Task: `^content-base`.

Not yet audited: §5.3, §5.5, §6.2, §6.3, §7.1, §7.2, §10.1, §11. Task: `^audit-rest`.
