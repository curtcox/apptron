import { deployment } from './deployment.js';
import { HashBinDocuments, HashBinStore } from './hashbin.js';
import { readVaultRequest, validateVaultRequest } from './vault-request.js';
import { VaultPending } from './vault-pending.js';
import { VaultApproval } from './vault-approval.js';
import { sha256 } from './runtime-integrity.js';
const $ = id => document.getElementById(id);

const status = value => { $('vault-status').textContent = value; };
const storage = (kind, prefix) => ({ getItem: key => kind.getItem(prefix + key), setItem: (key, value) => kind.setItem(prefix + key, value), removeItem: key => kind.removeItem(prefix + key) });
let request, approval, store, pending, busy = false;
function showQuote(quote) {
  const dollars = cents => `$${(cents / 100).toFixed(2)}`;
  $('vault-price').textContent = `${quote.size} bytes · Kept for ${quote.months} month(s)\nCost: ${dollars(quote.cost)} · Balance: ${dollars(quote.balance)}`;
  $('vault-save').disabled = false;
}
async function review() {
  $('vault-save').disabled = true; $('vault-price').textContent = '';
  approval = new VaultApproval(store, request.payload, request.kind === 'overlay');
  $('vault-review').hidden = false; $('vault-import').hidden = true;
  const data = HashBinDocuments.bytes(request.payload);
  $('vault-document').textContent = `${request.kind === 'overlay' ? 'Disk overlay' : 'Snapshot'} · ${data.length} bytes · SHA-256 ${await sha256(data)}`;
  $('vault-source').textContent = request.kind === 'snapshot' ? HashBinDocuments.parse(request.payload).src : '';
  $('vault-source').parentElement.hidden = request.kind !== 'snapshot';
  const connected = await store.connected();
  $('vault-connect').hidden = connected; $('vault-disconnect').hidden = !connected; $('vault-quote').hidden = !connected;
  if (connected) { showQuote(await approval.quote()); status('Review the document and price, then approve this save.'); }
  else status('Connect on this vault to review a price. Your document is kept here during sign-in.');
}
async function action(event, work, requireGesture = true) {
  // Messages, timers and editor-origin JavaScript cannot approve a charge.
  if ((requireGesture && !event.isTrusted) || busy) return;
  busy = true;
  for (const button of document.querySelectorAll('button')) button.disabled = true;
  try { await work(); } catch (error) { status(error.message); }
  finally { busy = false; for (const button of document.querySelectorAll('button')) button.disabled = false; $('vault-save').disabled = !approval?.terms || approval.saved; }
}
async function initialize() {
  // This entry must never share a deployment with the VM or be embedded. It has
  // no RPC endpoint and only a user gesture in this document can sign in/save.
  if (top !== self) throw new Error('Open the credential vault as its own page.');
  const settings = deployment();
  if (settings.role !== 'auth') throw new Error('This is not a credential-vault deployment.');
  if (!document.querySelector('meta[data-apptron-policy]')) throw new Error('Vault security policy did not load.');
  $('vault-origin').textContent = location.origin;
  pending = new VaultPending(sessionStorage);
  const incoming = location.hash;
  // Drop document bytes before importing the OAuth SDK or contacting a provider.
  history.replaceState(null, '', location.pathname + location.search);
  store = new HashBinStore({ clientId: settings.clientId, redirectUri: new URL('auth.html', location.href).href,
    storage: storage(localStorage, 'apptron:vault:oauth:'), transactionStorage: storage(sessionStorage, '') });
  const callback = await store.callback(location.search);
  history.replaceState(null, '', location.pathname);
  if (callback?.error) status(callback.error);
  if (incoming) {
    request = readVaultRequest(incoming, settings.editorOrigin);
    await pending.save(request);
  } else {
    const saved = await pending.load();
    if (!saved) throw new Error('This save request expired. Return to the editor and open Save again.');
    request = validateVaultRequest(saved, settings.editorOrigin);
  }
  $('vault-return').href = request.returnURL; $('vault-return').hidden = false;
  $('vault-file').accept = request.kind === 'overlay' ? '.gz,application/gzip' : '.txtar,.json,text/plain,application/json';
  $('vault-file').onchange = event => action(event, async () => {
    const file = event.target.files[0]; if (!file) return;
    if (file.size > HashBinDocuments.MAX_BYTES) throw new Error('Document exceeds the 5 MiB HashBin limit.');
    request.payload = request.kind === 'overlay' ? new Uint8Array(await file.arrayBuffer()) : await file.text();
    request = validateVaultRequest(request, settings.editorOrigin);
    await pending.save(request);
    await review();
  }, false);
  $('vault-connect').onclick = event => action(event, async () => { location.assign(await store.connect({ vault: true })); });
  $('vault-disconnect').onclick = event => action(event, async () => { (await store.init()).clearTokens(); await review(); status('Disconnected.'); });
  $('vault-quote').onclick = event => action(event, async () => { showQuote(await approval.quote()); status('Review the current price, then approve this save.'); });
  $('vault-save').onclick = event => action(event, async () => {
    status('Checking the current price…');
    const result = await approval.approve();
    if (result.quote) { showQuote(result.quote); status('The quote expired or changed. Review it and approve again.'); return; }
    try { await pending.clear(); } catch { /* A retained document still needs fresh approval on reload. */ }
    $('vault-connect').hidden = true; $('vault-quote').hidden = true;
    if (request.kind === 'snapshot') $('vault-return').href = HashBinDocuments.link(request.returnURL, result.cid);
    else { const code = document.createElement('code'); code.textContent = `overlay: ${result.cid}`; $('vault-document').replaceChildren(document.createTextNode('Saved. Copy this line into your snapshot: '), code); }
    status('Saved to HashBin. You can return to the editor.');
  });
  if (request.payload === null) { $('vault-import').hidden = false; status('Choose the downloaded document, then review it before signing in or saving.'); }
  else await review();
  if (callback?.error) status(callback.error);
}
initialize().catch(error => { status(error.message); for (const button of document.querySelectorAll('button')) button.disabled = true; });
