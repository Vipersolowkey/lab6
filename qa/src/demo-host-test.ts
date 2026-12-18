import { mkdtemp,mkdir,copyFile,writeFile,readFile,rm,realpath,readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { runLocal } from './runner.js';
import { repo } from './connections.js';
import { SOURCE } from './actions.js';
const directory=await mkdtemp(path.join(tmpdir(),'guildspace-qa-demo-'));
const root=path.join(directory,'repo'),state=path.join(directory,'state');
const originalSource=await readFile(path.join(repo,SOURCE),'utf8');
const originalRoot=process.env.QA_WORKSPACE_ROOT,originalState=process.env.MCP_STATE_HOME;
try{
  for(const file of [SOURCE,'client/src/features/media/api.js','client/src/features/media/media.css','client/src/features/chat/AuthContext.js']){
    const destination=path.join(root,file);await mkdir(path.dirname(destination),{recursive:true});await copyFile(path.join(repo,file),destination);
  }
  // Inject only the known bug into the disposable copy so the demo stays reproducible after the real fix.
  await writeFile(path.join(root,SOURCE),originalSource.replace('<form onSubmit={submit} aria-busy={busy}>','<form onSubmit={submit}>'));
  await writeFile(path.join(root,'package.json'),JSON.stringify({name:'qa-source-fixture',type:'module'}));
  process.env.QA_WORKSPACE_ROOT=root;process.env.MCP_STATE_HOME=state;
  const beforeDir=await runLocal('deterministic-local','propose');
  const before=JSON.parse(await readFile(path.join(beforeDir,'report.json'),'utf8')) as {outcome:string;proposal:{proposalId:string};steps:{recheck?:{busyExposed?:boolean}}[]};
  if(before.outcome!=='awaiting-human-approval')console.error('Demo state entries:',await readdir(state,{recursive:true}).catch(()=>[]));
  assert.equal(before.outcome,'awaiting-human-approval');assert.ok(before.steps.some(step=>step.recheck?.busyExposed===false));
  const { Workspace }=await import(pathToFileURL(path.join(repo,'mcp/dist/workspace.js')).href);
  const { Proposals }=await import(pathToFileURL(path.join(repo,'mcp/dist/proposals.js')).href);
  const proposals=await Proposals.create(await Workspace.create(root),state);
  // TEST DOUBLE: trusted host writes approval for a temporary source copy only.
  // Never run this path against the real repo and never claim a human approved it.
  assert.equal(path.dirname(root),directory);assert.ok(path.basename(directory).startsWith('guildspace-qa-demo-'));
  await proposals.approveReviewed(await proposals.load(before.proposal.proposalId));
  const afterDir=await runLocal('deterministic-local','propose',before.proposal.proposalId);
  const after=JSON.parse(await readFile(path.join(afterDir,'report.json'),'utf8')) as {outcome:string;steps:{recheck?:{busyExposed?:boolean;postSaved?:boolean;imageLoaded?:boolean;keyboardCaption?:boolean;keyboardSubmit?:boolean}}[]};
  assert.equal(after.outcome,'completed');
  const flow=after.steps.find(step=>step.recheck)?.recheck;
  assert.ok(flow?.busyExposed&&flow.postSaved&&flow.imageLoaded&&flow.keyboardCaption&&flow.keyboardSubmit);
  assert.ok((await readFile(path.join(root,SOURCE),'utf8')).includes('aria-busy={busy}'));
  assert.equal(await readFile(path.join(repo,SOURCE),'utf8'),originalSource);
  const result={execution:'deterministic MCP browser integration',approval:'SIMULATED trusted host, temporary workspace only',before:beforeDir,after:afterDir,originalSourceUnchanged:true,regression:flow};
  await writeFile(path.join(repo,'qa/artifacts/demo-host-test.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result,null,2));
}finally{
  if(originalRoot===undefined)delete process.env.QA_WORKSPACE_ROOT;else process.env.QA_WORKSPACE_ROOT=originalRoot;
  if(originalState===undefined)delete process.env.MCP_STATE_HOME;else process.env.MCP_STATE_HOME=originalState;
  const resolved=await realpath(directory);
  if(path.dirname(resolved)===await realpath(tmpdir())&&path.basename(resolved).startsWith('guildspace-qa-demo-'))await rm(resolved,{recursive:true,force:true});
}
