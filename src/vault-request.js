import { HashBinDocuments } from './hashbin.js';
// Navigation handoff: the vault is a top-level document so OAuth and storage do
// not depend on third-party cookies, partitioned iframes or a COOP opener.
export const MAX_HANDOFF = 512 * 1024;
export function vaultReturnURL(value, editorOrigin) {
  const url = new URL(value);
  if (url.origin !== editorOrigin || url.username || url.password) throw new Error('Invalid vault return origin.');
  url.search = ''; url.hash = '';
  return url.href;
}
export function validateVaultRequest(value, editorOrigin) {
  if (!value || value.version !== 1 || !['snapshot', 'overlay'].includes(value.kind)) throw new Error('Invalid vault request.');
  const returnURL = vaultReturnURL(value.returnURL, editorOrigin);
  if (value.payload === null) return { version: 1, kind: value.kind, returnURL, payload: null };
  if (value.kind === 'overlay' && value.payload instanceof Uint8Array) {
    if (!value.payload.length || value.payload.length > HashBinDocuments.MAX_BYTES) throw new Error('Overlay exceeds the 5 MiB HashBin limit.');
    return { version: 1, kind: value.kind, returnURL, payload: value.payload.slice() };
  }
  if (typeof value.payload !== 'string' || new TextEncoder().encode(value.payload).length > HashBinDocuments.MAX_BYTES * 2) throw new Error('Vault document exceeds its size limit.');
  let payload = value.payload;
  if (value.kind === 'snapshot') payload = HashBinDocuments.serialize(HashBinDocuments.parse(payload));
  else {
    if (!(payload.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(payload))) throw new Error('Invalid overlay encoding.');
    payload = Uint8Array.from(atob(payload), char => char.charCodeAt(0));
    if (!payload.length || payload.length > HashBinDocuments.MAX_BYTES) throw new Error('Overlay exceeds the 5 MiB HashBin limit.');
  }
  return { version: 1, kind: value.kind, returnURL, payload };
}
export function readVaultRequest(hash, editorOrigin) {
  if (hash.length > MAX_HANDOFF) throw new Error('Vault link exceeds its size limit. Import a file instead.');
  return validateVaultRequest(JSON.parse(decodeURIComponent(hash.replace(/^#/, ''))), editorOrigin);
}
export function prepareVaultRequest(payload, overlay, authURL, returnURL) {
  const bytes = HashBinDocuments.bytes(payload);
  if (overlay && !bytes.length) throw new Error('Overlay is empty.');
  if (bytes.length > HashBinDocuments.MAX_BYTES) throw new Error('Document exceeds the 5 MiB HashBin limit.');
  if (!overlay) HashBinDocuments.parse(payload);
  let encoded = payload;
  if (overlay && bytes.length <= MAX_HANDOFF) {
    // Avoid spreading large arrays onto the JavaScript stack.
    encoded = ''; for (let at = 0; at < bytes.length; at += 8192) encoded += String.fromCharCode(...bytes.subarray(at, at + 8192));
    encoded = btoa(encoded);
  }
  const request = { version: 1, kind: overlay ? 'overlay' : 'snapshot', returnURL, payload: encoded };
  let hash = overlay && bytes.length > MAX_HANDOFF ? '' : encodeURIComponent(JSON.stringify(request));
  const file = !hash || hash.length > MAX_HANDOFF;
  if (file) hash = encodeURIComponent(JSON.stringify({ ...request, payload: null }));
  const url = new URL(authURL); url.hash = hash;
  return { url: url.href, file: file ? { bytes, name: overlay ? 'overlay.tar.gz' : 'snapshot.json', type: overlay ? 'application/gzip' : 'text/plain' } : null };
}
