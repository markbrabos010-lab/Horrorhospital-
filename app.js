import * as THREE from 'three';
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const dist2=(x1,z1,x2,z2)=>{const dx=x1-x2,dz=z1-z2;return dx*dx+dz*dz};
const ar=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);

/* ===== settings (default LOW for tablet) ===== */
const S=Object.assign({quality:'low',scare:'full',sens:1,volume:.8},
  JSON.parse(localStorage.getItem('hh2_settings')||'{}'));
const saveSettings=()=>localStorage.setItem('hh2_settings',JSON.stringify(S));

/* ===== renderer: cheap by default ===== */
const renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:false,powerPreference:'high-performance'});
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x050807);
scene.fog=new THREE.Fog(0x050807,6,30);
const camera=new THREE.PerspectiveCamera(72,1,.08,60);
function applyQuality(){
  const q=S.quality;
  renderer.setPixelRatio(q==='low'?1:q==='med'?1.25:Math.min(devicePixelRatio,1.75));
  renderer.shadowMap.enabled=q==='high';
  flash.castShadow=q==='high';
  scene.fog.far=q==='low'?26:q==='med'?34:44;
  resize();
}
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener('resize',resize);

/* ===== lights: ambient + flashlight + 1 glow only ===== */
scene.add(new THREE.AmbientLight(0x36443c,.85));
const hemi=new THREE.HemisphereLight(0x4a5a50,0x0a0d0b,.5);scene.add(hemi);
const flash=new THREE.SpotLight(0xffe6bd,60,24,.62,.5,1.5);
flash.shadow.mapSize.set(512,512);scene.add(flash,flash.target);
const glow=new THREE.PointLight(0x9fd8b8,2.2,6,1.8);scene.add(glow);

/* ===== small procedural textures (128px) ===== */
function tex(draw,rx=1,ry=1){
  const c=document.createElement('canvas');c.width=c.height=128;
  draw(c.getContext('2d'));
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);
  t.colorSpace=THREE.SRGBColorSpace;return t;
}
const grime=(g,n,a)=>{for(let i=0;i<n;i++){g.fillStyle=`rgba(20,26,20,${Math.random()*a})`;
  g.beginPath();g.arc(Math.random()*128,Math.random()*128,2+Math.random()*14,0,7);g.fill()}};
const wallTex=tex(g=>{g.fillStyle='#8fa294';g.fillRect(0,0,128,128);
  g.fillStyle='#5d7263';g.fillRect(0,84,128,44);g.fillStyle='#43564a';g.fillRect(0,82,128,3);
  g.strokeStyle='rgba(0,0,0,.18)';for(let i=0;i<=128;i+=32){g.beginPath();g.moveTo(i,84);g.lineTo(i,128);g.stroke()}
  grime(g,26,.16)});
const floorTex=tex(g=>{for(let y=0;y<4;y++)for(let x=0;x<4;x++){
  g.fillStyle=(x+y)%2?'#39423c':'#6d7a6e';g.fillRect(x*32,y*32,32,32)}
  g.strokeStyle='rgba(0,0,0,.35)';for(let i=0;i<=128;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i,128);g.moveTo(0,i);g.lineTo(128,i);g.stroke()}
  grime(g,20,.2)},10,7);
const ceilTex=tex(g=>{g.fillStyle='#77827a';g.fillRect(0,0,128,128);
  g.strokeStyle='rgba(0,0,0,.3)';g.strokeRect(1,1,62,62);g.strokeRect(65,1,62,62);g.strokeRect(1,65,62,62);g.strokeRect(65,65,62,62);
  grime(g,14,.22)},10,7);
const doorTex=tex(g=>{g.fillStyle='#4d5f55';g.fillRect(0,0,128,128);
  g.fillStyle='#31463a';g.fillRect(34,10,60,52);g.fillStyle='rgba(190,220,200,.35)';g.fillRect(40,16,48,40);
  g.strokeStyle='rgba(0,0,0,.4)';g.strokeRect(8,8,112,112);grime(g,16,.18)});
function signTex(text,bg='#173d2a',fg='#c9f5da'){
  const c=document.createElement('canvas');c.width=256;c.height=80;
  const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,256,80);
  g.strokeStyle=fg;g.lineWidth=3;g.strokeRect(5,5,246,70);
  g.fillStyle=fg;g.font='bold 34px Tahoma';g.textAlign='center';g.textBaseline='middle';
  g.fillText(text,128,42);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const M={
  wall:new THREE.MeshLambertMaterial({map:wallTex}),
  floor:new THREE.MeshLambertMaterial({map:floorTex}),
  ceil:new THREE.MeshLambertMaterial({map:ceilTex}),
  door:new THREE.MeshLambertMaterial({map:doorTex}),
  metal:new THREE.MeshLambertMaterial({color:0x707a72}),
  dark:new THREE.MeshLambertMaterial({color:0x232a26}),
  bed:new THREE.MeshLambertMaterial({color:0xb9beb2}),
  sheet:new THREE.MeshLambertMaterial({color:0x8d968c}),
  wood:new THREE.MeshLambertMaterial({color:0x6b5138}),
  red:new THREE.MeshLambertMaterial({color:0x8e1f26}),
  greenGlow:new THREE.MeshBasicMaterial({color:0x2aff8a}),
  amberGlow:new THREE.MeshBasicMaterial({color:0xffc94d}),
  whiteGlow:new THREE.MeshBasicMaterial({color:0xd8e8dc}),
  skin:new THREE.MeshLambertMaterial({color:0xcbb9a4}),
  gown:new THREE.MeshLambertMaterial({color:0x5a6b60}),
  black:new THREE.MeshBasicMaterial({color:0x050505}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const colliders=[]; // {x1,z1,x2,z2}
function box(mat,w,h,d,x,y,z,parent=scene,collide=false){
  const m=new THREE.Mesh(BOX,mat);m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);
  if(collide)colliders.push({x1:x-w/2,z1:z-d/2,x2:x+w/2,z2:z+d/2});
  return m;
}
function cyl(mat,r,h,x,y,z,parent=scene){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,10),mat);
  m.position.set(x,y,z);parent.add(m);return m;
}

/* ===== map: clean grid, rooms around one corridor =====
   Building x:-20..20  z:-14..14   Corridor z:-2..2   Wall height 3.2 */
