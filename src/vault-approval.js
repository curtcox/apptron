import { HashBinDocuments } from './hashbin.js';
import { verifyCID } from './content-id.js';
const sameQuote = (a, b) => ['months', 'cost', 'balance', 'size'].every(key => a[key] === b[key]);
// One immutable document per approval. Re-quote immediately before uploading;
// changed or expired terms require another trusted click in the vault document.
export class VaultApproval {
  constructor(store, payload, overlay, now = Date.now) {
    this.store = store; this.payload = HashBinDocuments.bytes(payload).slice(); this.overlay = overlay; this.now = now;
    if (this.payload.length > HashBinDocuments.MAX_BYTES) throw new Error('Document exceeds the 5 MiB HashBin limit.');
    if (!overlay) HashBinDocuments.parse(new TextDecoder('utf-8', { fatal: true }).decode(this.payload));
  }
  async quote() {
    const quote = await this.store.quote(this.payload);
    if (quote.cost > quote.balance) throw new Error('Insufficient HashBin balance. Add funds on hashbin.org before saving.');
    this.terms = { ...quote }; this.quotedAt = this.now();
    return { ...quote };
  }
  async approve() {
    if (this.busy || this.saved) throw new Error('This document is already saving or saved.');
    if (!this.terms) throw new Error('Review a price quote before saving.');
    this.busy = true;
    try {
      const previous = this.terms, expired = this.now() - this.quotedAt > 60000;
      const current = await this.quote();
      if (expired || !sameQuote(previous, current)) return { quote: current };
      // Consume approval before the side effect, including on timeout. A failed
      // upload cannot be retried without reviewing another quote.
      this.terms = null;
      const result = await this.store.save(this.payload, this.overlay);
      await verifyCID(result.cid, this.payload);
      this.saved = true;
      return { cid: result.cid };
    } finally { this.busy = false; }
  }
}
