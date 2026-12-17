'use strict';
const {defaults,presets,rollerTotal,rollerAverage,rollerLayout,countA,springClasses,fuelEconomy,hardwareDefaults,hardwareKeys,stockParams,drivetrain,radiiForRatio,speedCeiling,maxPowerSpeed,clamp,curve,torque,fresh,step,test}=AeroxPhysics;
const $=id=>document.getElementById(id);
const sound=new AeroxSound(),viewers={},visualMode={engine:'3d',cvt:'3d'},spin={drive:0,driven:0,bell:0};
let p={...defaults},s=fresh(p),running=false,phase=90,view='sim',last=performance.now(),log=[],lastLog=0,testResult=null,selected='stock';
const Catalog=AeroxCatalog,catalogGroups={pulley:"Pulley",belt:"Belt",torque:"Torque",gear:"Gear"},catalogTuneKeys=["roller","rollerB","rollerCount","rollerMode","center","clutch"];
let catalogSelection={...Catalog.baseSelection},catalogPresetId="oem",catalogDirty=false,catalogReady=false;
let advisorResult=null,advisorWorker=null,advisorToken=0,advisorBusy=false,advisorSignature='',advisorTarget=100,advisorRollerMode='both';
const controlDefs={
 rollerInputs:[['roller','Roller weight (each)',7,17,.5,'g']],
 rollerBInputs:[['rollerB','Roller B weight (each)',7,17,.5,'g']],
 tuning:[['clutch','Clutch spring class',0,2000,500,' RPM'],['center','Center / contra spring class',0,2000,500,' RPM']],
 conditions:[['rider','Rider / cargo mass',45,160,1,'kg'],['grade','Road slope',-12,12,1,'%'],['wind','Headwind (negative = tailwind)',-30,30,1,'km/h']],
 pulleyInputs:[['frontAngle','Front pulley face half-angle',11,17,.25,'°'],['rearAngle','Rear pulley face half-angle',11,17,.25,'°'],['frontTravel','Front sheave axial travel',8,18,.01,'mm'],['rearTravel','Rear sheave axial travel',8,18,.01,'mm'],['frontMax','Front max usable pitch radius',48,75,.5,'mm'],['rearMax','Rear max usable pitch radius',55,82,.5,'mm'],['shim','Front spacing / shim',-1,3,.1,'mm'],['rampAngle','Roller ramp slope',30,60,1,'°'],['low','Measured low ratio (override)',1.4,3.5,.001,':1'],['high','Measured high ratio (override)',.5,1.3,.001,':1']],
 beltInputs:[['beltLength','Effective pitch length',790,900,1,'mm'],['beltWidth','Belt top width',21,26,.1,'mm'],['beltWedge','Included belt wedge angle',24,34,.5,'°'],['centerDistance','Shaft center distance',245,295,1,'mm'],['beltSlip','Estimated belt speed slip',0,8,.5,'%']],
 torqueInputs:[['helixAngle','Helix rise angle',25,65,1,'°'],['helixRadius','Torque-cam effective radius',25,50,1,'mm'],['camFeedback','Effective cam thrust fraction',0,35,1,'%']],
 gearInputs:[['gearInput','Stage 1 driving (teeth)',12,24,1,''],['gearFirst','Stage 1 driven (teeth)',44,68,1,''],['gearPinion','Stage 2 pinion (teeth)',10,20,1,''],['gearOutput','Stage 2 output (teeth)',32,48,1,''],['gear','Measured final ratio (override)',5,20,.001,':1']],
 advanced:[['bike','Wet bike mass',105,150,1,'kg'],['radius','Loaded rear tire radius',.24,.29,.001,'m'],['eff','Drivetrain efficiency',.65,.95,.01,''],['cda','Drag area (CdA)',.35,.85,.01,'m²'],['crr','Rolling resistance coefficient',.009,.035,.001,''],['air','Air density',.9,1.3,.01,'kg/m³'],['limit','RPM limiter (estimated)',8500,11000,100,'RPM'],['vva','VVA switching point (estimated)',5000,7500,100,'RPM'],['engage','Stock clutch engagement RPM',2000,3000,100,'RPM'],['stall','Stock stall RPM',4500,6000,100,'RPM'],['shiftStart','Stock shift start RPM',4500,7000,100,'RPM'],['shiftEnd','Stock shift end RPM',7000,9000,100,'RPM'],['rollerRadius','Effective roller radius',20,35,1,'mm'],['fuelScale','Fuel flow calibration',70,130,1,'%']]
};
const isSpring=k=>k==='clutch'||k==='center';
function formatVal(k,v,u){if(isSpring(k))return v===0?'Stock':v+' RPM class';return Number(v).toLocaleString('en-US',{maximumFractionDigits:3})+(u?' '+u:'')}
for(const [id,defs] of Object.entries(controlDefs)){
 $(id).innerHTML=defs.map(([k,label,min,max,step,unit])=>isSpring(k)?
 '<div class="inputrow spring-select"><label for="'+k+'">'+label+'</label><output id="'+k+'Out" hidden></output><select id="'+k+'">'+springClasses.map(v=>'<option value="'+v+'">'+formatVal(k,v,unit)+'</option>').join('')+'</select></div>':
 '<div class="inputrow"><label for="'+k+'">'+label+'</label><output id="'+k+'Out"></output><input id="'+k+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+p[k]+'"><div class="rangebounds"><span>'+formatVal(k,min,unit)+'</span><span>'+formatVal(k,max,unit)+'</span></div></div>').join('');
 for(const [k,,,,,unit] of defs)$(k).addEventListener(isSpring(k)?'change':'input',()=>{p[k]=+$(k).value;if(hardwareKeys.includes(k)||catalogTuneKeys.includes(k))markCatalogModified();$(k+'Out').textContent=formatVal(k,p[k],unit);if(['roller','rollerB','center','clutch'].includes(k)){selected='custom';updatePreset();if(k==='roller'||k==='rollerB')syncRollerControls()}if(hardwareKeys.includes(k)){hardwareChanged()}else{refresh();invalidateTest()}})
}
function grams(v){return Number(v.toFixed(3)).toString()+' g'}
function rollerSetText(x){return x.rollerMode?countA(x)+' × '+grams(x.roller)+' + '+(6-countA(x))+' × '+grams(x.rollerB):'6 × '+grams(x.roller)}
function syncRollerControls(){
 const hybrid=!!p.rollerMode,n=countA(p),slots=rollerLayout(p);
 $('rollerMode').value=String(p.rollerMode);$('rollerCount').value=String(p.rollerCount);
 $('rollerMixFields').classList.toggle('hidden',!hybrid);document.querySelector('label[for=roller]').textContent=hybrid?'Roller A weight (each)':'Roller weight (each)';
 $('rollerMean').textContent=grams(rollerAverage(p));$('rollerTotal').textContent=grams(rollerTotal(p));$('rollerSetSummary').textContent=rollerSetText(p);
 $('rollerPattern').textContent=n===3?'Alternating 3 + 3':n===2?'Two A positions opposite':n===4?'Two B positions opposite':'Six identical rollers';
 $('rollerDiagram').setAttribute('aria-label','Six roller positions clockwise: '+slots.map(x=>x.group+' '+grams(x.mass)).join(', '));
 $('rollerDiagram').innerHTML='<div class="roller-hub"></div>'+slots.map((x,i)=>{const a=i*Math.PI/3-Math.PI/2;return '<div class="roller-slot group-'+x.group+'" style="--x:'+(50+35*Math.cos(a)).toFixed(2)+'%;--y:'+(50+35*Math.sin(a)).toFixed(2)+'%"><span>'+x.group+'</span><b>'+Number(x.mass.toFixed(2))+'</b></div>'}).join('');
 $('rollerMixNote').textContent=p.roller===p.rollerB?'Both groups have the same mass, so this is equivalent to a uniform set.':'Ideal mass-balanced layout; confirm actual parts and permitted combinations with the variator manufacturer.';
}
function syncControls(){for(const defs of Object.values(controlDefs))for(const [k,,,,,u] of defs){$(k).value=p[k];$(k+'Out').textContent=formatVal(k,p[k],u)}syncRollerControls();updatePreset()}
function updatePreset(){document.querySelectorAll('[data-preset]').forEach(b=>b.classList.toggle('selected',b.dataset.preset===selected));$('setupLabel').textContent=selected.toUpperCase()}
try{const saved=JSON.parse(localStorage.getItem('aerox-lab-settings')||'null');if(saved){for(const defs of Object.values(controlDefs))for(const [k,,min,max] of defs)if(Number.isFinite(saved[k]))p[k]=isSpring(k)?springClasses.reduce((best,v)=>Math.abs(v-saved[k])<Math.abs(best-saved[k])?v:best,0):clamp(saved[k],min,max);for(const k of ['geometryMode','gearMode','rollerMode'])if(saved[k]===0||saved[k]===1)p[k]=saved[k];if([2,3,4].includes(saved.rollerCount))p.rollerCount=saved.rollerCount;if(saved.geometryMode==null&&(Math.abs((saved.low??2.3)-2.3)>.001||Math.abs((saved.high??.724)-.724)>.001))p.geometryMode=0;if(saved.gearMode==null&&Math.abs((saved.gear??10.769)-10.769)>.001)p.gearMode=0;catalogSelection=Catalog.sanitizeSelection(saved._catalog?.selection);catalogPresetId=Catalog.getSetup(saved._catalog?.preset)?saved._catalog.preset:"custom";catalogDirty=saved._catalog?!!saved._catalog.dirty:true;selected='custom';s=fresh(p);$('saved').textContent='Saved setup loaded'}}catch(e){}
syncControls();
for(const k of ['rollerMode','rollerCount'])$(k).onchange=()=>{p[k]=+$(k).value;markCatalogModified();selected='custom';syncRollerControls();updatePreset();invalidateTest();refresh()};
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{selected=b.dataset.preset;Object.assign(p,presets[selected]);markCatalogModified();syncControls();invalidateTest();refresh()});
$('saveSetup').onclick=()=>{try{localStorage.setItem('aerox-lab-settings',JSON.stringify({...p,_catalog:{selection:catalogSelection,preset:catalogPresetId,dirty:catalogDirty}}));$('saved').textContent='Setup saved on this device.'}catch(e){$('saved').textContent='Browser storage unavailable.'}};
$('defaults').onclick=()=>{p={...defaults};catalogSelection={...Catalog.baseSelection};catalogPresetId='oem';catalogDirty=false;selected='stock';syncControls();hardwareChanged()};
const text=(id,value)=>$(id).textContent=value;
function setInput(id,value){$(id).value=value;text(id+'Out',value+'%');syncMobileDrive()}
for(const id of ['throttle','brake'])$(id).oninput=()=>{text(id+'Out',$(id).value+'%');syncMobileDrive()};
function updateRun(){syncMobileDrive();text('start',running?'Ⅱ Pause engine':s.rpm?'▶ Resume engine':'▶ Start engine');text('engineStatus',running?'ENGINE RUNNING':s.rpm?'PAUSED':'ENGINE OFF');$('engineStatus').classList.toggle('running',running);sound.update(s,+$('throttle').value/100,running);refreshFuel();if(sound.enabled)text('soundStatus',running?'Sound enabled · RPM and load synchronized.':s.rpm?'Sound enabled · paused.':'Sound enabled. Start the engine to listen.')}
function start(){if(!s.drive.valid)return false;if(!s.rpm)s.rpm=1600;running=true;updateRun();return true}
$('start').onclick=()=>{if(running){releaseMobileDrive();running=false;updateRun()}else start()};
$('reset').onclick=()=>{releaseMobileDrive();running=false;s=fresh(p);phase=90;Object.assign(spin,{drive:0,driven:0,bell:0});log=[];lastLog=0;setInput('throttle',0);setInput('brake',0);updateRun();refresh()};
$('full').onclick=()=>{if(start()){setInput('throttle',100);setInput('brake',0)}};
$('coast').onclick=()=>{setInput('throttle',0);setInput('brake',0)};
$('step').onclick=()=>{releaseMobileDrive();running=false;phase=(phase+30)%720;spin.drive=(spin.drive+Math.PI/6)%(Math.PI*2);spin.driven=(spin.driven+Math.PI/6/Math.max(.5,s.ratio))%(Math.PI*2);updateRun();refresh()};
document.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>{releaseMobileDrive();running=false;phase=+b.dataset.angle;updateRun();refresh()});
const keysHeld=new Set();document.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea')||view!=='sim')return;if(e.key.toLowerCase()==='w'){keysHeld.add('w');start();setInput('throttle',100);setInput('brake',0);e.preventDefault()}if(e.key.toLowerCase()==='s'){keysHeld.add('s');setInput('brake',100);setInput('throttle',0);e.preventDefault()}});
document.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='w'&&keysHeld.delete('w'))setInput('throttle',0);if(e.key.toLowerCase()==='s'&&keysHeld.delete('s'))setInput('brake',0)});
window.addEventListener('blur',()=>{if(keysHeld.has('w'))setInput('throttle',0);if(keysHeld.has('s'))setInput('brake',0);keysHeld.clear()});
$('clearLog').onclick=()=>{log=[];refresh()};
function openView(next){const changed=view!==next;if(changed){releaseMobileDrive();if(expanded)expand(expanded);}view=next;document.body.dataset.activeView=view;document.querySelectorAll('.view').forEach(el=>el.classList.toggle('hidden',el.id!==view));document.querySelectorAll('.nav').forEach(el=>{const active=el.dataset.view===view;el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')});if(changed&&mobileLayout.matches)window.scrollTo({top:0,behavior:'instant'});refresh();if(view==='dyno')renderTests();if(view==='drive'){syncCatalog();refreshHardware();drawPulleyDiagram()}if(view==='advisor'){syncAdvisorControls();if(!advisorBusy&&!advisorResult)runAdvisor()}}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>openView(b.dataset.view));
/* Phone controls: momentary throttle/brake with captured pointers, keyboard support and cancellation. */
const mobileLayout=matchMedia('(max-width: 800px)'),mobileHeld=new Map();
function syncMobileDrive(){
 const activeThrottle=+$('throttle').value,activeBrake=+$('brake').value;
 const state=running?'Running':s.rpm?'Paused':'Engine off';
 text('mobileDriveState',state);text('mobileStart',running?'Pause':s.rpm?'Resume':'Start');
 $('mobileStart').setAttribute('aria-label',running?'Pause simulator engine':s.rpm?'Resume simulator engine':'Start simulator engine');
 $('mobileGas').classList.toggle('held',activeThrottle>0);$('mobileBrake').classList.toggle('held',activeBrake>0);
}
function applyMobileDrive(){
 const held=[...mobileHeld.values()],braking=held.includes('brake'),accelerating=held.includes('gas');
 if(braking){setInput('throttle',0);setInput('brake',100)}
 else if(accelerating&&start()){setInput('brake',0);setInput('throttle',100)}
 else{setInput('throttle',0);setInput('brake',0)}
}
function releaseMobileDrive(){
 if(!mobileHeld.size)return;mobileHeld.clear();setInput('throttle',0);setInput('brake',0);
}
function bindMobileHold(id,kind){
 const button=$(id),begin=key=>{if(view!=='sim'||button.disabled)return;mobileHeld.set(key,kind);applyMobileDrive();},end=key=>{if(mobileHeld.delete(key))applyMobileDrive()};
 button.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();button.setPointerCapture(e.pointerId);begin('p'+e.pointerId)});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>end('p'+e.pointerId));
 button.addEventListener('contextmenu',e=>e.preventDefault());
 button.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();begin('k'+id)}});
 button.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();end('k'+id)}});
 button.addEventListener('blur',()=>end('k'+id));
}
bindMobileHold('mobileGas','gas');bindMobileHold('mobileBrake','brake');
$('mobileStart').onclick=()=>$('start').click();
window.addEventListener('blur',releaseMobileDrive);
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseMobileDrive()});
mobileLayout.addEventListener('change',releaseMobileDrive);
document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>$(b.dataset.jump).scrollIntoView({block:'start',behavior:'smooth'}));

