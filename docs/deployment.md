# Preparing editor, VM and credential-vault deployments

The separate-origin VM path is implemented and tested with a real VM on local
origins. It stays disabled until an owner-controlled VM URL is configured.
Leaving that URL empty keeps the current restricted local VM; a configured URL
never falls back to the editor origin on failure.

## Build the two artifacts

Use the editor's **origin** (scheme and hostname, plus port when relevant) and
the full VM entry URL, including its hosting subpath. The following hosts are
examples to replace after hosting is chosen:

```sh
npm run build -- --role vm \
  --editor-origin https://editor.example \
  --vm-url https://vm.example/linux/vm.html

npm run build -- --role editor \
  --editor-origin https://editor.example \
  --vm-url https://vm.example/linux/vm.html
```

The first command writes the VM artifact to ignored `.build/vm-site/`; the
second writes the editor to ignored `dist/`. Both verify the installed runtime
against `runtime.lock`. Deploy matching artifacts from the same checkout and
lock. A mismatch fails before VM state is seeded, reset, or executed.

The VM artifact excludes editor pages, OAuth/HashBin UI modules, and editor
vendor dependencies. The editor artifact omits its local VM entry when a remote
VM URL is selected. The public configuration in `deployment-config.js` pins the
VM URL on the editor and the allowed editor origin on the VM. Nothing in share
links, snapshot headers, localStorage, or frame messages can choose those pins.
An ordinary static server can serve the artifacts without a site build step.

The editor's Pages workflow accepts repository variables `APPTRON_VM_URL` and
`APPTRON_EDITOR_ORIGIN`; both are empty by default. They are also environment
variables for `npm run build`. The VM artifact is not published by that workflow.
The runtime release still must be published by the existing Runtime workflow.
No new hostname or hosting account has been created by this implementation.

## Required VM hosting headers

The VM host must send these headers on the **first** document response, before a
service worker controls it:

- `Cross-Origin-Embedder-Policy: require-corp`
- `Cross-Origin-Resource-Policy: cross-origin`
- `Cross-Origin-Opener-Policy: same-origin`
- `Permissions-Policy: cross-origin-isolated=(self "https://editor.example")`
- `Content-Security-Policy: frame-ancestors https://editor.example` on `vm.html`

The editor embeds with `allow="cross-origin-isolated"` and a restricted sandbox.
The VM artifact includes a `_headers` template with the correct VM entry path.
Apply it if your host supports that format; otherwise configure equivalent HTTP
headers. Merely uploading a `_headers` file to an arbitrary static host does not
set HTTP headers. Plain GitHub Pages cannot supply this first-response setup;
a suitable header-capable host or proxy is needed for the VM deployment. The
editor may remain on Pages, where its own service worker supplies isolation.
The VM registers its own service worker after its first document is loaded.

VM state is stored on the VM origin (and may be partitioned by the embedding
site). Cookies or credentials must never be installed on that origin. Do not use
domain-wide credential cookies that also cover the VM host. Local
loopback HTTP is accepted for development; deployed URLs must use HTTPS.

## Storage, capture and reset

The editor sends validated source, authenticated runtime metadata, and checked
overlay bytes. The VM verifies its own matching lock, validates the source and
overlay again, and scopes its mounts before running. Keys, resize, project
capture, overlay capture, reset and status all use source/origin/session-checked
messages. Capture results are parsed and bounded again by the editor.

Filesystem grants bind to a single browser document. Reload obtains a fresh
bridge session and retains its current overlay (including envbuild output); stale sessions and other clients cannot reuse its data grant.
Reset disposes the running VM first, then clears only its identity from a fresh
management frame before that frame is removed. It stops the current VM's background sync before clearing. Close other tabs
running the same snapshot before resetting shared state.

Existing local VM files remain on the editor origin; enabling a new VM origin
does not migrate or delete them. Capture project work and overlays before
switching. Copy home files you want to keep into the project before capture;
observe the existing snapshot size limit. You can temporarily return to the
unconfigured local mode to recover the original VM state. Text drafts and
HashBin settings stay on the editor origin.

## What remains restricted

The stopgap DOM, storage, raw worker, Go/JS, picker and download restrictions
remain enabled. Origin isolation protects the editor, but arbitrary JavaScript
on one shared VM origin would still reach other snapshots in that origin's
IndexedDB. Do not lift those restrictions before per-snapshot storage brokering
and capability consent are implemented.

