import { HashBinStore } from './hashbin.js';
import { prepareVaultRequest, vaultReturnURL } from './vault-request.js';
// Public CID reads remain in the editor. Authenticated operations exist only on
// the vault origin. Deliberately never construct an OAuth client in this class.
export class VaultStore {
  vault = true;
  constructor({ authURL, editorURL }) { this.authURL = authURL; this.editorURL = editorURL; this.reader = new HashBinStore(); }
  load(cid) { return this.reader.load(cid); }
  async callback(search) {
    const params = new URLSearchParams(search);
    return params.has('code') || params.has('error') ? { error: 'HashBin sign-in belongs on the credential vault. Open Save to continue there.' } : null;
  }
  prepare(payload, overlay) {
    const returnURL = vaultReturnURL(this.editorURL, new URL(this.editorURL).origin);
    return prepareVaultRequest(payload, overlay, this.authURL, returnURL);
  }
}