const H=3.2,WT=.24;
box(M.floor,40,.1,28,0,-.05,0); box(M.ceil,40,.1,28,0,H+.05,0);
function wallX(x1,x2,z,gaps=[]){ // wall along X at fixed z, gaps=[[a,b],...]
  let segs=[[x1,x2]];
  for(const[a,b]of gaps){const out=[];for(const[s,e]of segs){
    if(a>s)out.push([s,Math.min(a,e)]); if(b<e)out.push([Math.max(b,s),e]);}segs=out;}
  for(const[s,e]of segs)if(e-s>.01)box(M.wall,e-s,H,WT,(s+e)/2,H/2,z,scene,true);
  for(const[a,b]of gaps)box(M.wall,b-a,H-2.2,WT,(a+b)/2,2.2+(H-2.2)/2,z); // lintel
}
function wallZ(z1,z2,x,gaps=[]){
  let segs=[[z1,z2]];
  for(const[a,b]of gaps){const out=[];for(const[s,e]of segs){
    if(a>s)out.push([s,Math.min(a,e)]); if(b<e)out.push([Math.max(b,s),e]);}segs=out;}
  for(const[s,e]of segs)if(e-s>.01)box(M.wall,WT,H,e-s,x,H/2,(s+e)/2,scene,true);
  for(const[a,b]of gaps)box(M.wall,WT,H-2.2,b-a,x,2.2+(H-2.2)/2,(a+b)/2);
}
wallX(-20,20,-14); wallX(-20,20,14); wallZ(-14,14,-20); wallZ(-14,14,20);
const northRooms=[['الصيدلية',-20,-12],['الأشعة',-12,-4],['المكتب',-4,4],['العمليات',4,12],['المشرحة',12,20]];
const southRooms=[['العنبر',-20,-12],['الحمّامات',-12,-4],['المخزن',-4,4],['الأرشيف',4,12],['الغلايات',12,20]];
const doorGap=c=>[c-.55,c+.55];
wallX(-20,20,-2,northRooms.map(r=>doorGap((r[1]+r[2])/2)));
wallX(-20,20, 2,southRooms.map(r=>doorGap((r[1]+r[2])/2)));
for(const x of[-12,-4,4,12]){wallZ(-14,-2,x);wallZ(2,14,x)}
// corridor ceiling lights (emissive only, no dynamic lights) + exit signs
for(let x=-18;x<=18;x+=6){box(M.whiteGlow,1.6,.06,.5,x,H-.04,0);
  box(M.greenGlow,.7,.28,.06,x,2.65,-1.85);}
for(const[name,x1,x2]of[...northRooms])sign(name,(x1+x2)/2,-1.86,0);
for(const[name,x1,x2]of[...southRooms])sign(name,(x1+x2)/2,1.86,Math.PI);
function sign(text,x,z,ry){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.55),
    new THREE.MeshBasicMaterial({map:signTex(text)}));
  m.position.set(x,2.45,z);m.rotation.y=ry;scene.add(m);
}

/* ===== doors: hinge pivot, panel sits on floor, frame aligned ===== */
const doors=[];
function makeDoor(cx,z,opts={}){
  const pivot=new THREE.Group();pivot.position.set(cx-.55,0,z);scene.add(pivot);
  const panel=box(M.door,1.1,2.2,.08,.55,1.1,0,pivot);
  box(M.metal,.16,.05,.12,.95,1.05,0,pivot); // handle
  box(M.dark,.12,2.2,.3,cx-.61,1.1,z); box(M.dark,.12,2.2,.3,cx+.61,1.1,z);
  box(M.dark,1.34,.12,.3,cx,2.26,z);
  const d={cx,z,pivot,panel,open:0,target:0,locked:opts.locked||null,name:opts.name||'باب',
    collider:{x1:cx-.55,z1:z-.14,x2:cx+.55,z2:z+.14}};
  colliders.push(d.collider);doors.push(d);return d;
}
const doorByRoom={};
for(const[name,x1,x2]of northRooms)doorByRoom[name]=makeDoor((x1+x2)/2,-2,{name});
for(const[name,x1,x2]of southRooms)doorByRoom[name]=makeDoor((x1+x2)/2,2,{name});
doorByRoom['العمليات'].locked='card';
doorByRoom['المشرحة'].locked='fuses2';

/* ===== furniture (aligned, grounded) ===== */
function bed(x,z,ry=0){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  box(M.metal,1,.18,2.2,0,.55,0,g);box(M.bed,.95,.22,2.1,0,.74,0,g);
  box(M.sheet,.95,.1,1.3,0,.88,.35,g);box(M.bed,.6,.14,.4,0,.9,-.8,g);
  for(const[dx,dz]of[[-.42,-1],[.42,-1],[-.42,1],[.42,1]])box(M.metal,.07,.55,.07,dx,.27,dz,g);
  colliders.push({x1:x-.55,z1:z-1.15,x2:x+.55,z2:z+1.15});return g}
function table(x,z,w=1.8,d=.8){box(M.wood,w,.08,d,x,.78,z,scene,false);
  for(const[dx,dz]of[[-w/2+.08,-d/2+.08],[w/2-.08,-d/2+.08],[-w/2+.08,d/2-.08],[w/2-.08,d/2-.08]])
    box(M.dark,.07,.78,.07,x+dx,.39,z+dz);
  colliders.push({x1:x-w/2,z1:z-d/2,x2:x+w/2,z2:z+d/2})}
function shelf(x,z,ry=0){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  for(let i=0;i<4;i++)box(M.metal,1.8,.06,.45,0,.35+i*.55,0,g);
  box(M.metal,.06,2,.45,-.87,1,0,g);box(M.metal,.06,2,.45,.87,1,0,g);
  for(let i=0;i<10;i++)box([M.red,M.sheet,M.wood,M.gown][i%4],.16,.3,.3,-.7+(i%5)*.35,.55+Math.floor(i/5)*1.1,0,g);
  colliders.push({x1:x-.95,z1:z-.3,x2:x+.95,z2:z+.3})}
function locker(x,z,ry=0){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  box(M.gown,.9,2.1,.55,0,1.05,0,g);
  for(let i=0;i<4;i++)box(M.dark,.6,.05,.03,0,1.55+i*.13,.29,g);
  box(M.metal,.05,.3,.05,.32,1.05,.3,g);
  colliders.push({x1:x-.5,z1:z-.35,x2:x+.5,z2:z+.35});
  return{x,z,ry,group:g}}
const lockers=[locker(-14,1.55),locker(6,-1.55),locker(14,1.55),locker(-8,-9.5),locker(8,9.5)];
// ward (start)
bed(-18.5,6);bed(-18.5,10);bed(-14,12.5);table(-16,4);shelf(-13,13.4);
// pharmacy / xray / office
shelf(-18,-13.4);shelf(-15,-13.4);table(-16,-6);
bed(-8,-10);box(M.dark,2.4,2.6,.3,-8,1.3,-13.7,scene,true);
box(M.whiteGlow,1.2,1.5,.05,-8,1.6,-13.52);
table(0,-12.5,2.4,1);shelf(3,-13.4);box(M.dark,.9,1.1,.9,-2.5,.55,-6,scene,true);
// operating / morgue
bed(8,-9);box(M.metal,.14,1.6,.14,8,.8,-11.2);cyl(M.whiteGlow,.55,.14,8,2.15,-10.4);
table(5.5,-12.8,1.6,.7);shelf(11,-13.4);
for(let i=0;i<4;i++){box(M.metal,1,1.9,.15,13.6+i*1.7,1.05,-13.8,scene,true);
  box(M.dark,.7,.5,.05,13.6+i*1.7,1.35,-13.7)}
