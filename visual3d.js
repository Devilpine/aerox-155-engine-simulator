/* Procedural, original 3D schematic geometry. No third-party graphics assets. */
(function(global){
'use strict';
const PI=Math.PI,TAU=PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mulv=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mulv(a,1/(Math.hypot(...a)||1));
const identity=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function times(a,b){let o=new Array(16).fill(0);for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)o[col*4+row]+=a[k*4+row]*b[col*4+k];return o}
function transform(p,scale=[1,1,1],rot=[0,0,0]){let [x,y,z]=rot,sx=Math.sin(x),sy=Math.sin(y),sz=Math.sin(z),cx=Math.cos(x),cy=Math.cos(y),cz=Math.cos(z);
 const rx=[1,0,0,0,0,cx,sx,0,0,-sx,cx,0,0,0,0,1],ry=[cy,0,-sy,0,0,1,0,0,sy,0,cy,0,0,0,0,1],rz=[cz,sz,0,0,-sz,cz,0,0,0,0,1,0,0,0,0,1];let r=times(rz,times(ry,rx));const m=r.slice(),n=r.slice();for(let i=0;i<3;i++)for(let j=0;j<3;j++){m[i*4+j]*=scale[i];n[i*4+j]/=scale[i]||1}m[12]=p[0];m[13]=p[1];m[14]=p[2];return{m,n}}
function lookAt(eye,target){const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
function ortho(w,h,near=.1,far=60){return[2/w,0,0,0,0,2/h,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1]}
function meshData(){let a=[];return {a,tri(p,q,r,np,nq,nr){const n=norm(cross(sub(q,p),sub(r,p)));a.push(...p,...(np||n),...q,...(nq||n),...r,...(nr||n))},quad(p,q,r,s,np,nq,nr,ns){this.tri(p,q,r,np,nq,nr);this.tri(p,r,s,np,nr,ns)}}}
function lathe(profile,start=0,span=TAU,segments=48){
 const d=meshData(), point=(p,a)=>[p[0]*Math.cos(a),p[1],p[0]*Math.sin(a)];
 for(let j=0;j<profile.length-1;j++){const p=profile[j],q=profile[j+1],dr=q[0]-p[0],dy=q[1]-p[1],normal=a=>norm([Math.cos(a)*dy,-dr,Math.sin(a)*dy]);
 for(let i=0;i<segments;i++){let a=start+span*i/segments,b=start+span*(i+1)/segments;d.quad(point(p,a),point(q,a),point(q,b),point(p,b),normal(a),normal(a),normal(b),normal(b))}}
 if(span<TAU-.001){for(let a of [start,start+span]){const n=[-Math.sin(a)*(a===start?-1:1),0,Math.cos(a)*(a===start?-1:1)];for(let j=1;j<profile.length-1;j++)d.tri(point(profile[0],a),point(profile[j],a),point(profile[j+1],a),n,n,n)}}return d.a}
function box(){let d=meshData(),v=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];for(let f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]])d.quad(...f.map(i=>v[i]));return d.a}
function tubeAlong(points,r=.03,sides=9){const d=meshData(),rings=[];for(let i=0;i<points.length;i++){const tangent=norm(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)])),ref=Math.abs(tangent[1])>.9?[1,0,0]:[0,1,0],u=norm(cross(tangent,ref)),v=cross(tangent,u);rings.push(Array.from({length:sides+1},(_,j)=>{let a=j*TAU/sides,n=add(mulv(u,Math.cos(a)),mulv(v,Math.sin(a)));return{p:add(points[i],mulv(n,r)),n}}))}for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){let a=rings[i][j],b=rings[i+1][j],c=rings[i+1][j+1],e=rings[i][j+1];d.quad(a.p,b.p,c.p,e.p,a.n,b.n,c.n,e.n)}return d.a}
function coil(radius,length,turns,r=.025){const pts=Array.from({length:turns*22+1},(_,i)=>{let f=i/(turns*22),a=f*TAU*turns;return[radius*Math.cos(a),length*(f-.5),radius*Math.sin(a)]});return tubeAlong(pts,r,8)}
function torus(radius,tube,span=TAU,start=0){const pts=Array.from({length:65},(_,i)=>[radius*Math.cos(start+span*i/64),0,radius*Math.sin(start+span*i/64)]);return tubeAlong(pts,tube,10)}
const COLORS={metal:[.58,.65,.72],steel:[.37,.45,.54],bright:[.78,.84,.89],dark:[.12,.18,.24],rubber:[.19,.22,.27],case:[.29,.37,.44],blue:[.24,.67,.96],orange:[1,.43,.13],gold:[.90,.68,.25],red:[.92,.29,.15],white:[.92,.95,.99],ink:[.045,.065,.09]};
function shader(gl,type,src){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh}
class Renderer{
 constructor(el,kind,onChange){
 this.el=el;this.kind=kind;this.change=onChange;this.defaultCamera=kind==='engine'?{yaw:.27,pitch:.12,zoom:1}:{yaw:-.34,pitch:.24,zoom:1};Object.assign(this,this.defaultCamera);this.housing=true;this.explode=false;this.meshes={};this.pointer=new Map();
 const gl=this.gl=el.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:false});if(!gl)throw new Error('WebGL unavailable');
 const vs=shader(gl,gl.VERTEX_SHADER,'attribute vec3 position;attribute vec3 normal;uniform mat4 vp;uniform mat4 model;uniform mat4 normalMat;varying vec3 vNormal;varying vec3 vWorld;void main(){vec4 p=model*vec4(position,1.0);vWorld=p.xyz;vNormal=normalize((normalMat*vec4(normal,0.0)).xyz);gl_Position=vp*p;}');
 const fs=shader(gl,gl.FRAGMENT_SHADER,'precision mediump float;uniform vec3 tint;uniform vec3 eye;uniform float glow;varying vec3 vNormal;varying vec3 vWorld;void main(){vec3 n=normalize(vNormal);vec3 l=normalize(vec3(-0.65,0.85,1.0));vec3 v=normalize(eye-vWorld);float diff=max(0.0,dot(n,l));float rim=pow(1.0-max(0.0,dot(n,v)),2.0);float spec=pow(max(0.0,dot(n,normalize(l+v))),28.0);float fill=max(0.0,dot(n,normalize(vec3(0.8,0.3,-0.7))));vec3 color=tint*(0.37+0.55*diff+0.18*fill)+vec3(0.48,0.57,0.70)*spec*0.42+vec3(0.08,0.13,0.20)*rim+tint*glow;gl_FragColor=vec4(min(color,vec3(1.0)),1.0);}');
 const prog=this.prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 this.attr={pos:gl.getAttribLocation(prog,'position'),norm:gl.getAttribLocation(prog,'normal')};this.un={};for(let k of ['vp','model','normalMat','tint','eye','glow'])this.un[k]=gl.getUniformLocation(prog,k);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.045,.065,.09,1);
 this.createGeometry();this.bindInteractions();
 }
 make(name,data){let gl=this.gl,m=this.meshes[name]||{buffer:gl.createBuffer()};gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),name==='belt'?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);m.count=data.length/6;this.meshes[name]=m;return name}
 createGeometry(){
 this.make('box',box());this.make('cyl',lathe([[0,-.5],[.46,-.5],[.5,-.46],[.5,.46],[.46,.5],[0,.5]]));this.make('ring',lathe([[.5,-.5],[.7,-.5],[.74,-.43],[.74,.43],[.7,.5],[.5,.5],[.5,-.5]]));
 this.make('piston',lathe([[0,-.27],[.515,-.27],[.552,-.21],[.558,.22],[.53,.27],[0,.27]]));
 this.make('pistonRing',lathe([[.548,-.016],[.566,-.016],[.566,.016],[.548,.016],[.548,-.016]]));
 this.make('barrel',lathe([[.57,.89],[.73,.89],[.73,3.11],[.57,3.11],[.57,.89]],PI*.98,PI*1.04,36));
 this.make('fin',lathe([[.69,-.026],[.89,-.026],[.90,.026],[.69,.026],[.69,-.026]],PI*.98,PI*1.04,36));
 this.make('case',lathe([[.58,-.21],[.86,-.21],[.91,-.12],[.91,.12],[.86,.21],[.58,.21],[.58,-.21]],PI*.97,PI*1.07,36));
 this.make('head',lathe([[.36,3.11],[.82,3.11],[.91,3.24],[.86,3.47],[.40,3.47],[.36,3.11]],PI*.98,PI*1.04,36));
 this.make('valve',lathe([[0,0],[.145,0],[.163,.035],[.145,.066],[.037,.09],[.037,.56],[0,.56]]));
 this.make('spring',coil(.105,.32,5,.021));this.make('contra',coil(.34,.58,6,.065));
 this.make('cam',lathe([[0,-.11],[.16,-.11],[.20,-.08],[.20,.08],[.16,.11],[0,.11]]));
 this.make('flywheel',lathe([[0,-.11],[.64,-.11],[.68,-.08],[.68,.08],[.64,.11],[0,.11]]));
 this.make('sheave',lathe([[0,-.12],[1.30,-.12],[1.38,-.08],[1.37,0],[.49,.22],[.28,.22],[.28,-.12],[0,-.12]]));
 this.make('sheaveCut',lathe([[.26,-.12],[1.30,-.12],[1.38,-.08],[1.37,0],[.49,.22],[.26,.22],[.26,-.12]],PI*.98,PI*.95,36));
 this.make('shoe',lathe([[.64,-.12],[.91,-.12],[.97,-.07],[.97,.1],[.91,.13],[.64,.13],[.64,-.12]],0,PI*.53,18));
 this.make('bell',lathe([[.93,-.15],[1.025,-.15],[1.06,-.1],[1.06,.15],[.93,.15],[.93,-.15]],PI*.97,PI*1.08,30));
 this.make('spark',lathe([[0,0],[.045,0],[.045,.06],[.10,.07],[.10,.16],[.074,.17],[.074,.37],[.039,.40],[.039,.47],[0,.47]]));
 this.make('pipe',tubeAlong([[0,0,0],[.23,.08,0],[.41,.29,0],[.59,.40,0]],.12,16));
 }
 bindInteractions(){const e=this.el;let drag=null;e.tabIndex=0;e.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown + - Home');e.addEventListener('pointerdown',ev=>{e.setPointerCapture(ev.pointerId);this.pointer.set(ev.pointerId,[ev.clientX,ev.clientY]);drag=this.pointer.size===1?[ev.clientX,ev.clientY]:null;this.el.classList.add('dragging')});e.addEventListener('pointermove',ev=>{if(!this.pointer.has(ev.pointerId))return;const prev=this.pointer.get(ev.pointerId);if(this.pointer.size===2){let other=[...this.pointer.entries()].find(x=>x[0]!==ev.pointerId)[1],a=Math.hypot(prev[0]-other[0],prev[1]-other[1]),b=Math.hypot(ev.clientX-other[0],ev.clientY-other[1]);if(a>0)this.zoom=clamp(this.zoom*b/a,.60,2.5)}else{this.yaw+=(ev.clientX-prev[0])*.009;this.pitch=clamp(this.pitch+(ev.clientY-prev[1])*.009,-1.18,1.18)}this.pointer.set(ev.pointerId,[ev.clientX,ev.clientY]);this.change()});
 const release=ev=>{this.pointer.delete(ev.pointerId);if(!this.pointer.size)e.classList.remove('dragging')};e.addEventListener('pointerup',release);e.addEventListener('pointercancel',release);e.addEventListener('lostpointercapture',release);e.addEventListener('wheel',ev=>{ev.preventDefault();this.zoom=clamp(this.zoom*Math.exp(-ev.deltaY*.0015),.60,2.5);this.change()},{passive:false});
 e.addEventListener('keydown',ev=>{let handled=true;switch(ev.key){case'ArrowLeft':this.yaw-=.17;break;case'ArrowRight':this.yaw+=.17;break;case'ArrowUp':this.pitch=clamp(this.pitch-.12,-1.18,1.18);break;case'ArrowDown':this.pitch=clamp(this.pitch+.12,-1.18,1.18);break;case'+':case'=':this.zoom=clamp(this.zoom*1.12,.60,2.5);break;case'-':this.zoom=clamp(this.zoom/1.12,.60,2.5);break;case'Home':Object.assign(this,this.defaultCamera);break;default:handled=false}if(handled){ev.preventDefault();this.change()}})
 }
 reset(){Object.assign(this,this.defaultCamera);this.change()}
 draw(name,color,p=[0,0,0],scale=[1,1,1],rot=[0,0,0],glow=0){this.drawMatrices(name,color,transform(p,scale,rot),glow)}
 drawMatrices(name,color,mat,glow=0){const gl=this.gl,m=this.meshes[name];if(!m)return;gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);gl.enableVertexAttribArray(this.attr.pos);gl.enableVertexAttribArray(this.attr.norm);gl.vertexAttribPointer(this.attr.pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(this.attr.norm,3,gl.FLOAT,false,24,12);gl.uniformMatrix4fv(this.un.model,false,mat.m);gl.uniformMatrix4fv(this.un.normalMat,false,mat.n);gl.uniform3fv(this.un.tint,color);gl.uniform1f(this.un.glow,glow);gl.drawArrays(gl.TRIANGLES,0,m.count)}
 segment(a,b,r,color){const y=norm(sub(b,a)),ref=Math.abs(y[1])>.9?[0,0,1]:[0,1,0],x=norm(cross(y,ref)),z=cross(x,y),p=mulv(add(a,b),.5),len=Math.hypot(...sub(b,a)),m=[...mulv(x,r*2),0,...mulv(y,len),0,...mulv(z,r*2),0,...p,1],n=[...x,0,...y,0,...z,0,0,0,0,1];this.drawMatrices('cyl',color,{m,n})}
 render(state,params,phase,spin){
 const gl=this.gl,e=this.el,w=e.clientWidth,h=e.clientHeight;if(w<2||h<2||gl.isContextLost())return;const px=Math.min(global.devicePixelRatio||1,1.75);if(e.width!==Math.round(w*px)||e.height!==Math.round(h*px)){e.width=Math.round(w*px);e.height=Math.round(h*px)}gl.viewport(0,0,e.width,e.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.prog);
 const engine=this.kind==='engine',target=engine?[0,1.72,0]:[0,0,.1],distance=12,eye=add(target,[distance*Math.sin(this.yaw)*Math.cos(this.pitch),distance*Math.sin(this.pitch),distance*Math.cos(this.yaw)*Math.cos(this.pitch)]),aspect=w/h,vertical=(engine?5.0:Math.max(3.65,6.95/aspect))/this.zoom,width=vertical*aspect;
 gl.uniformMatrix4fv(this.un.vp,false,times(ortho(width,vertical),lookAt(eye,target)));gl.uniform3fv(this.un.eye,eye);
 if(engine)this.engine(state,params,phase);else this.cvt(state,params,spin);
 }
 engine(s,p,phase){
 const K=COLORS,a=phase*PI/180,r=.55,L=1.88,base=.28,crank=[r*Math.sin(a),base+r*Math.cos(a),0],py=crank[1]+Math.sqrt(L*L-crank[0]*crank[0]),piston=[0,py,0],high=s.rpm>=p.vva;
 const lift=(start,dur)=>{let f=(phase-start+720)%720;return f<=dur?Math.sin(PI*f/dur)**1.45:0},intake=lift(high?704:710,high?244:225),exhaust=lift(510,220),stroke=Math.floor(phase/180);
 if(this.housing){this.draw('barrel',K.case);for(let i=0;i<10;i++)this.draw('fin',K.steel,[0,1.02+i*.205,0]);this.draw('head',K.metal);this.draw('case',K.case,[0,base,-.16],[1,1,1.65],[PI/2,0,0]);for(let x of [-.78,.78])for(let z of [-.38,.38])this.segment([x,.9,z],[x,3.34,z],.032,K.steel)}
 // Cylinder and crank are real 3-D solids; open front for inspection.
 this.draw('flywheel',K.steel,[0,base,-.30],[1,1,1],[PI/2,0,-a]);
 this.draw('flywheel',K.steel,[0,base,.27],[.79,1,.79],[PI/2,0,-a]);
 this.segment([0,base,-.7],[0,base,.62],.105,K.bright);
 this.segment([crank[0],crank[1],-.33],[crank[0],crank[1],.33],.09,K.bright);
 this.segment([piston[0],piston[1],0],[crank[0],crank[1],0],.102,K.bright);
 this.draw('ring',K.metal,crank,[.23,.19,.23],[PI/2,0,0]);this.draw('ring',K.metal,piston,[.18,.19,.18],[PI/2,0,0]);
 this.draw('piston',K.bright,piston);for(let y of [.10,.17,.225])this.draw('pistonRing',K.dark,[0,py+y,0]);
 this.segment([-.46,py,0],[.46,py,0],.06,K.steel);
 // Four separate poppet valves and their springs; intake and exhaust lift are driven by the same cycle as the 2-D panel.
 const bank=[[-.26,-.25,true],[-.26,.25,true],[.26,-.25,false],[.26,.25,false]];
 for(let [x,z,inlet] of bank){const liftAmt=(inlet?intake:exhaust)*(inlet&&high?.24:.17),color=inlet?K.blue:K.orange,yy=3.08-liftAmt;
 this.draw('valve',color,[x,yy,z]);this.draw('spring',K.bright,[x,3.55-liftAmt*.5,z],[1,1-liftAmt*1.45,1]);this.draw('cyl',K.steel,[x,3.71-liftAmt,z],[.22,.055,.22]);this.segment([x,3.63-liftAmt,z],[x,3.76-liftAmt,z],.032,K.bright);this.segment([x,3.84,0],[x,3.75-liftAmt,z],.039,K.steel)}
 this.segment([-.88,3.94,0],[.88,3.94,0],.085,K.metal);
 for(let x of [-.31,.31]){let camAngle=a/2+(x>0?PI*.77:0);this.draw('cam',K.steel,[x,3.94+Math.cos(camAngle)*.05,Math.sin(camAngle)*.05],[1,1,1],[0,0,PI/2]);this.draw('cyl',K.bright,[x,3.94+Math.cos(camAngle)*.09,Math.sin(camAngle)*.09],[.24,.23,.32],[0,0,PI/2])}
 this.draw('spark',K.white,[0,3.08,0]);this.draw('pipe',K.blue,[-.55,3.18,-.1],[1,1,1],[0,PI,0]);this.draw('pipe',K.steel,[.55,3.18,-.1]);
 // Colored moving charge particles are schematic flow indicators, not a CFD visualization.
 const chamberBottom=py+.31,chamberTop=3.08,gap=chamberTop-chamberBottom;
 if(gap>.035){const col=[K.blue,[.34,.60,.87],K.orange,[.63,.69,.74]][stroke];for(let i=0;i<20;i++){let f=(i*.173+phase*.003)%1,ang=i*2.399+phase*.02,rr=.12+.32*((i*7%13)/13),x=Math.cos(ang)*rr,z=Math.sin(ang)*rr,y=chamberBottom+gap*(.10+.80*f);this.draw('cyl',col,[x,y,z],[.035,.035,.035],[0,0,0],stroke===2?.35:.06)}}
 if(phase>=356&&phase<384){this.draw('cyl',K.gold,[0,3.055,0],[.1,.09,.1],[0,0,0],.7);for(let i=0;i<6;i++){let t=i*TAU/6;this.segment([0,3.04,0],[Math.cos(t)*.19,2.94,Math.sin(t)*.19],.013,K.orange)}}
 }
 beltGeometry(x1,x2,r1,r2){
 const d=meshData(),dist=x2-x1,alpha=Math.acos(clamp((r1-r2)/dist,-.98,.98)),pts=[];
 // External common tangents, with the exposed left and right pulley wraps.
 for(let i=0;i<=24;i++){let a=alpha+(TAU-2*alpha)*i/24;pts.push([x1+r1*Math.cos(a),r1*Math.sin(a),0])}
 for(let i=0;i<=24;i++){let a=TAU-alpha+2*alpha*i/24;pts.push([x2+r2*Math.cos(a),r2*Math.sin(a),0])}
 pts.push(pts[0]);const width=.19,th=.067,rings=[];
 for(let i=0;i<pts.length;i++){let prev=pts[(i-1+pts.length-1)%(pts.length-1)],next=pts[(i+1)%(pts.length-1)],t=norm(sub(next,prev)),n=[t[1],-t[0],0],p=pts[i];rings.push([add(p,add(mulv(n,th),[0,0,width])),add(p,add(mulv(n,-th),[0,0,width])),add(p,add(mulv(n,-th),[0,0,-width])),add(p,add(mulv(n,th),[0,0,-width]))])}
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<4;j++)d.quad(rings[i][j],rings[i+1][j],rings[i+1][(j+1)%4],rings[i][(j+1)%4]);return{data:d.a,pts};
 }
 cvt(s,p,spin){
 const K=COLORS,q=clamp(s.shift,0,1),x1=-1.72,x2=1.72,d=s.drive||window.AeroxPhysics.drivetrain(p),actual=window.AeroxPhysics.radiiForRatio(d.c,d.length,s.ratio)||d.lowR,scale=.0184;
 const r1=actual.primary*scale,r2=actual.secondary*scale,a=spin.drive,b=spin.driven,bell=spin.bell,exp=this.explode?.48:0,front=.36-.16*q,rear=.35+.16*q;
 if(this.housing){this.draw('box',K.dark,[0,0,-.95],[5.65,.22,.25]);this.draw('box',K.dark,[0,-1.44,-.72],[5.6,.13,.80]);this.draw('box',K.dark,[0,1.44,-.72],[5.6,.13,.80]);}
 // V-belt and moving pulley contact radii correspond to the physics CVT ratio.
 let data=this.beltCache;if(!data||Math.abs(data.r1-r1)>.001||Math.abs((data.r2||0)-r2)>.001){data=this.beltGeometry(x1,x2,r1,r2);data.r1=r1;data.r2=r2;this.beltCache=data;this.make('belt',data.data)}this.draw('belt',K.rubber);
 const pts=data.pts;for(let i=0;i<17;i++){const f=((i/17+a*.07)%1+1)%1,j=f*(pts.length-1),n=Math.floor(j),pt=add(mulv(pts[n],1-(j-n)),mulv(pts[n+1],j-n));this.draw('box',[.34,.39,.44],[pt[0],pt[1],.205],[.075,.045,.035],[0,0,a*.1])}
 for(let [x,r,rot,z] of [[x1,r1,a,front],[x2,r2,b,rear]]){
 this.draw('sheave',K.steel,[x,0,-.34],[.96,1,.96],[-PI/2,0,rot]);
 this.draw('sheaveCut',K.metal,[x,0,z+exp],[.96,1,.96],[PI/2,0,0]);
 this.segment([x,0,-.75],[x,0,1.02+exp],.13,K.bright);
 this.draw('cyl',K.bright,[x,0,z+.10+exp],[.52,.16,.52],[PI/2,0,rot]);
 }
 // Six flyweights move radially outward with the shift, on the ramp plate.
 const rr=.48+.31*q,rollerSize=.15,rollerGroups=global.AeroxPhysics.rollerLayout(p);
 for(let i=0;i<6;i++){let at=a+i*TAU/6;let x=x1+rr*Math.cos(at),y=rr*Math.sin(at);this.segment([x1+Math.cos(at)*.29,Math.sin(at)*.29,.47+exp],[x,y,.48+exp],.06,K.steel);this.draw('cyl',rollerGroups[i].group==='B'?K.blue:K.gold,[x,y,.51+exp],[rollerSize*2,.21,rollerSize*2],[PI/2,0,at]);}
 // Secondary coil compression and three centrifugal shoes, while bell speed follows the road wheel.
 this.draw('contra',K.blue,[x2,0,.62+exp],[1,1-.32*q,1],[PI/2,0,0]);this.draw('cyl',K.steel,[x2,0,.93+exp],[1.52,.13,1.52],[PI/2,0,b]);
 for(let i=0;i<3;i++){let at=b+i*TAU/3,off=.11*s.coupling;this.draw('shoe',K.orange,[x2+Math.cos(at+.83)*off,Math.sin(at+.83)*off,1.02+exp],[.88,1,.88],[PI/2,0,at])}
 this.draw('bell',K.metal,[x2,0,1.17+exp],[1,1,1],[PI/2,0,0]);this.draw('cyl',K.bright,[x2,0,1.24+exp],[.37,.10,.37],[PI/2,0,bell]);
 for(let i=0;i<3;i++){let at=bell+i*TAU/3;this.draw('cyl',K.dark,[x2+.11*Math.cos(at),.11*Math.sin(at),1.30+exp],[.052,.04,.052],[PI/2,0,at])}
 }
}
global.Aerox3D={Renderer};
})(window);
