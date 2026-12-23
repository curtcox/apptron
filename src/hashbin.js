import * as kit from '../vendor/fragment-kit-v0.12.0/src/index.js';
import{config,type,urlState,HashBinDocuments,serializeLegacy,publishTransactions}from'./fragment-config.js';
export{HashBinDocuments};export const REDIRECT_BYTES=512*1024;
/** App-owned gzip overlays and COOP redirect policy, using the shared SDK/CID/store core. */
export class HashBinStore extends kit.HashBinStore{
 constructor(options={}){let session;try{session=globalThis.sessionStorage;}catch{}super({config,type,...options,storage:undefined,legacyStorage:options.storage??options.legacyStorage,transactionStorage:publishTransactions(options.transactionStorage??session,options.clientId??config.hashbinClientId)});this.documents={...this.documents,serialize:serializeLegacy};}
 // A cancelled save is the person's choice, so the kit offers no report for it.
 failure(error){return Object.assign(Error(this.message(error),{cause:error}),this.expected(error)?{expected:true}:{});}
 get redirectOnly(){return Boolean(globalThis.crossOriginIsolated);}
 async load(value){return{...await super.load(value),type:'apptron'};}
 // No await before SDK.publish: isolated editors require the redirect/file handoff.
 publish(payload,snapshot,overlay=typeof payload!=='string'){
  // Detached library/revision publishes arrive as options, not an overlay flag.
  if(overlay&&typeof overlay==='object'){
   const{kind,cid:expected,fileName,contentType}=overlay;if(!this.client)return Promise.reject(Error('HashBin is still loading. Try again.'));
   if(!kit.isCID(expected))return Promise.reject(Error('Prepare this save again.'));
   const detached=kit.bytes(payload);if(detached.length>config.maxBytes)throw Error('Saved content exceeds the 5 MiB limit.');
   return this.client.publish(detached,{mode:this.redirectOnly?'redirect':'popup',contentType,fileName,clientState:{kind,cid:expected,snapshot}}).then(async result=>{if(result.redirected)return result;await kit.verify(result.cid,detached);if(result.cid!==expected)throw Error('HashBin content does not match its CID.');return{...result,kind};},error=>{throw this.failure(error);});
  }
  if(!this.client)return Promise.reject(Error('HashBin is still loading. Try again.'));
  const data=payload instanceof Uint8Array?payload:kit.bytes(payload);if(data.length>config.maxBytes)throw Error('Saved content exceeds the 5 MiB limit.');type.normalize(snapshot);
  return this.client.publish(data,{mode:this.redirectOnly?'redirect':'popup',contentType:overlay?'application/gzip':'application/json',fileName:overlay?'apptron-overlay.gz':'apptron-snapshot.json',clientState:{snapshot,overlay}}).then(async result=>{if(!result.redirected)await kit.verify(result.cid,data);return result;},error=>{throw this.failure(error);});
 }
 async published(hash){
  const params=new URLSearchParams(hash.replace(/^#/,''));if(!params.has('hashbin_publish'))return null;
  let raw,transaction;
  try{raw=this.transactionStorage.getItem('hashbin:publish:'+this.clientId+':'+params.get('hashbin_publish'));if(raw!=null){kit.bounded(raw,config.maxBytes*3+65536);transaction=JSON.parse(raw);}}
  catch(error){return{error:error.message,snapshot:null,overlay:false};}
  if(transaction?.clientState?.overlay!==true){const result=await super.published(hash);return result?{...result,overlay:false}:result;}
  let snapshot;
  try{
   snapshot=transaction.clientState.snapshot;type.normalize(snapshot);
   if(typeof transaction.bytes!=='string')throw Error('The saved overlay transaction has no original bytes.');
   const original=kit.decode64(transaction.bytes,config.maxBytes),client=await this.init(),result=await client.handlePublishCallback({hash});
   if(JSON.stringify(type.normalize(result.clientState?.snapshot))!==JSON.stringify(type.normalize(snapshot)))throw Error('Publish snapshot does not match its transaction.');
   await kit.verify(result.cid,original);return{cid:result.cid,snapshot,overlay:true};
  }catch(error){return{error:this.message(error),...this.expected(error)?{expected:true}:{},snapshot:snapshot??null,overlay:true};}
 }
}