bed(16,-7);
// bathrooms / storage / archive / boiler
for(let i=0;i<3;i++){box(M.bed,.7,.85,.6,-10+i*2.2,.42,13.4,scene,true);
  const mir=box(M.metal,1,1.3,.05,-10+i*2.2,1.7,13.82)}
shelf(-2,13.4);shelf(1,13.4);shelf(0,6);table(-2.5,10);
shelf(6,13.4);shelf(9,13.4);shelf(8,6);table(11,10);
cyl(M.dark,1.1,2.6,14,1.3,11);cyl(M.dark,1.1,2.6,17.5,1.3,11);
box(M.red,1.4,1.1,.5,16,.55,5,scene,true);
colliders.push({x1:12.8,z1:9.8,x2:15.2,z2:12.2},{x1:16.3,z1:9.8,x2:18.7,z2:12.2});
// corridor benches / wheelchairs (simple, grounded)
for(const x of[-10,0,10]){box(M.wood,2,.1,.6,x,.48,1.55,scene,true);
  box(M.dark,.08,.48,.5,x-.85,.24,1.55);box(M.dark,.08,.48,.5,x+.85,.24,1.55)}

/* ===== elevator + fuse panel (east corridor end) ===== */
box(M.metal,.3,2.6,2.4,19.8,1.3,0,scene,true);
const elevL=box(M.dark,.12,2.4,1.05,19.62,1.2,-.54);
const elevR=box(M.dark,.12,2.4,1.05,19.62,1.2,.54);
sign('المصعد',18.6,-1.86,0);
box(M.dark,.7,1.1,.18,18.2,1.45,-1.8,scene,true);
const panelLights=[];
for(let i=0;i<5;i++)panelLights.push(box(M.red,.09,.09,.05,18.02+i*.1,1.75,-1.69));

/* ===== audio: all original WebAudio ===== */
let AC=null,master=null,chaseGain=null,ambGain=null;
function audio(){
  if(AC)return;AC=new(window.AudioContext||window.webkitAudioContext)();
  master=AC.createGain();master.gain.value=S.volume;master.connect(AC.destination);
  // ambient drone
  ambGain=AC.createGain();ambGain.gain.value=.05;ambGain.connect(master);
  for(const f of[55,55.7,110.3]){const o=AC.createOscillator(),g=AC.createGain();
    o.type='sine';o.frequency.value=f;g.gain.value=.33;o.connect(g);g.connect(ambGain);o.start()}
  // chase music: pulsing low strings + dissonant high tone, gain by state
  chaseGain=AC.createGain();chaseGain.gain.value=0;chaseGain.connect(master);
  const pulse=AC.createOscillator(),pg=AC.createGain(),lfo=AC.createOscillator(),lg=AC.createGain();
  pulse.type='sawtooth';pulse.frequency.value=73.4;
  const pf=AC.createBiquadFilter();pf.type='lowpass';pf.frequency.value=420;
  lfo.frequency.value=2.4;lg.gain.value=.5;lfo.connect(lg);lg.connect(pg.gain);
  pg.gain.value=.55;pulse.connect(pf);pf.connect(pg);pg.connect(chaseGain);pulse.start();lfo.start();
  for(const f of[622,659]){const o=AC.createOscillator(),g=AC.createGain();
    o.type='triangle';o.frequency.value=f;g.gain.value=.045;o.connect(g);g.connect(chaseGain);o.start()}
}
function tone(f,dur,type='sine',vol=.2,slide=0){
  if(!AC)return;const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;
  o.type=type;o.frequency.setValueAtTime(f,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(master);o.start();o.stop(t+dur+.02);
}
function noise(dur,vol=.2,freq=800){
  if(!AC)return;const n=AC.createBufferSource(),buf=AC.createBuffer(1,AC.sampleRate*dur,AC.sampleRate);
  const d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);
  n.buffer=buf;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;
  const g=AC.createGain();g.gain.value=vol;n.connect(f);f.connect(g);g.connect(master);n.start();
}
const sfx={
  click:()=>tone(660,.07,'triangle',.12),
  pickup:()=>{tone(523,.12,'triangle',.18);setTimeout(()=>tone(784,.16,'triangle',.18),90)},
  door:()=>{noise(.45,.14,320);tone(90,.4,'sawtooth',.05,-30)},
  locked:()=>{tone(160,.15,'square',.12);setTimeout(()=>tone(140,.18,'square',.12),130)},
  step:run=>noise(.07,run?.10:.05,run?500:380),
  heart:()=>{tone(58,.16,'sine',.5);setTimeout(()=>tone(50,.13,'sine',.35),170)},
  scream:()=>{tone(1400,.8,'sawtooth',.32,-950);noise(.7,.3,1800)},
  whisper:()=>noise(.9,.16,2400),
  beep:()=>tone(990,.14,'sine',.2),
  fuse:()=>{tone(392,.15,'triangle',.2);setTimeout(()=>tone(587,.2,'triangle',.2),120)},
  ding:()=>tone(1175,.7,'sine',.22),
  locker:()=>{noise(.3,.2,700);tone(120,.25,'square',.08,-40)},
};

/* ===== monster: articulated, animated walk ===== */
function buildMonster(){
  const g=new THREE.Group();
  const torso=box(M.gown,.62,1.05,.34,0,1.45,0,g);
  box(M.red,.3,.5,.36,0,1.35,0,g); // stained front
  const head=new THREE.Group();head.position.set(0,2.05,0);g.add(head);
  const skull=new THREE.Mesh(new THREE.SphereGeometry(.27,12,10),M.skin);
  skull.scale.set(.85,1.25,.9);skull.position.y=.22;head.add(skull);
  box(M.black,.09,.13,.03,-.1,.28,.23,head);box(M.black,.09,.13,.03,.1,.28,.23,head);
  box(M.black,.05,.22,.03,-.1,.08,.23,head);box(M.black,.05,.22,.03,.1,.08,.23,head);
  box(M.black,.16,.2,.03,0,-.08,.22,head); // open mouth
  function arm(side){
    const sh=new THREE.Group();sh.position.set(.38*side,1.9,0);g.add(sh);
    box(M.gown,.16,.72,.16,0,-.36,0,sh);
    const el=new THREE.Group();el.position.set(0,-.72,0);sh.add(el);
    box(M.skin,.12,.68,.12,0,-.34,0,el);
    box(M.skin,.16,.22,.05,0,-.78,0,el);
    return{sh,el};
  }
  function leg(side){
    const hip=new THREE.Group();hip.position.set(.17*side,.95,0);g.add(hip);
    box(M.dark,.2,.95,.2,0,-.47,0,hip);
    box(M.black,.2,.09,.34,0,-.93,.06,hip);
    return hip;
  }
  const aL=arm(-1),aR=arm(1),lL=leg(-1),lR=leg(1);
  scene.add(g);
  return{g,head,aL,aR,lL,lR,phase:0};
}
const mon=buildMonster();
const monster={x:14,z:0,yaw:0,state:'wander',tx:14,tz:0,path:[],repath:0,speed:1.5,
  seenHideAt:-99,lastSeen:-99};
