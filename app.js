import * as THREE from 'three';

/* ============ المريض صفر — مستشفى الظلام ============ */
const $ = id => document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const rand=(a,b)=>a+Math.random()*(b-a);
const dist2=(ax,az,bx,bz)=>{const dx=ax-bx,dz=az-bz;return dx*dx+dz*dz;};
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

const settings = Object.assign({sens:100,quality:'med',vol:85,scare:'full'},
  JSON.parse(localStorage.getItem('pz_settings')||'{}'));
function saveSettings(){localStorage.setItem('pz_settings',JSON.stringify(settings));}

/* ---------- procedural textures ---------- */
function canvasTex(w,h,fn,rx=1,ry=1){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  fn(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  return t;
}
function grime(g,w,h,n,alpha){
  for(let i=0;i<n;i++){const x=Math.random()*w,y=Math.random()*h,r=rand(4,42);
    const gr=g.createRadialGradient(x,y,0,x,y,r);
    const dark=Math.random()<0.75;
    gr.addColorStop(0,dark?`rgba(28,30,24,${alpha*Math.random()})`:`rgba(90,80,55,${alpha*0.7*Math.random()})`);
    gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  for(let i=0;i<n/3;i++){ // streaks
    g.fillStyle=`rgba(30,34,28,${0.05+Math.random()*0.12})`;
    const x=Math.random()*w;g.fillRect(x,Math.random()*h*0.4,rand(1,4),rand(30,h*0.7));}
}
const texWall = canvasTex(512,512,(g,w,h)=>{
  g.fillStyle='#9aa294';g.fillRect(0,0,w,h);
  // upper plaster
  const grad=g.createLinearGradient(0,0,0,h*0.55);
  grad.addColorStop(0,'#aeb4a4');grad.addColorStop(1,'#98a08e');
  g.fillStyle=grad;g.fillRect(0,0,w,h*0.55);
  // lower tiles (hospital green)
  g.fillStyle='#5f7a6a';g.fillRect(0,h*0.55,w,h*0.45);
  const ts=64;
  for(let y=h*0.55;y<h;y+=ts)for(let x=0;x<w;x+=ts){
    const v=rand(-14,14);
    g.fillStyle=`rgb(${95+v},${122+v},${106+v})`;g.fillRect(x+2,y+2,ts-4,ts-4);
    g.fillStyle='rgba(255,255,255,0.10)';g.fillRect(x+2,y+2,ts-4,7);
    if(Math.random()<0.06){g.fillStyle='rgba(20,26,20,0.55)';g.fillRect(x+2,y+2,ts-4,ts-4);} // missing tile
  }
  g.fillStyle='#3d4a40';g.fillRect(0,h*0.55-5,w,10); // trim line
  g.strokeStyle='rgba(40,44,38,0.5)';g.lineWidth=2;
  for(let i=0;i<7;i++){g.beginPath();let x=Math.random()*w,y=0;g.moveTo(x,y);
    while(y<h*0.55){x+=rand(-16,16);y+=rand(18,50);g.lineTo(x,y);}g.stroke();} // cracks
  grime(g,w,h,90,0.5);
});
const texFloor = canvasTex(512,512,(g,w,h)=>{
  const ts=128;
  for(let y=0;y<h;y+=ts)for(let x=0;x<w;x+=ts){
    const dark=((x+y)/ts)%2===0, v=rand(-10,10);
    g.fillStyle=dark?`rgb(${52+v},${60+v},${58+v})`:`rgb(${168+v},${172+v},${160+v})`;
    g.fillRect(x,y,ts,ts);
    for(let i=0;i<260;i++){g.fillStyle=`rgba(${dark?200:40},${dark?210:45},${dark?200:40},${Math.random()*0.16})`;
      g.fillRect(x+Math.random()*ts,y+Math.random()*ts,2,2);} // speckle
    g.strokeStyle='rgba(18,20,18,0.8)';g.lineWidth=3;g.strokeRect(x,y,ts,ts);
  }
  grime(g,w,h,60,0.42);
},46,32);
const texCeil = canvasTex(256,256,(g,w,h)=>{
  g.fillStyle='#8d9186';g.fillRect(0,0,w,h);
  for(let i=0;i<2600;i++){g.fillStyle=`rgba(60,62,55,${Math.random()*0.35})`;
    g.fillRect(Math.random()*w,Math.random()*h,2,2);}
  g.strokeStyle='rgba(40,42,38,0.9)';g.lineWidth=5;g.strokeRect(0,0,w,h);
  grime(g,w,h,16,0.5);
},46,32);
const texDoor = canvasTex(256,512,(g,w,h)=>{
  g.fillStyle='#4e6257';g.fillRect(0,0,w,h);
  for(let i=0;i<46;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*0.14})`;
    g.fillRect(Math.random()*w,0,rand(1,3),h);} // grain
  g.strokeStyle='rgba(15,22,18,0.85)';g.lineWidth=8;
  g.strokeRect(22,26,w-44,h*0.42);g.strokeRect(22,h*0.56,w-44,h*0.38);
  g.fillStyle='rgba(180,220,225,0.85)';g.fillRect(38,44,w-76,h*0.34); // frosted window
  g.fillStyle='rgba(30,40,42,0.35)';
  for(let i=0;i<26;i++)g.fillRect(38+Math.random()*(w-76),44,rand(1,4),h*0.34);
  g.fillStyle='#222';g.fillRect(0,h-42,w,42); // kick plate
  grime(g,w,h,34,0.5);
});
const texMetal = canvasTex(256,256,(g,w,h)=>{
  g.fillStyle='#7d858a';g.fillRect(0,0,w,h);
  for(let i=0;i<120;i++){g.fillStyle=`rgba(255,255,255,${Math.random()*0.08})`;
    g.fillRect(0,Math.random()*h,w,1);}
  grime(g,w,h,26,0.4);
});
const texCurtain = canvasTex(256,256,(g,w,h)=>{
  for(let x=0;x<w;x+=16){const gr=g.createLinearGradient(x,0,x+16,0);
    gr.addColorStop(0,'#5d7268');gr.addColorStop(0.5,'#86a294');gr.addColorStop(1,'#4c6056');
    g.fillStyle=gr;g.fillRect(x,0,16,h);}
  grime(g,w,h,20,0.45);
},2,1);
const texSheet = canvasTex(256,256,(g,w,h)=>{
  g.fillStyle='#b9bcb0';g.fillRect(0,0,w,h);
  for(let i=0;i<36;i++){g.strokeStyle=`rgba(90,95,85,${Math.random()*0.3})`;g.lineWidth=rand(1,3);
    g.beginPath();g.moveTo(Math.random()*w,0);g.bezierCurveTo(Math.random()*w,h*0.3,Math.random()*w,h*0.7,Math.random()*w,h);g.stroke();}
  g.fillStyle='rgba(110,26,20,0.5)';
  g.beginPath();g.ellipse(w*0.62,h*0.4,26,15,0.5,0,7);g.fill(); // old stain
  grime(g,w,h,22,0.35);
});
function posterTex(title,lines,bg,fg){
  return canvasTex(256,340,(g,w,h)=>{
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.strokeStyle=fg;g.lineWidth=6;g.strokeRect(10,10,w-20,h-20);
    g.fillStyle=fg;g.textAlign='center';
    g.font='bold 44px Tahoma';g.fillText(title,w/2,86);
    g.font='26px Tahoma';
    lines.forEach((s,i)=>g.fillText(s,w/2,150+i*44));
    grime(g,w,h,26,0.55);
  });
}
function signTex(text,bg='#0d3b24',fg='#7dffb0'){
  return canvasTex(512,128,(g,w,h)=>{
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.fillStyle=fg;g.textAlign='center';g.font='bold 62px Tahoma';
    g.shadowColor=fg;g.shadowBlur=18;g.fillText(text,w/2,86);
  });
}

/* ---------- renderer / scene ---------- */
const renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x020403);
scene.fog=new THREE.FogExp2(0x050807,0.052);
const camera=new THREE.PerspectiveCamera(72,1,0.05,90);

function applyQuality(){
  const q=settings.quality;
  const dpr=q==='high'?Math.min(devicePixelRatio,2):q==='med'?Math.min(devicePixelRatio,1.5):1;
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled=q!=='low';
  if(flash)flash.castShadow=q!=='low';
  scene.traverse(o=>{if(o.material)o.material.needsUpdate=true;});
  resize();
}
function resize(){
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
addEventListener('resize',resize);

/* lights */
scene.add(new THREE.AmbientLight(0x2a3a33,0.55));
const hemi=new THREE.HemisphereLight(0x33443c,0x0a0c0a,0.5);scene.add(hemi);
const flash=new THREE.SpotLight(0xffe9c4,55,26,0.62,0.45,1.6);
flash.castShadow=true;flash.shadow.mapSize.set(1024,1024);
flash.shadow.bias=-0.002;flash.shadow.camera.near=0.15;flash.shadow.camera.far=26;
scene.add(flash);scene.add(flash.target);
const playerGlow=new THREE.PointLight(0xbfd8c8,1.6,5.5,1.8);scene.add(playerGlow);

/* ---------- hospital layout (grid) ---------- */
const CELL=2.2, GW=46, GH=32, WALL_H=3.25;
const floorSet=new Set();
const key=(x,z)=>x+','+z;
function rect(x0,z0,x1,z1){for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)floorSet.add(key(x,z));}
// corridors (loops)
rect(3,15,42,16);          // main
rect(5,5,40,6);            // north
rect(5,25,40,26);          // south
rect(5,5,6,26);            // west
rect(22,4,23,27);          // middle
rect(39,5,40,26);          // east
// rooms
rect(8,8,13,13);           // spawn ward
rect(15,8,20,13);          // pharmacy
rect(25,8,31,13);          // operating (keycard)
rect(33,8,37,13);          // x-ray
rect(8,18,13,23);          // bathroom
rect(15,18,20,23);         // storage
rect(25,18,31,23);         // morgue (2 fuses)
rect(33,18,37,23);         // office (keycard)
rect(25,1,31,3);           // records
rect(33,1,37,3);           // children ward
rect(15,28,20,30);         // boiler
rect(25,28,31,30);         // laundry
rect(41,14,42,17);         // elevator lobby
const isFloor=(x,z)=>floorSet.has(key(x,z));
const cellToWorld=(x,z)=>({x:(x-GW/2+0.5)*CELL,z:(z-GH/2+0.5)*CELL});
const worldToCell=(x,z)=>({x:Math.floor(x/CELL+GW/2),z:Math.floor(z/CELL+GH/2)});

/* doors: cell sits in the wall line; axis 'x' = door slab spans x (wall runs along x) */
const doorDefs=[
 {x:10,z:14,axis:'x',name:'جناح المرضى'},
 {x:17,z:14,axis:'x',name:'الصيدلية'},
 {x:28,z:14,axis:'x',name:'غرفة العمليات',lock:'keycard'},
 {x:35,z:14,axis:'x',name:'الأشعة'},
 {x:10,z:17,axis:'x',name:'الحمّامات'},
 {x:17,z:17,axis:'x',name:'المخزن'},
 {x:28,z:17,axis:'x',name:'المشرحة',lock:'fuses2'},
 {x:35,z:17,axis:'x',name:'المكتب'},
 {x:28,z:4, axis:'x',name:'الأرشيف'},
 {x:35,z:4, axis:'x',name:'جناح الأطفال'},
 {x:17,z:27,axis:'x',name:'غرفة الغلايات'},
 {x:28,z:27,axis:'x',name:'المغسلة',scare:'monitor'},
];
const doorCells=new Set(doorDefs.map(d=>key(d.x,d.z)));

/* colliders: {x0,z0,x1,z1,door?} */
const colliders=[];
function addCollider(cx,cz,hw,hd,extra={}){const c={x0:cx-hw,z0:cz-hd,x1:cx+hw,z1:cz+hd,...extra};colliders.push(c);return c;}

/* ---------- materials ---------- */
const M={
  wall:new THREE.MeshStandardMaterial({map:texWall,roughness:0.82,metalness:0.02}),
  floor:new THREE.MeshStandardMaterial({map:texFloor,roughness:0.28,metalness:0.12}),
  ceil:new THREE.MeshStandardMaterial({map:texCeil,roughness:0.95}),
  door:new THREE.MeshStandardMaterial({map:texDoor,roughness:0.7}),
  metal:new THREE.MeshStandardMaterial({map:texMetal,roughness:0.38,metalness:0.75}),
  darkMetal:new THREE.MeshStandardMaterial({color:0x3a4045,roughness:0.45,metalness:0.8}),
  sheet:new THREE.MeshStandardMaterial({map:texSheet,roughness:0.94}),
  curtain:new THREE.MeshStandardMaterial({map:texCurtain,roughness:0.95,side:THREE.DoubleSide}),
  plastic:new THREE.MeshStandardMaterial({color:0x9fb4ac,roughness:0.55}),
  white:new THREE.MeshStandardMaterial({color:0xc9cdc2,roughness:0.6}),
  black:new THREE.MeshStandardMaterial({color:0x14161a,roughness:0.6}),
  wood:new THREE.MeshStandardMaterial({color:0x6b4e33,roughness:0.85}),
  red:new THREE.MeshStandardMaterial({color:0x7e1f1a,roughness:0.6}),
  skin:new THREE.MeshStandardMaterial({color:0x9a917e,roughness:0.92}),
  gown:new THREE.MeshStandardMaterial({color:0x39473f,roughness:0.98}),
};
const boxGeo=new THREE.BoxGeometry(1,1,1);
function box(mat,w,h,d,x,y,z,ry=0,parent=scene,shadow=true){
  const m=new THREE.Mesh(boxGeo,mat);
  m.scale.set(w,h,d);m.position.set(x,y,z);m.rotation.y=ry;
  m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
function cyl(mat,r0,r1,h,x,y,z,parent=scene,seg=14){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,h,seg),mat);
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}

/* floor + ceiling */
{
  const f=new THREE.Mesh(new THREE.PlaneGeometry(GW*CELL,GH*CELL),M.floor);
  f.rotation.x=-Math.PI/2;f.receiveShadow=true;scene.add(f);
  const c=new THREE.Mesh(new THREE.PlaneGeometry(GW*CELL,GH*CELL),M.ceil);
  c.rotation.x=Math.PI/2;c.position.y=WALL_H;scene.add(c);
}
/* walls as instanced panels */
{
  const panels=[];
  for(const k of floorSet){
    const [x,z]=k.split(',').map(Number);
    const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
    for(const [dx,dz] of dirs){
      const nx=x+dx,nz=z+dz;
      if(isFloor(nx,nz)||doorCells.has(key(nx,nz)))continue;
      if(x===42&&(z===15||z===16)&&dx===1)continue; // elevator opening
      const w=cellToWorld(x,z);
      panels.push({x:w.x+dx*CELL/2,z:w.z+dz*CELL/2,rot:dx!==0?Math.PI/2:0});
      // collider for this wall edge
      if(dx!==0)addCollider(w.x+dx*CELL/2,w.z,0.12,CELL/2);
      else addCollider(w.x,w.z+dz*CELL/2,CELL/2,0.12);
    }
  }
  const inst=new THREE.InstancedMesh(new THREE.BoxGeometry(CELL,WALL_H,0.22),M.wall,panels.length);
  const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(1,1,1);
  panels.forEach((p,i)=>{
    e.set(0,p.rot,0);q.setFromEuler(e);
    m4.compose(new THREE.Vector3(p.x,WALL_H/2,p.z),q,s);inst.setMatrixAt(i,m4);
  });
  inst.receiveShadow=true;inst.castShadow=true;scene.add(inst);
  // skirting
  const skirt=new THREE.InstancedMesh(new THREE.BoxGeometry(CELL,0.22,0.26),
    new THREE.MeshStandardMaterial({color:0x2c3530,roughness:0.7}),panels.length);
  panels.forEach((p,i)=>{
    e.set(0,p.rot,0);q.setFromEuler(e);
    m4.compose(new THREE.Vector3(p.x,0.11,p.z),q,s);skirt.setMatrixAt(i,m4);
  });
  scene.add(skirt);
}
/* ceiling light fixtures + emergency signs + flicker lights */
const flickerLights=[];
function ceilingLight(cx,cz,color=0xcfe8d8,intensity=7,flicker=false){
  const w=cellToWorld(cx,cz);
  const fix=box(M.white,1.7,0.09,0.5,w.x,WALL_H-0.06,w.z,0,scene,false);
  const tubeMat=new THREE.MeshStandardMaterial({color:0x222222,emissive:color,emissiveIntensity:2.2});
  const tube=box(tubeMat,1.55,0.05,0.34,w.x,WALL_H-0.12,w.z,0,scene,false);
  const li=new THREE.PointLight(color,intensity,11,1.9);
  li.position.set(w.x,WALL_H-0.35,w.z);scene.add(li);
  if(flicker)flickerLights.push({li,tubeMat,base:intensity,seed:Math.random()*100});
  return li;
}
ceilingLight(10,15,0xbfe3cc,6,true);
ceilingLight(22,10,0xbfe3cc,6,true);
ceilingLight(35,15,0xbfe3cc,5);
ceilingLight(22,21,0xbfe3cc,6,true);
ceilingLight(10,25,0xbfe3cc,5);
ceilingLight(39,10,0xbfe3cc,5);
ceilingLight(28,2,0xa8c8b8,4);
function exitSign(cx,cz,ry,text='مخرج ←'){
  const w=cellToWorld(cx,cz);
  const mat=new THREE.MeshStandardMaterial({map:signTex(text),emissive:0x2aff8a,emissiveMap:signTex(text),emissiveIntensity:0.9,color:0x111111});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,0.42),mat);
  m.position.set(w.x,WALL_H-0.45,w.z);m.rotation.y=ry;scene.add(m);
  const li=new THREE.PointLight(0x2aff8a,2.6,6,2);li.position.set(w.x,2.5,w.z);scene.add(li);
}
exitSign(22,15,Math.PI,'مخرج');
exitSign(6,25,Math.PI/2,'مخرج');
exitSign(39,25,-Math.PI/2,'مخرج');
/* posters */
function poster(cx,cz,ry,tex){
  const w=cellToWorld(cx,cz);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(0.95,1.26),
    new THREE.MeshStandardMaterial({map:tex,roughness:0.9}));
  const off=CELL/2-0.14;
  m.position.set(w.x+Math.sin(ry)*off,1.75,w.z+Math.cos(ry)*off);
  m.rotation.y=ry;scene.add(m);
}
poster(12,15,Math.PI,posterTex('اغسل يديك',['النظافة','تنقذ الأرواح'],'#d8d2ba','#274b3a'));
poster(18,16,0,posterTex('الهدوء',['المرضى','يحتاجون الراحة'],'#cfd6c8','#333f38'));
poster(30,15,Math.PI,posterTex('ممنوع',['الدخول لغير','المصرح لهم'],'#d8c9b8','#6e1f1a'));
poster(22,19,Math.PI/2,posterTex('صحتك',['أمانة','بين أيدينا'],'#c8d4cc','#274b3a'));
poster(6,12,-Math.PI/2,posterTex('زيارة',['من ٤ إلى ٦','مساءً فقط'],'#d8d2ba','#333f38'));

/* ---------- props ---------- */
function bed(cx,cz,ry=0,sheetMat=M.sheet){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  box(M.metal,1.05,0.14,2.25,0,0.62,0,0,g);
  box(sheetMat,0.98,0.2,2.12,0,0.79,0.02,0,g);
  box(M.white,0.62,0.15,0.42,0,0.93,-0.8,0,g);                 // pillow
  box(M.metal,1.05,0.85,0.07,0,0.85,-1.14,0,g);
  box(M.metal,1.05,0.62,0.07,0,0.72,1.14,0,g);
  for(const sx of[-0.45,0.45])for(const sz of[-1,1])
    cyl(M.darkMetal,0.045,0.045,0.62,sx,0.31,sz,g,8);
  for(const sx of[-0.52,0.52])box(M.metal,0.05,0.05,1.5,sx,1.02,0.1,0,g); // rails
  const hw=Math.abs(Math.cos(ry))>0.5?0.62:1.2, hd=Math.abs(Math.cos(ry))>0.5?1.2:0.62;
  addCollider(w.x,w.z,hw,hd);
  return g;
}
function wheelchair(cx,cz,ry){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  box(M.black,0.56,0.08,0.52,0,0.52,0,0,g);
  box(M.black,0.56,0.62,0.08,0,0.9,0.28,0,g);
  const wheelGeo=new THREE.TorusGeometry(0.31,0.028,8,22);
  for(const sx of[-0.33,0.33]){
    const wh=new THREE.Mesh(wheelGeo,M.darkMetal);
    wh.position.set(sx,0.32,0.1);wh.rotation.y=Math.PI/2;wh.castShadow=true;g.add(wh);
    cyl(M.darkMetal,0.07,0.07,0.05,sx,0.09,-0.32,g,10).rotation.z=Math.PI/2;
    box(M.metal,0.04,0.04,0.6,sx,0.78,-0.02,0,g);
  }
  addCollider(w.x,w.z,0.42,0.42);
}
function cabinet(cx,cz,ry=0,h=1.9){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  box(M.plastic,1.15,h,0.5,0,h/2,0,0,g);
  box(M.darkMetal,0.04,h*0.7,0.04,-0.08,h/2,-0.27,0,g);
  box(M.darkMetal,0.04,h*0.7,0.04,0.08,h/2,-0.27,0,g);
  for(let i=0;i<3;i++)box(M.white,0.9,0.03,0.03,0,0.4+i*0.55,-0.26,0,g);
  addCollider(w.x,w.z,Math.abs(Math.cos(ry))>0.5?0.62:0.32,Math.abs(Math.cos(ry))>0.5?0.32:0.62);
}
function desk(cx,cz,ry=0){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  box(M.wood,1.7,0.08,0.8,0,0.76,0,0,g);
  box(M.wood,0.5,0.72,0.72,-0.55,0.37,0,0,g);
  box(M.wood,0.08,0.72,0.72,0.78,0.37,0,0,g);
  box(M.white,0.42,0.03,0.3,0.25,0.82,0.05,0.4,g);      // papers
  box(M.black,0.5,0.34,0.05,-0.25,1.02,-0.22,0,g);       // dead monitor
  box(new THREE.MeshStandardMaterial({color:0x0a1410,roughness:0.25,metalness:0.4}),
      0.44,0.28,0.02,-0.25,1.02,-0.19,0,g);
  addCollider(w.x,w.z,Math.abs(Math.cos(ry))>0.5?0.9:0.48,Math.abs(Math.cos(ry))>0.5?0.48:0.9);
}
function chair(cx,cz,ry){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  box(M.plastic,0.5,0.06,0.48,0,0.47,0,0,g);
  box(M.plastic,0.5,0.55,0.06,0,0.82,0.24,0,g);
  for(const sx of[-0.2,0.2])for(const sz of[-0.2,0.2])
    cyl(M.darkMetal,0.025,0.025,0.47,sx,0.23,sz,g,8);
}
function ivStand(cx,cz){
  const w=cellToWorld(cx,cz),g=new THREE.Group();g.position.set(w.x,0,w.z);scene.add(g);
  cyl(M.metal,0.025,0.025,1.95,0,0.98,0,g,8);
  cyl(M.darkMetal,0.26,0.3,0.05,0,0.03,0,g,12);
  box(M.metal,0.5,0.04,0.04,0,1.94,0,0,g);
  const bag=box(new THREE.MeshStandardMaterial({color:0xc8b98a,roughness:0.3,transparent:true,opacity:0.85}),
    0.17,0.3,0.05,0.22,1.72,0,0,g);
  addCollider(w.x,w.z,0.2,0.2);
}
const monitorScreens=[];
function heartMonitor(cx,cz,ry,on=false){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  box(M.darkMetal,0.5,1.05,0.5,0,0.53,0,0,g);
  box(M.black,0.62,0.46,0.1,0,1.32,0,0,g);
  const c=document.createElement('canvas');c.width=256;c.height=160;
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(0.54,0.38),
    new THREE.MeshBasicMaterial({map:tex}));
  scr.position.set(0,1.32,-0.056);scr.rotation.y=Math.PI;g.add(scr);
  monitorScreens.push({c,tex,on,phase:Math.random()*10,x:w.x,z:w.z});
  addCollider(w.x,w.z,0.36,0.36);
  return g;
}
function curtain(cx,cz,ry,len=3.4){
  const w=cellToWorld(cx,cz);
  const geo=new THREE.PlaneGeometry(len,2.35,42,1);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,Math.sin(pos.getX(i)*7)*0.09);
  geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,M.curtain);
  m.position.set(w.x,1.55,w.z);m.rotation.y=ry;m.castShadow=true;m.receiveShadow=true;scene.add(m);
  cyl(M.metal,0.03,0.03,len,w.x,2.78,w.z,scene,8).rotation.z=Math.PI/2;
  scene.children[scene.children.length-1].rotation.y=ry;
}
function shelf(cx,cz,ry,files=true){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  for(const sx of[-0.85,0.85])box(M.darkMetal,0.06,2.1,0.42,sx,1.05,0,0,g);
  const cols=[0x7a4a3a,0x3a5a6e,0x6e6a3a,0x5a3a5e,0x8a8578,0x44584c];
  for(let s=0;s<4;s++){
    box(M.metal,1.76,0.05,0.44,0,0.25+s*0.52,0,0,g);
    if(files)for(let i=0;i<11;i++){
      if(Math.random()<0.16)continue;
      const fm=new THREE.MeshStandardMaterial({color:cols[(Math.random()*cols.length)|0],roughness:0.9});
      box(fm,0.11,rand(0.3,0.42),0.3,-0.76+i*0.15,0.45+s*0.52,0,rand(-0.05,0.05),g);
    }
  }
  addCollider(w.x,w.z,Math.abs(Math.cos(ry))>0.5?0.95:0.3,Math.abs(Math.cos(ry))>0.5?0.3:0.95);
}
function gurney(cx,cz,ry,body=false){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  box(M.metal,0.78,0.1,2.1,0,0.88,0,0,g);
  box(body?M.sheet:M.plastic,0.7,body?0.34:0.12,1.95,0,body?1.08:0.99,0,0,g);
  if(body){const b=new THREE.Mesh(new THREE.CapsuleGeometry(0.21,1.15,4,10),M.sheet);
    b.rotation.x=Math.PI/2;b.position.set(0,1.12,0.05);b.castShadow=true;g.add(b);}
  for(const sx of[-0.3,0.3])for(const sz of[-0.85,0.85])
    cyl(M.darkMetal,0.035,0.035,0.85,sx,0.44,sz,g,8);
  addCollider(w.x,w.z,Math.abs(Math.cos(ry))>0.5?0.5:1.12,Math.abs(Math.cos(ry))>0.5?1.12:0.5);
}
function toilet(cx,cz,ry){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  cyl(M.white,0.24,0.17,0.42,0,0.21,0.05,g,14);
  box(M.white,0.5,0.55,0.18,0,0.68,0.32,0,g);
  const seat=new THREE.Mesh(new THREE.TorusGeometry(0.21,0.045,8,18),M.white);
  seat.rotation.x=Math.PI/2;seat.position.set(0,0.45,0.02);g.add(seat);
  addCollider(w.x,w.z,0.34,0.4);
}
function sink(cx,cz,ry){
  const w=cellToWorld(cx,cz),g=new THREE.Group();
  g.position.set(w.x,0,w.z);g.rotation.y=ry;scene.add(g);
  box(M.white,0.62,0.16,0.5,0,0.84,0,0,g);
  cyl(M.white,0.09,0.13,0.78,0,0.4,0.08,g,10);
  cyl(M.metal,0.025,0.025,0.3,0,1.05,0.18,g,8);
  addCollider(w.x,w.z,0.36,0.32);
}
function mirror(cx,cz,ry){
  const w=cellToWorld(cx,cz);
  const off=CELL/2-0.13;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.5),
    new THREE.MeshStandardMaterial({color:0x9fb8b4,roughness:0.08,metalness:0.95}));
  m.position.set(w.x+Math.sin(ry)*off,1.72,w.z+Math.cos(ry)*off);
  m.rotation.y=ry;scene.add(m);
  box(M.darkMetal,1.27,1.62,0.05,m.position.x-Math.sin(ry)*0.03,1.72,m.position.z-Math.cos(ry)*0.03,ry,scene,false);
  return m;
}
function operatingLamp(cx,cz){
  const w=cellToWorld(cx,cz),g=new THREE.Group();g.position.set(w.x,0,w.z);scene.add(g);
  cyl(M.metal,0.05,0.05,0.8,0,WALL_H-0.4,0,g,10);
  const arm=cyl(M.metal,0.04,0.04,1.1,0.4,WALL_H-0.85,0,g,10);arm.rotation.z=1.1;
  const head=cyl(M.white,0.42,0.3,0.22,0.75,2.25,0,g,20);
  const bulb=new THREE.Mesh(new THREE.CircleGeometry(0.3,20),
    new THREE.MeshStandardMaterial({color:0x111111,emissive:0xd8ffe8,emissiveIntensity:0.25}));
  bulb.rotation.x=Math.PI/2;bulb.position.set(0.75,2.13,0);g.add(bulb);
}
function xrayBox(cx,cz,ry){
  const w=cellToWorld(cx,cz);
  const tex=canvasTex(256,320,(g,W,H)=>{
    g.fillStyle='#cfe4e2';g.fillRect(0,0,W,H);
    g.fillStyle='rgba(30,44,48,0.85)';
    g.beginPath();g.ellipse(W/2,H*0.42,58,86,0,0,7);g.fill();      // chest
    g.fillStyle='rgba(220,235,232,0.9)';
    for(let i=0;i<6;i++){g.beginPath();g.ellipse(W/2,H*0.24+i*26,52-i*3,9,0,0,7);g.fill();} // ribs
    g.fillRect(W/2-7,H*0.14,14,H*0.62);                              // spine
    g.beginPath();g.arc(W/2,H*0.86,26,0,7);g.fill();
    grime(g,W,H,10,0.3);
  });
  const off=CELL/2-0.14;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(0.85,1.06),
    new THREE.MeshStandardMaterial({map:tex,emissive:0xbfe0dc,emissiveMap:tex,emissiveIntensity:0.55,color:0x333333}));
  m.position.set(w.x+Math.sin(ry)*off,1.8,w.z+Math.cos(ry)*off);m.rotation.y=ry;scene.add(m);
}
function plantDead(cx,cz){
  const w=cellToWorld(cx,cz),g=new THREE.Group();g.position.set(w.x,0,w.z);scene.add(g);
  cyl(new THREE.MeshStandardMaterial({color:0x6e4a38,roughness:0.9}),0.24,0.17,0.42,0,0.21,0,g,12);
  for(let i=0;i<7;i++){
    const br=cyl(new THREE.MeshStandardMaterial({color:0x4a3d2c,roughness:1}),0.012,0.03,rand(0.7,1.25),0,0.75,0,g,6);
    br.rotation.set(rand(-0.55,0.55),rand(0,6),rand(-0.55,0.55));
  }
  addCollider(w.x,w.z,0.3,0.3);
}
function debris(n){
  const cells=[...floorSet].map(k=>k.split(',').map(Number));
  const paperMat=new THREE.MeshStandardMaterial({color:0xb8b2a0,roughness:1,side:THREE.DoubleSide});
  const inst=new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3,0.42),paperMat,n);
  const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();
  for(let i=0;i<n;i++){
    const [cx,cz]=cells[(Math.random()*cells.length)|0],w=cellToWorld(cx,cz);
    e.set(-Math.PI/2,0,rand(0,6.28));q.setFromEuler(e);
    m4.compose(new THREE.Vector3(w.x+rand(-0.9,0.9),0.012,w.z+rand(-0.9,0.9)),q,new THREE.Vector3(1,1,1));
    inst.setMatrixAt(i,m4);
  }
  inst.receiveShadow=true;scene.add(inst);
}

/* furnish */
bed(9,9,0);bed(12,9,0);bed(9,12,Math.PI);bed(12,12,Math.PI);
curtain(10.5,8.15,0,5.2);ivStand(10,8.4);heartMonitor(13.4,10.5,-Math.PI/2,true);cabinet(13.4,8.4,Math.PI);
shelf(15.6,8.6,0);shelf(17.4,8.6,0);shelf(19.2,8.6,0);desk(18,12,Math.PI);cabinet(15.6,12.4,0);chair(18,11,0);
gurney(28,10.5,0,true);operatingLamp(28,10.5);heartMonitor(26,9,Math.PI/2);cabinet(30.4,8.6,Math.PI);
cabinet(25.6,12.4,0);ivStand(29.4,9.4);shelf(30.4,11.5,Math.PI/2,false);
xrayBox(35,8,0);bed(34,11,Math.PI/2);desk(36.4,12.4,Math.PI);chair(35,11,2.6);cabinet(33.6,8.6,Math.PI);
toilet(8.7,18.8,0);toilet(10.4,18.8,0);toilet(12.1,18.8,0);
sink(8.7,22.6,Math.PI);sink(10.4,22.6,Math.PI);
const bathroomMirror=mirror(10,23,Math.PI);
shelf(15.6,18.6,0,false);shelf(17.4,18.6,0,false);shelf(19.2,18.6,0,false);
gurney(17,21.5,Math.PI/2);wheelchair(19.4,22.4,2.2);cabinet(15.6,22.4,0);
gurney(26.5,19.6,0,true);gurney(28.5,19.6,0,true);gurney(30.5,19.6,0,false);
gurney(26.5,22.2,Math.PI,true);gurney(29.5,22.2,Math.PI,true);
cabinet(25.6,18.6,Math.PI);heartMonitor(31,21,-Math.PI/2);
desk(35,20,Math.PI);chair(35,21,0);shelf(33.6,18.6,0);cabinet(36.4,22.4,0);plantDead(33.6,22.4);
shelf(25.8,1.6,0);shelf(27.6,1.6,0);shelf(29.4,1.6,0);shelf(31,1.6,0);desk(28,2.6,0);
bed(34,2,0);bed(36.4,2,0);chair(35,2.8,3.1);plantDead(33.6,2.8);
{ // boiler
  const w=cellToWorld(17,29);
  const b=cyl(M.darkMetal,0.95,0.95,2.5,w.x-1.4,1.25,w.z,scene,20);
  cyl(M.metal,0.16,0.16,1.4,w.x-1.4,2.9,w.z,scene,10);
  const fire=new THREE.PointLight(0xff6a2a,5,7,2);fire.position.set(w.x-1.4,0.7,w.z+1.1);scene.add(fire);
  flickerLights.push({li:fire,tubeMat:null,base:5,seed:7});
  box(M.black,0.7,0.7,0.1,w.x-1.4,0.65,w.z+0.96);
  addCollider(w.x-1.4,w.z,1.05,1.05);
  shelf(19.4,28.6,0,false);cabinet(19.4,29.8,0);
}
{ // laundry machines
  for(let i=0;i<3;i++){
    const w=cellToWorld(26+i*2,28.7);
    box(M.white,1.15,1.25,0.95,w.x,0.63,w.z);
    const drum=new THREE.Mesh(new THREE.CylinderGeometry(0.36,0.36,0.08,22),M.black);
    drum.rotation.x=Math.PI/2;drum.position.set(w.x,0.66,w.z+0.5);scene.add(drum);
    addCollider(w.x,w.z,0.62,0.55);
  }
  gurney(28,29.8,Math.PI/2);heartMonitor(30.4,29.6,-Math.PI/2);
}
wheelchair(7,15.5,1.2);wheelchair(24,25.5,-0.6);gurney(14,16.4,Math.PI/2);
plantDead(4,5.6);plantDead(40,6.4);chair(20,15.4,3.4);chair(33,16.5,-1.2);
debris(130);

/* ---------- doors ---------- */
const doors=[];
function makeDoor(def){
  const w=cellToWorld(def.x,def.z);
  const hinge=new THREE.Group();
  // hinge at one edge of the cell
  if(def.axis==='x')hinge.position.set(w.x-CELL/2+0.08,0,w.z);
  else hinge.position.set(w.x,0,w.z-CELL/2+0.08);
  scene.add(hinge);
  const slab=box(M.door,CELL-0.16,2.75,0.09,0,1.38,0,0,hinge);
  if(def.axis==='x')slab.position.x=(CELL-0.16)/2;
  else{slab.rotation.y=Math.PI/2;slab.position.z=(CELL-0.16)/2;}
  const knob=new THREE.Mesh(new THREE.SphereGeometry(0.055,12,10),M.metal);
  if(def.axis==='x')knob.position.set(CELL-0.42,1.08,0.11);
  else knob.position.set(0.11,1.08,CELL-0.42);
  hinge.add(knob);
  // frame + name plate
  const plateMat=new THREE.MeshStandardMaterial({map:signTex(def.name,'#22302a','#cfe6d8'),
    emissive:0x9fc8ae,emissiveMap:signTex(def.name,'#22302a','#cfe6d8'),emissiveIntensity:0.35,color:0x222222});
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(1.25,0.31),plateMat);
  if(def.axis==='x'){plate.position.set(w.x,2.95,w.z+0.14);}
  else{plate.position.set(w.x+0.14,2.95,w.z);plate.rotation.y=Math.PI/2;}
  scene.add(plate);
  const col=def.axis==='x'?addCollider(w.x,w.z,CELL/2,0.16):addCollider(w.x,w.z,0.16,CELL/2);
  const d={...def,hinge,open:false,angle:0,target:0,col,x:w.x,z:w.z,scareDone:false};
  col.door=d;doors.push(d);return d;
}
doorDefs.forEach(makeDoor);
function setDoor(d,open,silent=false){
  if(d.open===open)return;
  d.open=open;d.target=open?(d.axis==='x'?-1.85:1.85):0;
  d.col.disabled=open;
  if(!silent)AudioSys.door(open);
}

/* ---------- elevator + fuse panel ---------- */
const elev={x:0,z:0,open:false,slabL:null,slabR:null,inside:false};
{
  const w=cellToWorld(42,15.5);elev.x=w.x+CELL/2;elev.z=w.z;
  box(M.darkMetal,0.34,3.1,0.55,elev.x+0.05,1.55,elev.z-1.42);
  box(M.darkMetal,0.34,3.1,0.55,elev.x+0.05,1.55,elev.z+1.42);
  box(M.darkMetal,0.34,0.5,3.4,elev.x+0.05,2.95,elev.z);
  elev.slabL=box(M.metal,0.12,2.7,1.05,elev.x,1.35,elev.z-0.54);
  elev.slabR=box(M.metal,0.12,2.7,1.05,elev.x,1.35,elev.z+0.54);
  // dark shaft glow behind
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(2.1,2.7),
    new THREE.MeshBasicMaterial({color:0x0a1410}));
  glow.rotation.y=-Math.PI/2;glow.position.set(elev.x+0.35,1.35,elev.z);scene.add(glow);
  elev.glow=glow;
  addCollider(elev.x,elev.z,0.25,1.6,{elevator:true});
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.6,0.4),
    new THREE.MeshStandardMaterial({map:signTex('المصعد','#1c2a24','#ffd34d'),
      emissive:0xffd34d,emissiveMap:signTex('المصعد','#1c2a24','#ffd34d'),emissiveIntensity:0.5,color:0x222222}));
  sign.rotation.y=-Math.PI/2;sign.position.set(elev.x-0.2,2.95,elev.z);scene.add(sign);
}
const panel={x:0,z:0,slots:[]};
{
  const w=cellToWorld(41,14);panel.x=w.x;panel.z=w.z-CELL/2+0.22;
  box(M.darkMetal,1.5,1.9,0.22,panel.x,1.55,panel.z);
  box(M.black,1.3,1.65,0.06,panel.x,1.55,panel.z+0.13);
  for(let i=0;i<5;i++){
    const sx=panel.x-0.48+i*0.24;
    const slotMat=new THREE.MeshStandardMaterial({color:0x1a1d1a,emissive:0x000000});
    box(slotMat,0.15,0.5,0.07,sx,1.78,panel.z+0.18,0,scene,false);
    const lampMat=new THREE.MeshStandardMaterial({color:0x220000,emissive:0x550000,emissiveIntensity:0.7});
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),lampMat);
    lamp.position.set(sx,2.16,panel.z+0.19);scene.add(lamp);
    panel.slots.push({slotMat,lampMat});
  }
  const label=new THREE.Mesh(new THREE.PlaneGeometry(1.3,0.3),
    new THREE.MeshStandardMaterial({map:signTex('لوحة الكهرباء','#2a2118','#ffd34d'),
      emissive:0xffd34d,emissiveMap:signTex('لوحة الكهرباء','#2a2118','#ffd34d'),emissiveIntensity:0.4,color:0x222222}));
  label.position.set(panel.x,1.02,panel.z+0.17);scene.add(label);
  addCollider(panel.x,panel.z,0.8,0.3);
}

/* ---------- items & notes ---------- */
const interactables=[];
function addItem(kind,cx,cz,y=1.0,extra={}){
  const w=cellToWorld(cx,cz);
  const g=new THREE.Group();g.position.set(w.x,y,w.z);scene.add(g);
  if(kind==='fuse'){
    const body=cyl(new THREE.MeshStandardMaterial({color:0xd8b13a,roughness:0.3,metalness:0.6,emissive:0x664d00,emissiveIntensity:0.7}),
      0.075,0.075,0.42,0,0,0,g,14);
    cyl(M.metal,0.085,0.085,0.09,0,0.25,0,g,14);
    cyl(M.metal,0.085,0.085,0.09,0,-0.25,0,g,14);
    const li=new THREE.PointLight(0xffc94d,2.2,3.4,2);g.add(li);
  }else if(kind==='battery'){
    box(new THREE.MeshStandardMaterial({color:0x2a7a4c,roughness:0.4,emissive:0x0d4426,emissiveIntensity:0.8}),
      0.13,0.3,0.13,0,0,0,0,g);
    box(M.metal,0.06,0.05,0.06,0,0.18,0,0,g);
    const li=new THREE.PointLight(0x51ff9a,1.4,2.6,2);g.add(li);
  }else if(kind==='keycard'){
    box(new THREE.MeshStandardMaterial({color:0xc23b30,roughness:0.35,emissive:0x550f0a,emissiveIntensity:0.9}),
      0.34,0.02,0.22,0,0,0,0.4,g);
    const li=new THREE.PointLight(0xff6a5e,1.6,2.8,2);g.add(li);
  }else if(kind==='note'){
    box(new THREE.MeshStandardMaterial({color:0xd8d0b4,roughness:0.95}),0.34,0.015,0.46,0,0,0,rand(0,3),g);
  }
  const it={kind,x:w.x,z:w.z,y,group:g,taken:false,baseY:y,phase:Math.random()*9,...extra};
  interactables.push(it);return it;
}
addItem('fuse',17.4,8.6,1.55);        // pharmacy shelf
addItem('fuse',36.4,12.4,1.0);        // x-ray desk
addItem('fuse',19.2,18.6,1.55);       // storage shelf
addItem('fuse',30.4,8.6,2.15);        // operating cabinet
addItem('fuse',28.5,19.6,1.35);       // morgue gurney
addItem('keycard',35,20,0.86);        // office desk
addItem('battery',13.4,8.4,2.15);
addItem('battery',15.6,22.4,2.15);
addItem('battery',34,2,1.05);
addItem('battery',19.4,29.8,2.15);
addItem('battery',26,9,1.72);
addItem('battery',10.4,22.6,1.0);
const NOTES=[
 {cx:12,cz:12,title:'ملف مريض — ١',body:'الاسم: غير مقروء\nالتشخيص: أرق شديد، هلوسات سمعية.\n\nملاحظة الطبيب: المريض يكرر أن «الطويل» يقف عند باب غرفته كل ليلة.\nلا تتركوه وحده بعد منتصف الليل.'},
 {cx:18,cz:12,title:'مذكرة الصيدلي',body:'انقطعت الكهرباء عن الجناح الشرقي مرة أخرى.\nالمصعد يحتاج خمسة فيوزات في اللوحة جنبه.\nوزّعت الفيوزات الاحتياطية على الغرف حتى لا يعبث بها أحد…\nأو حتى لا يجدها هو.'},
 {cx:34.1,cz:19.4,title:'مذكرة الإدارة',body:'قرار إغلاق المستشفى نهائي بعد حادثة «المريض صفر».\nيُمنع دخول غرفة العمليات إلا ببطاقة حمراء.\nمن يقرأ هذا: لا تركض في الممرات. هو يسمع الركض.'},
 {cx:28,cz:2.6,title:'ملف قديم — أرشيف',body:'الاسم: …… (اسمك أنت)\nتاريخ الدخول: قبل ٣٠ سنة.\nالحالة: لم يغادر أبداً.\n\nملاحظة أخيرة بخط مرتجف:\n«إذا صحيت هنا، لا تناظر المرايات.»'},
 {cx:28,cz:29.8,title:'ورقة مبللة',body:'المصباح يجمّده. ناظره بالمصباح ويوقف.\nبس بطاريتك بتخلص بسرعة وانت تناظره.\nوإذا طفى المصباح… اهرب وانت ساكت.'},
 {cx:35,cz:2.8,title:'رسمة طفل',body:'رسمة بأقلام شمع: مستشفى، وسرير،\nورجل طويل جداً يقف عند الباب.\nتحتها مكتوب بخط طفل:\n«هو ما ينام. هو ينتظر.»'},
];
NOTES.forEach(n=>addItem('note',n.cx,n.cz,1.02,{title:n.title,body:n.body}));

/* ---------- audio (all synthesized, original) ---------- */
const AudioSys={
  ctx:null,master:null,ambientOn:false,
  init(){
    if(this.ctx)return;
    const AC=window.AudioContext||window.webkitAudioContext;
    this.ctx=new AC();
    this.master=this.ctx.createGain();
    this.master.gain.value=settings.vol/100*0.9;
    const comp=this.ctx.createDynamicsCompressor();
    this.master.connect(comp);comp.connect(this.ctx.destination);
    this.noiseBuf=this.ctx.createBuffer(1,this.ctx.sampleRate*2,this.ctx.sampleRate);
    const d=this.noiseBuf.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    this.startAmbient();
  },
  setVol(){if(this.master)this.master.gain.value=settings.vol/100*0.9;},
  env(g,t,a,peak,dur){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);},
  tone(freq,dur,type='sine',peak=0.2,slideTo=null,delay=0){
    if(!this.ctx)return;const t=this.ctx.currentTime+delay;
    const o=this.ctx.createOscillator(),g=this.ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,t);
    if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo),t+dur);
    this.env(g,t,0.012,peak,dur);o.connect(g);g.connect(this.master);
    o.start(t);o.stop(t+dur+0.05);
  },
  noise(dur,peak=0.2,filterFreq=800,type='lowpass',delay=0,q=0.8){
    if(!this.ctx)return;const t=this.ctx.currentTime+delay;
    const src=this.ctx.createBufferSource();src.buffer=this.noiseBuf;src.loop=true;
    const f=this.ctx.createBiquadFilter();f.type=type;f.frequency.value=filterFreq;f.Q.value=q;
    const g=this.ctx.createGain();this.env(g,t,0.015,peak,dur);
    src.connect(f);f.connect(g);g.connect(this.master);
    src.start(t);src.stop(t+dur+0.05);
  },
  startAmbient(){
    if(this.ambientOn)return;this.ambientOn=true;
    const t=this.ctx.currentTime;
    // low drone
    for(const [fr,amp] of [[48,0.05],[72.5,0.028],[96,0.016]]){
      const o=this.ctx.createOscillator(),g=this.ctx.createGain();
      o.type='sine';o.frequency.value=fr;g.gain.value=amp;
      const lfo=this.ctx.createOscillator(),lg=this.ctx.createGain();
      lfo.frequency.value=rand(0.04,0.11);lg.gain.value=amp*0.6;
      lfo.connect(lg);lg.connect(g.gain);
      o.connect(g);g.connect(this.master);o.start(t);lfo.start(t);
    }
    // airy hiss
    const src=this.ctx.createBufferSource();src.buffer=this.noiseBuf;src.loop=true;
    const f=this.ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=420;f.Q.value=0.4;
    const g=this.ctx.createGain();g.gain.value=0.012;
    src.connect(f);f.connect(g);g.connect(this.master);src.start(t);
  },
  step(run){this.noise(run?0.14:0.11,run?0.16:0.07,run?520:380);this.tone(run?72:64,0.1,'sine',run?0.12:0.05,44);},
  door(open){
    this.noise(0.7,0.1,900,'bandpass',0,6);
    this.tone(open?210:180,0.65,'sawtooth',0.025,open?320:130);
    this.noise(0.12,0.14,240);this.tone(58,0.16,'sine',0.16,40,0.55);
  },
  locked(){this.tone(140,0.12,'square',0.08,110);this.noise(0.1,0.12,600);this.tone(120,0.14,'square',0.08,90,0.16);},
  pickup(){this.tone(660,0.14,'sine',0.16);this.tone(990,0.22,'sine',0.14,null,0.09);},
  battery(){this.tone(520,0.1,'triangle',0.15);this.tone(780,0.16,'triangle',0.15,null,0.08);},
  keycard(){this.tone(880,0.09,'square',0.07);this.tone(1320,0.16,'square',0.07,null,0.1);},
  paper(){this.noise(0.35,0.14,2600,'highpass');},
  fuseInsert(i){this.noise(0.15,0.2,300);this.tone(220+i*90,0.35,'triangle',0.18);
    this.noise(0.3,0.06,3400,'highpass',0.05);},
  elevatorDing(){this.tone(1046,1.1,'sine',0.2);this.tone(1568,0.8,'sine',0.08,null,0.02);
    this.noise(1.6,0.08,180);},
  click(){this.tone(1200,0.05,'square',0.05,700);},
  flashClick(){this.noise(0.05,0.16,3200,'highpass');this.tone(900,0.05,'square',0.05,500);},
  beep(flat=false){
    if(flat){this.tone(880,1.6,'sine',0.16);}
    else{this.tone(880,0.11,'sine',0.13);this.tone(880,0.11,'sine',0.13,null,0.85);}
  },
  whisper(){
    for(let i=0;i<5;i++){
      const t=i*0.34;
      this.noise(0.26,0.13,rand(900,1900),'bandpass',t,9);
      this.noise(0.2,0.07,rand(2400,3600),'bandpass',t+0.05,11);
    }
  },
  groan(){this.tone(rand(70,95),1.5,'sawtooth',0.1,rand(45,60));
    this.noise(1.3,0.05,300,'bandpass',0,4);},
  sting(big=false){
    const p=big?0.5:0.3;
    this.tone(1244,0.7,'sawtooth',p*0.5,311);
    this.tone(1175,0.7,'sawtooth',p*0.5,294);
    this.noise(0.6,p*0.7,2600,'highpass');
    this.tone(55,0.9,'sine',p,32);
  },
  scream(){
    const t=this.ctx?this.ctx.currentTime:0;
    this.tone(1500,1.15,'sawtooth',0.34,380);
    this.tone(1560,1.15,'square',0.2,420);
    this.tone(750,1.0,'sawtooth',0.24,190,0.03);
    this.noise(1.05,0.4,1800,'bandpass',0,1.6);
    this.noise(0.7,0.3,4200,'highpass');
    this.tone(48,1.3,'sine',0.5,28);
  },
  heartbeat(intensity){
    this.tone(58,0.16,'sine',0.32*intensity,40);
    this.tone(52,0.14,'sine',0.22*intensity,38,0.19);
  },
  distantBang(){this.noise(0.4,0.22,160);this.tone(46,0.6,'sine',0.3,30);
    this.noise(0.9,0.05,700,'bandpass',0.08,5);},
};

/* ---------- the monster: المريض صفر ---------- */
const monster={group:new THREE.Group(),x:0,z:0,yaw:0,state:'patrol',path:[],pathI:0,
  speed:1.55,freeze:0,aggro:0,lastSeen:0,stepT:0,armL:null,armR:null,head:null,body:null,active:false};
{
  const g=monster.group;
  const gown=new THREE.Mesh(new THREE.CylinderGeometry(0.19,0.34,1.85,14),M.gown);
  gown.position.y=1.32;gown.castShadow=true;g.add(gown);monster.body=gown;
  const chest=new THREE.Mesh(new THREE.CapsuleGeometry(0.24,0.55,4,12),M.gown);
  chest.position.y=2.18;chest.castShadow=true;g.add(chest);
  // long arms
  function arm(side){
    const pivot=new THREE.Group();pivot.position.set(0.3*side,2.42,0);g.add(pivot);
    const upper=new THREE.Mesh(new THREE.CapsuleGeometry(0.05,0.95,4,10),M.skin);
    upper.position.y=-0.56;upper.castShadow=true;pivot.add(upper);
    const hand=new THREE.Group();hand.position.y=-1.16;pivot.add(hand);
    const palm=new THREE.Mesh(new THREE.SphereGeometry(0.09,10,8),M.skin);
    palm.scale.set(0.8,1.25,0.45);hand.add(palm);
    for(let i=0;i<4;i++){
      const f=new THREE.Mesh(new THREE.CapsuleGeometry(0.016,0.17,3,6),M.skin);
      f.position.set(-0.05+i*0.034,-0.17,0);f.rotation.z=rand(-0.14,0.14);hand.add(f);
    }
    pivot.rotation.z=side*0.16;
    return pivot;
  }
  monster.armL=arm(-1);monster.armR=arm(1);
  // head: elongated, pale, black eyes, stretched mouth
  const headG=new THREE.Group();headG.position.y=2.78;g.add(headG);monster.head=headG;
  const skull=new THREE.Mesh(new THREE.SphereGeometry(0.21,20,16),M.skin);
  skull.scale.set(0.88,1.62,0.95);skull.castShadow=true;headG.add(skull);
  const eyeMat=new THREE.MeshBasicMaterial({color:0x000000});
  for(const sx of[-0.07,0.07]){
    const eye=new THREE.Mesh(new THREE.SphereGeometry(0.032,10,8),eyeMat);
    eye.scale.set(1,1.7,0.5);eye.position.set(sx,0.05,0.175);headG.add(eye);
  }
  for(const sx of[-0.07,0.07]){
    const tear=new THREE.Mesh(new THREE.CapsuleGeometry(0.014,0.16,3,6),eyeMat);
    tear.position.set(sx,-0.08,0.185);headG.add(tear);
  }
  const mouth=new THREE.Mesh(new THREE.SphereGeometry(0.055,12,10),eyeMat);
  mouth.scale.set(0.75,2.1,0.45);mouth.position.set(0,-0.17,0.165);headG.add(mouth);
  // neck
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.1,0.34,10),M.skin);
  neck.position.y=2.52;g.add(neck);
  g.visible=false;scene.add(g);
}
function placeMonster(cx,cz){
  const w=cellToWorld(cx,cz);monster.x=w.x;monster.z=w.z;
  monster.group.position.set(w.x,0,w.z);monster.group.visible=true;monster.active=true;
}
/* BFS pathfinding on grid */
function findPath(sx,sz,tx,tz){
  if(sx===tx&&sz===tz)return[];
  const prev=new Map(),q=[[sx,sz]],seen=new Set([key(sx,sz)]);
  while(q.length){
    const [x,z]=q.shift();
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k))continue;
      if(!isFloor(nx,nz)&&!doorCells.has(k))continue;
      seen.add(k);prev.set(k,[x,z]);
      if(nx===tx&&nz===tz){
        const path=[];let cur=[nx,nz];
        while(cur){path.unshift(cur);cur=prev.get(key(cur[0],cur[1]));}
        return path.slice(1);
      }
      q.push([nx,nz]);
    }
  }
  return[];
}
function losClear(x0,z0,x1,z1){
  const steps=Math.ceil(Math.hypot(x1-x0,z1-z0)/0.35);
  for(let i=1;i<steps;i++){
    const t=i/steps,x=lerp(x0,x1,t),z=lerp(z0,z1,t);
    const c=worldToCell(x,z);
    if(!isFloor(c.x,c.z)&&!doorCells.has(key(c.x,c.z)))return false;
    const dk=key(c.x,c.z);
    if(doorCells.has(dk)){
      const d=doors.find(dd=>dd.x===c.x&&dd.z===c.z);
      if(d&&!d.open)return false;
    }
  }
  return true;
}

/* ---------- game state ---------- */
const SPAWN=cellToWorld(10.5,11.5);
const game={
  mode:'menu', // menu | play | note | pause | dead | win
  fuses:0,inserted:0,keycard:false,battery:100,stamina:100,
  flashOn:true,startedAt:0,scares:{},notesRead:0,
};
const player={x:SPAWN.x,z:SPAWN.z,yaw:Math.PI,pitch:0,bob:0,stepT:0,moving:false,running:false};
const keys={};
let toastTimer=null;
function toast(msg,ms=3400){
  const t=$('toast');t.textContent=msg;t.classList.remove('hidden');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.add('hidden'),ms);
}
function objective(){
  let txt;
  if(game.inserted>=5)txt='المصعد شغال! ادخل واهرب';
  else if(game.fuses>0)txt=`ركّب الفيوزات في اللوحة جنب المصعد (${game.inserted+game.fuses}/٥)`;
  else txt=`اجمع الفيوزات (${game.inserted}/٥ رُكّبت)`;
  $('objText').textContent=txt;
  const f=$('fuses');f.innerHTML='';
  for(let i=0;i<5;i++){
    const s=document.createElement('div');
    s.className='fuseSlot'+(i<game.inserted+game.fuses?' got':'');
    s.textContent=i<game.inserted?'✓':'🔌';
    f.appendChild(s);
  }
}
function saveGame(){
  if(game.mode!=='play')return;
  localStorage.setItem('pz_save',JSON.stringify({
    fuses:game.fuses,inserted:game.inserted,keycard:game.keycard,
    battery:Math.round(game.battery),x:player.x,z:player.z,yaw:player.yaw,
    taken:interactables.map(i=>i.taken?1:0),
    doors:doors.map(d=>d.open?1:0),scares:game.scares,notesRead:game.notesRead,
  }));
  $('continueBtn').classList.remove('hidden');
}
function resetGame(fromSave){
  game.fuses=0;game.inserted=0;game.keycard=false;game.battery=100;game.stamina=100;
  game.flashOn=true;game.scares={};game.notesRead=0;game.startedAt=performance.now();
  player.x=SPAWN.x;player.z=SPAWN.z;player.yaw=0.85;player.pitch=0;
  interactables.forEach(i=>{i.taken=false;i.group.visible=true;});
  doors.forEach(d=>{d.open=false;d.target=0;d.angle=0;d.hinge.rotation.y=0;d.col.disabled=false;d.scareDone=false;});
  panel.slots.forEach(s=>{s.slotMat.emissive.setHex(0);s.lampMat.emissive.setHex(0x550000);});
  elev.open=false;elev.slabL.position.z=elev.z-0.54;elev.slabR.position.z=elev.z+0.54;
  monitorScreens.forEach(m=>m.on=false);
  heartMonitorOn();
  placeMonster(39,15);
  monster.state='patrol';monster.path=[];monster.aggro=0;monster.freeze=0;
  if(fromSave){
    try{
      const s=JSON.parse(localStorage.getItem('pz_save'));
      if(s){
        game.fuses=s.fuses;game.inserted=s.inserted;game.keycard=s.keycard;
        game.battery=s.battery;player.x=s.x;player.z=s.z;player.yaw=s.yaw;
        game.scares=s.scares||{};game.notesRead=s.notesRead||0;
        s.taken.forEach((t,i)=>{if(t&&interactables[i]){interactables[i].taken=true;interactables[i].group.visible=false;}});
        s.doors.forEach((o,i)=>{if(o&&doors[i])setDoor(doors[i],true,true);});
        for(let i=0;i<game.inserted;i++)lightSlot(i);
        if(game.inserted>=5)openElevator(true);
      }
    }catch(e){}
  }
  objective();updateBatteryUI();
}
function heartMonitorOn(){
  // spawn ward monitor beeps softly from the start
  if(monitorScreens[0])monitorScreens[0].on=true;
}
function lightSlot(i){
  panel.slots[i].slotMat.emissive.setHex(0x8a5f00);
  panel.slots[i].slotMat.emissiveIntensity=1.2;
  panel.slots[i].lampMat.emissive.setHex(0x2aff8a);
  panel.slots[i].lampMat.emissiveIntensity=2;
}
function openElevator(silent=false){
  if(elev.open)return;elev.open=true;
  elev.glow.material.color.setHex(0xbfd8c8);
  const li=new THREE.PointLight(0xcfe8d8,9,8,1.8);
  li.position.set(elev.x+0.4,2.4,elev.z);scene.add(li);
  if(!silent){AudioSys.elevatorDing();toast('اشتغل المصعد! ادخل واهرب 🏃');}
  objective();
}
function updateBatteryUI(){
  const f=$('batteryFill');
  f.style.width=clamp(game.battery,0,100)+'%';
  f.classList.toggle('low',game.battery<25);
  $('staminaFill').style.width=clamp(game.stamina,0,100)+'%';
}

/* ---------- collision ---------- */
function collide(x,z,r=0.34){
  for(const c of colliders){
    if(c.disabled)continue;
    const nx=clamp(x,c.x0,c.x1),nz=clamp(z,c.z0,c.z1);
    if(dist2(x,z,nx,nz)<r*r)return true;
  }
  return false;
}
function moveActor(a,dx,dz,r=0.34){
  if(!collide(a.x+dx,a.z,r))a.x+=dx;
  if(!collide(a.x,a.z+dz,r))a.z+=dz;
}

/* ---------- interaction ---------- */
function nearestInteract(){
  let best=null,bd=3.4*3.4;
  const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
  function consider(x,z,label,action){
    const d=dist2(player.x,player.z,x,z);
    if(d>bd)return;
    const vx=x-player.x,vz=z-player.z,len=Math.hypot(vx,vz)||1;
    if(len>0.7&&(vx*fx+vz*fz)/len<0.25)return;
    bd=d;best={label,action,x,z};
  }
  for(const d of doors){
    if(d.open)continue;
    let label=`افتح باب ${d.name}`;
    if(d.lock==='keycard'&&!game.keycard)label=`🔒 ${d.name} — يحتاج بطاقة حمراء`;
    if(d.lock==='fuses2'&&game.fuses+game.inserted<2)label=`🔒 ${d.name} — يحتاج فيوزين أولاً`;
    consider(d.x,d.z,label,()=>tryDoor(d));
  }
  for(const it of interactables){
    if(it.taken)continue;
    const labels={fuse:'خذ الفيوز 🔌',battery:'خذ البطارية 🔋',keycard:'خذ البطاقة الحمراء 🗝️',note:'اقرأ الملف 📄'};
    consider(it.x,it.z,labels[it.kind],()=>takeItem(it));
  }
  if(game.fuses>0&&game.inserted<5)
    consider(panel.x,panel.z+0.4,`ركّب ${game.fuses} فيوز في اللوحة`,insertFuses);
  else if(game.inserted<5)
    consider(panel.x,panel.z+0.4,'لوحة الكهرباء — تحتاج فيوزات',()=>{
      toast(`اللوحة تحتاج ${5-game.inserted} فيوز. ابحث في الغرف.`);
      AudioSys.locked();
    });
  return best;
}
function tryDoor(d){
  if(d.lock==='keycard'&&!game.keycard){
    AudioSys.locked();toast('مقفل. يحتاج بطاقة حمراء… يمكن في المكتب؟');return;
  }
  if(d.lock==='fuses2'&&game.fuses+game.inserted<2){
    AudioSys.locked();toast('باب المشرحة ثقيل ومقفل بقفل كهربائي. اجمع فيوزين أولاً.');return;
  }
  setDoor(d,true);
  if(d.lock==='keycard')toast('فتحت البطاقة الباب 🔓');
  if(d.scare==='monitor'&&!game.scares.laundry)triggerScare('monitor');
  saveGame();
}
function takeItem(it){
  if(it.kind==='note'){
    AudioSys.paper();
    game.notesRead++;
    $('noteTitle').textContent=it.title;$('noteBody').textContent=it.body;
    $('noteOverlay').classList.remove('hidden');
    game.mode='note';exitPointer();
    it.taken=true;it.group.visible=false;saveGame();
    return;
  }
  it.taken=true;it.group.visible=false;
  if(it.kind==='fuse'){
    game.fuses++;AudioSys.pickup();
    toast(`أخذت فيوزاً! معك ${game.fuses} — ركّبه في لوحة الكهرباء جنب المصعد`);
    // monster gets bolder with each fuse
    monster.aggro=Math.min(1,monster.aggro+0.22);
    if(game.fuses+game.inserted===3)AudioSys.distantBang();
    if(game.fuses+game.inserted===5)toast('جمعت كل الفيوزات! ارجع للمصعد… بسرعة وبهدوء.',4200);
  }else if(it.kind==='battery'){
    game.battery=clamp(game.battery+55,0,100);AudioSys.battery();
    toast('بطارية جديدة 🔋 المصباح أقوى');
  }else if(it.kind==='keycard'){
    game.keycard=true;AudioSys.keycard();
    toast('أخذت البطاقة الحمراء 🗝️ تفتح غرفة العمليات');
  }
  objective();updateBatteryUI();saveGame();
}
function insertFuses(){
  let i=0;
  while(game.fuses>0&&game.inserted<5){
    lightSlot(game.inserted);
    AudioSys.fuseInsert(game.inserted);
    game.fuses--;game.inserted++;i++;
  }
  objective();saveGame();
  if(game.inserted>=5){openElevator();monster.aggro=1;monster.state='hunt';}
  else toast(`ركّبت ${i} فيوز. باقي ${5-game.inserted}.`);
}

/* ---------- jumpscares ---------- */
let scareLock=0;
function triggerScare(kind){
  if(game.scares[kind])return;
  game.scares[kind]=true;
  if(settings.scare==='off')return;
  const full=settings.scare==='full';
  if(kind==='door'){
    // monster face in doorway then vanish
    const fx=player.x-Math.sin(player.yaw)*1.5, fz=player.z-Math.cos(player.yaw)*1.5;
    const ghost=monster.group.clone();
    ghost.position.set(fx,0,fz);ghost.rotation.y=player.yaw+Math.PI;ghost.visible=true;
    scene.add(ghost);
    if(full)AudioSys.scream();else AudioSys.sting();
    shake(0.5);
    setTimeout(()=>scene.remove(ghost),full?1150:600);
  }else if(kind==='mirror'){
    const ghost=monster.group.clone();
    const w=cellToWorld(10,23);
    ghost.position.set(w.x,0,w.z-0.75);ghost.rotation.y=0;ghost.visible=true;
    ghost.scale.setScalar(0.96);scene.add(ghost);
    if(full)AudioSys.sting(true);else AudioSys.sting();
    shake(0.35);
    setTimeout(()=>scene.remove(ghost),1100);
  }else if(kind==='monitor'){
    monitorScreens.forEach(m=>{if(dist2(m.x,m.z,player.x,player.z)<60)m.on=true;});
    AudioSys.beep(true);shake(0.25);
    setTimeout(()=>AudioSys.whisper(),700);
  }else if(kind==='blackout'){
    game.blackoutUntil=performance.now()+(full?2200:1300);
    AudioSys.whisper();
    setTimeout(()=>{if(full)AudioSys.sting();shake(0.3);},full?2000:1200);
  }
  saveGame();
}
let shakeAmt=0;
function shake(a){shakeAmt=Math.max(shakeAmt,a);}
function drawScareFace(){
  const c=$('scareCanvas'),g=c.getContext('2d'),W=c.width,H=c.height;
  g.fillStyle='#000';g.fillRect(0,0,W,H);
  const grad=g.createRadialGradient(W/2,H/2,60,W/2,H/2,460);
  grad.addColorStop(0,'#c9c0aa');grad.addColorStop(0.65,'#8f8672');grad.addColorStop(1,'#000');
  g.fillStyle=grad;
  g.beginPath();g.ellipse(W/2,H/2,265,420,0,0,7);g.fill();
  g.fillStyle='#000';
  for(const sx of[-105,105]){g.beginPath();g.ellipse(W/2+sx,H/2-105,42,88,0,0,7);g.fill();}
  g.beginPath();g.ellipse(W/2,H/2+215,72,165,0,0,7);g.fill(); // mouth
  g.strokeStyle='rgba(60,10,8,0.8)';g.lineWidth=7;
  for(const sx of[-105,105]){g.beginPath();g.moveTo(W/2+sx,H/2-20);
    g.quadraticCurveTo(W/2+sx+rand(-14,14),H/2+120,W/2+sx,H/2+215);g.stroke();} // tear streaks
  for(let i=0;i<500;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*0.25})`;
    g.fillRect(Math.random()*W,Math.random()*H,3,3);}
}
function die(){
  if(game.mode!=='play')return;
  game.mode='dead';exitPointer();
  if(settings.scare!=='off'){
    drawScareFace();$('scareFace').classList.remove('hidden');
    AudioSys.scream();shake(1);
  }else AudioSys.sting(true);
  $('damage').style.opacity=1;
  setTimeout(()=>{
    $('scareFace').classList.add('hidden');
    $('damage').style.opacity=0;
    $('endTitle').textContent='مسكك المريض صفر';
    $('endBody').textContent='آخر شي شفته وجهه… وبعدين ظلام. بس تقدر تحاول مرة ثانية من آخر حفظ.';
    $('endScreen').classList.remove('hidden');
    $('hud').classList.add('hidden');$('touch').classList.add('hidden');
  },settings.scare==='off'?500:1500);
}
function win(){
  if(game.mode!=='play')return;
  game.mode='win';exitPointer();
  AudioSys.elevatorDing();
  $('fade').style.opacity=1;
  const mins=Math.max(1,Math.round((performance.now()-game.startedAt)/60000));
  setTimeout(()=>{
    $('endTitle').textContent='هربت من المستشفى 🎉';
    $('endBody').textContent=`نزل المصعد… وآخر شي سمعته خطواته فوقك تبتعد. `+
      `خلصتها في حوالي ${mins} دقيقة، وقرأت ${game.notesRead} من ${NOTES.length} ملفات. `+
      (game.notesRead>=NOTES.length?'وعرفت الحقيقة كاملة.':'باقي ملفات ما قرأتها… الحقيقة ناقصة.');
    $('endScreen').classList.remove('hidden');
    $('hud').classList.add('hidden');$('touch').classList.add('hidden');
    localStorage.removeItem('pz_save');
    $('continueBtn').classList.add('hidden');
  },1400);
}

/* ---------- input ---------- */
function exitPointer(){if(document.pointerLockElement)document.exitPointerLock();}
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(game.mode!=='play')return;
  if(e.code==='KeyE'||e.code==='Space'){const it=nearestInteract();if(it)it.action();}
  if(e.code==='KeyF')toggleFlash();
  if(e.code==='Escape')pauseGame();
});
addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('mousemove',e=>{
  if(game.mode!=='play'||document.pointerLockElement!==renderer.domElement)return;
  const s=0.0021*settings.sens/100;
  player.yaw-=e.movementX*s;
  player.pitch=clamp(player.pitch-e.movementY*s,-1.35,1.35);
});
renderer.domElement.addEventListener('click',()=>{
  if(game.mode==='play'&&!isTouch&&document.pointerLockElement!==renderer.domElement)
    renderer.domElement.requestPointerLock();
});
function toggleFlash(){
  if(game.battery<=0&&!game.flashOn){toast('البطارية خالصة! دور بطارية 🔋');AudioSys.locked();return;}
  game.flashOn=!game.flashOn;AudioSys.flashClick();
  $('btnLight').classList.toggle('on',game.flashOn);
}
/* touch */
const stickVec={x:0,y:0};let runToggle=false;
{
  const stick=$('stick'),knob=$('stickKnob');let stickId=null;
  function stickMove(e){
    const r=stick.getBoundingClientRect();
    let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
    const len=Math.hypot(dx,dy),max=r.width/2-8;
    if(len>max){dx*=max/len;dy*=max/len;}
    knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
    stickVec.x=dx/max;stickVec.y=dy/max;
  }
  stick.addEventListener('touchstart',e=>{e.preventDefault();stickId=e.changedTouches[0].identifier;stickMove(e.changedTouches[0]);},{passive:false});
  stick.addEventListener('touchmove',e=>{e.preventDefault();
    for(const t of e.changedTouches)if(t.identifier===stickId)stickMove(t);},{passive:false});
  const end=e=>{for(const t of e.changedTouches)if(t.identifier===stickId){
    stickId=null;stickVec.x=stickVec.y=0;knob.style.transform='translate(-50%,-50%)';}};
  stick.addEventListener('touchend',end);stick.addEventListener('touchcancel',end);
  // look drag on canvas
  let lookId=null,lx=0,ly=0;
  renderer.domElement.addEventListener('touchstart',e=>{
    for(const t of e.changedTouches)if(lookId===null){lookId=t.identifier;lx=t.clientX;ly=t.clientY;}
  },{passive:true});
  renderer.domElement.addEventListener('touchmove',e=>{
    for(const t of e.changedTouches)if(t.identifier===lookId){
      const s=0.0042*settings.sens/100;
      player.yaw-=(t.clientX-lx)*s;
      player.pitch=clamp(player.pitch-(t.clientY-ly)*s,-1.35,1.35);
      lx=t.clientX;ly=t.clientY;
    }
  },{passive:true});
  const lookEnd=e=>{for(const t of e.changedTouches)if(t.identifier===lookId)lookId=null;};
  renderer.domElement.addEventListener('touchend',lookEnd);
  renderer.domElement.addEventListener('touchcancel',lookEnd);
  $('btnInteract').addEventListener('touchstart',e=>{e.preventDefault();
    if(game.mode==='play'){const it=nearestInteract();if(it)it.action();}},{passive:false});
  $('btnRun').addEventListener('touchstart',e=>{e.preventDefault();
    runToggle=!runToggle;$('btnRun').classList.toggle('on',runToggle);},{passive:false});
  $('btnLight').addEventListener('touchstart',e=>{e.preventDefault();toggleFlash();},{passive:false});
}

