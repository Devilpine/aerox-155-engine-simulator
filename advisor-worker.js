'use strict';
importScripts('physics.js','advisor-model.js');
self.onmessage=e=>{
 const {params,target,mode}=e.data;
 try{
  const q=AeroxAdvisor.createSearch(params,target,mode);
  function work(){const done=AeroxAdvisor.batch(q,15);self.postMessage({type:'progress',done:q.index,total:q.candidates.length});if(done)self.postMessage({type:'result',result:AeroxAdvisor.summarize(q)});else setTimeout(work,0)}
  work();
 }catch(err){self.postMessage({type:'error',message:err.message||'Calculation failed'})}
};
