import path from 'node:path';
import { Connections,textResult,resultJSON,localUrl } from './connections.js';
import { Budget } from './budget.js';
import { RunReport,sanitizeTrace } from './report.js';
export const SOURCE='client/src/features/media/MediaPosts.jsx';
export function smallReplacement(source:string,find:string,replace:string){
  if(!find||find===replace||find.length>2000||replace.length>2000||source.split(find).length!==2)throw new Error('Patch must replace exactly one small, unique source span.');
  if(Math.max(find.split('\n').length,replace.split('\n').length)>20)throw new Error('Patch limited to 20 lines.');
  return source.replace(find,replace);
}
export interface Target {url:string;api:string;fixture:string}
export class Actions {
  pageId:number|undefined;
  constructor(readonly connections:Connections,readonly budget:Budget,readonly report:RunReport,readonly target:Target){}
  async validateTarget(){
    localUrl(this.target.url);localUrl(this.target.api);
    const response=await fetch(this.target.api+'/qa-health',{signal:this.budget.signal});
    const health=await response.json() as {qaIsolated?:boolean};
    if(!response.ok||health.qaIsolated!==true)throw new Error('Refusing non-test target: isolated harness capability missing.');
  }
  async navigate(){await this.validateTarget();return textResult(await this.connections.call('playwright','browser_navigate',{url:this.target.url},this.budget));}
  async snapshot(){return textResult(await this.connections.call('playwright','browser_snapshot',{},this.budget));}
  async screenshot(){return textResult(await this.connections.call('playwright','browser_take_screenshot',{filename:path.join(this.report.directory,'page.png'),fullPage:true,scale:'css'},this.budget));}
  async page(){
    if(this.pageId!==undefined)return this.pageId;
    const pages=textResult(await this.connections.call('devtools','list_pages',{},this.budget));
    const line=pages.split('\n').find(line=>line.includes(this.target.url));
    const id=line?.match(/(?:^|\s)(\d+):/u)?.[1];
    if(!id)throw new Error('Cannot identify the shared QA tab in DevTools.');this.pageId=Number(id);return this.pageId;
  }
  async performance(){
    const pageId=await this.page();
    const filename=path.join(this.report.directory,'trace.json');
    const trace=await this.connections.call('devtools','performance_start_trace',{pageId,reload:true,autoStop:true,ignoreCache:true,filePath:filename},this.budget);
    this.report.metrics.conditions={browser:'isolated headless Chromium',url:this.target.url,cache:'ignoreCache true; Vite dev server',cpuThrottle:'none requested',networkThrottle:'none requested',trace:'trace.json',kind:'single local lab navigation; not field data'};
    try{await sanitizeTrace(filename);}catch{this.report.limitations.push('Trace file unavailable or could not be sanitized; raw trace is not certified for sharing.');}
    const metrics=await this.connections.call('devtools','evaluate_script',{pageId,function:`async () => {
      const entries=[]; const observer=new PerformanceObserver(list=>entries.push(...list.getEntries()));
      observer.observe({type:'largest-contentful-paint',buffered:true});
      await new Promise(resolve=>setTimeout(resolve,100));observer.disconnect();
      return {LCP:entries.length?entries.at(-1).startTime:null,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},userAgent:navigator.userAgent};
    }`,waitForStableDom:false},this.budget);
    const text=textResult(metrics);
    const block=text.match(/```json\s*([\s\S]*?)```/)?.[1]||text.match(/```\s*([\s\S]*?)```/)?.[1];
    if(block){const parsed=JSON.parse(block) as Record<string,unknown>;Object.assign(this.report.metrics,parsed);}
    else this.report.metrics.LCPEvidence=text;
    return textResult(trace);
  }
  async flow(){
    await this.validateTarget();
    const origin=JSON.stringify(this.target.url),fixture=JSON.stringify(this.target.fixture);
    const code=`async (page) => {
      if(new URL(page.url()).origin!==${origin})throw new Error('Target origin mismatch');
      const login=page.getByRole('button',{name:'Đăng nhập Google',exact:true});
      if(await login.count())await login.click();
      const file=page.getByLabel('Ảnh',{exact:true}),caption=page.getByLabel('Chú thích',{exact:true});
      await file.waitFor();
      const labels={file:await file.count()===1,caption:await caption.count()===1,submit:await page.getByRole('button',{name:'Upload và đăng bài',exact:true}).count()===1};
      await file.focus();await page.keyboard.press('Tab');
      const keyboardCaption=await caption.evaluate(el=>el===document.activeElement);
      await page.keyboard.press('Tab');
      const keyboardSubmit=await page.getByRole('button',{name:'Upload và đăng bài',exact:true}).evaluate(el=>el===document.activeElement);
      const focusVisible=await page.evaluate(()=>{const s=getComputedStyle(document.activeElement);return s.outlineStyle!=='none'&&s.outlineWidth!=='0px';});
      await file.setInputFiles(${fixture});await caption.fill('QA isolated upload');
      await page.getByRole('button',{name:'Upload và đăng bài',exact:true}).click();
      await page.getByRole('button',{name:'Đang xử lý…',exact:true}).waitFor();
      const busyExposed=await page.locator('form').getAttribute('aria-busy')==='true';
      await page.waitForFunction(() => (document.querySelector('[role="status"]')?.textContent||'').includes('Đã xác minh và lưu bài đăng.') || (document.querySelector('[role="alert"]')?.textContent||'').trim().length>0,{},{timeout:15000});
      const failure=await page.getByRole('alert').innerText();if(failure.trim())throw new Error(failure);
      const image=page.getByRole('img',{name:'QA isolated upload',exact:true}).first();await image.waitFor();
      await image.evaluate(image=>image.complete?Promise.resolve():new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;}));
      const imageLoaded=await image.evaluate(image=>image.naturalWidth>0);
      const captionVisible=await page.locator('article').filter({hasText:'QA isolated upload'}).count()>0;
      const reset=await caption.inputValue()==='';
      return {login:'test-double',upload:'direct-to-test-storage',postSaved:captionVisible,imageLoaded,labels,keyboardCaption,keyboardSubmit,focusVisible,busyExposed,formReset:reset};
    }`;
    const result=await this.connections.call('playwright','browser_run_code_unsafe',{code},this.budget);
    const parsed=resultJSON(textResult(result));
    const evidence=this.report.entries.at(-1)?.evidence||'';
    if(parsed.busyExposed===false&&!this.report.findings.some(f=>f.id==='busy-state'))this.report.findings.push({id:'busy-state',detail:'Upload form does not expose aria-busy while processing. This is a verified programmatic-state gap, not a full WCAG conformance verdict.',evidence,status:'open'});
    if(parsed.busyExposed===true){const finding=this.report.findings.find(f=>f.id==='busy-state');if(finding)finding.status='recheck-passed';}
    if(this.report.entries.at(-1)){const row=this.report.entries.at(-1)!;row.finding=parsed.busyExposed===false?'busy-state gap observed':'Flow and focused regression checked';row.recheck=parsed;}
    return parsed;
  }
  async diagnostics(){
    const pageId=await this.page();
    const consoleResult=textResult(await this.connections.call('devtools','list_console_messages',{pageId,types:['error','warn','issue'],pageSize:30},this.budget));
    const requests=textResult(await this.connections.call('devtools','list_network_requests',{pageId,pageSize:50,resourceTypes:['fetch','xhr'],includePreservedRequests:true},this.budget));
    const line=requests.split('\n').find(line=>line.includes('/uploads/sign'))||requests.split('\n').find(line=>line.includes('/posts'));
    const id=line?.match(/reqid[=:](\d+)/)?.[1];
    let detail='No request ID could be identified; inspect network evidence.';
    if(id)detail=textResult(await this.connections.call('devtools','get_network_request',{pageId,reqid:Number(id)},this.budget));
    return {console:consoleResult,network:requests,requestDetail:detail,note:'Inspect status/failure, CORS headers and payload size in evidence. Do not infer that zero CORS errors proves a security policy.'};
  }
  async readSource(){return (await this.connections.call('custom','read_source',{path:SOURCE},this.budget)).structuredContent as {path:string;text:string;sha256:string};}
  async propose(find:string,replace:string){
    if(this.report.mode!=='propose')throw new Error('Check-only mode cannot propose patches.');
    const source=await this.readSource();const replacement=smallReplacement(source.text,find,replace);
    const result=await this.connections.call('custom','propose_patch',{path:SOURCE,expectedSha256:source.sha256,replacement},this.budget);
    const raw=result.structuredContent as Record<string,unknown>;
    const summary={proposalId:raw.proposalId,path:raw.path,digest:raw.digest,expiresAt:raw.expiresAt,approvalRequired:true};
    this.report.proposal=summary;const row=this.report.entries.at(-1);if(row)row.proposedPatch=summary;
    return summary;
  }
  async applyApproved(proposalId:string){
    if(this.report.mode!=='propose')throw new Error('Apply requires propose mode and prior separate human approval.');
    const result=await this.connections.call('custom','apply_patch',{proposalId},this.budget);
    this.report.proposal={proposalId,applied:true};return result.structuredContent;
  }
}