/* ---------- monster AI ---------- */
const patrolPoints=[[39,15],[22,5],[6,15],[22,26],[39,25],[6,25],[22,15],[35,6],[10,6]];
let patrolI=0,heartT=0,groanT=8,ambientScareT=20;
function monsterThink(dt){
  if(!monster.active||game.mode!=='play')return;
  const dx=player.x-monster.x,dz=player.z-monster.z;
  const dist=Math.hypot(dx,dz);
  const sees=dist<17&&losClear(monster.x,monster.z,player.x,player.z);
  const hears=player.running&&player.moving&&dist<15;
  const playerSeesMonster=dist<17&&losClear(player.x,player.z,monster.x,monster.z);
  const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
  const facing=dist>0.1&&(dx*-1/dist)*fx+(dz*-1/dist)*fz>0.55;
  // frozen by flashlight stare
  const frozen=game.flashOn&&game.battery>0&&playerSeesMonster&&facing&&dist<15;
  monster.freeze=frozen?1:Math.max(0,monster.freeze-dt*2);
  if(frozen)game.battery=Math.max(0,game.battery-dt*4.2);

  if(sees||hears||dist<3.2){
    if(monster.state!=='hunt'&&dist<13){AudioSys.sting();shake(0.22);}
    monster.state='hunt';monster.lastSeen=performance.now();
  }else if(monster.state==='hunt'&&performance.now()-monster.lastSeen>9000){
    monster.state='patrol';monster.path=[];
  }
  // choose target cell
  if(!monster.path.length){
    let target;
    if(monster.state==='hunt'){
      target=worldToCell(player.x,player.z);
    }else{
      patrolI=(patrolI+1)%patrolPoints.length;
      target={x:patrolPoints[patrolI][0],z:patrolPoints[patrolI][1]};
      if(Math.random()<0.3)target=worldToCell(player.x+rand(-14,14),player.z+rand(-14,14));
    }
    const mc=worldToCell(monster.x,monster.z);
    if(isFloor(target.x,target.z)||doorCells.has(key(target.x,target.z)))
      monster.path=findPath(mc.x,mc.z,target.x,target.z);
  }
  // repath while hunting
  if(monster.state==='hunt'&&Math.random()<dt*0.7){
    const mc=worldToCell(monster.x,monster.z),pc=worldToCell(player.x,player.z);
    monster.path=findPath(mc.x,mc.z,pc.x,pc.z);
  }
  const speedBase=monster.state==='hunt'?2.55+monster.aggro*0.85:1.5+monster.aggro*0.5;
  const speed=speedBase*(1-monster.freeze);
  if(monster.path.length&&speed>0.02){
    const [cx,cz]=monster.path[0],w=cellToWorld(cx,cz);
    const vx=w.x-monster.x,vz=w.z-monster.z,len=Math.hypot(vx,vz);
    if(len<0.3)monster.path.shift();
    else{
      const step=Math.min(len,speed*dt);
      // monster opens doors it passes
      const dk=key(cx,cz);
      if(doorCells.has(dk)){
        const d=doors.find(dd=>dd.x===cx&&dd.z===cz);
        if(d&&!d.open)setDoor(d,true);
      }
      monster.x+=vx/len*step;monster.z+=vz/len*step;
      monster.yaw=Math.atan2(-vx,-vz);
      monster.stepT-=dt*speed;
      if(monster.stepT<=0){monster.stepT=1.15;
        if(dist<16)AudioSys.noise(0.16,0.1*(1-dist/18),300);}
    }
  }
  // animate
  const t=performance.now()/1000;
  monster.group.position.set(monster.x,Math.sin(t*2.1)*0.035,monster.z);
  monster.group.rotation.y=monster.yaw+Math.PI;
  const sway=monster.freeze>0.5?0.02:1;
  monster.armL.rotation.x=Math.sin(t*1.7)*0.34*sway;
  monster.armR.rotation.x=Math.sin(t*1.7+Math.PI)*0.34*sway;
  monster.head.rotation.z=Math.sin(t*0.6)*0.24*sway;
  monster.head.rotation.x=monster.freeze>0.5?0.28:Math.sin(t*0.83)*0.1;
  monster.body.rotation.z=Math.sin(t*1.7)*0.045*sway;
  // proximity dread
  heartT-=dt;
  if(dist<13&&heartT<=0){
    heartT=lerp(0.48,1.15,dist/13);
    AudioSys.heartbeat(1-dist/14);
  }
  $('damage').style.opacity=dist<6?clamp((6-dist)/6,0,0.75):0;
  groanT-=dt;
  if(groanT<=0){groanT=rand(9,20);if(dist<22)AudioSys.groan();}
  if(dist<1.15)die();
}