function animateMonster(dt,moving,chasing){
  mon.phase+=dt*(chasing?9:6)*(moving?1:.25);
  const p=mon.phase,s=moving?Math.sin(p):Math.sin(p)*.15;
  mon.lL.rotation.x=s*.75;mon.lR.rotation.x=-s*.75;
  mon.aL.sh.rotation.x=-s*.6-(chasing?.9:.15);mon.aR.sh.rotation.x=s*.6-(chasing?.9:.15);
  mon.aL.el.rotation.x=-.35-Math.max(0,s)*.4;mon.aR.el.rotation.x=-.35-Math.max(0,-s)*.4;
  mon.g.position.set(monster.x,moving?Math.abs(Math.sin(p))*.06:0,monster.z);
  mon.g.rotation.y=monster.yaw;
  mon.g.rotation.z=moving?Math.sin(p)*.045:Math.sin(performance.now()*.001)*.02;
  mon.head.rotation.z=Math.sin(performance.now()*.0007)*.16;
  mon.head.rotation.x=chasing?.28:.1;
}

/* ===== pathfinding on 1m grid ===== */
const GW=40,GH=28;
function cellBlocked(cx,cz){
  const x=cx-19.5,z=cz-13.5;
  for(const c of colliders){
    if(doors.some(d=>d.collider===c))continue; // monster opens doors
    if(x>c.x1-.35&&x<c.x2+.35&&z>c.z1-.35&&z<c.z2+.35)return true;
  }return false;
}
function findPath(sx,sz,tx,tz){
  const s=[clamp(Math.floor(sx+20),0,39),clamp(Math.floor(sz+14),0,27)];
  const t=[clamp(Math.floor(tx+20),0,39),clamp(Math.floor(tz+14),0,27)];
  const key=(x,z)=>z*GW+x,prev=new Map(),q=[s],seen=new Set([key(...s)]);
  while(q.length){const[x,z]=q.shift();
    if(x===t[0]&&z===t[1]){const path=[];let k=key(x,z);
      while(k!==undefined){path.push([k%GW-19.5,Math.floor(k/GW)-13.5]);k=prev.get(k)}
      return path.reverse()}
    for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,nz=z+dz;
      if(nx<0||nz<0||nx>=GW||nz>=GH||seen.has(key(nx,nz)))continue;
      if(cellBlocked(nx,nz)&&!(nx===t[0]&&nz===t[1]))continue;
      seen.add(key(nx,nz));prev.set(key(nx,nz),key(x,z));q.push([nx,nz]);
    }}
  return[];
}
function los(x1,z1,x2,z2){
  const steps=Math.ceil(Math.hypot(x2-x1,z2-z1)*3);
  for(let i=1;i<steps;i++){const t=i/steps,x=lerp(x1,x2,t),z=lerp(z1,z2,t);
    for(const c of colliders){
      const d=doors.find(dd=>dd.collider===c);
      if(d&&d.open>.6)continue;
      if(x>c.x1&&x<c.x2&&z>c.z1&&z<c.z2)return false;
    }}return true;
}

/* ===== game state ===== */
const G={mode:'menu',x:-16,z:8,yaw:2.6,pitch:0,battery:100,flashOn:true,
  fuses:0,installed:0,card:false,hidden:null,hideSeen:false,time:0,
  scareDone:{},elevatorOpen:false,dead:false};
const items=[];
function addItem(kind,x,z,label,data={}){
  const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  if(kind==='fuse'){box(M.amberGlow,.16,.42,.16,0,.95,0,g);box(M.metal,.2,.1,.2,0,1.2,0,g);
    box(M.dark,.5,.9,.5,0,.45,0,g)}
  if(kind==='battery'){box(M.greenGlow,.14,.3,.14,0,.85,0,g);box(M.dark,.4,.7,.4,0,.35,0,g)}
  if(kind==='card'){box(M.red,.34,.02,.22,0,.83,0,g)}
  if(kind==='file'){box(M.bed,.4,.03,.55,0,.83,0,g)}
  const it={kind,x,z,label,g,taken:false,...data};items.push(it);return it;
}
addItem('fuse',-16,-11,'فيوز الصيدلية');
addItem('fuse',-6,-12,'فيوز الأشعة');
addItem('fuse',0,11,'فيوز المخزن');
addItem('fuse',10,-12,'فيوز العمليات');
addItem('fuse',18,-11,'فيوز المشرحة');
addItem('card',0,-12.5,'البطاقة الحمراء');
addItem('battery',-16,4,'بطارية');addItem('battery',8,6,'بطارية');
addItem('battery',-8,10,'بطارية');addItem('battery',16,5,'بطارية');
const FILES=[
 ['ملف مريض ١','أُغلق مستشفى النور بعد اختفاء سبعة مرضى في ليلة واحدة. لم يُعثر عليهم أبداً.'],
 ['ملف مريض ٢','المريض صفر لا ينام. يسمع الركض من آخر الممر. امشِ بهدوء… أو اختبئ في خزانة.'],
 ['ملف مريض ٣','إذا ناظرته بالمصباح تجمّد، لكن بطاريتك تموت أسرع. لا تناظره طويلاً.'],
 ['ملف مريض ٤','البطاقة الحمراء في المكتب. غرفة العمليات لا تفتح بدونها.'],
 ['ملف مريض ٥','المشرحة لا تفتح إلا بعد فيوزين. كأن الباب نفسه يخاف مما خلفه.'],
 ['ملف المريض صفر','الاسم: …اسمك أنت. تاريخ الدخول: قبل ٢٨ سنة. الحالة: لم يغادر بعد.'],
];
addItem('file',-16,4,'ملف مريض',{file:0});
addItem('file',-8,-6,'ملف مريض',{file:1});
addItem('file',0,-12.5,'ملف مريض',{file:3});
addItem('file',8,10,'ملف مريض',{file:2});
addItem('file',5.5,-12.8,'ملف مريض',{file:4});
addItem('file',11,10,'ملف المريض صفر',{file:5});

function toast(msg,ms=3200){const t=$('toast');t.textContent=msg;t.classList.remove('hidden');
  clearTimeout(t._h);t._h=setTimeout(()=>t.classList.add('hidden'),ms)}
