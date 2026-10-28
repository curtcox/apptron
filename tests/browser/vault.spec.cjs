const {test,expect}=require('@playwright/test');
const {createHash}=require('node:crypto');
const vault='http://127.0.0.1:4175/apptron/auth.html',editor='http://127.0.0.1:4173',vm='http://127.0.0.1:4174/apptron/vm.html';
const source='# apptron snapshot v1\n-- message.txt --\nVAULT_DOCUMENT\n';
const payload=JSON.stringify({format:'hashbin-diagram',version:1,type:'apptron',src:source});
const sdk=`if(location.hash)throw Error('Vault handoff was not cleared before SDK loading');
export class HashBinClient {
 constructor(options){Object.assign(this,options)}
 getTokens(){return JSON.parse(this.storage.getItem('tokens')||'null')}
 clearTokens(){this.storage.removeItem('tokens')}
 async authorize(){const state=crypto.randomUUID();this.transactionStorage.setItem('fake:'+state,'pending');return {state,url:'https://hashbin.org/mock-authorize?state='+state+'&redirect_uri='+encodeURIComponent(this.redirectUri)}}
 async handleCallback({search}){const state=new URLSearchParams(search).get('state');if(this.transactionStorage.getItem('fake:'+state)!=='pending')throw Error('Invalid state');this.transactionStorage.removeItem('fake:'+state);this.storage.setItem('tokens',JSON.stringify({refreshToken:'VAULT_TEST_SECRET',expiresAt:Date.now()+600000}))}
 async authorizedFetch(path,options={}){return fetch('https://hashbin.org'+path,{...options,headers:{Authorization:'Bearer VAULT_TEST_SECRET'}})}
}`;
function cid(bytes){const size=Buffer.alloc(6);size.writeUIntBE(bytes.length,0,6);return size.toString('base64url')+(bytes.length<=64?bytes:createHash('sha512').update(bytes).digest()).toString('base64url');}
async function setup(page){
 let uploads=0,cost=2;
 await page.route('https://hashbin.org/**',async route=>{
  const url=new URL(route.request().url());
  if(url.pathname==='/sdk/hashbin.js')return route.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:sdk});
  if(url.pathname==='/mock-authorize'){const back=new URL(url.searchParams.get('redirect_uri'));back.search=new URLSearchParams({state:url.searchParams.get('state'),code:'fake-code'});return route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(back.href)+')</script>'})}
  if(route.request().method()==='OPTIONS')return route.fulfill({headers:{'access-control-allow-origin':'*','access-control-allow-headers':'Authorization, Content-Type','access-control-allow-methods':'GET, POST'}});
  const data=url.pathname==='/api/account/settings'?{default_retention_months:1}:url.pathname==='/api/balance'?{balance_cents:100}:url.pathname==='/api/payments/calculate'?{cost_cents:cost}:null;
  if(data)return route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
  if(url.pathname==='/api/content'){uploads++;return route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({cid:cid(Buffer.from(payload))})})}
  throw Error('Unexpected HashBin request '+url.pathname);
 });
 return {uploads:()=>uploads,price:value=>{cost=value}};
}
async function vaultSave(page){
 await page.goto(vault+'#'+encodeURIComponent(JSON.stringify({version:1,kind:'snapshot',returnURL:editor+'/apptron/',payload})));
 await expect(page.locator('#vault-status')).toContainText('Connect on this vault');
 await page.locator('#vault-connect').click();await expect(page.locator('#vault-status')).toContainText('Review the document and price');
}
test('vault owns OAuth, binds document and price, denies scripted approval and returns only the CID',async({page})=>{
 const fake=await setup(page);await vaultSave(page);
 expect(page.url()).toBe(vault);
 await page.locator('#vault-review summary').click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(page.locator('#vault-source')).toContainText('VAULT_DOCUMENT');await expect(page.locator('#vault-price')).toContainText('$0.02');expect(fake.uploads()).toBe(0);
 await page.evaluate(()=>{document.querySelector('#vault-save').click();window.postMessage({type:'save',payload:'evil'},'*')});expect(fake.uploads()).toBe(0);
 fake.price(3);await page.locator('#vault-save').click();await expect(page.locator('#vault-status')).toContainText('quote expired or changed');expect(fake.uploads()).toBe(0);await expect(page.locator('#vault-price')).toContainText('$0.03');
 await page.locator('#vault-save').click();await expect(page.locator('#vault-status')).toContainText('Saved to HashBin');expect(fake.uploads()).toBe(1);await expect(page.locator('#vault-save')).toBeDisabled();
 await expect(page.locator('#vault-return')).toHaveAttribute('href',editor+'/apptron/#'+cid(Buffer.from(payload)));
 expect(await page.evaluate(()=>localStorage.getItem('apptron:vault:oauth:tokens'))).toContain('VAULT_TEST_SECRET');
 await page.goto(editor+'/apptron/');await page.waitForFunction(()=>window.ApptronOnline);await page.evaluate(()=>ApptronOnline.initialized);
 expect(await page.evaluate(()=>Object.values(localStorage).some(value=>value.includes('VAULT_TEST_SECRET')))).toBe(false);
});
test('editor hands off through the configured vault and removes legacy credentials without loading an OAuth SDK',async({page})=>{
 await setup(page);
 await page.route(editor+'/apptron/deployment-config.js',route=>route.fulfill({contentType:'text/javascript',body:'globalThis.APPTRON_DEPLOYMENT='+JSON.stringify({role:'editor',vmURL:vm,editorOrigin:editor,authURL:vault})}));
 await page.addInitScript(()=>{if(location.port==='4173')localStorage.setItem('apptron:oauth:tokens','LEGACY_SECRET')});
 const sdkRequests=[];page.on('request',request=>{if(request.url().includes('hashbin.org/sdk'))sdkRequests.push(request.url())});
 await page.goto('./');await page.waitForFunction(()=>window.ApptronOnline);await page.evaluate(()=>ApptronOnline.initialized);
 await page.evaluate(source=>ApptronOnline.setSource(source),source);
 await page.locator('#hashbin-save').click();await expect(page.locator('#hashbin-confirm')).toHaveText('Open credential vault');
 expect(await page.evaluate(()=>localStorage.getItem('apptron:oauth:tokens'))).toBeNull();expect(sdkRequests).toEqual([]);
 await page.locator('#hashbin-confirm').click();await expect(page).toHaveURL(vault);await expect(page.locator('#vault-source')).toHaveText(source);await expect(page.locator('#vault-status')).toContainText('Connect on this vault');
});
test('vault rejects an unpinned return origin and framing',async({page})=>{
 const response=await page.goto(vault+'#'+encodeURIComponent(JSON.stringify({version:1,kind:'snapshot',returnURL:'https://attacker.test/',payload})));
 expect(response.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
 expect(response.headers()['x-content-type-options']).toBe('nosniff');
 await expect(page.locator('#vault-status')).toContainText('Invalid vault return origin');
 await expect(page.locator('#vault-save')).toBeDisabled();expect(page.url()).toBe(vault);
 await page.goto('./');await page.waitForFunction(()=>window.ApptronOnline);await page.evaluate(()=>ApptronOnline.initialized);
 await page.evaluate(vault=>{const f=document.createElement('iframe');f.src=vault;document.body.append(f)},vault);
 await expect.poll(()=>page.frames().filter(frame=>frame.url().startsWith(vault)).length).toBe(0);
});

test('vault imports a binary document up to the full HashBin limit and keeps it across sign-in',async({page})=>{
 await setup(page);
 await page.goto(vault+'#'+encodeURIComponent(JSON.stringify({version:1,kind:'overlay',returnURL:editor+'/apptron/',payload:null})));
 await expect(page.locator('#vault-import')).toBeVisible();
 const bytes=Buffer.alloc(5*1024*1024,42);
 await page.locator('#vault-file').setInputFiles({name:'overlay.tar.gz',mimeType:'application/gzip',buffer:bytes});
 await expect(page.locator('#vault-document')).toContainText('5242880 bytes');await expect(page.locator('#vault-connect')).toBeVisible();
 await page.locator('#vault-connect').click();await expect(page.locator('#vault-price')).toContainText('5242880 bytes');
 await expect(page.locator('#vault-document')).toContainText(createHash('sha256').update(bytes).digest('hex'));
 await expect(page.locator('#vault-save')).toBeEnabled();
});