/* ---------- scare triggers by position ---------- */
function checkScares(){
  const c=worldToCell(player.x,player.z);
  if(c.x===22&&c.z>=9&&c.z<=11&&!game.scares.blackout)triggerScare('blackout');
  if(c.x>=9&&c.x<=11&&c.z>=20&&!game.scares.mirror)triggerScare('mirror');
  if(c.x===33&&c.z===15&&!game.scares.door)triggerScare('door');
  ambientScareT-=1/60;
  if(ambientScareT<=0){
    ambientScareT=rand(24,46);
    if(Math.random()<0.5)AudioSys.distantBang();else AudioSys.whisper();
  }
}

/* ---------- monitors drawing ---------- */
function drawMonitors(t){
  for(const m of monitorScreens){
    const g=m.c.getContext('2d'),W=256,H=160;
    g.fillStyle='#031007';g.fillRect(0,0,W,H);
    if(m.on){
      g.strokeStyle='#39ff7a';g.lineWidth=3;g.shadowColor='#39ff7a';g.shadowBlur=7;
      g.beginPath();
      for(let x=0;x<W;x+=4){
        const ph=((x/46)+t*1.6+m.phase)%1;
        let y=H*0.55;
        if(ph>0.42&&ph<0.5)y-= (ph-0.42)*900;
        else if(ph>=0.5&&ph<0.58)y-=72-(ph-0.5)*900;
        else y+=Math.sin(x*0.2)*2;
        x===0?g.moveTo(x,y):g.lineTo(x,y);
      }
      g.stroke();g.shadowBlur=0;
      g.fillStyle='#39ff7a';g.font='bold 30px monospace';
      g.fillText(String(58+((Math.sin(t+m.phase)*7)|0)),196,42);
    }else{
      g.fillStyle='rgba(120,160,140,0.16)';g.font='20px monospace';
      g.fillText('NO SIGNAL',66,86);
    }
    m.tex.needsUpdate=true;
  }
}