## Credential vault

`auth.html` implements a separate top-level vault. Configure it only on an origin
separate from **both** editor and VM, without unrelated apps or domain-wide
credential cookies. Register its exact HTTPS `auth.html` URL as the HashBin OAuth
redirect URI. Its public client ID belongs in the vault artifact. No secret or
registration is supplied by this repository.

```sh
npm run build -- --role auth \
  --editor-origin https://editor.example \
  --vm-url https://vm.example/linux/vm.html \
  --auth-url https://vault.example/account/auth.html \
  --client-id YOUR_PUBLIC_VAULT_CLIENT_ID

npm run build -- --role editor \
  --editor-origin https://editor.example \
  --vm-url https://vm.example/linux/vm.html \
  --auth-url https://vault.example/account/auth.html
```

The vault artifact goes to ignored `.build/auth-site/`, has only its entry and
required source/styles, and needs no runtime binaries. Apply its `_headers`:
`COOP: same-origin`, `COEP: require-corp`, `nosniff`, `Referrer-Policy: no-referrer`
and `CSP: frame-ancestors 'none'`. The page also rejects framing in JavaScript.
The editor's Pages workflow accepts `APPTRON_AUTH_URL`; it does not publish the
vault. `APPTRON_HASHBIN_CLIENT_ID` configures the vault's public client ID when
building it. The default config leaves both additional origins inactive.

Save opens a host dialog explaining the destination, then navigates to the
vault. The document travels in the URL fragment, which is stripped before SDK
loading or provider requests; it is never sent as an HTTP path/query. To keep
navigation below practical browser URL limits, handoffs over 512 KiB require an
explicit document download in the editor and file selection in the vault. The
vault supports the existing 1 MiB snapshot source and 5 MiB HashBin document
limits. It shows the exact source or overlay size/hash, obtains a quote, and
requires a trusted click in its own page. Quotes are rechecked before upload;
changed terms or quotes older than 60 seconds require approval again. Approval
is consumed before upload, including on error, and a returned CID must match the
submitted bytes. A quote is not an atomic server-side price cap: the existing
HashBin API determines the final charge and offers no pinned quote in this
client integration.

OAuth and the pending save remain on the top-level vault origin through the
redirect, avoiding third-party iframe storage and cross-origin popup/opener
requirements. Pending saves expire after 30 minutes. A verified public CID link
returns snapshots to the editor; for overlays the vault displays the `overlay:`
line to copy back. There is no token-return or authenticated-fetch message API.
No provider authentication or upload can be triggered by an editor message.

Enabling vault mode clears `apptron:oauth:*` copies from editor localStorage;
it does not migrate tokens. Sign in again on the vault. Clearing a local copy
does not revoke a previously issued provider token; close old editor sessions
when retiring the old deployment. Public CID reads remain in the editor. The
legacy editor sign-in remains available only when no vault URL is configured.
The new flow has provider-stubbed cross-browser tests; live provider registration
and hosting must be validated when the owner supplies them.

## Network permissions

A saved relay is configuration. Each exact snapshot source, runtime commit and
relay needs an explicit host-approved grant before boot, even immediately after
saving the relay URL. Grants stay only in memory in this tab and are never in a
share link or snapshot. Editing source requires approval again. Network → Revoke
network access stops the current VM immediately and discards all grants; saving
network settings or changing the relay in another tab does the same. Direct
host calls with an unapproved relay cannot boot a networked VM. Picker/download
capabilities remain disabled until their runtime brokers are implemented.

## Local verification

```sh
npm test
scripts/test-browser-container.sh tests/browser/vault.spec.cjs tests/browser/security.spec.cjs \
  --project=chromium --project=firefox --project=webkit
APPTRON_BOOT=1 scripts/test-browser-container.sh \
  tests/browser/boot.spec.cjs tests/browser/isolation.spec.cjs --project=chromium
```

The isolation suite starts a second local server, boots the real VM there, and
checks editor DOM/storage access denial, native WASI, Python overlays, capture,
reload persistence, stale messages and reset through the bridge. It uses a fresh
browser profile and account stubs; no real OAuth account is charged.
