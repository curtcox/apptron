import{test}from'@playwright/test';import{createHash}from'node:crypto';
// The kit's problem-report contract expects the document in the link's fragment. Apptron writes it there only when it is
// too long for a query, so that contract gets a long document.
const reporting=new WeakSet(),long=Array.from({length:300},(_,line)=>createHash('sha256').update(String(line)).digest('hex')).join('\n');
const configureProblemReports=async(context,settings)=>{reporting.add(context);await context.route(/\/src\/core\/config\.js$/,async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('validateFeedbackConfig(input.feedback)',`validateFeedbackConfig({...input.feedback,problemReports:${JSON.stringify(settings)}})`)});});};
test.setTimeout(120000);
test.beforeEach(async({page},info)=>{
 if(info.project.name!=='firefox')return;
 await page.addInitScript(()=>{globalThis.__policyViolations=[];addEventListener('securitypolicyviolation',event=>__policyViolations.push({directive:event.effectiveDirective,blocked:event.blockedURI,source:event.sourceFile}));});
 page.on('console',message=>{if(message.type()==='error')console.log('Firefox console: '+message.text());});
 page.on('pageerror',error=>console.log('Firefox page error: '+error.message));
});
test.afterEach(async({page},info)=>{
 if(info.project.name==='firefox'&&info.status!==info.expectedStatus)console.log('Firefox offline diagnostics: '+JSON.stringify(await page.evaluate(()=>({url:location.href,policy:[...document.querySelectorAll('meta[http-equiv]')].map(node=>node.content),violations:globalThis.__policyViolations})).catch(()=>null)));
});
export default{configureProblemReports,
 installHashBinMock:async(context,source)=>context.route(/\/vendor\/hashbin-sdk-v0\.(?:4|6|7)\.0\.mjs$/,route=>route.fulfill({contentType:'text/javascript',body:source.replace('new TextEncoder().encode(text)', '(text instanceof Uint8Array ? text : new TextEncoder().encode(text))')})),
 source:text=>'# apptron snapshot v1\n-- note.txt --\n'+text+'\n',
 ready:'body[data-ready="true"]',editor:'#editor',status:'#status',draftKey:'apptron:draft',more:'#more-toggle',share:'#share',qr:'#qr',tabs:['Code','Preview'],example:'hello-shell',cachePrefix:'apptron-offline-',offlineAsset:'src/fragment-ui.css',kitURL:'./vendor/fragment-kit-v0.12.0/src/index.js',
 isWrittenURL:href=>{const url=new URL(href);return url.hash.length>1||url.searchParams.has('compressed');},getSource:page=>page.evaluate(()=>ApptronOnline.getSource()),getDocument:page=>page.evaluate(()=>({src:ApptronOnline.getSource()})),
 edit:(page,src)=>page.evaluate(src=>ApptronOnline.editor.setValue(src,-1),reporting.has(page.context())?src+'\n'+long+'\n':src),openMore:async page=>{if(!await page.locator('#fk-more-drawer').isVisible())await page.click('#more-toggle');},
 configureHashBin:async(context,clientId)=>context.route('**/apptron/',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace(/name="hashbin-client-id" content="[^"]*"/,'name="hashbin-client-id" content="'+clientId+'"')});}),
 build:(page,doc,canonical=false)=>page.evaluate(async({doc,canonical})=>{const{urlState,config}=await import('./src/fragment-config.js');return urlState.build(doc,{run:false,...canonical?{url:config.canonicalOrigin}:{}}).href;},{doc,canonical})
};
