// Writes fragment-kit.config.json's hosts into src/page-policy.js, which runs before any config can load.
// A fork changes the config, then runs this. --check only reports that the file is out of date.
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createConfig} from '../vendor/fragment-kit-v0.12.1/src/core/config.js';

const LINE=/^  const hosts = \{.*\};$/m;
// The address the kit's driver for each provider calls when a deployment connects directly.
const PROVIDERS={openai:'https://api.openai.com',openrouter:'https://openrouter.ai',anthropic:'https://api.anthropic.com',gemini:'https://generativelanguage.googleapis.com'};

/** What the editor's policy allows: the content and service hosts, and each deployment's AI frame or providers. */
export function policyHosts(input){
 const config=createConfig(input,{document:null}),origin=href=>new URL(href).origin,ai={};
 const connect=Object.keys(PROVIDERS).filter(route=>config.ai?.routes?.includes(route)).map(route=>PROVIDERS[route]).join(' ');
 for(const [base,{connection,host}]of Object.entries(config.ai?.deployments??{})){
  if(connection==='host')ai[new URL(base).href]={frame:origin(host)};
  else if(connection==='direct'&&connect)ai[new URL(base).href]={connect};
 }
 return{content:origin(config.hashbin.contentBase),service:origin(config.hashbin.serviceBase),ai};
}

/** The policy script with its hosts replaced. */
export function withHosts(script,input){
 if(!LINE.test(script))throw Error('src/page-policy.js has no hosts line to replace.');
 return script.replace(LINE,()=>`  const hosts = ${JSON.stringify(policyHosts(input))};`);
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const script=await fs.readFile('src/page-policy.js','utf8'),next=withHosts(script,JSON.parse(await fs.readFile('fragment-kit.config.json','utf8')));
 if(next!==script){
  if(process.argv.includes('--check'))throw Error('src/page-policy.js is out of date. Run node scripts/page-policy.mjs.');
  await fs.writeFile('src/page-policy.js',next);console.log('Updated src/page-policy.js.');
 }
}
