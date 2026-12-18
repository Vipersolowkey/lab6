import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
export function redact(text: string) {
  return text.split(String.fromCharCode(27)).map((chunk,index)=>index?chunk.replace(/^\[[0-9;]*m/,''):chunk).join('').replace(/Bearer\s+[^\s"'<>]+/gi,'Bearer [REDACTED]')
    .replace(/qa-test-alice/g,'[TEST_AUTH_REDACTED]')
    .replace(/((?:access_token|id_token|refresh_token|api_key|authorization|cookie|set-cookie|password)["']?\s*[:=]\s*)[^\n,}]+/gi,'$1[REDACTED]')
    .replace(/([?&](?:token|key|code|signature|X-Amz-[^=&#]+)=)[^&#\s"']*/gi,'$1[REDACTED]');
}
export interface Entry { step:number; tool:string; status:'ok'|'error'; durationMs:number; evidence:string; finding:string; proposedPatch:unknown; recheck:unknown }
export class RunReport {
  entries: Entry[] = [];
  modelSteps: {step:number;tools:string[];evidence:string;finding:string}[] = [];
  findings: { id:string; detail:string; evidence:string; status:string }[] = [];
  limitations: string[] = [];
  metrics: Record<string,unknown> = { INP: null, INPReason:'No validated interaction INP measurement; page-load trace is not INP.' };
  proposal: unknown = null;
  outcome = 'running';
  constructor(readonly directory:string,readonly execution:'deterministic-local'|'ToolLoopAgent',readonly mode:'check'|'propose') {}
  async evidence(step:number, tool:string, text:string) {
    await mkdir(this.directory,{recursive:true});
    const name=`${String(step).padStart(2,'0')}-${tool.replace(/[^a-z0-9_-]/gi,'-')}.txt`;
    await writeFile(path.join(this.directory,name),redact(text),'utf8');return name;
  }
  async finish() {
    await mkdir(this.directory,{recursive:true});
    const result={ execution:this.execution,mode:this.mode,outcome:this.outcome,limits:{maxSteps:20,totalTimeoutMs:180000,modelMaxRetries:1,toolAutomaticRetries:0,repeatedErrors:2,noProgress:3},metrics:this.metrics,findings:this.findings,proposal:this.proposal,limitations:this.limitations,modelSteps:this.modelSteps,steps:this.entries };
    await writeFile(path.join(this.directory,'report.json'),redact(JSON.stringify(result,null,2)),'utf8');
    const rows=this.entries.map(e=>`| ${e.step} | ${e.tool} | ${e.status} | [evidence](${e.evidence}) | ${e.finding.replaceAll('|','/')} | ${e.proposedPatch?'yes':'—'} | ${e.recheck?JSON.stringify(e.recheck):'—'} |`).join('\n');
    await writeFile(path.join(this.directory,'report.md'),redact(`# QA run\n\nExecution: **${this.execution}**; mode: **${this.mode}**; outcome: **${this.outcome}**.\n\n${this.limitations.map(l=>'- '+l).join('\n')}\n\n## Findings\n\n${this.findings.map(f=>`- ${f.id}: ${f.detail} (${f.status}); evidence: ${f.evidence}`).join('\n')||'No confirmed findings.'}\n\n## Metrics\n\n${JSON.stringify(this.metrics,null,2)}\n\n## Tool ledger\n\n| Step | Tool | Status | Evidence | Finding | Patch | Recheck |\n| --- | --- | --- | --- | --- | --- | --- |\n${rows}\n`),'utf8');
  }
}
export const fingerprint=(text:string)=>createHash('sha256').update(text).digest('hex');
export async function sanitizeTrace(filename:string) {
  const original=await readFile(filename,'utf8');
  const parsed:unknown=JSON.parse(original);
  const walk=(value:unknown):unknown=>{
    if(typeof value==='string')return redact(value);
    if(Array.isArray(value))return value.map(walk);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,/authorization|cookie|password|token|secret/i.test(key)?'[REDACTED]':walk(item)]));
    return value;
  };
  await writeFile(filename,JSON.stringify(walk(parsed)),'utf8');
}
