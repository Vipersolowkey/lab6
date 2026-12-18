import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { runLocal } from './runner.js';
const output=await runLocal('ToolLoopAgent',process.argv.includes('--propose')?'propose':'check');
console.log(`QA report: ${output}`);

const report=JSON.parse(await readFile(path.join(output,'report.json'),'utf8')) as {outcome:string};
if(report.outcome==='completed-with-finding')process.exitCode=1;
else if(!['completed','awaiting-human-approval','model-finished'].includes(report.outcome))process.exitCode=2;