function objective(t){$('objText').textContent=t}
function refreshHUD(){
  $('fuseStat').textContent=`🔌 ${ar(G.fuses+G.installed)}/٥`;
  $('batteryStat').textContent=`🔋 ${ar(Math.round(G.battery))}٪`;
  if(G.installed>=5)objective('ادخل المصعد واهرب!');
  else if(G.fuses>0)objective(`ركّب الفيوزات في اللوحة جنب المصعد (${ar(G.installed)}/٥ مركّبة)`);
  else objective(`ابحث عن الفيوزات (${ar(G.installed)}/٥ مركّبة)`);
}
function save(){localStorage.setItem('hh2_save',JSON.stringify(
  {x:G.x,z:G.z,fuses:G.fuses,installed:G.installed,card:G.card,battery:G.battery,
   taken:items.map(i=>i.taken)}))}
function loadSave(){try{return JSON.parse(localStorage.getItem('hh2_save'))}catch{return null}}

/* ===== jumpscares ===== */
function jumpscare(kind){
  if(S.scare==='off'||G.scareDone[kind])return;G.scareDone[kind]=true;
  if(kind==='face'||kind==='catch'){
    $('scareFace').textContent=kind==='catch'?'👹':'👁️';
    $('jumpscare').classList.remove('hidden');sfx.scream();
    setTimeout(()=>$('jumpscare').classList.add('hidden'),S.scare==='light'?350:650);
  }else if(kind==='mirror'){sfx.whisper();toast('…انعكاسك تأخر عنك بخطوة',2600)}
  else if(kind==='heart'){for(let i=0;i<4;i++)setTimeout(sfx.beep,i*420);
    toast('جهاز القلب اشتغل… الغرفة فاضية',2800)}
  else if(kind==='dark'){G.flashOn=false;sfx.whisper();
    setTimeout(()=>{if(G.battery>0)G.flashOn=true},2000);
    toast('المصباح انطفأ… وسمعت همساً جنب أذنك',2800)}
}

/* ===== interaction ===== */
function nearestInteract(){
  if(G.hidden)return{label:'اخرج من الخزانة',act:exitHide};
  let best=null,bd=2.4*2.4;
  for(const it of items){if(it.taken)continue;const d=dist2(G.x,G.z,it.x,it.z);
    if(d<bd){bd=d;best={label:`خذ ${it.label}`,act:()=>takeItem(it)}}}
  for(const d of doors){const dd=dist2(G.x,G.z,d.cx,d.z);
    if(dd<bd){bd=dd;best={label:d.target>0?'أغلق الباب':`افتح باب ${d.name}`,act:()=>toggleDoor(d)}}}
  for(const l of lockers){const dd=dist2(G.x,G.z,l.x,l.z);
    if(dd<bd){bd=dd;best={label:'اختبئ في الخزانة',act:()=>enterHide(l)}}}
  const pd=dist2(G.x,G.z,18.2,-1.8);
  if(pd<bd&&G.fuses>0)best={label:'ركّب الفيوزات',act:installFuses};
  const ed=dist2(G.x,G.z,19.4,0);
  if(ed<bd&&G.elevatorOpen)best={label:'ادخل المصعد',act:win};
  return best;
}
function takeItem(it){
  if(it.kind==='file'){const[t,b]=FILES[it.file];
    $('fileTitle').textContent=t;$('fileBody').textContent=b;
    $('fileView').classList.remove('hidden');G.mode='file';sfx.click();
    it.taken=true;it.g.visible=false;save();return}
  it.taken=true;it.g.visible=false;sfx.pickup();
  if(it.kind==='fuse'){G.fuses++;toast(`أخذت ${it.label} 🔌 (${ar(G.fuses+G.installed)}/٥)`);
    monster.speed+=.12;}
  if(it.kind==='battery'){G.battery=clamp(G.battery+45,0,100);toast('بطارية +٤٥٪ 🔋')}
  if(it.kind==='card'){G.card=true;toast('أخذت البطاقة الحمراء 🟥 تفتح غرفة العمليات')}
  refreshHUD();save();
}
function toggleDoor(d){
  if(d.target===0&&d.locked==='card'&&!G.card){sfx.locked();toast('مقفل 🔒 يحتاج البطاقة الحمراء من المكتب');return}
  if(d.target===0&&d.locked==='fuses2'&&G.fuses+G.installed<2){sfx.locked();
    toast('المشرحة مقفلة… تحتاج فيوزين أولاً');return}
  d.target=d.target>0?0:1;sfx.door();
  if(d.name==='الحمّامات'&&d.target===1)jumpscare('mirror');
  if(d.name==='العنبر'&&d.target===1&&G.time>20)jumpscare('face');
}
function installFuses(){
  while(G.fuses>0&&G.installed<5){G.fuses--;G.installed++;
    panelLights[G.installed-1].material=M.greenGlow}
  sfx.fuse();refreshHUD();save();
  if(G.installed>=5){G.elevatorOpen=true;sfx.ding();
    toast('الكهرباء رجعت! المصعد يفتح… اهرب! 🛗',4500);monster.speed+=.5;
    monster.state='chase'}
  else toast(`ركّبت الفيوزات (${ar(G.installed)}/٥)`);
}
function enterHide(l){
  const seen=monster.state==='chase'&&dist2(monster.x,monster.z,G.x,G.z)<256&&los(monster.x,monster.z,G.x,G.z);
  G.hidden=l;G.hideSeen=seen;G.x=l.x;G.z=l.z+.1;
  $('lockerView').classList.add('on');sfx.locker();
  toast(seen?'رآك تدخل! 😱':'اختبأت… لا تتحرك ولا تصدر صوتاً',2600);
  if(!seen&&monster.state==='chase'){monster.state='search';monster.repath=0}
}
function exitHide(){G.hidden=null;G.z+= (G.z<0?1.1:-1.1);
  $('lockerView').classList.remove('on');sfx.locker()}
function win(){G.mode='end';$('endTitle').textContent='هربت! 🛗';
  $('endBody').textContent='أغلق باب المصعد على وجه المريض صفر. لكن ملفك ما زال هناك… باسمك، منذ ٢٨ سنة.';
  $('end').classList.remove('hidden');localStorage.removeItem('hh2_save');
  if(chaseGain)chaseGain.gain.value=0}
function die(){if(G.dead)return;G.dead=true;jumpscare('catch');
  $('damage').style.opacity=1;
  setTimeout(()=>{G.mode='end';$('endTitle').textContent='أمسك بك المريض صفر 👹';
    $('endBody').textContent='صرختك انضمت لأصوات المستشفى. جرّب: امشِ بهدوء، واختبئ في الخزائن، ولا تركض إلا عند الحاجة.';
    $('end').classList.remove('hidden');$('damage').style.opacity=0;
    if(chaseGain)chaseGain.gain.value=0},750)}