/* ---------- main loop ---------- */
let lastT=performance.now(),menuAngle=0,saveT=0;
function animate(){
  requestAnimationFrame(animate);
  const now=performance.now();
  const dt=Math.min(0.05,(now-lastT)/1000);lastT=now;
  const t=now/1000;

  // flickering lights
  for(const f of flickerLights){
    const n=Math.sin(t*23+f.seed)*Math.sin(t*7.3+f.seed*2)+Math.sin(t*41+f.seed);
    const on=n>-1.25||Math.random()>0.06;
    f.li.intensity=on?f.base*(0.82+Math.random()*0.3):f.base*0.06;
    if(f.tubeMat)f.tubeMat.emissiveIntensity=on?2.2:0.15;
  }
  // doors swing
  for(const d of doors){
    d.angle=lerp(d.angle,d.target,Math.min(1,dt*4.2));
    d.hinge.rotation.y=d.angle;
  }
  // item bob/spin
  for(const it of interactables){
    if(it.taken)continue;
    it.group.position.y=it.baseY+Math.sin(t*2.4+it.phase)*0.055;
    it.group.rotation.y=t*1.4+it.phase;
  }
  drawMonitors(t);

  if(game.mode==='menu'||game.mode==='dead'||game.mode==='win'){
    // slow cinematic corridor camera behind menu
    menuAngle+=dt*0.045;
    const cx=cellToWorld(22,15);
    camera.position.set(cx.x+Math.sin(menuAngle)*7,1.85,cx.z+Math.cos(menuAngle*0.7)*1.2);
    camera.lookAt(cx.x+Math.sin(menuAngle)*14,1.45,cx.z);
    flash.intensity=0;playerGlow.intensity=0;
    monster.group.visible=game.mode==='menu';
    if(game.mode==='menu'){
      const mw=cellToWorld(27,15);
      monster.group.position.set(mw.x,Math.sin(t*2.1)*0.03,mw.z);
      monster.group.rotation.y=Math.PI/2+Math.sin(t*0.4)*0.3;
      monster.armL.rotation.x=Math.sin(t*1.7)*0.3;
      monster.armR.rotation.x=Math.sin(t*1.7+Math.PI)*0.3;
      monster.head.rotation.z=Math.sin(t*0.6)*0.24;
    }
    renderer.render(scene,camera);
    return;
  }

  if(game.mode==='play'){
    /* movement */
    let ix=0,iz=0;
    if(keys.KeyW||keys.ArrowUp)iz-=1;
    if(keys.KeyS||keys.ArrowDown)iz+=1;
    if(keys.KeyA||keys.ArrowLeft)ix-=1;
    if(keys.KeyD||keys.ArrowRight)ix+=1;
    ix+=stickVec.x;iz+=stickVec.y;
    const ilen=Math.hypot(ix,iz);
    if(ilen>1){ix/=ilen;iz/=ilen;}
    player.moving=ilen>0.12;
    const wantRun=(keys.ShiftLeft||keys.ShiftRight||runToggle)&&player.moving;
    player.running=wantRun&&game.stamina>1;
    if(player.running)game.stamina=Math.max(0,game.stamina-dt*17);
    else game.stamina=Math.min(100,game.stamina+dt*11);
    const speed=player.running?4.9:2.85;
    const sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
    // forward = (-sin,-cos), right = (cos,-sin)
    const dx=(-sin*-iz+cos*ix)*speed*dt;
    const dz=(-cos*-iz+-sin*ix)*speed*dt;
    if(player.moving){
      moveActor(player,dx,dz);
      player.bob+=dt*(player.running?11:7.5);
      player.stepT-=dt*speed;
      if(player.stepT<=0){player.stepT=player.running?2.5:2.05;AudioSys.step(player.running);}
    }
    /* battery */
    if(game.flashOn&&game.battery>0){
      game.battery=Math.max(0,game.battery-dt*0.85);
      if(game.battery<=0){game.flashOn=false;toast('طفى المصباح… البطارية خالصة!');AudioSys.flashClick();}
    }
    updateBatteryUI();
    monsterThink(dt);
    checkScares();
    /* elevator win */
    if(elev.open){
      elev.slabL.position.z=lerp(elev.slabL.position.z,elev.z-1.35,dt*2);
      elev.slabR.position.z=lerp(elev.slabR.position.z,elev.z+1.35,dt*2);
      if(player.x>elev.x-0.4&&Math.abs(player.z-elev.z)<1.1)win();
    }
    /* prompt */
    const it=nearestInteract();
    const pr=$('prompt');
    if(it){pr.textContent=(isTouch?'✋ ':'E — ')+it.label;pr.classList.remove('hidden');}
    else pr.classList.add('hidden');
    saveT+=dt;if(saveT>6){saveT=0;saveGame();}
  }

  /* camera + flashlight */
  shakeAmt=Math.max(0,shakeAmt-dt*1.6);
  const shx=(Math.random()-0.5)*shakeAmt*0.14,shy=(Math.random()-0.5)*shakeAmt*0.14;
  const bobY=player.moving?Math.abs(Math.sin(player.bob))*0.055:Math.sin(t*1.6)*0.012;
  camera.position.set(player.x+shx,1.66+bobY+shy,player.z);
  camera.rotation.order='YXZ';
  camera.rotation.y=player.yaw;camera.rotation.x=player.pitch;
  camera.rotation.z=player.moving?Math.sin(player.bob)*0.006:0;
  const blackout=game.blackoutUntil&&now<game.blackoutUntil;
  const flick=game.battery<22&&game.flashOn?(Math.random()<0.24?0.25:1):1;
  const strength=game.flashOn&&game.battery>0&&!blackout?flick:0;
  flash.intensity=55*strength*(0.35+0.65*clamp(game.battery/55,0,1));
  flash.position.copy(camera.position);
  const look=new THREE.Vector3(0,0,-1).applyEuler(camera.rotation);
  flash.target.position.copy(camera.position).add(look.multiplyScalar(9));
  // slight hand lag
  flash.position.x+=Math.sin(t*1.3)*0.02;flash.position.y+=Math.cos(t*1.7)*0.015-0.08;
  playerGlow.position.copy(camera.position);
  playerGlow.intensity=blackout?0.25:1.5;
  scene.fog.density=blackout?0.11:0.052;
  renderer.render(scene,camera);
}

