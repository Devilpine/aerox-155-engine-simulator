/* Compare CVT settings using the same longitudinal physics as the simulator.
   Simulation only: spring classes and unmeasured drivetrain parameters remain estimates. */
(function(g){
'use strict';
const {defaults,presets,fresh,step,stockParams,drivetrain,springClasses,fuelEconomy,rollerAverage}=g.AeroxPhysics,LIMIT=60,DT=.02;
const ROLLERS=Array.from({length:15},(_,i)=>9+i*.5),SPRINGS=springClasses;
const settings=x=>({roller:x.roller,rollerMode:x.rollerMode??0,rollerB:x.rollerB??14,rollerCount:x.rollerCount??3,clutch:x.clutch,center:x.center});
const key=x=>[x.rollerMode,x.roller,x.rollerMode?x.rollerB:0,x.rollerMode?x.rollerCount:6,x.clutch,x.center].join('/');
const equivalentKey=x=>[rollerAverage(x).toFixed(9),x.clutch,x.center].join('/');
const changeCost=x=>Math.abs(rollerAverage(x)-13)*.27+x.clutch/1000*.35+x.center/1000*.6+(x.rollerMode?.04+Math.abs(x.roller-x.rollerB)*.02:0);
function rollerSets(mode='both'){
 const sets=[];
 if(mode!=='hybrid')for(const roller of ROLLERS)sets.push({roller,rollerMode:0,rollerB:14,rollerCount:3});
 if(mode!=='uniform'){
  // Representative narrow-spread mixed sets; manual controls permit other symmetric pairings.
  for(let i=0;i<ROLLERS.length-1;i++)for(const rollerCount of [2,3,4])sets.push({roller:ROLLERS[i],rollerB:ROLLERS[i+1],rollerMode:1,rollerCount});
  for(let i=0;i<ROLLERS.length-2;i++)sets.push({roller:ROLLERS[i],rollerB:ROLLERS[i+2],rollerMode:1,rollerCount:3});
 }
 return sets
}
function candidateCount(mode='both'){return rollerSets(mode).length*SPRINGS.length**2}
function evaluate(params,target){
 const s=fresh(params);if(!s.drive.valid)throw new Error("Invalid drivetrain geometry");s.rpm=1600;let goalTime=null,goalDistance=null,peakRPM=1600,prevV=0,prevDist=0;
 for(let i=0;i<LIMIT/DT;i++){
  prevV=s.v*3.6;prevDist=s.distance;step(s,params,1,0,DT);const v=s.v*3.6;peakRPM=Math.max(peakRPM,s.rpm);
  if(goalTime===null&&v>=target){const f=v===prevV?1:Math.min(1,Math.max(0,(target-prevV)/(v-prevV)));goalTime=s.t-DT+DT*f;goalDistance=prevDist+(s.distance-prevDist)*f}
 }
 return {...settings(params),peak:s.peak*3.6,targetTime:goalTime,targetDistance:goalDistance,t60:s.t60,t100:s.t100,peakRPM,finalRatio:s.ratio,shift:s.shift,terminalRPM:s.rpm,finalSpeed:s.v*3.6,fuelL:s.fuelL,avgEconomy:fuelEconomy(s.distance,s.fuelL)};
}
function createSearch(input,target,mode='both'){
 const base={...defaults,...input},goal=Math.max(100,Math.min(120,Number(target)||100)),candidates=[];
 if(!drivetrain(base).valid)throw new Error("Invalid drivetrain geometry");
 for(const set of rollerSets(mode))for(const clutch of SPRINGS)for(const center of SPRINGS)candidates.push({...set,clutch,center});
 // Include arbitrary current setup outside the suggested sweep range as a comparison, not an extra recommendation.
 return {base,target:goal,candidates,index:0,results:[],cache:new Map(),mode,stock:evaluate(stockParams(base),goal),current:evaluate(base,goal)};
}
function comparePeak(a,b){return Math.floor(b.peak*10+.5)-Math.floor(a.peak*10+.5)||changeCost(a)-changeCost(b)||(a.targetTime??1e6)-(b.targetTime??1e6)}
function balancedScore(x,target,limiter){
 const nearLimiter=Math.max(0,x.peakRPM-(limiter-400))*.006;
 const marginPenalty=Math.max(0,1.5-(x.peak-target))*.9;
 return (x.targetTime??1e6)+changeCost(x)+nearLimiter+marginPenalty;
}
function summarize(search){
 const {results,target,base,stock,current,mode}=search,passing=results.filter(x=>x.targetTime!==null),bestPeak=results.slice().sort(comparePeak)[0];
 const balanced=passing.slice().sort((a,b)=>balancedScore(a,target,base.limit)-balancedScore(b,target,base.limit));
 const fastest=passing.slice().sort((a,b)=>Math.round(a.targetTime*10)-Math.round(b.targetTime*10)||changeCost(a)-changeCost(b)||b.peak-a.peak);
 const peaks=passing.slice().sort(comparePeak),chosen=[],seen=new Set(),equivalents=new Set();
 function add(title,why,r){if(!r||seen.has(key(r)))return false;seen.add(key(r));equivalents.add(equivalentKey(r));chosen.push({title,why,...r});return true}
 if(passing.length){
  add('Recommended balance','Favors the target time, a small speed margin and fewer changes from the reference setup.',balanced[0]);
  const nextFast=fastest.find(x=>!equivalents.has(equivalentKey(x)));add(seen.has(key(fastest[0]))?'Quick alternative':'Quickest to target','Competitive time to your target; times within 0.1 s are treated as ties.',nextFast);
  add(seen.has(key(peaks[0]))?'High-peak alternative':'Highest modeled peak','A high predicted peak speed; differences below 0.1 km/h are treated as ties.',peaks.find(x=>!equivalents.has(equivalentKey(x))));
  for(let x of balanced){if(chosen.length>=3)break;add('Alternative setup','Another qualifying combination with a competitive balance.',x)}
  const economy=passing.slice().sort((a,b)=>(b.avgEconomy??0)-(a.avgEconomy??0)||changeCost(a)-changeCost(b));
  add('Fuel economy alternative','Highest average km/L among remaining qualifying 60-second full-throttle setups, not an everyday riding-cycle estimate.',economy.find(x=>!equivalents.has(equivalentKey(x))));
  if(mode==='both'&&!chosen.some(x=>x.rollerMode))add('Hybrid roller alternative','Best balanced mixed-roller candidate reaching the target. Equal effective weight gives equal modeled performance.',balanced.find(x=>x.rollerMode));
 }else{
  add('Closest modeled setup','Best predicted peak among the tested setups, but it does not meet your target.',bestPeak);
  add('Alternative near target','Another tested combination close to the best modeled speed.',results.slice().sort(comparePeak).find(x=>!seen.has(key(x))));
 }
 return {target,duration:LIMIT,total:results.length,mode,unique:search.cache.size,qualified:passing.length,stock,current,options:chosen,base:settings(base),conditions:{rider:base.rider,bike:base.bike,grade:base.grade,wind:base.wind},maxPeak:Math.max(...results.map(x=>x.peak))};
}
function batch(search,n=12){const end=Math.min(search.candidates.length,search.index+n);for(;search.index<end;search.index++){
 const candidate=search.candidates[search.index],k=equivalentKey(candidate);let result=search.cache.get(k);
 if(!result){result=evaluate({...search.base,...candidate},search.target);search.cache.set(k,result)}
 search.results.push({...result,...settings(candidate)});
 }return search.index===search.candidates.length}
function run(input,target,mode='both'){const q=createSearch(input,target,mode);while(!batch(q,48)){}return summarize(q)}
g.AeroxAdvisor={createSearch,batch,summarize,run,evaluate,ROLLERS,SPRINGS,rollerSets,candidateCount};
})(typeof window!=='undefined'?window:globalThis);