/* ===== input: keyboard/mouse + touch ===== */
const keys={};let joyVec={x:0,y:0},running=false;
addEventListener('keydown',e=>{keys[e.code]=true;
  if(e.code==='KeyE')doInteract();
  if(e.code==='KeyF')toggleFlash();
  if(e.code==='KeyH')hideKey();
  if(e.code==='Escape'&&G.mode==='play')pauseGame()});
addEventListener('keyup',e=>keys[e.code]=false);
function toggleFlash(){if(G.battery>0){G.flashOn=!G.flashOn;sfx.click()}}
function hideKey(){if(G.hidden)exitHide();
  else{let best=null,bd=9;for(const l of lockers){const d=dist2(G.x,G.z,l.x,l.z);
    if(d<bd){bd=d;best=l}}if(best)enterHide(best);else toast('لا خزانة قريبة للاختباء')}}
function doInteract(){if(G.mode!=='play')return;const n=nearestInteract();if(n)n.act()}
$('game').addEventListener('click',()=>{if(G.mode==='play'&&!isTouch)
  $('game').requestPointerLock?.()});
addEventListener('mousemove',e=>{if(document.pointerLockElement&&G.mode==='play'){
  G.yaw-=e.movementX*.0022*S.sens;G.pitch=clamp(G.pitch-e.movementY*.0022*S.sens,-1.2,1.2)}});
const isTouch=matchMedia('(pointer:coarse)').matches||'ontouchstart'in window;

/* touch look + joystick */
let lookId=null,lookLast=null,joyId=null;
addEventListener('touchstart',e=>{
  if(G.mode!=='play'||document.body.classList.contains('editing'))return;
  for(const t of e.changedTouches){
    if(t.target.closest('.ctl')||t.target.closest('button'))continue;
    if(lookId===null){lookId=t.identifier;lookLast=[t.clientX,t.clientY]}
  }},{passive:false});
addEventListener('touchmove',e=>{
  if(document.body.classList.contains('editing'))return;
  for(const t of e.changedTouches){
    if(t.identifier===lookId&&G.mode==='play'){
      G.yaw-=(t.clientX-lookLast[0])*.0045*S.sens;
      G.pitch=clamp(G.pitch-(t.clientY-lookLast[1])*.0045*S.sens,-1.2,1.2);
      lookLast=[t.clientX,t.clientY];e.preventDefault()}
    if(t.identifier===joyId){joyMove(t);e.preventDefault()}
  }},{passive:false});
addEventListener('touchend',e=>{for(const t of e.changedTouches){
  if(t.identifier===lookId)lookId=null;
  if(t.identifier===joyId){joyId=null;joyVec={x:0,y:0};
    $('joyKnob').style.transform='translate(-50%,-50%)'}}});
