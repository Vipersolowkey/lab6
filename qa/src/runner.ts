import { fork } from 'node:child_process';
import { mkdir,writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { createOpenAI } from '@ai-sdk/openai';
import { getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { RunReport,redact } from './report.js';
import { Budget } from './budget.js';
import { repo,Connections,launchBrowser } from './connections.js';
import { Actions,type Target } from './actions.js';
import { createQaAgent } from './agent.js';
export async function runLocal(execution:'deterministic-local'|'ToolLoopAgent',mode:'check'|'propose',applyId?:string){
  if(applyId&&!/^[0-9a-f-]{36}$/.test(applyId))throw new Error('Invalid proposal ID');
  if(applyId&&mode!=='propose')throw new Error('Apply requires --propose');
  const output=path.join(repo,'qa/artifacts',new Date().toISOString().replace(/[:.]/g,'-'));
  const report=new RunReport(output,execution,mode);await mkdir(output,{recursive:true});
  const budget=new Budget(report);
  let browser:Awaited<ReturnType<typeof launchBrowser>>|undefined,connections:Connections|undefined;
  let harness:ReturnType<typeof fork>|undefined;
  try{
    if(execution==='ToolLoopAgent'&&!process.env.OPENAI_API_KEY){report.limitations.push('OPENAI_API_KEY is absent. No remote model request was made; ToolLoopAgent live run is unverified.');report.outcome='blocked-missing-model-key';return output;}
    harness=fork(path.join(repo,'qa/harness/server.mjs'),[],{cwd:repo,windowsHide:true,stdio:['ignore','pipe','pipe','ipc'],env:{...getDefaultEnvironment(),QA_OUTPUT_DIR:output,...(process.env.QA_WORKSPACE_ROOT?{QA_WORKSPACE_ROOT:process.env.QA_WORKSPACE_ROOT}:{})}});
    harness.stderr?.on('data',()=>{});
    const processHandle=harness;
    const target=await new Promise<Target>((resolve,reject)=>{
      const lines=createInterface({input:processHandle.stdout!});
      const timer=setTimeout(()=>reject(new Error('Isolated harness startup timeout')),25000);
      const abort=()=>reject(new Error(budget.reason));budget.signal.addEventListener('abort',abort,{once:true});
      lines.on('line',line=>{try{const data=JSON.parse(line) as Target&{ready?:boolean};if(data.ready){clearTimeout(timer);budget.signal.removeEventListener('abort',abort);resolve(data);}}catch { /* Probe miss; retry only within the explicit startup bound. */ }});
      processHandle.once('error',reject);processHandle.once('exit',code=>{clearTimeout(timer);reject(new Error(`Harness exited (${code})`));});
    });
    browser=await launchBrowser();
    connections=new Connections(process.env.QA_WORKSPACE_ROOT||repo,browser.endpoint,output,process.env.MCP_STATE_HOME);
    await connections.connect(budget);
    await writeFile(path.join(output,'capabilities.json'),JSON.stringify(Object.fromEntries([...connections.schemas].map(([role,value])=>[role,value.tools.map(t=>({name:t.name,inputSchema:t.inputSchema}))])),null,2));
    const actions=new Actions(connections,budget,report,target);
    report.limitations.push('Isolated test account and storage doubles; real Firebase OAuth and AWS S3 are not tested. MongoDB and the media API/component are real.');
    report.limitations.push('Scoped automatic accessibility checks; no full WCAG compliance conclusion. INP is not reported from a navigation trace.');
    if(applyId){await actions.applyApproved(applyId);report.findings.push({id:'busy-state',detail:'Previously proposed busy-state fix requires a fresh UI regression check.',evidence:'prior proposal '+applyId,status:'pending-recheck'});}
    if(execution==='ToolLoopAgent'){
      const model=createOpenAI({apiKey:process.env.OPENAI_API_KEY})(process.env.QA_MODEL||'gpt-5-mini');
      const agent=createQaAgent(model,actions,budget);
      const result=await agent.generate({prompt:'Run the isolated media QA scenario. Start by navigating and taking an accessibility snapshot; measure load before logging in; then verify the media flow and collect screenshot/network/console evidence. Report confirmed findings. Propose a minimal patch only if propose mode is available.',abortSignal:budget.signal});
      await writeFile(path.join(output,'agent-summary.txt'),redact(result.text));
      report.outcome=report.proposal?'awaiting-human-approval':budget.reason||'model-finished';
    }else{
      await actions.navigate();await actions.snapshot();await actions.performance();
      let flow:Record<string,unknown>;
      try { flow=await actions.flow(); }
      catch(error){
        await actions.snapshot().catch(()=>{});await actions.screenshot().catch(()=>{});await actions.diagnostics().catch(()=>{});
        throw error;
      }
      await actions.snapshot();await actions.screenshot();await actions.diagnostics();
      if(mode==='propose'&&flow.busyExposed===false)await actions.propose('<form onSubmit={submit}>','<form onSubmit={submit} aria-busy={busy}>');
      report.outcome=report.proposal&&!applyId?'awaiting-human-approval':flow.busyExposed===false?'completed-with-finding':'completed';
    }
  }catch(error){report.limitations.push(error instanceof Error?error.message:'QA run failed');report.outcome=budget.reason||'blocked-or-failed';}
  finally{
    budget.close();
    if(connections)await Promise.race([connections.close(),new Promise(resolve=>setTimeout(resolve,5000))]);
    await browser?.close();
    if(harness&&harness.exitCode===null){harness.send('shutdown');await Promise.race([once(harness,'exit'),new Promise(resolve=>setTimeout(resolve,5000))]);if(harness.exitCode===null)harness.kill();}
    await report.finish();
  }
  return output;
}
