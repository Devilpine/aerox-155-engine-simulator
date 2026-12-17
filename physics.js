(function(global){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rad=x=>x*Math.PI/180;
const REF={c:270,length:846,width:24.1,angle:14,low:2.3,high:.724,helix:45,helixRadius:35,ramp:45};
function beltLength(rp,rs,c){
 const delta=rs-rp;if(Math.abs(delta)>=c||rp<0||rs<0)return Infinity;
 const a=Math.asin(delta/c);return 2*Math.sqrt(c*c-delta*delta)+rp*(Math.PI-2*a)+rs*(Math.PI+2*a)
}
function radiiForRatio(c,length,ratio){
 if(!(c>0&&length>2*c&&ratio>0))return null;
 let lo=0,hi=Math.min(length/(Math.PI*(1+ratio)),Math.abs(ratio-1)>1e-8?c*.9999/Math.abs(ratio-1):1e6);
 if(beltLength(hi,hi*ratio,c)<length)return null;
 for(let i=0;i<32;i++){const m=(lo+hi)*.5;if(beltLength(m,m*ratio,c)>length)hi=m;else lo=m}
 const primary=(lo+hi)*.5;return {primary,secondary:primary*ratio}
}
function radiusOpposite(fixed,c,length){
 let lo=Math.max(0,fixed-c*.9999),hi=fixed+c*.9999;
 if(beltLength(fixed,lo,c)>length||beltLength(fixed,hi,c)<length)return null;
 for(let i=0;i<31;i++){let mid=(lo+hi)*.5;if(beltLength(fixed,mid,c)>length)hi=mid;else lo=mid}return (lo+hi)*.5
}
const lowRef=radiiForRatio(REF.c,REF.length,REF.low),highRef=radiiForRatio(REF.c,REF.length,REF.high);
const pTravelRef=+(2*Math.tan(rad(REF.angle))*(highRef.primary-lowRef.primary)).toFixed(2),sTravelRef=+(2*Math.tan(rad(REF.angle))*(lowRef.secondary-highRef.secondary)).toFixed(2);
const hardwareDefaults={geometryMode:1,gearMode:1,frontAngle:14,rearAngle:14,rampAngle:45,frontTravel:pTravelRef,rearTravel:sTravelRef,frontMax:64,rearMax:72,shim:0,centerDistance:270,beltLength:846,beltWidth:24.1,beltWedge:28,beltSlip:0,helixAngle:45,helixRadius:35,camFeedback:18,gearInput:16,gearFirst:56,gearPinion:13,gearOutput:40,gear:10.769,low:2.3,high:.724};
const hardwareKeys=Object.keys(hardwareDefaults);
const defaults={roller:13,rollerMode:0,rollerB:14,rollerCount:3,clutch:0,center:0,rider:70,grade:0,wind:0,bike:122,radius:.268,eff:.84,cda:.57,crr:.018,air:1.18,limit:9500,vva:6000,engage:2400,stall:5300,shiftStart:5700,shiftEnd:7950,rollerRadius:25,fuelScale:100,...hardwareDefaults};
const springClasses=[0,500,1000,1200,1500,2000];
const uniform={rollerMode:0,rollerB:14,rollerCount:3};
const presets={stock:{...uniform,roller:13,clutch:0,center:0},sport:{...uniform,roller:11.5,clutch:1000,center:500},tour:{...uniform,roller:14,clutch:0,center:0}};
function countA(p){return p.rollerMode?([2,3,4].includes(p.rollerCount)?p.rollerCount:3):6}
function rollerTotal(p){const n=countA(p);return n*p.roller+(6-n)*(p.rollerB??p.roller)}
function rollerAverage(p){return rollerTotal(p)/6}
function rollerLayout(p){
 const n=countA(p),aSlots=n===2?[0,3]:n===3?[0,2,4]:n===4?[1,2,4,5]:[0,1,2,3,4,5];
 return Array.from({length:6},(_,i)=>({group:aSlots.includes(i)?'A':'B',mass:aSlots.includes(i)?p.roller:(p.rollerB??p.roller)}));
}
const curve=[[1000,3],[1600,5.8],[2500,8.1],[3500,10.5],[4500,12.0],[5500,13.0],[6000,13.5],[6500,13.9],[7000,13.84],[7500,13.7],[8000,11.3*1000/(8000*Math.PI/30)],[8500,12.35],[9000,10.65],[9500,8.2],[10500,3]];
function torque(rpm){if(rpm<=curve[0][0])return curve[0][1];for(let i=1;i<curve.length;i++){let [x,y]=curve[i], [p,q]=curve[i-1];if(rpm<=x)return q+(y-q)*(rpm-p)/(x-p)}return 0}
function stockParams(p){return {...p,...hardwareDefaults,...presets.stock}}
function drivetrain(raw=defaults){
 const p={...hardwareDefaults,...raw},c=p.centerDistance,L=p.beltLength,w=p.beltWidth-REF.width,tf=Math.tan(rad(p.frontAngle)),tr=Math.tan(rad(p.rearAngle)),t0=Math.tan(rad(REF.angle)),warnings=[];
 // The fixed sheave gaps are inferred from the published reference reduction endpoints.
 // Width uses a top-width-to-pitch seating proxy; belt section & compound need measurement.
 const pMin=Math.max(19.5,19+((lowRef.primary-19)*2*t0+w-p.shim)/(2*tf)),
 pMax=Math.min(p.frontMax,pMin+(highRef.primary-lowRef.primary)*t0/tf+(p.frontTravel-pTravelRef)/(2*tf)),
 sMin=Math.max(28.5,28+((highRef.secondary-28)*2*t0+w)/(2*tr)),
 sMax=Math.min(p.rearMax,sMin+(lowRef.secondary-highRef.secondary)*t0/tr+(p.rearTravel-sTravelRef)/(2*tr));
 const atRearMax=radiusOpposite(sMax,c,L),atRearMin=radiusOpposite(sMin,c,L);
 const rpLo=atRearMax===null?NaN:Math.max(pMin,atRearMax),rpHi=atRearMin===null?NaN:Math.min(pMax,atRearMin);
 const rsLo=Number.isFinite(rpLo)?radiusOpposite(rpLo,c,L):null,rsHi=Number.isFinite(rpHi)?radiusOpposite(rpHi,c,L):null;
 const geometryValid=Number.isFinite(rpLo)&&Number.isFinite(rpHi)&&rpHi-rpLo>.25&&rsLo!==null&&rsHi!==null&&rsLo/ rpLo>rsHi/rpHi;
 const modeledLo=geometryValid?rsLo/rpLo:REF.low,modeledHi=geometryValid?rsHi/rpHi:REF.high;
 let lo=p.geometryMode?modeledLo:p.low,hi=p.geometryMode?modeledHi:p.high;
 let valid=(p.geometryMode?geometryValid:(lo>hi+.05&&!!radiiForRatio(c,L,lo)&&!!radiiForRatio(c,L,hi)));
 if(!geometryValid)warnings.push('Belt length, width and pulley travel do not provide a feasible shift range. Check dimensions.');
 if(!p.geometryMode&&geometryValid&&(lo>modeledLo+.02||hi<modeledHi-.02))warnings.push('Measured ratio override extends beyond the modeled pulley travel. Use verified ratio measurements.');
 if(p.beltWidth<21.7)warnings.push('Belt width is below the older GDR155 manual service limit (21.7 mm). Replace/inspect per the applicable service manual.');
 if(Math.abs(p.beltWedge/2-p.frontAngle)>1||Math.abs(p.beltWedge/2-p.rearAngle)>1)warnings.push('Belt and sheave wedge angles differ. Actual contact, wear and slip may be worse than estimated.');
 const gear=p.gearMode?(p.gearFirst/p.gearInput)*(p.gearOutput/p.gearPinion):p.gear;
 if(!Number.isFinite(gear)||gear<=0||!Number.isFinite(lo)||!Number.isFinite(hi)||lo<=hi)valid=false;
 if(!valid){lo=REF.low;hi=REF.high}
 const lowR=radiiForRatio(c,L,lo)||lowRef,highR=radiiForRatio(c,L,hi)||highRef,slip=clamp(p.beltSlip/100,0,.1);
 const gearSafe=Number.isFinite(gear)&&gear>0?gear:hardwareDefaults.gear;
 return {valid,geometryValid,lo,hi,modeledLo,modeledHi,gear:gearSafe,slip,c,length:L,lowR,highR,limits:{pMin,pMax,sMin,sMax},warnings,
  rampFactor:Math.tan(rad(REF.ramp))/Math.tan(rad(p.rampAngle)),
  camRatio:REF.helixRadius*Math.tan(rad(REF.helix))/(p.helixRadius*Math.tan(rad(p.helixAngle))),
  camCoefficient:p.camFeedback/100,manual:!p.geometryMode};
}
function speedCeiling(p,d=drivetrain(p)){
 if(!d.valid)return null;return p.limit/(d.gear*d.hi)*(2*Math.PI*p.radius)*60/1000*(1-d.slip)
}
function maxPowerSpeed(p,d=drivetrain(p)){
 if(!d.valid)return null;
 const maxPower=Math.max(...curve.map(([rpm,t])=>t*rpm*Math.PI/30))*p.eff*(1-d.slip),mass=p.bike+p.rider,theta=Math.atan(p.grade/100),rolling=mass*9.81*(p.crr*Math.cos(theta)+Math.sin(theta)),wind=p.wind/3.6;
 function net(v){const air=v+wind;return (rolling+.5*p.air*p.cda*air*Math.abs(air))*v-maxPower}
 let lo=0,hi=100;if(net(hi)<0)return null;for(let i=0;i<40;i++){let mid=(lo+hi)/2;if(net(mid)>0)hi=mid;else lo=mid}return (lo+hi)*.5*3.6
}
// Estimated warm gasoline fuel-flow map, not a measured Aerox ECU map.
const FUEL_DENSITY=745; // g/L
function fuelRate(rpm,engineTorque,throttle,coupling,p=defaults){
 if(rpm<=0)return 0;
 const load=clamp(engineTorque/Math.max(.1,torque(rpm)),0,1),kw=Math.max(0,engineTorque*rpm*Math.PI/30000);
 // Allow for friction/pumping consumption at zero output and a rising high-RPM / WOT penalty.
 // Positive-output coefficient is incremental, not a stand-alone measured BSFC map.
 const base=.17+.11*Math.pow(Math.max(0,rpm-1600)/6400,1.6);
 const gramsPerKwh=260+45*Math.pow(1-load,2)+35*Math.pow((rpm-5500)/3500,2)+22*Math.pow(load,3);
 // Closed-throttle overrun fuel cut is an optional modeled ECU behavior; warm idle resumes below 3000 RPM.
 if(throttle<=.01&&coupling>.98&&rpm>3000)return 0;
 return (base+kw*gramsPerKwh/FUEL_DENSITY)*(p.fuelScale??100)/100;
}
function fuelEconomy(distance,fuelL){return fuelL>1e-9?distance/1000/fuelL:null}
function fuelSample(s){return {fuelL:s.fuelL,fuelFlow:s.fuelFlow,avgEconomy:fuelEconomy(s.distance,s.fuelL)}}
function fresh(p=defaults){const drive=drivetrain(p);return {drive,rpm:0,v:0,ratio:drive.lo,t:0,distance:0,peak:0,accel:0,torque:0,power:0,coupling:0,shift:0,wheel:0,load:0,rollerForce:0,camForce:0,fuelL:0,fuelFlow:0,t60:null,t100:null,t400:null}}
function step(s,p,throttle,brake,dt){
 const d=s.drive||(s.drive=drivetrain(p));if(!d.valid)return s;
 const mass=p.bike+p.rider,radius=p.radius,gear=d.gear,lo=d.lo,hi=d.hi,slip=d.slip;
 const centerFactor=1+p.center/5000; // normalized estimated resistance class, not a physical spring rate
 const rollerFactor=Math.sqrt(centerFactor*13/rollerAverage(p)*d.rampFactor);
 const clutchFactor=1+p.clutch/10000,engage=p.engage*clutchFactor,stall=Math.max(engage+600,p.stall+p.clutch*.65);
 const wheelRpm=s.v/radius*30/Math.PI, locked=wheelRpm*gear*s.ratio/(1-slip),free=1600+(stall-1600)*Math.pow(throttle,.70),wants=Math.max(1600,locked,free),rpmTarget=clamp(wants,1600,p.limit+150);
 const response=1-Math.exp(-dt/(locked>free?.10:.26));s.rpm+=(rpmTarget-s.rpm)*response;
 // Calibrated clamp-force response. The helix is an unwrapped screw inclined
 // above the circumferential plane: ideal axial thrust = T_s / (r_h tan(alpha)).
 // Its measured effective fraction is unknown. Normalize to the reference
 // geometry so default stock shiftStart/shiftEnd remain the calibrated baseline.
 const secondaryTorque=torque(s.rpm)*Math.pow(throttle,.85)*s.ratio*p.eff;
 const refCamForce=secondaryTorque/(REF.helixRadius/1000*Math.tan(rad(REF.helix)));
 const camForce=refCamForce*d.camRatio*d.camCoefficient;
 const refResistance=250*centerFactor+refCamForce*hardwareDefaults.camFeedback/100;
 const camFactor=Math.sqrt(clamp((250*centerFactor+camForce)/Math.max(1,refResistance),.40,2.8));
 const loadFactor=(.78+.22*throttle)*camFactor,start=p.shiftStart*rollerFactor*loadFactor,end=Math.max(start+500,p.shiftEnd*rollerFactor*loadFactor);
 const desired=clamp((s.rpm*s.rpm-start*start)/(end*end-start*start),0,1),target=lo+(hi-lo)*desired;
 s.ratio+=(target-s.ratio)*(1-Math.exp(-dt/.42));s.ratio=clamp(s.ratio,hi,lo);
 const lockedNow=wheelRpm*gear*s.ratio/(1-slip),engaged=clamp((s.rpm-engage)/(stall-engage),0,1),coupling=lockedNow>=engage&&s.rpm>=engage?Math.max(engaged,clamp((lockedNow-engage)/900,0,1)):engaged;
 const cut=clamp((p.limit+150-s.rpm)/500,0,1),engineTorque=torque(s.rpm)*Math.pow(throttle,.85)*cut,coastTorque=throttle<.03&&s.v>1?-1.1*coupling:0;
 // Belt slip reduces driven speed at a given engine speed. With the
 // geometric torque ratio, transmitted power is reduced by (1-slip).
 const wheelTorque=(engineTorque*coupling+coastTorque)*s.ratio*gear*p.eff,driveForce=wheelTorque/radius;
 const airSpeed=s.v+p.wind/3.6,aero=.5*p.air*p.cda*airSpeed*Math.abs(airSpeed),theta=Math.atan(p.grade/100),road=mass*9.81*(p.crr*Math.cos(theta)+Math.sin(theta))+aero,braking=brake*mass*9.81*.65;
 let acceleration=(driveForce-road-braking)/(mass*1.055);if(s.v<=0&&acceleration<0)acceleration=0;
 const old=s.v;s.v=Math.max(0,s.v+acceleration*dt);s.t+=dt;s.distance+=(s.v+old)/2*dt;s.peak=Math.max(s.peak,s.v);
 if(s.t60===null&&s.v*3.6>=60)s.t60=s.t;if(s.t100===null&&s.v*3.6>=100)s.t100=s.t;if(s.t400===null&&s.distance>=400)s.t400=s.t;
 s.fuelFlow=fuelRate(s.rpm,engineTorque,throttle,coupling,p);s.fuelL+=s.fuelFlow*dt/3600;
 Object.assign(s,{accel:acceleration,torque:engineTorque,power:engineTorque*s.rpm*Math.PI/30000,coupling,shift:(lo-s.ratio)/(lo-hi),wheel:wheelTorque,load:road,camForce,rollerForce:rollerTotal(p)/1000*p.rollerRadius/1000*(s.rpm*Math.PI/30)**2});return s
}
function test(p){const s=fresh(p);s.rpm=s.drive.valid?1600:0;const data=[{t:0,speed:0,rpm:s.rpm,ratio:s.ratio,...fuelSample(s)}];if(!s.drive.valid)return {state:s,data};for(let i=1;i<=3000;i++){step(s,p,1,0,.02);if(i%10===0)data.push({t:s.t,speed:s.v*3.6,rpm:s.rpm,ratio:s.ratio,...fuelSample(s)})}return {state:s,data}}
global.AeroxPhysics={defaults,presets,rollerTotal,rollerAverage,rollerLayout,countA,springClasses,fuelRate,fuelEconomy,fuelSample,hardwareDefaults,hardwareKeys,stockParams,clamp,curve,torque,fresh,step,test,drivetrain,beltLength,radiiForRatio,speedCeiling,maxPowerSpeed,REF,lowRef,highRef};
})(typeof window!=='undefined'?window:globalThis);