function joyMove(t){const r=$('joy').getBoundingClientRect();
  let dx=t.clientX-(r.left+r.width/2),dy=t.clientY-(r.top+r.height/2);
  const m=Math.hypot(dx,dy),max=r.width/2-8;
  if(m>max){dx*=max/m;dy*=max/m}
  joyVec={x:dx/max,y:dy/max};
  $('joyKnob').style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`}
$('joy').addEventListener('touchstart',e=>{if(document.body.classList.contains('editing'))return;
  joyId=e.changedTouches[0].identifier;joyMove(e.changedTouches[0]);e.preventDefault()},{passive:false});
function bindBtn(id,down,up){const el=$(id);
  el.addEventListener('touchstart',e=>{if(document.body.classList.contains('editing'))return;
    e.preventDefault();down()},{passive:false});
  if(up)el.addEventListener('touchend',e=>{e.preventDefault();up()},{passive:false});
  el.addEventListener('mousedown',()=>{if(!document.body.classList.contains('editing'))down()});
  if(up)el.addEventListener('mouseup',up);}
bindBtn('actBtn',doInteract);
bindBtn('flashBtn',toggleFlash);
bindBtn('hideBtn',hideKey);
bindBtn('runBtn',()=>{running=true;$('runBtn').classList.add('on')},
  ()=>{running=false;$('runBtn').classList.remove('on')});

/* ===== movement + collision ===== */
function collide(x,z,r=.34){
  for(const c of colliders){
    const d=doors.find(dd=>dd.collider===c);
    if(d&&d.open>.55)continue;
    if(x>c.x1-r&&x<c.x2+r&&z>c.z1-r&&z<c.z2+r)return true;
  }return false;
}
let stepT=0,heartT=0;
function updatePlayer(dt){
  if(G.hidden)return;
  let mx=0,mz=0;
  if(keys.KeyW||keys.ArrowUp)mz-=1; if(keys.KeyS||keys.ArrowDown)mz+=1;
  if(keys.KeyA||keys.ArrowLeft)mx-=1; if(keys.KeyD||keys.ArrowRight)mx+=1;
  mx+=joyVec.x;mz+=joyVec.y;
  const m=Math.hypot(mx,mz);if(m<.12)return;
  mx/=Math.max(1,m);mz/=Math.max(1,m);
  const run=running||keys.ShiftLeft||keys.ShiftRight;
  const sp=run?4.6:2.5;
  const sin=Math.sin(G.yaw),cos=Math.cos(G.yaw);
  const vx=(mx*cos-mz*sin)*sp*dt, vz=(-mx*sin-mz*cos)*sp*dt;
  if(!collide(G.x+vx,G.z))G.x+=vx;
  if(!collide(G.x,G.z+vz))G.z+=vz;
  G.x=clamp(G.x,-19.4,19.4);G.z=clamp(G.z,-13.4,13.4);
  stepT-=dt*(run?1.7:1);
  if(stepT<=0){stepT=.42;sfx.step(run);
    if(run&&dist2(G.x,G.z,monster.x,monster.z)<170&&monster.state!=='chase'){
      monster.state='search';monster.tx=G.x;monster.tz=G.z;monster.repath=0}}
  // zone jumpscares
  if(G.z>10&&G.x>-12&&G.x<-4)jumpscare('heart');
  if(Math.abs(G.z)<2&&Math.abs(G.x)<2)jumpscare('dark');
}

/* ===== monster AI ===== */
function updateMonster(dt){
  const d=Math.sqrt(dist2(G.x,G.z,monster.x,monster.z));
  const seen=!G.hidden&&d<15&&los(monster.x,monster.z,G.x,G.z);
  if(seen){monster.state='chase';monster.lastSeen=G.time;monster.tx=G.x;monster.tz=G.z}
  if(G.hidden&&G.hideSeen){monster.state='chase';monster.tx=G.hidden.x;monster.tz=G.hidden.z}
  if(monster.state==='chase'&&!seen&&G.time-monster.lastSeen>4&&!G.hideSeen)
    monster.state='search';
  // flashlight freeze
  let frozen=false;
  if(seen&&G.flashOn&&G.battery>0){
    const toMon=Math.atan2(-(monster.x-G.x),-(monster.z-G.z));
    let diff=Math.abs(((toMon-G.yaw+Math.PI*3)%(Math.PI*2))-Math.PI);
    if(diff<.5){frozen=true;G.battery=clamp(G.battery-dt*4.5,0,100)}
  }
  monster.repath-=dt;
  if(monster.state==='wander'&&monster.repath<=0){
    monster.tx=-16+Math.random()*32;monster.tz=(Math.random()<.6?0:(Math.random()<.5?-8:8));
    monster.path=findPath(monster.x,monster.z,monster.tx,monster.tz);monster.repath=6;
  }
  if((monster.state==='chase'||monster.state==='search')&&monster.repath<=0){
    monster.path=findPath(monster.x,monster.z,monster.tx,monster.tz);monster.repath=.6;
  }
  let moving=false;
  if(!frozen&&monster.state==='chase'&&seen&&d>.7){
    const dx=G.x-monster.x,dz=G.z-monster.z,dd=Math.hypot(dx,dz);
    const sp=monster.speed+1.15;
    monster.x+=dx/dd*sp*dt;monster.z+=dz/dd*sp*dt;
    monster.yaw=Math.atan2(dx,dz);moving=true;
  }
  else if(!frozen&&monster.path.length){
    const[px,pz]=monster.path[0];
    const dx=px-monster.x,dz=pz-monster.z,dd=Math.hypot(dx,dz);
    if(dd<.25)monster.path.shift();
    else{
      const sp=monster.state==='chase'?monster.speed+1.15:monster.speed;
      monster.x+=dx/dd*sp*dt;monster.z+=dz/dd*sp*dt;
      monster.yaw=Math.atan2(dx,dz);moving=true;
      for(const dr of doors)if(Math.abs(dr.cx-monster.x)<1.2&&Math.abs(dr.z-monster.z)<1.2
        &&dr.target===0&&!dr.locked){dr.target=1;sfx.door()}
    }
  }
  if(monster.state==='search'&&!monster.path.length)monster.state='wander';
  animateMonster(dt,moving,monster.state==='chase');
  // chase music + heartbeat by proximity/state
  if(chaseGain){
    const target=monster.state==='chase'?.5:(d<7?.16:0);
    chaseGain.gain.value=lerp(chaseGain.gain.value,target,dt*2.2);
  }
  heartT-=dt;
  if(d<9&&heartT<=0){heartT=clamp(d/9,.45,1.1);sfx.heart()}
  $('damage').style.opacity=monster.state==='chase'&&d<4?.35:0;
  // catch
  if(G.hidden&&G.hideSeen&&dist2(monster.x,monster.z,G.hidden.x,G.hidden.z)<1.7)die();
  else if(!G.hidden&&d<.85)die();
}

/* ===== doors animation ===== */
function updateDoors(dt){
  for(const d of doors){
    d.open=lerp(d.open,d.target,Math.min(1,dt*5));
    if(Math.abs(d.open-d.target)<.01)d.open=d.target;
    d.pivot.rotation.y=-d.open*1.85;
  }
  if(G.elevatorOpen){
    elevL.position.z=lerp(elevL.position.z,-1.25,dt*2);
    elevR.position.z=lerp(elevR.position.z,1.25,dt*2);
  }
}

/* ===== intro cinematic ===== */
const INTRO=[
 '…أين أنا؟ آخر ما أتذكره: ألم، وضوء أبيض، وصوت جهاز قلب.',
 'مستشفى النور. أُغلق قبل ٢٨ سنة… فلماذا أنا هنا؟',
 'الكهرباء مقطوعة. المصعد خربان. والمخرج الوحيد… تحت.',
 'اجمع ٥ فيوزات، شغّل المصعد، واهرب.',
 'واحذر: المريض صفر يسمع الركض. اختبئ في الخزائن إن اقترب.',
];
let introT=0,introIdx=-1;
function startIntro(){
  G.mode='intro';introT=0;introIdx=-1;
  $('menu').classList.add('hidden');$('intro').classList.remove('hidden');
  $('hud').classList.remove('hidden');if(isTouch)$('touch').classList.remove('hidden');
  audio();if(AC.state==='suspended')AC.resume();
}
function updateIntro(dt){
  introT+=dt;
  const idx=Math.min(INTRO.length-1,Math.floor(introT/2.6));
  if(idx!==introIdx){introIdx=idx;const el=$('introLine');
    el.classList.remove('on');
    setTimeout(()=>{el.textContent=INTRO[idx];el.classList.add('on')},250);
    if(idx===1)sfx.whisper();if(idx===3)sfx.beep()}
  const t=clamp(introT/(INTRO.length*2.6),0,1),e=t*t*(3-2*t);
  // camera: corridor east -> ward bed -> player eyes
  const px=lerp(16,-16,e),pz=lerp(0,8,Math.max(0,e*1.4-.4));
  camera.position.set(px,lerp(2.2,1.62,e),pz);
  camera.lookAt(lerp(-16,-13,e),1.3,lerp(0,8,e));
  if(introT>INTRO.length*2.6+.4)endIntro();
}
function endIntro(){
  $('intro').classList.add('hidden');G.mode='play';
  G.x=-16;G.z=8;G.yaw=2.6;G.pitch=0;refreshHUD();
  toast('اصحيت في العنبر. ابحث عن الفيوزات 🔌',3600);
}
$('skipIntro').onclick=()=>{sfx.click();endIntro()};

/* ===== button position editor ===== */
const CTLS=['joy','runBtn','actBtn','flashBtn','hideBtn'];
function applyBtnPos(){
  const pos=JSON.parse(localStorage.getItem('hh2_btns')||'{}');
  for(const id of CTLS){const el=$(id);
    if(pos[id]){el.style.left=pos[id].x+'%';el.style.top=pos[id].y+'%';
      el.style.right='auto';el.style.bottom='auto';el.style.transform='translate(-50%,-50%)'}
    else{el.style.left=el.style.top=el.style.right=el.style.bottom=el.style.transform=''}}
}
function resetBtnPos(){localStorage.removeItem('hh2_btns');applyBtnPos();toast('رجعت الأزرار لأماكنها الأصلية')}
let dragEl=null;
for(const id of CTLS){const el=$(id);
  el.addEventListener('pointerdown',e=>{
    if(!document.body.classList.contains('editing'))return;
    dragEl=el;try{el.setPointerCapture(e.pointerId)}catch{}e.preventDefault()});
  el.addEventListener('pointermove',e=>{
    if(dragEl!==el)return;
    el.style.left=clamp(e.clientX/innerWidth*100,4,96)+'%';
    el.style.top=clamp(e.clientY/innerHeight*100,6,94)+'%';
    el.style.right='auto';el.style.bottom='auto';el.style.transform='translate(-50%,-50%)'});
  el.addEventListener('pointerup',()=>{if(dragEl===el)dragEl=null});
}
function setEditing(on){
  document.body.classList.toggle('editing',on);
  $('editBar').classList.toggle('hidden',!on);
  $('touch').classList.toggle('hidden',!on&&G.mode!=='play'&&G.mode!=='intro');
  if(on)$('touch').classList.remove('hidden');
}
$('editBtn').onclick=()=>{audio();sfx.click();$('settings').classList.add('hidden');setEditing(true)};
$('editDone').onclick=()=>{
  const pos={};
  for(const id of CTLS){const el=$(id),r=el.getBoundingClientRect();
    pos[id]={x:Math.round((r.left+r.width/2)/innerWidth*1000)/10,
             y:Math.round((r.top+r.height/2)/innerHeight*1000)/10}}
  localStorage.setItem('hh2_btns',JSON.stringify(pos));
  setEditing(false);sfx.pickup();toast('حُفظت أماكن الأزرار ✅');
  if(G.mode==='menu')$('menu').classList.remove('hidden');
};
$('editReset').onclick=resetBtnPos;
$('resetBtns').onclick=resetBtnPos;

/* ===== UI wiring ===== */
function showSettings(from){
  $('quality').value=S.quality;$('scare').value=S.scare;
  $('sens').value=S.sens;$('volume').value=S.volume;
  $('settings').classList.remove('hidden');$('settings').dataset.from=from;
}
$('settingsBtn').onclick=()=>{audio();sfx.click();showSettings('menu')};
$('pauseSettings').onclick=()=>{sfx.click();$('pause').classList.add('hidden');showSettings('pause')};
$('closeSettings').onclick=()=>{sfx.click();$('settings').classList.add('hidden');
  if($('settings').dataset.from==='pause')$('pause').classList.remove('hidden')};
$('quality').onchange=e=>{S.quality=e.target.value;saveSettings();applyQuality()};
$('scare').onchange=e=>{S.scare=e.target.value;saveSettings()};
$('sens').oninput=e=>{S.sens=+e.target.value;saveSettings()};
$('volume').oninput=e=>{S.volume=+e.target.value;saveSettings();
  if(master)master.gain.value=S.volume};
function pauseGame(){if(G.mode!=='play')return;G.mode='pause';
  $('pause').classList.remove('hidden');document.exitPointerLock?.()}
$('pauseBtn').onclick=pauseGame;
$('resumeBtn').onclick=()=>{sfx.click();$('pause').classList.add('hidden');G.mode='play'};
$('closeFile').onclick=()=>{sfx.click();$('fileView').classList.add('hidden');G.mode='play'};
function resetGame(){
  localStorage.removeItem('hh2_save');
  Object.assign(G,{x:-16,z:8,yaw:2.6,pitch:0,battery:100,flashOn:true,fuses:0,
    installed:0,card:false,hidden:null,hideSeen:false,time:0,scareDone:{},
    elevatorOpen:false,dead:false});
  for(const it of items){it.taken=false;it.g.visible=true}
  for(const d of doors){d.target=0;d.open=0}
  for(const p of panelLights)p.material=M.red;
  elevL.position.z=-.54;elevR.position.z=.54;
  monster.x=14;monster.z=0;monster.state='wander';monster.speed=1.5;monster.path=[];
  $('lockerView').classList.remove('on');$('end').classList.add('hidden');
  $('pause').classList.add('hidden');refreshHUD();
}
$('restartBtn').onclick=()=>{resetGame();startIntro()};
$('againBtn').onclick=()=>{resetGame();startIntro()};
$('startBtn').onclick=()=>{resetGame();startIntro()};
$('continueBtn').onclick=()=>{
  const s=loadSave();resetGame();
  if(s){G.x=s.x;G.z=s.z;G.fuses=s.fuses;G.installed=s.installed;G.card=s.card;
    G.battery=s.battery;
    s.taken.forEach((t,i)=>{if(items[i]){items[i].taken=t;items[i].g.visible=!t}});
    for(let i=0;i<G.installed;i++)panelLights[i].material=M.greenGlow;
    if(G.installed>=5)G.elevatorOpen=true;
  }
  $('menu').classList.add('hidden');audio();
  $('hud').classList.remove('hidden');if(isTouch)$('touch').classList.remove('hidden');
  G.mode='play';refreshHUD();toast('تابعت من حيث وقفت')};
if(loadSave())$('continueBtn').classList.remove('hidden');

/* ===== main loop ===== */
let last=performance.now(),fpsN=0,fpsT=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.1,(now-last)/1000);last=now;
  fpsN++;fpsT+=dt;
  if(fpsT>=.5){$('fpsStat').textContent=ar(Math.round(fpsN/fpsT))+' إطار';fpsN=0;fpsT=0}
  if(G.mode==='intro')updateIntro(dt);
  else if(G.mode==='play'){
    G.time+=dt;
    updatePlayer(dt);updateMonster(dt);
    if(G.flashOn&&G.battery>0){G.battery=clamp(G.battery-dt*.55,0,100);
      if(G.battery<=0){G.flashOn=false;toast('خلصت البطارية! ابحث عن بطارية 🔋')}}
    const n=nearestInteract(),p=$('prompt');
    if(n){p.textContent=(isTouch?'✋ ':'E — ')+n.label;p.classList.remove('hidden')}
    else p.classList.add('hidden');
    if(Math.floor(G.time*2)!==Math.floor((G.time-dt)*2))refreshHUD();
    camera.position.set(G.x,1.62+(G.hidden?-.15:0),G.z);
    camera.rotation.order='YXZ';camera.rotation.set(G.pitch,G.yaw,0);
  }else if(G.mode==='menu'){
    const t=now*.00008;
    camera.position.set(Math.sin(t)*10,1.7,0);
    camera.lookAt(14,1.4,0);
    monster.x=12+Math.sin(now*.0003)*2;monster.z=0;monster.yaw=-Math.PI/2;
    animateMonster(dt,true,false);
  }
  updateDoors(dt);
  // flashlight follows camera
  flash.position.copy(camera.position);
  const dir=new THREE.Vector3();camera.getWorldDirection(dir);
  flash.target.position.copy(camera.position).add(dir.multiplyScalar(8));
  flash.intensity=G.flashOn&&G.battery>0?(G.battery<18?(Math.random()<.25?18:55):60):0;
  glow.position.copy(camera.position);
  renderer.render(scene,camera);
}
applyBtnPos();applyQuality();refreshHUD();
animateMonster(0,false,false);
requestAnimationFrame(frame);
/* test hooks */
window.__hh={G,monster,items,doors,lockers,doInteract,enterHide,exitHide,
  toggleDoor,installFuses,startIntro,endIntro,setEditing,renderer,scene,
  get chaseGain(){return chaseGain?chaseGain.gain.value:-1}};
