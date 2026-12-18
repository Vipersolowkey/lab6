import { RunReport, fingerprint, redact } from './report.js';
export class Budget {
  readonly controller=new AbortController();
  readonly deadline:number;
  steps=0; reason=''; private timer:NodeJS.Timeout;
  private failures=new Map<string,number>(); private repeats=new Map<string,number>();
  private tail:Promise<unknown>=Promise.resolve();
  constructor(readonly report:RunReport,readonly timeoutMs=180000,readonly maxSteps=20) {
    this.deadline=Date.now()+timeoutMs;
    this.timer=setTimeout(()=>this.stop('total-timeout'),timeoutMs);this.timer.unref();
  }
  get signal(){return this.controller.signal;}
  stop(reason:string){if(!this.reason){this.reason=reason;this.controller.abort(new Error(reason));}}
  close(){clearTimeout(this.timer);}
  async run<T>(tool:string,input:unknown,operation:()=>Promise<T>,summarize:(result:T)=>string=JSON.stringify):Promise<T> {
    const work=async()=>{
      if(this.reason||Date.now()>=this.deadline||this.steps>=this.maxSteps){this.stop(this.reason||(Date.now()>=this.deadline?'total-timeout':'step-limit'));throw new Error(this.reason);}
      const step=++this.steps,start=Date.now();let evidence='';
      let removeAbort=()=>{};
      try {
        const result=await Promise.race([operation(),new Promise<never>((_resolve,reject)=>{
          const fail=()=>reject(new Error(this.reason||'aborted'));
          if(this.signal.aborted)fail();else { this.signal.addEventListener('abort',fail,{once:true});removeAbort=()=>this.signal.removeEventListener('abort',fail); }
        })]);
        const text=redact(summarize(result));evidence=await this.report.evidence(step,tool,text);
        this.report.entries.push({step,tool,status:'ok',durationMs:Date.now()-start,evidence,finding:'',proposedPatch:null,recheck:null});
        const key=fingerprint(JSON.stringify([tool,input,text]));const count=(this.repeats.get(key)||0)+1;this.repeats.set(key,count);
        if(count>=3)this.stop('no-progress');
        return result;
      }catch(error){
        const message=redact(error instanceof Error?error.message:'Tool failed');evidence=await this.report.evidence(step,tool,message);
        this.report.entries.push({step,tool,status:'error',durationMs:Date.now()-start,evidence,finding:message,proposedPatch:null,recheck:null});
        const key=fingerprint(tool+message);const count=(this.failures.get(key)||0)+1;this.failures.set(key,count);
        if(count>=2)this.stop('repeated-error');
        throw error;
      } finally { removeAbort(); }
    };
    const pending=this.tail.then(work);this.tail=pending.catch(()=>{});return pending;
  }
}