const specs=[['Reference V-belt width','24.1 mm (older GDR155 manual)'],['Reference gear tooth counts','56/16 × 40/13'],['Model baseline','Gen 2 / All New Aerox 155 VVA'],['Architecture','155 cc · single-cylinder · SOHC · 4 valves'],['Bore × stroke','58.0 × 58.7 mm'],['Compression ratio','11.6 : 1'],['Rated torque','13.9 Nm @ 6,500 RPM'],['Rated power','11.3 kW @ 8,000 RPM'],['Wet mass','122 kg (reference version)'],['Rear tire','140/70-14'],['Final reduction','10.769 : 1 (GDR155 reference)'],['CVT ratio range','2.300 – 0.724 (GDR155 reference)'],['Stock roller','13 g (reported)'],['Clutch','Dry centrifugal shoe']];
$('specs').innerHTML=specs.map(([a,b])=>'<div class="statrow"><span>'+a+'</span><b>'+b+'</b></div>').join('');
const C={orange:'#ff7c34',blue:'#5bb9f5',gray:'#96a3b5',muted:'#8191a5',stroke:'#344353',text:'#e0e8f4'};
function canvas(id){let el=$(id),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return null;let d=Math.min(mobileLayout.matches?1.5:2,window.devicePixelRatio||1);if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){el.width=Math.round(w*d);el.height=Math.round(h*d)}let ctx=el.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);return{ctx,w,h}}
function line(c,a,b,color,width=1){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke()}
function circle(c,x,y,r,fill,stroke,width=1){c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function rect(c,x,y,w,h,r,fill,stroke){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke()}}
function label(c,str,x,y,color=C.muted,size=11,align='center'){c.font='600 '+size+'px Segoe UI, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(str,x,y)}
function gauge(id,value,max,interval,kind){let z=canvas(id);if(!z)return;let {ctx:c,w,h}=z;let cx=w/2,compact=w<190,cy=h*.66,r=Math.min(w*(compact?.42:.39),h*.58),a0=Math.PI*.83,a1=Math.PI*2.17;function pt(a,r){return[cx+Math.cos(a)*r,cy+Math.sin(a)*r]}function arc(a,b,rad,col,width){c.beginPath();c.arc(cx,cy,rad,a,b);c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.stroke()}
const arcWidth=compact?7:10;arc(a0,a1,r,'#2b3543',arcWidth);if(kind==='rpm')arc(a0+(a1-a0)*.85,a1,r,'#9c3e37',arcWidth);if(value>0)arc(a0,a0+(a1-a0)*clamp(value/max,0,1),r,kind==='rpm'?C.orange:C.blue,arcWidth);
let ticks=max/interval;for(let i=0;i<=ticks;i++){let a=a0+(a1-a0)*i/ticks;line(c,pt(a,r-(compact?10:16)),pt(a,r-(compact?15:22)),C.gray,1.5);if(!compact||i%2===0||i===ticks){let [x,y]=pt(a,r-(compact?23:34));label(c,kind==='rpm'?String(i*interval/1000)+'k':String(i*interval),x,y,C.muted,compact?9:10)}}
let a=a0+(a1-a0)*clamp(value/max,0,1);let [x,y]=pt(a,r-10);circle(c,x,y,3.6,'#fff')}
const strokes=[['Intake','Fresh charge enters as the piston moves down.'],['Compression','The piston rises and compresses the trapped charge.'],['Power','Ignition near TDC starts the expansion stroke.'],['Exhaust','The rising piston expels the burned gases.']];
function eventLift(deg,start,duration){let x=(deg-start+720)%720;return x<=duration?Math.sin(Math.PI*x/duration)**1.45:0}
function engine(){const z=canvas('engine');if(!z)return;const{ctx:c,w,h}=z;const zoom=Math.min(w/300,h/370),ox=(w-300*zoom)/2,oy=(h-370*zoom)/2;c.save();c.translate(ox,oy);c.scale(zoom,zoom);
const a=phase*Math.PI/180,r=35,L=109,dy=r*(1-Math.cos(a))+L-Math.sqrt(L*L-r*r*Math.sin(a)**2),py=111+dy,cy=py+17,crankY=272,crankX=150+r*Math.sin(a),pinY=crankY-r*Math.cos(a);
const index=Math.floor(phase/180),high=s.rpm>=p.vva,intake=eventLift(phase,high?704:710,high?244:225),exhaust=eventLift(phase,510,220),inlift=intake*(high?14:10),exlift=exhaust*11;
const mg=c.createLinearGradient(95,0,205,0);mg.addColorStop(0,'#4c5a6b');mg.addColorStop(.28,'#b1c0ce');mg.addColorStop(.5,'#5c6b79');mg.addColorStop(.75,'#a3b3c2');mg.addColorStop(1,'#34404e');
rect(c,68,76,164,146,11,'#273746','#6a7b8e');for(let i=0;i<8;i++){rect(c,62,83+i*16,176,5,2,'#506071','#697b8b')}
rect(c,90,68,120,145,6,'#09111b','#8190a1');rect(c,95,77,110,6,1,'#718395');rect(c,92,84,5,123,0,'#8394a3');rect(c,203,84,5,123,0,'#8394a3');
const gas=['#377ab0','#35779b','#dc672c','#697582'][index];let grad=c.createLinearGradient(0,78,0,py);grad.addColorStop(0,gas+(index===2?'dd':'99'));grad.addColorStop(1,gas+'19');rect(c,97,80,106,Math.max(2,py-80),3,grad);
rect(c,74,40,152,42,8,mg,'#a6b5c4');rect(c,80,36,140,8,3,'#344252','#718293');
// Inlet / exhaust port paths
function pipe(x,side,clr,active){c.beginPath();c.moveTo(x,70);c.lineTo(x+side*27,70);c.lineTo(x+side*47,51);c.lineTo(x+side*67,51);c.lineWidth=18;c.strokeStyle='#4c5b6b';c.lineJoin='round';c.stroke();c.lineWidth=11;c.strokeStyle=active?clr:'#142130';c.stroke()}
pipe(104,-1,C.blue,intake>.05);pipe(196,1,'#7e8794',exhaust>.05);
label(c,'INTAKE',40,34,C.blue,11);label(c,'EXHAUST',260,34,C.gray,11);
function cam(x,angle){c.save();c.translate(x,25);c.rotate(angle);c.beginPath();c.ellipse(0,0,13,8,0,0,Math.PI*2);c.fillStyle='#74899a';c.fill();circle(c,0,0,4,'#1f2b38');c.restore()}
cam(115,a/2);cam(185,a/2+Math.PI*.8);line(c,[128,25],[172,25],'#8190a0',5);
function valve(x,dis,color){for(let i=0;i<2;i++){let xx=x+(i-.5)*11;line(c,[xx,45+dis],[xx,79+dis],'#a8b8c7',4);for(let j=0;j<5;j++)line(c,[xx-5,49+j*(18-dis*.45)/5],[xx+5,51+j*(18-dis*.45)/5],'#d0d9e2',1.5);rect(c,xx-7,77+dis,14,4,2,dis>.6?color:'#9ba8b6','#ced8df')}}
valve(115,inlift,C.blue);valve(185,exlift,'#b9c3d0');
rect(c,146,43,8,27,2,'#e8e5d7','#8697a5');line(c,[150,69],[150,81],'#b8c8d7',2);
if(index===2&&phase<410){let rr=8+(phase-360)*.5;let flame=c.createRadialGradient(150,86,2,150,86,rr);flame.addColorStop(0,'#fffbd1');flame.addColorStop(.35,'#ffb647');flame.addColorStop(1,'#ff612000');circle(c,150,86,rr,flame)}
if((index===0||index===3)&&py>91){for(let i=0;i<6;i++){const x=110+(i%3)*37,y=88+((i*17+phase*.3)%(Math.max(4,py-92)));circle(c,x,y,2,index===0?'#83cfffaa':'#b7c1cb88')}}
rect(c,98,py,104,34,4,mg,'#c4d4e2');for(let j=0;j<3;j++)rect(c,97,py+5+j*7,106,3,1,'#263342','#516275');circle(c,150,cy,8,'#344658','#96a9ba',2);
rect(c,67,208,166,120,50,'#283643','#6c7e90');rect(c,84,216,132,108,44,'#101923','#4a5c6d');
circle(c,150,crankY,47,'#364759','#93a7bb',2);circle(c,150,crankY,38,'#23303b','#586d82',1);line(c,[150,crankY],[crankX,pinY],'#91a5b7',15);line(c,[150,cy],[crankX,pinY],'#899cad',13);line(c,[150,cy],[crankX,pinY],'#c6d4df',3);circle(c,150,cy,6,'#263442','#b1c3d0',2);circle(c,crankX,pinY,7,'#263442','#bdc9d4',2);circle(c,150,crankY,6,'#73889b','#bcd1e3',2);
label(c,'58.0 × 58.7 mm',150,344,C.muted,12);label(c,'CRANKSHAFT',150,360,C.gray,10);c.restore();
}
function strokeStatus(){const index=Math.floor(phase/180),high=s.rpm>=p.vva,intake=eventLift(phase,high?704:710,high?244:225),exhaust=eventLift(phase,510,220);text('strokeName',strokes[index][0]);text('strokeDesc',strokes[index][1]);text('intakeVal',intake>.05?'OPEN':'CLOSED');text('exhaustVal',exhaust>.05?'OPEN':'CLOSED');$('intakeVal').style.color=intake>.05?C.blue:C.gray;$('exhaustVal').style.color=exhaust>.05?C.orange:C.gray;text('angleVal',Math.floor(phase)+'° / 720°');text('camVal',high?'HIGH LIFT':'LOW LIFT');document.querySelectorAll('[data-angle]').forEach((b,i)=>b.classList.toggle('active',i===index))}
function liveRadii(){return radiiForRatio(s.drive.c,s.drive.length,s.ratio)||s.drive.lowR}
function cvt(){let z=canvas('cvt');if(!z)return;let{ctx:c,w,h}=z;let zoom=Math.min(w/260,h/158);c.save();c.translate((w-260*zoom)/2,(h-158*zoom)/2);c.scale(zoom,zoom);const x1=65,x2=195,y=76,sep=x2-x1,q=clamp(s.shift,0,1),rr=liveRadii(),r1=rr.primary*.83,r2=rr.secondary*.83;const tangent=Math.asin(clamp((r2-r1)/sep,-.9,.9));const start=-Math.PI/2-tangent,end=Math.PI/2+tangent;
const pt=(x,r,a)=>[x+Math.cos(a)*r,y+Math.sin(a)*r];const A=pt(x1,r1,start),B=pt(x2,r2,start),D=pt(x1,r1,end),E=pt(x2,r2,end);c.beginPath();c.moveTo(...A);c.lineTo(...B);c.arc(x2,y,r2,start,end,false);c.lineTo(...D);c.arc(x1,y,r1,end,start+2*Math.PI,false);c.closePath();c.strokeStyle='#080b10';c.lineWidth=11;c.stroke();c.strokeStyle='#718092';c.lineWidth=6;c.stroke();
const rollerGroups=rollerLayout(p);function pulley(x,r,color,ang){circle(c,x,y,r,'#233242',color,2);circle(c,x,y,r*.79,'#14202d','#60728a');for(let i=0;i<6;i++){let a=ang+i*Math.PI/3;line(c,[x+Math.cos(a)*r*.25,y+Math.sin(a)*r*.25],[x+Math.cos(a)*r*.68,y+Math.sin(a)*r*.68],color,4);circle(c,x+Math.cos(a)*r*.66,y+Math.sin(a)*r*.66,3,x===x1&&p.rollerMode?(rollerGroups[i].group==='A'?'#e4ae49':'#5bb9f5'):'#a3b1bd')}circle(c,x,y,9,'#718497','#b8d0dd',2);circle(c,x,y,3,'#0b1119')}
pulley(x1,r1,C.orange,phase*Math.PI/180);pulley(x2,r2,C.blue,phase*Math.PI/180/s.ratio);label(c,'VARIATOR',65,144,C.orange,10);label(c,'CLUTCH',195,144,C.blue,10);c.restore()}
function plot(id,series,opts={}){let z=canvas(id);if(!z)return;const{ctx:c,w,h}=z;const l=43,r=16,t=16,b=30,pw=w-l-r,ph=h-t-b;const xMin=opts.xMin??0,xMax=opts.xMax??60,yMax=opts.yMax??120,yTicks=opts.yTicks??4,xTicks=opts.xTicks??6;const X=x=>l+(x-xMin)/(xMax-xMin)*pw,Y=y=>t+ph-y/yMax*ph;
for(let i=0;i<=yTicks;i++){let val=yMax*i/yTicks,y=Y(val);line(c,[l,y],[w-r,y],'#2b3543');label(c,Number(val.toFixed(1)).toString(),l-8,y,C.muted,10,'right')}
for(let i=0;i<=xTicks;i++){let val=xMin+(xMax-xMin)*i/xTicks,x=X(val);line(c,[x,t],[x,h-b],'#222d38');label(c,opts.xFmt?opts.xFmt(val):Math.round(val)+'s',x,h-b+17,C.muted,10)}
c.save();c.beginPath();c.rect(l,t,pw,ph);c.clip();for(const ser of series){if(ser.data.length<2)continue;c.beginPath();ser.data.forEach((v,i)=>{let x=X(v[0]),y=Y(v[1]);if(i===0)c.moveTo(x,y);else c.lineTo(x,y)});c.lineWidth=ser.width||2.4;c.strokeStyle=ser.color;c.lineJoin='round';c.stroke()}c.restore();
if(!series.some(x=>x.data.length>1))label(c,opts.empty||'Start engine to record telemetry',l+pw/2,t+ph/2,C.muted,12)
}
const economyFmt=v=>v===null||!Number.isFinite(v)?'—':v.toFixed(1)+' km/L';
const fuelFmt=v=>(v*1000).toFixed(1)+' mL';
function refreshFuel(){
 const flow=s.fuelFlow||0,speed=s.v*3.6,avg=fuelEconomy(s.distance,s.fuelL);
 text('fuelFlow',running?flow.toFixed(2)+' L/h':s.rpm?'—':'0.00 L/h');
 text('instantFuel',!running||speed<.5?'—':flow<=1e-9?'Fuel cut':economyFmt(speed/flow));
 text('avgFuel',economyFmt(avg));text('fuelUsed',fuelFmt(s.fuelL));
 text('fuelStatus',running?(speed<.5?'Stationary · fuel use counts toward trip average':flow<=1e-9?'Estimated deceleration fuel cut':'Live estimate · based on engine RPM and load'):s.rpm?'Paused · trip totals retained':'Start engine to record trip fuel use');
}
function refresh(){
 refreshFuel();
sound.update(s,+$('throttle').value/100,running);text('fireFrequency',(s.rpm/120).toFixed(1)+' Hz');
const rpm=Math.round(s.rpm),speed=s.v*3.6;
text('rpmValue',rpm.toLocaleString('en-US'));text('speedValue',Math.round(speed));text('mobileRPM',rpm.toLocaleString('en-US'));text('mobileSpeed',Math.round(speed));
$('torqueVal').innerHTML=s.torque.toFixed(1)+' <i>Nm</i>';$('powerVal').innerHTML=s.power.toFixed(1)+' <i>kW</i>';text('ratioVal',s.ratio.toFixed(3));text('vvaVal',rpm>=p.vva?'HIGH':'LOW');$('vvaVal').className=rpm>=p.vva?'activevva':'dim';
text('clutchStatus',s.coupling>.98?'LOCKED':s.coupling>.01?'SLIPPING':'OPEN');text('forceVal',Math.round(s.rollerForce)+' N');text('liveRollerMass',grams(rollerAverage(p))+' avg.');text('couplingVal',Math.round(s.coupling*100)+'%');text('shiftVal',Math.round(s.shift*100)+'%');$('shiftBar').style.width=clamp(s.shift*100,0,100)+'%';const rr=liveRadii();text('liveRadii',rr.primary.toFixed(1)+' / '+rr.secondary.toFixed(1)+' mm');text('liveCamForce',Math.round(s.camForce||0)+' N');text('liveFinalGear',s.drive.gear.toFixed(3));text('wheelVal',s.wheel.toFixed(1)+' Nm');text('loadVal',Math.round(s.load)+' N');text('timeVal',s.t.toFixed(1)+' s');text('distVal',Math.round(s.distance).toLocaleString('en-US')+' m');text('accelVal',s.accel.toFixed(2)+' m/s²');text('peakVal',(s.peak*3.6).toFixed(1)+' km/h');
if(view==='sim'){gauge('rpmGauge',rpm,12000,2000,'rpm');gauge('speedGauge',speed,160,20,'speed');strokeStatus();renderVisuals();const xMax=Math.max(30,Math.ceil(s.t/10)*10),xMin=Math.max(0,xMax-60);plot('logger',[{color:C.orange,data:log.map(x=>[x.t,x.speed])},{color:C.blue,data:log.map(x=>[x.t,x.rpm/100])}],{xMin,xMax,yMax:Math.max(120,Math.ceil(s.peak*3.6/20)*20)})}
}
function invalidateTest(){syncCatalog();clearCatalogComparison();invalidateAdvisor();refreshHardware(true);testResult=null;$('exportCSV').disabled=true;$('testSummary').innerHTML='<p class="muted" style="grid-column:1/-1">Run a test to see estimated acceleration, top speed, fuel consumption and average economy.</p>';if(view==='dyno')renderTests()}
function renderTests(){
if(view!=='dyno')return;text('testRollerSet','Current rollers: '+rollerSetText(p)+' · '+grams(rollerAverage(p))+' effective');const power=curve.map(([x,y])=>[x,torque(x)*x*Math.PI/30000]);
plot('powerChart',[{color:C.blue,data:curve},{color:C.orange,data:power}],{xMin:1000,xMax:11000,yMax:16,yTicks:4,xTicks:5,xFmt:x=>Math.round(x/1000)+'k'});
const stock=testResult?.stock,current=testResult?.current;const toData=x=>x?.data.map(v=>[v.t,v.speed])||[];
plot('testChart',[{color:C.gray,data:toData(stock)},{color:C.orange,data:toData(current)}],{xMax:60,yMax:Math.max(120,Math.ceil(Math.max(stock?.state.peak||0,current?.state.peak||0)*3.6/20)*20),empty:'Run a test to compare setups'});
}
const timeFmt=n=>n==null?'Not reached':n.toFixed(2)+' s';
$('runTest').onclick=()=>{if(!s.drive.valid)return;const stock=test(stockParams(p)),current=test({...p});testResult={stock,current};
 const rows=[['0–60 km/h',x=>timeFmt(x.t60)],['0–100 km/h',x=>timeFmt(x.t100)],['400 m',x=>timeFmt(x.t400)],['Peak speed',x=>(x.peak*3.6).toFixed(1)+' km/h'],['Fuel used (60 s)',x=>fuelFmt(x.fuelL)],['Average fuel economy',x=>economyFmt(fuelEconomy(x.distance,x.fuelL))]];
 $('testSummary').innerHTML=rows.map(([name,fmt])=>'<div><small>'+name+'</small><b>'+fmt(current.state)+'</b><span>Stock: '+fmt(stock.state)+'</span></div>').join('');$('exportCSV').disabled=false;renderTests()
};
$('exportCSV').onclick=()=>{if(!testResult)return;let {stock,current}=testResult;let csv='Time (s),Stock speed (km/h),Tuned speed (km/h),Stock RPM,Tuned RPM,Stock CVT ratio,Tuned CVT ratio,Stock fuel flow (L/h),Tuned fuel flow (L/h),Stock fuel used (mL),Tuned fuel used (mL),Stock average fuel economy (km/L),Tuned average fuel economy (km/L)\n'+stock.data.map((a,i)=>{let b=current.data[i];return [a.t.toFixed(2),a.speed.toFixed(2),b.speed.toFixed(2),Math.round(a.rpm),Math.round(b.rpm),a.ratio.toFixed(3),b.ratio.toFixed(3),a.fuelFlow.toFixed(3),b.fuelFlow.toFixed(3),(a.fuelL*1000).toFixed(3),(b.fuelL*1000).toFixed(3),a.avgEconomy?.toFixed(2)??'',b.avgEconomy?.toFixed(2)??''].join(',')}).join('\n');let url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='aerox-cvt-comparison.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
function renderVisuals(){for(const kind of ['engine','cvt']){if(visualMode[kind]==='3d'&&viewers[kind]){viewers[kind].render(s,p,phase,spin)}else if(kind==='engine')engine();else cvt()}}
function setVisualMode(kind,mode){
 if(mode==='3d'&&!viewers[kind])mode='2d';visualMode[kind]=mode;
 $(kind).classList.toggle('hidden',mode==='3d');$(kind+'3d').classList.toggle('hidden',mode!=='3d');$(kind+'OrbitHint').classList.toggle('hidden',mode!=='3d');if(kind==='engine')$('engine3dTag').classList.toggle('hidden',mode!=='3d');
 for(const b of document.querySelectorAll('[data-for="'+kind+'"]')){b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode))}
 if(kind==='cvt')$('cvtLegend').innerHTML=mode==='3d'?'<div><i class="gold"></i> Rollers</div><div><i class="blue"></i> Contra spring</div><div><i class="orange"></i> Shoes</div>':'<div><i class="orange"></i> Drive pulley</div><div><i class="blue"></i> Driven pulley</div>';
 $(kind+'Camera').disabled=mode!=='3d';$(kind==='engine'?'engineHousing':'cvtExplode').disabled=mode!=='3d';
}
for(const kind of ['engine','cvt']){
 try{viewers[kind]=new Aerox3D.Renderer($(kind+'3d'),kind,()=>{if(view==='sim')renderVisuals()});$(kind+'3d').addEventListener('webglcontextlost',ev=>{ev.preventDefault();viewers[kind]=null;const btn=document.querySelector('[data-for="'+kind+'"][data-mode="3d"]');btn.disabled=true;btn.title='3D graphics context lost. Reload to retry.';setVisualMode(kind,'2d');refresh()});}
 catch(err){console.warn('3D '+kind+' unavailable:',err.message);viewers[kind]=null;const btn=document.querySelector('[data-for="'+kind+'"][data-mode="3d"]');btn.disabled=true;btn.title='WebGL unavailable; the 2D model is still usable.';setVisualMode(kind,'2d')}
 document.querySelectorAll('[data-for="'+kind+'"]').forEach(b=>b.addEventListener('click',()=>{setVisualMode(kind,b.dataset.mode);refresh()}));
 $(kind+'Camera').onclick=()=>viewers[kind]?.reset();
}
$('engineHousing').onclick=()=>{const v=viewers.engine;if(!v)return;v.housing=!v.housing;$('engineHousing').setAttribute('aria-pressed',String(v.housing));$('engineHousing').textContent=v.housing?'Cutaway':'Internals';refresh()};
$('cvtExplode').onclick=()=>{const v=viewers.cvt;if(!v)return;v.explode=!v.explode;$('cvtExplode').setAttribute('aria-pressed',String(v.explode));$('cvtExplode').textContent=v.explode?'Assemble':'Explode';refresh()};
let expanded=null;
function expand(kind){const panel=document.querySelector(kind==='engine'?'.enginepanel':'.drivepanel'),button=$(kind+'Expand'),open=expanded!==kind;
 if(expanded){const old=document.querySelector(expanded==='engine'?'.enginepanel':'.drivepanel');old.classList.remove('expanded');$(expanded+'Expand').setAttribute('aria-expanded','false');$(expanded+'Expand').textContent='Expand';old.removeAttribute('role');old.removeAttribute('aria-modal');}
 expanded=open?kind:null;document.body.classList.toggle('viewer-open',Boolean(expanded));if(expanded){panel.classList.add('expanded');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',kind==='engine'?'Expanded engine viewer':'Expanded CVT viewer');button.setAttribute('aria-expanded','true');button.textContent='Close';}button.focus({preventScroll:true});requestAnimationFrame(refresh);
}
for(const kind of ['engine','cvt'])$(kind+'Expand').onclick=()=>expand(kind);
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&expanded)expand(expanded);if(ev.key==='Tab'&&expanded){let panel=document.querySelector(expanded==='engine'?'.enginepanel':'.drivepanel');let nodes=[...panel.querySelectorAll('button:not(:disabled),select,input,canvas.scene3d:not(.hidden)')].filter(x=>x.offsetParent);let first=nodes[0],last=nodes.at(-1);if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last?.focus()}else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first?.focus()}}});
let soundBusy=false;
function updateSoundButtons(message){const on=sound.enabled;text('soundToggle',on?'🔊 Sound on':'🔇 Sound off');text('soundToggle2',on?'Mute':'Enable');for(const id of ['soundToggle','soundToggle2'])$(id).setAttribute('aria-pressed',String(on));if(message)text('soundStatus',message)}
async function toggleSound(){
 if(soundBusy)return;if(sound.enabled){sound.disable();updateSoundButtons('Sound muted. Enable to hear the synthesized engine.');return}
 soundBusy=true;try{await sound.enable();updateSoundButtons(running?'Sound enabled · RPM and load synchronized.':'Sound enabled. Start the engine to listen.');sound.update(s,+$('throttle').value/100,running)}catch(e){updateSoundButtons(e.message||'Audio unavailable in this browser.')}finally{soundBusy=false}
}
$('soundToggle').onclick=toggleSound;$('soundToggle2').onclick=toggleSound;
$('soundVolume').oninput=()=>{let v=+$('soundVolume').value;sound.setVolume(v/100);text('soundVolumeOut',v+'%');sound.update(s,+$('throttle').value/100,running)};
/* Rider weight based tuning advisor, using the same dynamics as live and dyno runs. */
function advisorKey(){return JSON.stringify([p,advisorTarget,advisorRollerMode])}
function syncAdvisorControls(){
 for(const [id,k,unit] of [['advisorWeight','rider',' kg'],['advisorGrade','grade','%'],['advisorWind','wind',' km/h']]){$(id).value=p[k];text(id+'Out',p[k]+unit)}
 $('advisorTarget').value=String(advisorTarget);$('advisorRollerMode').value=advisorRollerMode;text('advisorCount',AeroxAdvisor.candidateCount(advisorRollerMode).toLocaleString('en-US'));text('advisorMass',(p.bike+p.rider).toFixed(0)+' kg');text('advisorHardware',s.drive.valid?'CVT range '+s.drive.lo.toFixed(3)+'–'+s.drive.hi.toFixed(3)+' · Final drive '+s.drive.gear.toFixed(3)+' · '+p.beltWidth.toFixed(1)+' mm belt':'Invalid hardware geometry · adjust the Drivetrain settings before searching.');$('advisorHardware').classList.toggle('invalid',!s.drive.valid);
 $('advisorGoal').querySelector('strong').textContent=advisorTarget;
 document.querySelectorAll('[data-weight]').forEach(b=>b.classList.toggle('selected',+b.dataset.weight===p.rider));
}
function advisorSettings(k,v){p[k]=v;syncControls();syncAdvisorControls();invalidateTest();refresh()}
for(const [id,k] of [['advisorWeight','rider'],['advisorGrade','grade'],['advisorWind','wind']])$(id).oninput=()=>advisorSettings(k,+$(id).value);
document.querySelectorAll('[data-weight]').forEach(b=>b.onclick=()=>advisorSettings('rider',+b.dataset.weight));
$('advisorTarget').onchange=()=>{advisorTarget=+$( 'advisorTarget').value;syncAdvisorControls();invalidateAdvisor()};
$('advisorRollerMode').onchange=()=>{advisorRollerMode=$('advisorRollerMode').value;syncAdvisorControls();invalidateAdvisor()};
$('openAdvisor').onclick=()=>openView('advisor');
function updateAdvisorBusy(busy){
 advisorBusy=busy;$('runAdvisor').disabled=busy||!s.drive.valid;$('runAdvisor').textContent=busy?'Testing combinations…':'Find recommended setup';
 $('cancelAdvisor').classList.toggle('hidden',!busy);$('advisorProgress').classList.toggle('hidden',!busy);
}
function resetAdvisorDisplay(message){
 $('advisorOverview').innerHTML='<div class="ad-metric"><span>Stock setup peak</span><strong>—</strong></div><div class="ad-metric"><span>Current setup peak</span><strong>—</strong></div><div class="ad-metric"><span>Qualifying setups</span><strong>—</strong></div>';
 $('advisorResult').innerHTML='<div class="panel advisor-empty"><h3>Ready to compare</h3><p class="muted">Adjust rider weight, road conditions and target speed, then run the advisor to see candidate setups.</p></div>';
 if(message)text('advisorStatus',message)
}
function stopAdvisor(message){
 advisorToken++;if(advisorWorker){advisorWorker.terminate();advisorWorker=null}updateAdvisorBusy(false);if(message)text('advisorStatus',message)
}
function invalidateAdvisor(){
 if(!advisorSignature||advisorSignature===advisorKey())return;
 stopAdvisor();advisorSignature='';advisorResult=null;resetAdvisorDisplay('Settings changed. Run the advisor again for updated results.');
}
function advisorProgress(done,total){$('advisorProgressBar').style.width=Math.round(done/total*100)+'%';text('advisorStatus','Testing '+done+' / '+total+' combinations…')}
function finishAdvisor(result,token){
 if(token!==advisorToken)return;if(advisorWorker){advisorWorker.terminate();advisorWorker=null}advisorResult=result;updateAdvisorBusy(false);renderAdvisor(result);text('advisorStatus','Tested '+result.total+' combinations · '+result.unique+' distinct mass/spring calculations. Equivalent total weights share the same idealized result.');
}
function fallbackAdvisor(params,goal,token){
 try{const q=AeroxAdvisor.createSearch(params,goal,advisorRollerMode);function work(){if(token!==advisorToken)return;try{let done=AeroxAdvisor.batch(q,8);advisorProgress(q.index,q.candidates.length);if(done)finishAdvisor(AeroxAdvisor.summarize(q),token);else setTimeout(work,0)}catch(e){stopAdvisor('Calculation failed. Please retry.')}}setTimeout(work,0)}catch(e){stopAdvisor('Calculation failed. Please retry.')}
}
function runAdvisor(){
 if(!s.drive.valid){stopAdvisor();resetAdvisorDisplay('Invalid CVT geometry. Adjust the Drivetrain settings before running a recommendation.');return;}
 stopAdvisor();advisorResult=null;advisorSignature=advisorKey();const token=++advisorToken,params={...p},goal=advisorTarget;
 resetAdvisorDisplay('Calculating candidate setups…');$('advisorResult').innerHTML='<div class="panel advisor-empty"><h3>Testing virtual CVT setups</h3><p class="muted">Each candidate is driven at full throttle for 60 seconds using your selected weight and riding conditions.</p></div>';updateAdvisorBusy(true);advisorProgress(0,AeroxAdvisor.candidateCount(advisorRollerMode));
 try{
  advisorWorker=new Worker('advisor-worker.js');advisorWorker.onmessage=e=>{if(token!==advisorToken)return;const data=e.data;if(data.type==='progress')advisorProgress(data.done,data.total);else if(data.type==='result')finishAdvisor(data.result,token);else if(data.type==='error'){advisorWorker?.terminate();advisorWorker=null;fallbackAdvisor(params,goal,token)}};
  advisorWorker.onerror=()=>{if(token!==advisorToken)return;advisorWorker?.terminate();advisorWorker=null;fallbackAdvisor(params,goal,token)};advisorWorker.postMessage({params,target:goal,mode:advisorRollerMode});
 }catch(e){fallbackAdvisor(params,goal,token)}
}
$('runAdvisor').onclick=runAdvisor;$('cancelAdvisor').onclick=()=>{stopAdvisor();advisorSignature='';advisorResult=null;resetAdvisorDisplay('Search canceled. Tap Find recommended setup to retry.')};
const advisorSpring=x=>formatVal('center',x,' RPM');
const advisorTime=x=>x===null?'Not reached':x.toFixed(1)+' s';
function renderAdvisor(r){
 const speed=x=>x.toFixed(1)+' km/h',met=(label,primary,secondary,ok)=>'<div class="ad-metric"><span>'+label+'</span><strong class="'+(ok?'green':'warn')+'">'+primary+'</strong><small>'+secondary+'</small></div>';
 $('advisorOverview').innerHTML=met('Stock setup peak',speed(r.stock.peak),'Target: '+advisorTime(r.stock.targetTime)+' · '+economyFmt(r.stock.avgEconomy),r.stock.targetTime!==null)+met('Current setup peak',speed(r.current.peak),'Target: '+advisorTime(r.current.targetTime)+' · '+economyFmt(r.current.avgEconomy),r.current.targetTime!==null)+met('Qualifying setups',r.qualified+' / '+r.total,'60-second full-throttle test',r.qualified>0);
 let msg=r.qualified?'<div class="advisor-banner"><div><b>'+r.qualified+' setups reached '+r.target+' km/h.</b> '+(r.stock.targetTime!==null?'The stock reference already reaches the target in '+advisorTime(r.stock.targetTime)+'. Compare changes before replacing parts.':'The stock reference falls short under these conditions. The candidate results below are still model estimates.')+'</div></div>':'<div class="advisor-banner miss"><div><b>No tested setup reached '+r.target+' km/h.</b> Highest modeled peak: '+speed(r.maxPeak)+'. Current load, gradient, wind, engine power and drivetrain limits constrain speed. The closest setups are shown without claiming success.</div></div>';
 const row=(k,v)=>'<div class="statrow"><span>'+k+'</span><b>'+v+'</b></div>';
 msg+='<div class="advisor-options">'+r.options.map((x,i)=>{
 const ok=x.targetTime!==null, delta=x.peak-r.stock.peak,improvement=Math.abs(delta)<.05?'Same peak as stock':(delta>0?'+':'')+delta.toFixed(1)+' km/h vs stock';
 return '<article class="panel advisor-option '+(i===0?'featured':'')+'"><h3>'+x.title+'</h3><p class="why">'+x.why+'</p><div class="ad-tuning-list">'+row('Roller set',rollerSetText(x))+row('Effective weight',grams(rollerAverage(x)))+row('Clutch spring',advisorSpring(x.clutch))+row('Center spring',advisorSpring(x.center))+'</div><div class="ad-peak"><strong>'+x.peak.toFixed(1)+'</strong><span>km/h predicted peak</span></div><div class="ad-target-status '+(ok?'':'warn')+'">'+(ok?'Target reached':'Target not reached')+' · '+improvement+'</div><div class="ad-times">'+row('Time to '+r.target+' km/h',advisorTime(x.targetTime))+row('0–60 km/h',advisorTime(x.t60))+row('Distance to target',x.targetDistance===null?'Not reached':Math.round(x.targetDistance).toLocaleString('en-US')+' m')+row('Peak RPM',Math.round(x.peakRPM).toLocaleString('en-US'))+row('Final CVT ratio',x.finalRatio.toFixed(3))+row('Average fuel economy',economyFmt(x.avgEconomy))+row('Fuel used (60 s)',fuelFmt(x.fuelL))+'</div><button class="secondary wide" data-advisor-apply="'+i+'">Apply to simulator</button></article>';
 }).join('')+'</div>';
 $('advisorResult').innerHTML=msg;
 document.querySelectorAll('[data-advisor-apply]').forEach(b=>b.onclick=()=>applyAdvisor(+b.dataset.advisorApply))
}
function applyAdvisor(index){
 if(!advisorResult||advisorSignature!==advisorKey())return;const x=advisorResult.options[index];if(!x)return;
 Object.assign(p,{roller:x.roller,rollerMode:x.rollerMode,rollerB:x.rollerB,rollerCount:x.rollerCount,clutch:x.clutch,center:x.center});markCatalogModified();selected='custom';syncControls();invalidateTest();$('reset').click();openView('sim');text('saved','Advisor setup applied: '+rollerSetText(x)+', '+advisorSpring(x.clutch)+' clutch, '+advisorSpring(x.center)+' center.');window.scrollTo({top:0,behavior:'smooth'});
}
function hardwareChanged(){
 $('reset').click();invalidateTest();syncAdvisorControls();if(view==='drive')drawPulleyDiagram()
}
function refreshHardware(clearPrediction=false){
 const d=s.drive,valid=d.valid;
 $('ratioMode').value=String(p.geometryMode);$('gearMode').value=String(p.gearMode);
 for(let k of ['low','high'])$(k).disabled=!!p.geometryMode;
 for(let k of ['gearInput','gearFirst','gearPinion','gearOutput'])$(k).disabled=!p.gearMode;
 $('gear').disabled=!!p.gearMode;
 $('start').disabled=!valid;$('mobileStart').disabled=!valid;$('mobileGas').disabled=!valid;$('full').disabled=!valid;$('runTest').disabled=!valid;$('hardwareTest').disabled=!valid;$('runAdvisor').disabled=!valid||advisorBusy;
 for(const [id,val] of [['hardwareLow',valid?d.lo.toFixed(3):'—'],['hardwareHigh',valid?d.hi.toFixed(3):'—'],['hardwareGear',d.gear.toFixed(3)],['hardwareLowR',valid?d.lowR.primary.toFixed(1)+' / '+d.lowR.secondary.toFixed(1)+' mm':'No feasible ratio'],['hardwareHighR',valid?d.highR.primary.toFixed(1)+' / '+d.highR.secondary.toFixed(1)+' mm':'No feasible ratio'],['hardwareGearTeeth',p.gearMode?p.gearFirst+'/'+p.gearInput+' × '+p.gearOutput+'/'+p.gearPinion:'Measured reduction'],['gearFormula',p.gearMode?p.gearFirst+' ÷ '+p.gearInput+' × '+p.gearOutput+' ÷ '+p.gearPinion+' = '+d.gear.toFixed(3):'Measured reduction = '+d.gear.toFixed(3)]])text(id,val);
 const kin=speedCeiling(p,d),power=maxPowerSpeed(p,d);text('hardwareCeiling',kin===null?'—':kin.toFixed(1)+' km/h');text('hardwarePowerCeiling',power===null?'—':power.toFixed(1)+' km/h');
 const alert=$('hardwareStatus');alert.className='hardware-status'+(!valid?' error':d.warnings.length?' warn':'');
 alert.innerHTML=(valid?'<b>'+ (p.geometryMode?'Feasible geometric shift range':'Measured ratio override active')+'</b> · '+(p.geometryMode?'Linked belt radii satisfy the modeled limits.':'The entered CVT ratio bounds take precedence over geometric limits.'):'<b>Invalid geometry · simulation paused.</b> Adjust belt and sheave dimensions, or use verified measured ratios.')+(d.warnings.length?'<ul>'+d.warnings.map(w=>'<li>'+w+'</li>').join('')+'</ul>':'');
 text('simDriveWarning',valid?(d.warnings.length?'Hardware warning: see Drivetrain.':''):'Invalid drivetrain: configure hardware before starting.');
 if(clearPrediction){text('hardwareTestSpeed','—');text('hardwareTestDetails','Run a test using the current setup and rider weight.')}
 if(view==='drive')drawPulleyDiagram()
}
function drawPulleyDiagram(){
 const z=canvas('pulleyDiagram');if(!z)return;const {ctx:c,w,h}=z,d=s.drive;
 if(!d.valid){label(c,'No feasible belt geometry',w/2,h/2,C.orange,14);return}
 const scale=Math.min(w/450,h/190),x1=w/2-d.c*scale/2,x2=w/2+d.c*scale/2,y=h*.53;
 for(const [x,low,high,clr,name] of [[x1,d.lowR.primary,d.highR.primary,C.orange,'PRIMARY'],[x2,d.lowR.secondary,d.highR.secondary,C.blue,'SECONDARY']]){
  const max=(x===x1?p.frontMax:p.rearMax)*scale;circle(c,x,y,max,'#1a2634','#506274',1.4);circle(c,x,y,Math.max(3,low*scale),null,clr,2);c.setLineDash([4,4]);circle(c,x,y,Math.max(3,high*scale),null,'#e2e7ef',1.7);c.setLineDash([]);circle(c,x,y,5,'#596d80',null);label(c,name,x,15,clr,11);label(c,low.toFixed(1)+' → '+high.toFixed(1)+' mm',x,h-13,C.text,10)
 }
 line(c,[x1,y],[x2,y],'#41566b',1);label(c,'C = '+d.c+' mm',w/2,y-13,C.text,11);label(c,'L = '+d.length+' mm',w/2,y+14,C.muted,10)
}
$('ratioMode').onchange=()=>{p.geometryMode=+$('ratioMode').value;markCatalogModified();hardwareChanged()};$('gearMode').onchange=()=>{p.gearMode=+$('gearMode').value;markCatalogModified();hardwareChanged()};
$('resetHardware').onclick=()=>{Object.assign(p,hardwareDefaults);catalogSelection={...Catalog.baseSelection};catalogPresetId='custom';catalogDirty=false;syncControls();hardwareChanged()};$('openHardware').onclick=()=>{openView('drive');window.scrollTo({top:0,behavior:'smooth'})};
$('hardwareApply').onclick=()=>{openView('sim');window.scrollTo({top:0,behavior:'smooth'})};$('hardwareAdvisor').onclick=()=>{openView('advisor');window.scrollTo({top:0,behavior:'smooth'})};
$('hardwareSave').onclick=()=>{try{localStorage.setItem('aerox-lab-settings',JSON.stringify({...p,_catalog:{selection:catalogSelection,preset:catalogPresetId,dirty:catalogDirty}}));text('hardwareSaved','Hardware and CVT setup saved on this device.')}catch(e){text('hardwareSaved','Browser storage unavailable.')}};
$('hardwareTest').onclick=()=>{if(!s.drive.valid)return;const result=test({...p}).state;let base=test(stockParams(p)).state;text('hardwareTestSpeed',(result.peak*3.6).toFixed(1)+' km/h');text('hardwareTestDetails','Stock reference '+(base.peak*3.6).toFixed(1)+' km/h · 0–100 '+(result.t100===null?'not reached':result.t100.toFixed(1)+' s')+' · final CVT '+result.ratio.toFixed(3)+' · '+Math.round(result.rpm).toLocaleString('en-US')+' RPM · '+economyFmt(fuelEconomy(result.distance,result.fuelL))+' average');};
/* Curated aftermarket catalog. Part choices modify the same physics parameters as manual controls. */
function markCatalogModified(){catalogPresetId='custom';catalogDirty=true}
function catalogLinks(sources){return sources.length?'<div class="catalog-links">'+sources.map(src=>'<a href="'+src.url+'" target="_blank" rel="noopener noreferrer">'+src.label+' ↗</a>').join('')+'</div>':''}
function syncCatalog(){
 if(!catalogReady)return;
 $('catalogPreset').value=catalogPresetId;$('catalogReload').disabled=catalogPresetId==='custom';
 const setup=Catalog.getSetup(catalogPresetId);
 const activeLabel=setup?setup.name:'Custom parts combination';
 $('catalogPresetDetail').innerHTML='<div class="catalog-loaded"><strong>'+activeLabel+'</strong><span>'+rollerSetText(p)+' · Center '+advisorSpring(p.center)+' · Clutch '+advisorSpring(p.clutch)+'</span></div><p>'+ (setup?setup.note:catalogDirty?'Manual dimensions or tuning have been adjusted. Part evidence below describes the selected catalog item, not your measured overrides.':'Selected parts are combined with your current CVT tune. Unspecified dimensions use reference assumptions.')+'</p>'+catalogLinks(setup?.sources||[]);
 for(const [group,cap] of Object.entries(catalogGroups)){
  const x=Catalog.getPart(group,catalogSelection[group]);$('catalog'+cap).value=x.id;
  $('catalog'+cap+'Detail').innerHTML='<span class="catalog-quality">'+x.quality+'</span><p>'+x.facts+'</p><p class="catalog-unknown">'+x.unknown+'</p>'+catalogLinks(x.sources);
 }
 text('catalogStatus',catalogDirty?'Manual overrides active · reference assumptions are not manufacturer measurements.':'Catalog selection applied · unverified values use reference assumptions.');
}
function clearCatalogComparison(){if(catalogReady)$('catalogComparison').classList.add('hidden')}
function catalogPredict(){if(s.drive.valid)$('hardwareTest').click()}
function applyCatalogPreset(id){
 const setup=Catalog.getSetup(id);if(!setup)return;
 p=Catalog.buildPreset(p,id);catalogSelection={...setup.selection};catalogPresetId=id;catalogDirty=false;selected=id==='oem'?'stock':'custom';
 syncControls();hardwareChanged();syncCatalog();catalogPredict();
}
function chooseCatalogPart(group,id){
 p=Catalog.applyPart(p,group,id);catalogSelection[group]=Catalog.getPart(group,id).id;catalogPresetId='custom';selected='custom';
 syncControls();hardwareChanged();syncCatalog();catalogPredict();
}
function compareCatalog(){
 const rows=Catalog.setups.map(x=>{const q=Catalog.buildPreset(p,x.id),d=drivetrain(q),r=test(q).state;return {x,q,d,r}});
 const cellTime=r=>r.t100===null?'—':r.t100.toFixed(1)+' s';
 $('catalogComparison').innerHTML='<div class="catalog-compare-head"><h3>60-second full-throttle comparison</h3><p class="muted">Same rider '+p.rider+' kg, slope '+p.grade+'%, headwind '+p.wind+' km/h and engine calibration. All are modeled estimates; equal or similar results can reflect shared reference geometry.</p></div><div class="catalog-table-wrap"><table class="catalog-table"><thead><tr><th>Setup</th><th>Rollers</th><th>Peak speed</th><th>0–100 km/h</th><th>Avg fuel</th><th></th></tr></thead><tbody>'+rows.map(({x,q,d,r})=>'<tr><td><b>'+x.name+'</b></td><td>'+grams(rollerAverage(q))+'</td><td class="catalog-speed">'+(d.valid?(r.peak*3.6).toFixed(1)+' km/h':'Invalid')+'</td><td>'+cellTime(r)+'</td><td>'+economyFmt(fuelEconomy(r.distance,r.fuelL))+'</td><td><button class="secondary mini" data-catalog-load="'+x.id+'">Load</button></td></tr>').join('')+'</tbody></table></div>';
 $('catalogComparison').classList.remove('hidden');
 document.querySelectorAll('[data-catalog-load]').forEach(b=>b.onclick=()=>applyCatalogPreset(b.dataset.catalogLoad));
}
function initCatalog(){
 $('catalogPreset').innerHTML=Catalog.setups.map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join('')+'<option value="custom">Custom / manual settings</option>';
 $('catalogPreset').onchange=()=>{const id=$('catalogPreset').value;if(id==='custom'){catalogPresetId='custom';syncCatalog();return}applyCatalogPreset(id)};
 $('catalogReload').onclick=()=>applyCatalogPreset(catalogPresetId);
 for(const [group,cap] of Object.entries(catalogGroups)){
  $('catalog'+cap).innerHTML=Catalog.parts[group].map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join('');
  $('catalog'+cap).onchange=()=>chooseCatalogPart(group,$('catalog'+cap).value);
 }
 $('catalogCompare').onclick=compareCatalog;$('catalogOptimize').onclick=()=>{openView('advisor');window.scrollTo({top:0,behavior:'smooth'})};
 $('advancedHardware').addEventListener('toggle',()=>{if($('advancedHardware').open)requestAnimationFrame(drawPulleyDiagram)});
 catalogReady=true;syncCatalog();
}
initCatalog();refreshHardware();
syncAdvisorControls();
let accum=0,renderTime=0;
function frame(now){let dt=Math.min(.1,(now-last)/1000);last=now;if(running){accum+=dt;while(accum>=.01){step(s,p,+$('throttle').value/100,+$('brake').value/100,.01);const slow=+$('slow').value,da=s.rpm*Math.PI/30*.01*slow;phase=(phase+da*180/Math.PI)%720;spin.drive=(spin.drive+da)%(Math.PI*2);spin.driven=(spin.driven+da*(1-s.drive.slip)/Math.max(.45,s.ratio))%(Math.PI*2);spin.bell=(spin.bell+s.v/p.radius*s.drive.gear*.01*slow)%(Math.PI*2);accum-=.01}if(s.t-lastLog>=.2){log.push({t:s.t,speed:s.v*3.6,rpm:s.rpm});lastLog=s.t;if(log.length>1500)log.shift()}}if(now-renderTime>(mobileLayout.matches?45:33)&&(running||renderTime===0)){refresh();renderTime=now}requestAnimationFrame(frame)}
window.addEventListener('resize',()=>{refresh();renderTests()});invalidateTest();updateRun();refresh();requestAnimationFrame(frame);
