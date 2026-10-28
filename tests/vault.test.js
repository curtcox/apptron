import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { HashBinDocuments, HashBinStore } from '../src/hashbin.js';
import { prepareVaultRequest, readVaultRequest, validateVaultRequest } from '../src/vault-request.js';
import { VaultApproval } from '../src/vault-approval.js';
import { ApptronHost } from '../src/apptron-host.js';
import { NetworkGrants } from '../src/network.js';
const source = '# apptron snapshot v1\n-- file --\nhello\n';
const payload = HashBinDocuments.serialize({ src: source });
const authURL = 'https://vault.test/sub/auth.html', editor = 'https://editor.test';
function cid(data) { data=Buffer.from(data);const size=Buffer.alloc(6);size.writeUIntBE(data.length,0,6);return size.toString('base64url')+(data.length<=64?data:createHash('sha512').update(data).digest()).toString('base64url'); }
test('vault handoff is bounded, validates contents and return origin, and falls back to file import',()=>{
 const handoff=prepareVaultRequest(payload,false,authURL,editor+'/apptron/index.html');
 assert.equal(validateVaultRequest({version:1,kind:'snapshot',returnURL:editor,payload:JSON.stringify({format:'hashbin-diagram',version:1,type:'apptron',src:source,hidden:'discard this'})},editor).payload,payload);
 assert.equal(handoff.file,null);assert.equal(new URL(handoff.url).pathname,'/sub/auth.html');
 assert.equal(readVaultRequest(new URL(handoff.url).hash,editor).payload,payload);
 const binary=new Uint8Array([31,139,8]);
 assert.deepEqual(readVaultRequest(new URL(prepareVaultRequest(binary,true,authURL,editor).url).hash,editor).payload,binary);
 const large=prepareVaultRequest(new Uint8Array(5*1024*1024),true,authURL,editor);
 assert.ok(large.file);assert.equal(readVaultRequest(new URL(large.url).hash,editor).payload,null);
 assert.throws(()=>readVaultRequest('#'+'x'.repeat(512*1024),editor),/size/);
 for(const value of [{kind:'eval'}, {payload:'not a snapshot'}, {returnURL:'https://other.test'}, {kind:'overlay',payload:'bad!'}]) assert.throws(()=>validateVaultRequest({version:1,kind:'snapshot',payload,returnURL:editor,...value},editor));
 assert.throws(()=>prepareVaultRequest(new Uint8Array(5*1024*1024+1),true,authURL,editor),/size|limit/);
});
test('vault approval binds immutable bytes and current price, consumes approval on failure, and checks returned CID',async()=>{
 let now=0,saves=0,cost=2,reply;
 const store={quote:async bytes=>({size:bytes.length,months:1,cost,balance:100}),save:async bytes=>{saves++;return {cid:reply||cid(bytes)}}};
 const input=new TextEncoder().encode(payload),approval=new VaultApproval(store,input,false,()=>now);input[0]^=1;
 await assert.rejects(()=>approval.approve(),/Review/);await approval.quote();
 cost=3;assert.equal((await approval.approve()).quote.cost,3);assert.equal(saves,0);
 now=61001;assert.ok((await approval.approve()).quote);assert.equal(saves,0);
 assert.equal((await approval.approve()).cid,cid(payload));assert.equal(saves,1);await assert.rejects(()=>approval.approve(),/already/);
 const bad=new VaultApproval(store,payload,false);await bad.quote();reply=cid('other');await assert.rejects(()=>bad.approve(),/CID/);await assert.rejects(()=>bad.approve(),/Review/);
});
test('vault rejects duplicate approval and upload errors require a fresh quote',async()=>{
 let finish;
 const store={quote:async bytes=>({size:bytes.length,months:1,cost:0,balance:100}),save:()=>new Promise((resolve,reject)=>{finish=reject})};
 const approval=new VaultApproval(store,payload,false);await approval.quote();const upload=approval.approve();
 await new Promise(resolve=>setImmediate(resolve));await assert.rejects(()=>approval.approve(),/already/);finish(new Error('network error'));await assert.rejects(()=>upload,/network/);await assert.rejects(()=>approval.approve(),/Review/);
});
test('HashBin save rejects a success response with an unrelated document CID',async()=>{
 const store=new HashBinStore();store.oauth={getTokens:()=>({refreshToken:'fake',expiresAt:Date.now()+600000}),authorizedFetch:async()=>new Response(JSON.stringify({cid:cid('wrong')}))};
 await assert.rejects(()=>store.save(payload),/CID/);
});
test('relay grants bind exact snapshot, runtime and destination, cannot be forged, and revoke immediately',()=>{
 const grants=new NetworkGrants(),runtime='a'.repeat(40),relay='wss://relay.test/x/net';let prompts=0;const allow=()=>{prompts++;return true};
 assert.equal(grants.request(source,runtime,'',allow),null);assert.equal(prompts,0);
 assert.throws(()=>grants.request(source,runtime,relay,()=>false),/declined/);
 const token=grants.request(source,runtime,relay,allow);assert.equal(grants.resolve(token,source,runtime),relay);assert.equal(prompts,1);
 assert.equal(grants.request(source,runtime,relay,allow),token);assert.equal(prompts,1);
 for(const [src,rev] of [[source+'# change\n',runtime],[source,'b'.repeat(40)]])assert.throws(()=>grants.resolve(token,src,rev),/another snapshot/);
 assert.throws(()=>grants.resolve({},source,runtime),/missing/);
 assert.notEqual(grants.request(source,runtime,'wss://other.test/',allow),token);assert.equal(prompts,2);
 grants.revoke();assert.throws(()=>grants.resolve(token,source,runtime),/revoked/);
});

test('vault pending documents preserve a 5 MiB binary across OAuth with a small tab identifier and expire',async()=>{
 await import('fake-indexeddb/auto');const {VaultPending}=await import('../src/vault-pending.js');
 const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>{assert.ok(value.length<100);values.set(key,value)},removeItem:key=>values.delete(key)};
 let now=100;const pending=new VaultPending(storage,crypto.randomUUID(),()=>now);
 const request={version:1,kind:'overlay',returnURL:editor,payload:new Uint8Array(5*1024*1024)};request.payload[0]=31;await pending.save(request);request.payload[0]=0;
 const restored=await pending.load();assert.equal(restored.payload.length,5*1024*1024);assert.equal(restored.payload[0],31);
 now+=30*60*1000+1;assert.equal(await pending.load(),null);await pending.clear();assert.equal(values.size,0);
});

test('the frame entry rejects an ambient relay and a serialized/forged grant',async()=>{
 const host=new ApptronHost(null),manifest={commit:'a'.repeat(40)};
 await assert.rejects(()=>host.startFrame({source,manifest,relay:'wss://relay.test/'}),/snapshot grant/);
 await assert.rejects(()=>host.startFrame({source,manifest,networkGrant:{}}),/missing|revoked/);
});
