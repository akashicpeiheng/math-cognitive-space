import {stepStudy,workRemaining,type Exploration} from '../../../shared/research-run.mjs';

let stored:Exploration|undefined, key='';
self.onmessage=(e:MessageEvent<{key:string;state?:Exploration}>)=>{
  const request=e.data;
  if(request.state){stored=request.state;key=request.key;}
  if(!stored||request.key!==key||!workRemaining(stored)) return;
  try {
    // Send a short batch on long searches. One message is one atomic
    // browser checkpoint. Every underlying trial keeps its own unit cost.
    const begin=stored.history.length;
    const count=begin<16?1:Math.min(24,Math.ceil(begin/10));
    const started=performance.now();
    for(let i=0;i<count&&workRemaining(stored);i++) {
      stored=stepStudy(stored);
      if(performance.now()-started>40)break;
    }
    const {history,...rest}=stored;
    self.postMessage({key,head:rest,trials:history.slice(begin)});
  } catch(e) {
    self.postMessage({key,error:e instanceof Error?e.message:String(e)});
  }
};
