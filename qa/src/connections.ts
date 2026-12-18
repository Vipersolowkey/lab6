import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport,getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { spawn } from 'node:child_process';
import { mkdtemp,readFile,access,rm,realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import type { Budget } from './budget.js';
export const repo=fileURLToPath(new URL('../../',import.meta.url));
export type Role='custom'|'playwright'|'devtools';
export function localUrl(value:string){const url=new URL(value);if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.username||url.password)throw new Error('Only isolated HTTP loopback targets are permitted.');return url;}
export async function launchBrowser() {
  const candidates=[process.env.QA_CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter((p):p is string=>Boolean(p));
  let executable='';for(const candidate of candidates){try{await access(candidate);executable=candidate;break;}catch { /* Probe miss; retry only within the explicit startup bound. */ }}
  if(!executable)throw new Error('Chrome not found; set QA_CHROME_PATH.');
  const profile=await mkdtemp(path.join(tmpdir(),'guildspace-qa-chrome-'));
  const browser=spawn(executable,['--headless=new','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--disable-component-update','--disable-default-apps','--metrics-recording-only','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','about:blank'],{windowsHide:true,stdio:'ignore',env:getDefaultEnvironment()});
  let spawnError:Error|undefined;browser.once('error',error=>{spawnError=error;});
  let endpoint='';
  for(let i=0;i<100;i++){
    if(spawnError)throw spawnError;
    try{const port=(await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];if(port){endpoint=`http://127.0.0.1:${Number(port)}`;await fetch(endpoint+'/json/version',{signal:AbortSignal.timeout(1000)});break;}}catch { /* Probe miss; retry only within the explicit startup bound. */ }
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  if(!endpoint){browser.kill();throw new Error('Isolated Chrome CDP startup failed.');}
  return {endpoint,async close(){if(browser.exitCode===null){browser.kill();await Promise.race([once(browser,'exit'),new Promise(resolve=>setTimeout(resolve,3000))]);}
    const resolved=await realpath(profile).catch(()=>profile);
    if(path.dirname(resolved)===await realpath(tmpdir())&&path.basename(resolved).startsWith('guildspace-qa-chrome-'))await rm(resolved,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{});
  }};
}
export class Connections {
  clients=new Map<Role,Client>();schemas=new Map<Role,Awaited<ReturnType<Client['listTools']>>>();
  constructor(readonly root:string,readonly endpoint:string,readonly output:string,readonly stateHome?:string){}
  async connect(budget:Budget){
    localUrl(this.endpoint);
    const config:Record<Role,string[]>={
      custom:[path.join(repo,'mcp/dist/stdio.js')],
      playwright:[path.join(repo,'node_modules/@playwright/mcp/cli.js'),'--cdp-endpoint',this.endpoint,'--output-dir',this.output,'--ignore-roots','--allowed-origins','http://127.0.0.1:*'],
      devtools:[path.join(repo,'node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js'),'--browserUrl',this.endpoint,'--workspace',this.output,'--no-usage-statistics'],
    };
    for(const role of ['custom','playwright','devtools'] as const){
      budget.signal.throwIfAborted();
      const client=new Client({name:'guildspace-qa-host',version:'1.0.0'},role==='custom'?{versionNegotiation:{mode:{pin:'2026-07-28'}}}:{});
      this.clients.set(role,client);
      const transport=new StdioClientTransport({command:process.execPath,args:config[role],cwd:role==='custom'?this.root:this.output,env:{...getDefaultEnvironment(),MCP_WORKSPACE_ROOT:this.root,...(this.stateHome?{MCP_STATE_HOME:this.stateHome}:{}),CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS:'1'},stderr:'pipe'});
      // Server diagnostics are not persisted: browser servers may include request URLs.
      transport.stderr?.on('data',()=>{});
      await client.connect(transport,{signal:budget.signal,timeout:20000});
      this.schemas.set(role,await client.listTools({}, {signal:budget.signal,timeout:10000}));
    }
  }
  async call(role:Role,name:string,args:Record<string,unknown>,budget:Budget){
    const client=this.clients.get(role);if(!client)throw new Error(`MCP ${role} not connected`);
    if(!this.schemas.get(role)?.tools.some(tool=>tool.name===name))throw new Error(`Required MCP tool unavailable: ${role}.${name}`);
    return budget.run(`${role}.${name}`,args,async()=>{
      const result=await client.callTool({name,arguments:args},{signal:budget.signal,timeout:Math.min(45000,Math.max(1,budget.deadline-Date.now()))});
      if(result.isError)throw new Error(textResult(result));return result;
    },textResult);
  }
  async close(){await Promise.allSettled([...this.clients.values()].map(client=>client.close()));}
}
export function textResult(result:Awaited<ReturnType<Client['callTool']>>){return result.content.filter(c=>c.type==='text').map(c=>c.text).join('\n');}
export function resultJSON(text:string):Record<string,unknown>{
  const block=text.match(/### Result\s*\n([\s\S]*?)(?:\n###|$)/)?.[1]?.trim();
  if(!block)throw new Error('MCP did not return a parseable Result block.');
  return JSON.parse(block.replace(/^```(?:json)?\s*|\s*```$/g,'')) as Record<string,unknown>;
}
