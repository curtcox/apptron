# Apptron Online: work

The work list for this repository, in [Tasklines](https://github.com/curtcox/todo/blob/v0.2.0/docs/formats/tasklines.md):
the only record of what is done and what is left. [docs/plan.md](docs/plan.md) holds the design;
[docs/implementation.md](docs/implementation.md) the implementation notes and limits;
[docs/security.md](docs/security.md) the threat model; [docs/gallery-plan.md](docs/gallery-plan.md)
the gallery's catalog and order of work. Agents: see "Work tracking" in [AGENTS.md](AGENTS.md).

Published at https://apptron.hashbin.page/, with the recovery copy at https://curtcox.github.io/apptron/.

- @curt Owner can:decide,review,release,secrets,ops,legal
- @claude Coding agent can:js,css,html,go,tests,docs
- @fragmentkit Fragment Kit, in ../Tools-for-pages-with-state-in-URL-fragments

## Milestones

From docs/plan.md's "Milestones"; docs/implementation.md's "Implemented" records them.

- [x] Spikes: runtime from the submodule, service worker sync, bundles, overlays, `#scratch`, relay ^spikes done:2026-10-26
- [x] Runtime pipeline: submodule, `runtime.yml`, release, `runtime.lock`, Dependabot ^runtime done:2026-10-26
- [x] Skeleton and publishing ^skeleton done:2026-10-26
- [x] Editor and VM ^editor done:2026-10-26
- [x] Snapshot model and capture ^snapshots done:2026-10-26
- [x] Sharing, shortening and QR ^sharing done:2026-10-26
- [x] HashBin, registered on the canonical origin ^hashbin done:2026-11-05
- [x] Overlays: prebuilt, capture, upload, restore ^overlays done:2026-10-26
- [x] Gallery and docs: nine examples ^gallery done:2026-10-26
- [x] Mobile pass ^mobile done:2026-10-26
- [x] Hardening ^hardening done:2026-10-26
- [x] Ask tractordev for permission or a license to redistribute Apptron builds (the upstream repository has none) ^upstream-license needs:legal who:curt done:2026-12-31
  From docs/plan.md's "Needs from you".
  Owner 2026-12-31 (asked in session): post it as written, from the owner's GitHub account. Asked in a comment on their open issue "add MIT license": https://github.com/tractordev/apptron/issues/298#issuecomment-8259226221. No answer yet, so there is still no license; ^upstream-answer follows it up.
- [-] Test physical phone keyboards on real devices ^real-keyboards needs:ops who:curt
  Browser viewport tests do not establish real-device compatibility.
  Owner 2026-12-31 (asked in session): close the small device checks and say in the docs what has not been tried on real hardware. A bug report reopens it.
- [ ] Show the gripeline sample in the gallery once a real VM screenshot is captured ^gripeline-sample
- [ ] Follow up the license question to tractordev ^upstream-answer who:claude needs:docs start:2027-02-01
  Read https://github.com/tractordev/apptron/issues/298 before then too. A yes or a license: record it and credit them. A no: take the builds down, as the message promised. No answer by 2027-02-01: ask the owner whether to take the build down.

## Security

From docs/security.md and Phase 0.1 of docs/gallery-plan.md.

- [x] Contain the DOM bridge: containment patch, storage scoping, `vm.html` CSP, overlay checks, draft and relay consent ^containment done:2026-10-28
- [ ] D2's broader capability tiers, with picker and download brokers ^brokers
  Picker, download, raw worker and Go/JS capabilities stay closed until then.
- [ ] Serve the VM frame from a separate origin (B2 is prepared and waits for one) ^vm-origin needs:js
  Needs a host other than `curtcox.github.io`, and the paired-origin configuration in docs/deployment.md.
  Owner 2026-12-16 (asked in session): use a hashbin.page subdomain
  - [ ] Create the DNS record for the VM subdomain on hashbin.page ^vm-dns who:claude
    Owner 2026-12-31 (asked in session): agents may finish this, with the owner signing in or approving each step and making any new token personally. It shares the $25 total agreed for live checks, from credit already there; never add money.

## Gallery

From docs/gallery-plan.md's "Order of work". Each example meets its "Definition of done".

- [ ] Phase 0.2: gallery data model, parametrized gallery boot spec, probe script ^gallery-model
- [ ] Wave 1: about 14 zero-download examples on existing overlays, with the Phase 0.3 categories UI ^gallery-wave1 after:gallery-model
- [ ] Wave 2: Wanix spikes, each ending in an example or a line in docs/implementation.md saying why not ^gallery-wave2 after:gallery-wave1
- [ ] Wave 3: small new overlays, after `probe-overlay.sh` sizes are recorded ^gallery-wave3 after:gallery-wave2
- [ ] Wave 4: the Phase 0.4 screen pane and the big corners ^gallery-wave4 after:gallery-wave3
- [ ] Moonshots: spike vm-in-vm and ws-from-shell ^gallery-moonshots after:gallery-wave4
  - [x] Sign off on ws-from-shell ^ws-from-shell-signoff needs:decide who:curt done:2026-12-16
    Owner 2026-12-16 (asked in session): approved as a spike, only after ^vm-origin is live, and only when the user types the command

## Ecosystem principles

One task per declared deviation's plan (AGENTS.md, "Deviations"). When a task is done, remove
its deviation from AGENTS.md in the same commit.

- [x] Build the AI frame and connect sources from `config.ai.deployments[base]` ^ai-config done:2026-12-31
  §3.2.1. `src/page-policy.js` enables AI in the CSP only for two hard-coded origins.
  Done 2026-12-31: scripts/page-policy.mjs writes the config's AI deployments and routes into src/page-policy.js, and npm run check refuses a stale file. Test: a fork turns on AI in the config alone.
- [x] Read the overlay content base from config instead of `https://256t.us/` ^content-base done:2026-12-31
  §3.2.1, §6.4. Needs the kit's own setting first (Fragment Kit `^service-bases`).
  Done 2026-12-31: overlays, saved-overlay links and the security policy use config.hashbin.contentBase. The editor passes it to the VM host; the VM frame has none.
- [ ] Audit §5.3, §5.5, §6.2, §6.3, §7.1, §7.2, §10.1 and §11 ^audit-rest

## Diagnostics

- [x] Fragment Kit releases "Report a problem" (its ^diag-kit) ^diag-ready who:fragmentkit #external done:2026-12-27
  Fragment Kit v0.12.0 is released (2026-12-23) with it
  Finished in Tools-for-pages-with-state-in-URL-fragments as ^diag-kit on 2026-12-23 (tasklines audit --fix)
- [x] "Report a problem": send a diagnostic log through SubEtha ^diagnostics needs:tests who:claude after:diag-ready done:2026-12-23
  Owner decisions 2026-12-22. An app sends a log only when the person agrees: they press "Report a problem", or accept the offer made after an error. They see exactly what will be sent first. Tokens, keys and message contents are always removed. Reports are encrypted on the sender's device; only the topic's owner, and agents the owner gives a read-only key, can read them. Everyone can report, signed in or not. An unpaid user can send 5 reports an hour and 20 a day from one device; a report sent in parts counts once.
  Take it from the pinned Fragment Kit release, set this app's topic in its configuration (none in a fork until its owner sets one), and record this app's own steps and errors. Leave out files and terminal contents. Test that reporting works signed out, that planted secrets are removed, and that nothing is sent without agreement. Disclose it where the app says what it sends.
  Claimed with --force: ^diag-ready is external and stays open here, but Fragment Kit v0.12.0 is released
  Fragment Kit v0.12.0: button, offer after errors, steps (opened a snapshot, pressed Run, the VM is running, captured, reset), docs.html#problem-reports. The kit's contract tests run here signed out against a fake relay: planted text, key and address are absent, nothing is sent before Send, no button without a topic. A browser test checks that words from the VM are left out. Chromium and phone size here; CI runs the rest and the VM boot. Off until the owner makes a topic (subetha reports init @you/apptron-reports) and sets feedback.problemReports in fragment-kit.config.json.
  The VM's separate site also needs the kit's src/core/limits.js, now shipped and checked by tests/vm-artifact.test.js; the VM boot tests pass in CI
  Now on Fragment Kit v0.12.1: an error is reported without its message when the document can't be read, and the report panel loads its QR code only when used
- [x] Say in the docs what has not been tried on real hardware: phone keyboards ^untested-hardware who:claude needs:docs done:2026-12-31
  Owner 2026-12-31 (asked in session): close the small device checks and say in the docs what has not been tried on real hardware. A bug report reopens it.
  Done 2026-12-31: README.md, "Not tried on real hardware".