/* ---------- UI wiring ---------- */
function show(id){$(id).classList.remove('hidden');}
function hide(id){$(id).classList.add('hidden');}
function startGame(fromSave){
  AudioSys.init();
  if(AudioSys.ctx.state==='suspended')AudioSys.ctx.resume();
  resetGame(fromSave);
  hide('menu');hide('endScreen');hide('pause');hide('how');hide('settings');
  show('hud');
  if(isTouch)show('touch');
  $('btnLight').classList.toggle('on',game.flashOn);
  game.mode='play';
  $('fade').style.opacity=0;
  if(!isTouch)renderer.domElement.requestPointerLock();
  toast(fromSave?'رجعت للمستشفى… هو لساته هنا.':'تصحى على سرير… وين أنت؟ دور فيوزات وشغّل المصعد.',4600);
  setTimeout(()=>{if(game.mode==='play')AudioSys.distantBang();},5200);
}
function pauseGame(){
  if(game.mode!=='play')return;
  game.mode='pause';exitPointer();show('pause');saveGame();
}
$('startBtn').onclick=()=>{AudioSys.init();AudioSys.click();localStorage.removeItem('pz_save');startGame(false);};
$('continueBtn').onclick=()=>{AudioSys.init();AudioSys.click();startGame(true);};
$('retryBtn').onclick=()=>{AudioSys.click();startGame(!!localStorage.getItem('pz_save'));};
$('howBtn').onclick=()=>{AudioSys.init();AudioSys.click();hide('menu');show('how');};
$('settingsBtn').onclick=()=>{AudioSys.init();AudioSys.click();hide('menu');show('settings');};
$('pauseSettingsBtn').onclick=()=>{AudioSys.click();hide('pause');show('settings');};
document.querySelectorAll('.backBtn').forEach(b=>b.onclick=()=>{
  AudioSys.click();hide(b.dataset.back);
  if(game.mode==='pause')show('pause');else show('menu');
});
$('pauseBtn').onclick=()=>pauseGame();
$('resumeBtn').onclick=()=>{
  AudioSys.click();hide('pause');game.mode='play';
  if(!isTouch)renderer.domElement.requestPointerLock();
};
function toMenu(){
  saveGame();game.mode='menu';
  hide('pause');hide('endScreen');hide('hud');hide('touch');show('menu');
  $('fade').style.opacity=0;
  if(localStorage.getItem('pz_save'))show('continueBtn');
}
$('quitBtn').onclick=()=>{AudioSys.click();toMenu();};
$('endMenuBtn').onclick=()=>{AudioSys.click();toMenu();};
$('noteClose').onclick=()=>{
  AudioSys.paper();hide('noteOverlay');game.mode='play';
  if(!isTouch)renderer.domElement.requestPointerLock();
};
/* settings bindings */
$('setSens').value=settings.sens;$('setQuality').value=settings.quality;
$('setVol').value=settings.vol;$('setScare').value=settings.scare;
$('setSens').oninput=e=>{settings.sens=+e.target.value;saveSettings();};
$('setQuality').onchange=e=>{settings.quality=e.target.value;saveSettings();applyQuality();};
$('setVol').oninput=e=>{settings.vol=+e.target.value;saveSettings();AudioSys.setVol();};
$('setScare').onchange=e=>{settings.scare=e.target.value;saveSettings();};

if(localStorage.getItem('pz_save'))show('continueBtn');
applyQuality();resize();objective();
hide('loading');
$('fade').style.opacity=0;
animate();

/* test hooks (harmless, used for automated checks) */
window.__pz={game,player,monster,doors,interactables,startGame,triggerScare,
  teleport(cx,cz,yaw){const w=cellToWorld(cx,cz);player.x=w.x;player.z=w.z;if(yaw!==undefined)player.yaw=yaw;},
  cellToWorld,nearestInteract,insertFuses,die,win};
