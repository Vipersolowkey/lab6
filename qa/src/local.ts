import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { runLocal } from './runner.js';
const mode=process.argv.includes('--propose')?'propose':'check';
const index=process.argv.indexOf('--apply-proposal');
const output=await runLocal('deterministic-local',mode,index>=0?process.argv[index+1]:undefined);
console.log(`QA report: ${output}`);

const report=JSON.parse(await readFile(path.join(output,'report.json'),'utf8')) as {outcome:string};
if(report.outcome==='completed-with-finding')process.exitCode=1;
else if(!['completed','awaiting-human-approval','model-finished'].includes(report.outcome))process.exitCode=2;
