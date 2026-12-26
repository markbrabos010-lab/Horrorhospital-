// المريض صفر — مستشفى الظلام (إعادة بناء من الصفر حول نماذج FBX)
// Models: "Free Modular 3D hospital environment" by Madduck (itch.io), geometry simplified & embedded as text in models.js.
// License per pack page: usable in any commercial/non-commercial project, modification allowed, credit not required,
// but assets may not be resold/redistributed as game assets. Credit given anyway in README.
// Skills applied: design_engineering (tokens/motion/UI sound), 3d_designer (lighting/optimization),
// mobile_app_designer (thumb zones, 76-92px targets), accessibility_design_checker (contrast, focus, reduced motion),
// icon_designer (consistent glyph+label buttons), graphic_designer (hierarchy), storyboard_artist (intro beats).
import * as THREE from 'three';
import { MODELS } from './models.js';

const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const dist2=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
const arNum=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);

// ---------- settings / save ----------
const settings=Object.assign({quality:'low',scare:'full',voice:'on',sens:1,volume:.8},
  JSON.parse(localStorage.getItem('hh_settings')||'{}'));
const saveSettings=()=>localStorage.setItem('hh_settings',JSON.stringify(settings));

// ---------- renderer / scene ----------
const canvas=$('game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x05080a);
scene.fog=new THREE.FogExp2(0x05080a,.045);
const camera=new THREE.PerspectiveCamera(72,1,.05,60);
camera.rotation.order='YXZ';
function applyQuality(){
  const q=settings.quality;
  renderer.setPixelRatio(q==='low'?1:q==='med'?Math.min(devicePixelRatio,1.5):Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=q==='high';
  flash.castShadow=q==='high';
  onResize();
}
function onResize(){
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
addEventListener('resize',onResize);

scene.add(new THREE.AmbientLight(0x3d4f49,.75));
const hemi=new THREE.HemisphereLight(0x2a3a36,0x0a0d0c,.5);scene.add(hemi);
const flash=new THREE.SpotLight(0xfff2cf,26,20,.72,.9,1.6);
scene.add(flash);scene.add(flash.target);
const glow=new THREE.PointLight(0xbfd8cc,4,7,1.8);scene.add(glow);

// ---------- model decoding (base64 + zlib via DecompressionStream) ----------
async function inflateB64(b64){
  const bin=atob(b64),bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
const geometries={};
async function buildGeometries(){
  for(const [name,m] of Object.entries(MODELS)){
    const vb=await inflateB64(m.v),ib=await inflateB64(m.i);
    const q=new Uint16Array(vb.buffer,vb.byteOffset,vb.byteLength/2);
    const idx=new Uint32Array(ib.buffer,ib.byteOffset,ib.byteLength/4);
    const pos=new Float32Array(m.nv*3);
    for(let i=0;i<m.nv;i++)for(let a=0;a<3;a++)
      pos[i*3+a]=(m.min[a]+q[i*3+a]/65535*m.size[a])*.01; // cm -> m
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setIndex(new THREE.BufferAttribute(idx,1));
    g.computeVertexNormals();g.computeBoundingBox();
    geometries[name]=g;
  }
}
// place a model: ground-aligned, bbox-centered on x/z unless hinge=true (doors: origin at hinge)
const MATS={};
function mat(color,opts={}){
  const k=color+JSON.stringify(opts);
  if(!MATS[k])MATS[k]=new THREE.MeshLambertMaterial(Object.assign({color},opts));
  return MATS[k];
}
function place(name,color,x,z,ry=0,opts={}){
  const g=geometries[name];if(!g)return null;
  const mesh=new THREE.Mesh(g,opts.material||mat(color,opts.matOpts));
  const bb=g.boundingBox,cx=(bb.min.x+bb.max.x)/2,cz=(bb.min.z+bb.max.z)/2;
  const holder=new THREE.Group();
  mesh.position.set(opts.hinge?0:-cx,-bb.min.y,opts.hinge?0:-cz);
  holder.add(mesh);holder.position.set(x,opts.y||0,z);holder.rotation.y=ry;
  if(opts.scale)holder.scale.setScalar(opts.scale);
  scene.add(holder);
  if(opts.collide!==false){
    const w=(bb.max.x-bb.min.x)*(opts.scale||1),d=(bb.max.z-bb.min.z)*(opts.scale||1);
    const rot=Math.abs(Math.sin(ry))>.5;
    addCollider(x,z,(rot?d:w)/2*0.92,(rot?w:d)/2*0.92);
  }
  return holder;
}

// ---------- colliders ----------
const colliders=[]; // {x1,z1,x2,z2}
function addCollider(cx,cz,hw,hd){colliders.push({x1:cx-hw,z1:cz-hd,x2:cx+hw,z2:cz+hd});}
function collide(px,pz,r){
  for(const c of colliders){
    const nx=clamp(px,c.x1,c.x2),nz=clamp(pz,c.z1,c.z2);
    const dx=px-nx,dz=pz-nz,d2=dx*dx+dz*dz;
    if(d2<r*r){
      if(d2>1e-8){const d=Math.sqrt(d2);px=nx+dx/d*r;pz=nz+dz/d*r;}
      else{ // inside: push out along smallest penetration
        const l=px-c.x1,rt=c.x2-px,t=pz-c.z1,b=c.z2-pz,m=Math.min(l,rt,t,b);
        if(m===l)px=c.x1-r;else if(m===rt)px=c.x2+r;else if(m===t)pz=c.z1-r;else pz=c.z2+r;
      }
    }
  }
  return[px,pz];
}
function losClear(ax,az,bx,bz){
  const steps=Math.ceil(dist2(ax,az,bx,bz)/.25);
  for(let i=1;i<steps;i++){
    const t=i/steps,x=lerp(ax,bx,t),z=lerp(az,bz,t);
    for(const c of colliders)if(x>c.x1&&x<c.x2&&z>c.z1&&z<c.z2)return false;
  }
  return true;
}

// ---------- map ----------
// Corridor x[-18,18] z[-2,2]; north rooms z[2,8]; south rooms z[-8,-2]. Wall tiles are 2m x 2.5m.
const doors=[],hideSpots=[],interactables=[],flickers=[];
const ROOM_SIGNS=[];
function instancedTiles(){
  const floorA=[],floorB=[],ceil=[],walls=[],doorways=[],windows=[];
  for(let x=-18;x<18;x+=2)for(let z=-8;z<8;z+=2)
    ((x+z)/2%2===0?floorA:floorB).push([x+1,z+1,0]);
  for(let x=-18;x<18;x+=2)for(let z=-8;z<8;z+=2)ceil.push([x+1,z+1,0]);
  const wallRun=(x1,z1,x2,z2,doorAt=[],winAt=[])=>{
    const horiz=z1===z2,len=Math.abs(horiz?x2-x1:z2-z1),n=Math.round(len/2);
    for(let i=0;i<n;i++){
      const c=-len/2+1+i*2;
      const cx=horiz?(x1+x2)/2+c:x1, cz=horiz?z1:(z1+z2)/2+c;
      const along=horiz?cx:cz;
      const ry=horiz?0:Math.PI/2;
      if(doorAt.some(d=>Math.abs(d-along)<.1))doorways.push([cx,cz,ry]);
      else if(winAt.some(d=>Math.abs(d-along)<.1))windows.push([cx,cz,ry]);
      else walls.push([cx,cz,ry]);
      // collider: full segment except door opening (1m gap in middle of doorway tile)
      if(doorAt.some(d=>Math.abs(d-along)<.1)){
        if(horiz){addCollider(cx-.75,cz,.25,.12);addCollider(cx+.75,cz,.25,.12);}
        else{addCollider(cx,cz-.75,.12,.25);addCollider(cx,cz+.75,.12,.25);}
      }else if(horiz)addCollider(cx,cz,1,.12);else addCollider(cx,cz,.12,1);
    }
  };
  // corridor walls with room doorways
  wallRun(-18,2,18,2,[-14,-6,2,9,15]);       // north rooms doors
  wallRun(-18,-2,18,-2,[-14,-6,2,9,15]);     // south rooms doors
  wallRun(-18,8,18,8,[],[-14,-6,2,9,15]);    // outer north, windows
  wallRun(-18,-8,18,-8,[],[-14,-6,2,9,15]);  // outer south, windows
  wallRun(-18,-8,-18,8);wallRun(18,-8,18,8); // ends
  for(const x of[-10,-2,6,12]){wallRun(x,2,x,8);wallRun(x,-8,x,-2);} // dividers
  const mk=(name,list,color,y=0)=>{
    if(!list.length)return;
    const im=new THREE.InstancedMesh(geometries[name],mat(color),list.length);
    const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(1,1,1);
    const bb=geometries[name].boundingBox,cx=(bb.min.x+bb.max.x)/2,cz=(bb.min.z+bb.max.z)/2;
    list.forEach(([x,z,ry],i)=>{
      e.set(0,ry,0);q.setFromEuler(e);
      // offset so bbox center lands on x,z after rotation
      const ox=-cx*Math.cos(ry)-(-cz)*Math.sin(ry),oz=-(-cx)*Math.sin(ry)+(-cz)*Math.cos(ry);
      m4.compose(new THREE.Vector3(x+ox,y-bb.min.y,z+oz),q,s);im.setMatrixAt(i,m4);
    });
    im.frustumCulled=false;scene.add(im);
  };
  mk('floor_tile_1',floorA,0x8fa39b);mk('floor_tile_2',floorB,0x5d7268);
  mk('ceiling_tile',ceil,0x9aa5a0,2.5);
  mk('tile_wall',walls,0xb9c4bb);mk('tile_doorway_1',doorways,0xaebbb0);
  mk('tile_window',windows,0x9fb8bd);
  // ceiling lights along corridor + rooms (emissive, some flicker)
  for(let x=-16;x<=16;x+=4){
    const l=place('ceiling_light',0xdfe8dd,x,0,0,{y:2.42,collide:false,
      material:new THREE.MeshBasicMaterial({color:0xcfe4d2})});
    if(x%8===0)flickers.push(l.children[0].material);
  }
  for(const[x,z]of[[-14,5],[-6,5],[2,5],[9,5],[15,5],[-14,-5],[-6,-5],[2,-5],[9,-5],[15,-5]])
    place('ceiling_light',0xdfe8dd,x,z,0,{y:2.42,collide:false,material:new THREE.MeshBasicMaterial({color:0x9fb8a8})});
  // exit signs over corridor ends
  place('Exit_sign',0x2e7d4f,-17.6,0,Math.PI/2,{y:2.05,collide:false,material:new THREE.MeshBasicMaterial({color:0x37d67a})});
  place('Exit_sign',0x2e7d4f,17.6,0,-Math.PI/2,{y:2.05,collide:false,material:new THREE.MeshBasicMaterial({color:0x37d67a})});
  for(const x of[-12,0,12])place('pillar',0xa7b5ab,x,1.7,0,{});
}
function sign(text,x,z,ry,color='#cfe4d2'){
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const g=c.getContext('2d');g.fillStyle='#12201c';g.fillRect(0,0,512,128);
  g.strokeStyle='#2e7d6b';g.lineWidth=6;g.strokeRect(6,6,500,116);
  g.fillStyle=color;g.font='bold 58px Tahoma,Arial';g.textAlign='center';g.textBaseline='middle';
  g.fillText(text,256,68);
  const tex=new THREE.CanvasTexture(c);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.42),new THREE.MeshBasicMaterial({map:tex}));
  m.position.set(x,2.12,z);m.rotation.y=ry;scene.add(m);
}
function addDoor(x,z,ry,id,locked=null){
  const holder=new THREE.Group();holder.position.set(x,0,z);holder.rotation.y=ry;
  const pivot=new THREE.Group();pivot.position.set(-.5,0,0);
  const mesh=new THREE.Mesh(geometries.door_1,mat(0x7d8f88));
  pivot.add(mesh);holder.add(pivot);scene.add(holder);
  const col={x1:x-.55,z1:z-.14,x2:x+.55,z2:z+.14};
  if(Math.abs(Math.sin(ry))>.5)Object.assign(col,{x1:x-.14,z1:z-.55,x2:x+.14,z2:z+.55});
  colliders.push(col);
  const d={id,x,z,ry,pivot,open:0,target:0,locked,col};
  doors.push(d);return d;
}
function prop(name,color,x,z,ry=0,opts={}){return place(name,color,x,z,ry,opts);}
function buildRooms(){
  instancedTiles();
  const N=Math.PI; // face corridor from north rooms etc.
  // signs over doors (corridor side)
  sign('العنبر',-14,1.86,0);sign('الصيدلية',-6,1.86,0);sign('الأشعة',2,1.86,0);
  sign('العمليات',9,1.86,0,'#ffb3ab');sign('المشرحة',15,1.86,0,'#ffb3ab');
  sign('المكتب',-14,-1.86,N);sign('المخزن',-6,-1.86,N);sign('الحمّامات',2,-1.86,N);
  sign('الأرشيف',9,-1.86,N);sign('المصعد',15,-1.86,N,'#ffe9a8');
  // doors
  addDoor(-14,2,0,'ward');addDoor(-6,2,0,'pharmacy');addDoor(2,2,0,'xray');
  addDoor(9,2,0,'operating','card');addDoor(15,2,0,'morgue','fuses2');
  addDoor(-14,-2,0,'office');addDoor(-6,-2,0,'storage');addDoor(2,-2,0,'bath');
  addDoor(9,-2,0,'archive');addDoor(15,-2,0,'elevatorHall');
  // WARD (start) north-west
  prop('bed',0xc9d4ce,-16.4,6.4,Math.PI/2);prop('bed',0xb7c6bd,-16.4,3.8,Math.PI/2);
  prop('bed',0xc9d4ce,-11.6,6.4,-Math.PI/2);
  prop('IV_Bag_holder',0x9fb2aa,-15.2,6.4);prop('IV_Bag',0xbcd6c8,-15.2,6.4,0,{y:1.05,collide:false});
  prop('wheel_chair',0x5d7d8a,-12,3.4,.7);prop('cabinet_2',0x8aa79b,-17.4,4.6,Math.PI/2);
  addHide(-10.8,7.2,Math.PI);
  // PHARMACY
  prop('cabinet_1',0xd7e2da,-9,7.3,Math.PI);prop('cabinet_1',0xc4d4c9,-6.8,7.3,Math.PI);
  prop('cabinet_3',0xa9c2b2,-3.4,7.2,Math.PI);prop('table',0xb9c9bf,-6,4.6,.2);
  prop('chair',0x6d8f83,-7.6,4.2,2.6);addHide(-2.9,3.1,-Math.PI/2);
  // XRAY
  prop('bed',0xd7e2da,2,5.6,0);prop('cabinet_2',0x8aa79b,5.2,7.3,Math.PI);
  prop('table',0xaebfb4,-1,7.1,0);prop('chair',0x6d8f83,4.6,3.2,-2.4);
  const xrayGlow=new THREE.Mesh(new THREE.PlaneGeometry(1.2,1.2),
    new THREE.MeshBasicMaterial({color:0x9fd8e8}));
  xrayGlow.position.set(2,1.7,7.82);xrayGlow.rotation.y=Math.PI;scene.add(xrayGlow);
  // OPERATING (locked, red card)
  prop('bed',0xe4ece7,9,5.4,0);prop('table',0xc7d5cc,7.2,7.1,0);prop('table',0xc7d5cc,10.8,7.1,0);
  prop('IV_Bag_holder',0x9fb2aa,10.4,5.2);prop('cabinet_3',0xa9c2b2,6.8,3.1,0);
  const opLamp=place('ceiling_light',0xffffff,9,5.4,0,{y:2.1,collide:false,scale:1.6,
    material:new THREE.MeshBasicMaterial({color:0xfff3d6})});
  // MORGUE (needs 2 fuses)
  prop('bed',0x9fb2aa,13.6,6.6,Math.PI/2);prop('bed',0x8ea79b,13.6,4.2,Math.PI/2);
  prop('bed',0x9fb2aa,16.6,6.6,-Math.PI/2);prop('cabinet_1',0xb9c9bf,15,7.4,Math.PI);
  addHide(17.2,3.1,-Math.PI/2);
  // OFFICE (red card)
  prop('table',0x9a7f63,-14, -6.4,0);prop('chair',0x5d4a38,-14,-7.2,0);
  prop('cabinet_2',0x8a6f52,-17.3,-5,Math.PI/2);prop('bench',0x7d6a52,-11,-3.2,0);
  prop('Magazine1',0xc62828,-13.4,-6.3,.4,{y:.78,collide:false});
  // STORAGE
  prop('cabinet_1',0xa9b8ae,-9,-7.3,0);prop('cabinet_1',0x9db0a2,-6.8,-7.3,0);
  prop('cabinet_3',0xb9c9bf,-4,-7.2,0);prop('table',0xaebfb4,-6,-4.4,-.15);
  prop('wheel_chair',0x5d7d8a,-3.2,-3.4,-.6);addHide(-9.2,-3.1,Math.PI/2);
  // BATHROOM (mirror scare)
  prop('cabinet_2',0xd7e2da,.2,-7.4,0);prop('cabinet_2',0xc4d4c9,3.8,-7.4,0);
  const mirror=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.1),
    new THREE.MeshBasicMaterial({color:0x6d8a94}));
  mirror.position.set(2,1.6,-7.84);scene.add(mirror);
  window.__mirror=mirror;
  prop('bench',0x8aa79b,2,-3.4,0);
  // ARCHIVE
  prop('cabinet_1',0x9a8a72,7.4,-7.3,0);prop('cabinet_1',0x8f8068,9.6,-7.3,0);
  prop('cabinet_1',0x9a8a72,11.4,-7.3,0);prop('table',0xa08a6a,9,-4.6,.1);
  prop('Magazine1',0x2e7d6b,8.6,-4.5,-.3,{y:.78,collide:false});addHide(6.8,-3.1,Math.PI/2);
  // ELEVATOR HALL south-east: elevator doors on south wall + panel
  prop('bench',0x8aa79b,12.8,-3.4,0);prop('pillar',0xa7b5ab,17.4,-4,0);
  const elev=new THREE.Group();elev.position.set(15,0,-7.9);scene.add(elev);
  const interior=new THREE.Mesh(new THREE.BoxGeometry(2.0,2.3,.1),mat(0x11181a));interior.position.set(0,1.15,.02);elev.add(interior);
  for(const sx of[-1,1]){const post=new THREE.Mesh(new THREE.BoxGeometry(.22,2.5,.2),mat(0x6d7d78));post.position.set(sx*1.05,1.25,0);elev.add(post);}
  const lintel=new THREE.Mesh(new THREE.BoxGeometry(2.3,.3,.2),mat(0x6d7d78));lintel.position.y=2.4;elev.add(lintel);
  const dl=new THREE.Mesh(new THREE.BoxGeometry(.92,2.2,.1),mat(0x9fb2aa));dl.position.set(-.47,1.1,.12);elev.add(dl);
  const dr=dl.clone();dr.position.x=.47;elev.add(dr);
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(.5,.14,.06),new THREE.MeshBasicMaterial({color:0x552222}));
  lamp.position.set(0,2.36,.14);elev.add(lamp);
  window.__elev={dl,dr,lamp};
  addCollider(15,-7.8,1.2,.3);
  sign('المصعد ⬇',15,-7.68,0,'#ffe9a8');
  // corridor props
  prop('bench',0x8aa79b,-10,1.55,0);prop('wheel_chair',0x5d7d8a,5.5,-1.35,2.8);
  prop('chair',0x6d8f83,-1,1.5,3.1);prop('IV_Bag_holder',0x9fb2aa,11.5,1.5);
}
function addHide(x,z,ry){
  const h=prop('cabinet_1',0x74907f,x,z,ry);
  hideSpots.push({x,z,ry,holder:h});
}

// ---------- monster (articulated, animated walk) ----------
function buildMonster(){
  const g=new THREE.Group();
  const skin=mat(0xb8b0a4),dark=mat(0x2b2f2e),cloth=mat(0x4a5a54);
  const torso=new THREE.Mesh(new THREE.CylinderGeometry(.21,.3,1.05,8),cloth);torso.position.y=1.45;g.add(torso);
  const headG=new THREE.Group();headG.position.y=2.18;g.add(headG);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.24,12,10),skin);head.scale.y=1.35;headG.add(head);
  headG.rotation.z=.28;
  const eyeM=new THREE.MeshBasicMaterial({color:0x000000});
  for(const s of[-1,1]){
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.045,8,8),eyeM);
    eye.position.set(s*.09,.05,.2);headG.add(eye);
    const tear=new THREE.Mesh(new THREE.BoxGeometry(.035,.3,.01),eyeM);
    tear.position.set(s*.09,-.18,.215);headG.add(tear);
  }
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(.09,.2,.01),eyeM);
  mouth.position.set(0,-.2,.21);headG.add(mouth);
  const limbs={};
  for(const s of[-1,1]){
    const sh=new THREE.Group();sh.position.set(s*.3,1.88,0);g.add(sh);
    const up=new THREE.Mesh(new THREE.CylinderGeometry(.06,.05,.62,7),cloth);up.position.y=-.31;sh.add(up);
    const el=new THREE.Group();el.position.y=-.62;sh.add(el);
    const fo=new THREE.Mesh(new THREE.CylinderGeometry(.045,.035,.68,7),skin);fo.position.y=-.34;el.add(fo);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(.07,8,7),skin);hand.scale.y=1.7;hand.position.y=-.72;el.add(hand);
    const hip=new THREE.Group();hip.position.set(s*.14,.95,0);g.add(hip);
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(.08,.06,.95,7),dark);leg.position.y=-.47;hip.add(leg);
    limbs[s<0?'L':'R']={sh,el,hip};
  }
  g.visible=false;scene.add(g);
  return{group:g,headG,limbs,x:16,z:0,yaw:Math.PI,speed:1.15,state:'dormant',path:[],target:null,seen:false,lostT:0,walkPhase:0,stuckT:0,lastX:16,lastZ:0};
}
const monster=buildMonster();
const WAYPOINTS=[[-16,0],[-10,0],[-4,0],[2,0],[8,0],[14,0],[16.5,0],
  [-14,5],[-6,5],[2,5],[9,5],[15,5],[-14,-5],[-6,-5],[2,-5],[9,-5],[15,-5],
  [-14,2.9],[-6,2.9],[2,2.9],[9,2.9],[15,2.9],[-14,-2.9],[-6,-2.9],[2,-2.9],[9,-2.9],[15,-2.9]];
function nearestWaypoint(x,z){
  let bi=0,bd=1e9;WAYPOINTS.forEach((w,i)=>{const d=dist2(x,z,w[0],w[1]);if(d<bd){bd=d;bi=i;}});return bi;
}
function findPath(sx,sz,tx,tz){
  // Dijkstra over waypoints linked by clear LOS, plus start/target
  const pts=[[sx,sz],...WAYPOINTS,[tx,tz]],n=pts.length;
  const distA=new Array(n).fill(1e9),prev=new Array(n).fill(-1),done=new Array(n).fill(false);
  distA[0]=0;
  for(let k=0;k<n;k++){
    let u=-1,bd=1e9;
    for(let i=0;i<n;i++)if(!done[i]&&distA[i]<bd){bd=distA[i];u=i;}
    if(u<0)break;done[u]=true;if(u===n-1)break;
    for(let v=0;v<n;v++){
      if(done[v]||v===u)continue;
      const d=dist2(pts[u][0],pts[u][1],pts[v][0],pts[v][1]);
      if(d>9)continue;
      if(!losClear(pts[u][0],pts[u][1],pts[v][0],pts[v][1]))continue;
      if(distA[u]+d<distA[v]){distA[v]=distA[u]+d;prev[v]=u;}
    }
  }
  if(distA[n-1]>=1e9)return[];
  const path=[];let cur=n-1;
  while(cur>0){path.unshift(pts[cur]);cur=prev[cur];}
  return path;
}

// ---------- pickups / files ----------
const pickups=[];
function addPickup(kind,x,z,y,label){
  const g=new THREE.Group();g.position.set(x,y,z);
  let mesh;
  if(kind==='fuse'){
    mesh=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.3,10),
      new THREE.MeshBasicMaterial({color:0xffd54a}));
    mesh.rotation.z=Math.PI/2;
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.08,10),mat(0x8a8f8c));
    cap.rotation.z=Math.PI/2;cap.position.x=.17;g.add(cap);
  }else if(kind==='card'){
    mesh=new THREE.Mesh(new THREE.BoxGeometry(.34,.02,.22),new THREE.MeshBasicMaterial({color:0xd32f2f}));
  }else if(kind==='battery'){
    mesh=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.18,10),new THREE.MeshBasicMaterial({color:0x69f0ae}));
  }else{ // file
    mesh=new THREE.Mesh(new THREE.BoxGeometry(.34,.03,.46),mat(0xe8e2d0));
  }
  g.add(mesh);scene.add(g);
  const p={kind,x,z,y,label,group:g,taken:false};
  pickups.push(p);return p;
}
const FILES=[
 ['ملف مريض ١','الاسم: محذوف. الحالة: لا ينام. يكرر: «المصعد يعرف اسمي».'],
 ['ملف مريض ٢','أُغلق الجناح الشرقي بعد حادثة المشرحة. لا تفتح الخزائن بعد منتصف الليل.'],
 ['تقرير صيانة','المصعد يحتاج ٥ فيوزات. لوحة الكهرباء بجانب المصعد في القاعة الجنوبية الشرقية.'],
 ['ملف مريض ٣','المريض صفر يتحرك حين لا تنظر إليه. ضوء المصباح يجمّده… لكنه يستنزف البطارية.'],
 ['مذكرة ممرضة','إذا سمعت خطواته: لا تركض، يسمع الركض. اختبئ في خزانة ولا تدعه يراك تدخل.'],
 ['ملفك أنت','الاسم: علي. تاريخ الدخول: قبل ٢٨ سنة. الحالة: لم يغادر بعد.']];
function buildPickups(){
  addPickup('fuse',-6,4.6,1.05,'فيوز الصيدلية');
  addPickup('fuse',2,5.6,1.0,'فيوز الأشعة');
  addPickup('fuse',-6,-4.4,1.05,'فيوز المخزن');
  addPickup('fuse',9,5.4,1.05,'فيوز العمليات');
  addPickup('fuse',15,6.2,1.1,'فيوز المشرحة');
  addPickup('card',-14,-6.4,.85,'البطاقة الحمراء');
  addPickup('battery',-16.4,3.8,1.0,'بطارية');addPickup('battery',9,-4.6,1.0,'بطارية');
  addPickup('battery',2,-3.4,.8,'بطارية');addPickup('battery',12.8,-3.4,.8,'بطارية');
  const spots=[[-11.6,6.4,1],[-6.8,7.0,1.2],[5.2,7.0,1.2],[-14,-6.4,.9],[9,-4.6,1],[15,6.9,1.3]];
  FILES.forEach((f,i)=>{const p=addPickup('file',spots[i][0],spots[i][1],spots[i][2],'ملف مريض');p.file=f;});
  // fuse panel beside elevator
  const panel=new THREE.Mesh(new THREE.BoxGeometry(.7,1.1,.16),mat(0x54655e));
  panel.position.set(13.4,1.35,-7.75);scene.add(panel);
  window.__panel=panel;
  for(let i=0;i<5;i++){
    const slot=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.05,10),
      new THREE.MeshBasicMaterial({color:0x222222}));
    slot.rotation.x=Math.PI/2;slot.position.set(13.15+i*.13,1.55,-7.65);scene.add(slot);
    (window.__slots=window.__slots||[]).push(slot);
  }
}

// ---------- audio (all original, WebAudio) + Arabic voice ----------
let AC=null,master=null,chaseGain=null,ambGain=null;
function initAudio(){
  if(AC)return;
  AC=new(window.AudioContext||window.webkitAudioContext)();
  master=AC.createGain();master.gain.value=settings.volume;master.connect(AC.destination);
  // ambient hum + air noise
  ambGain=AC.createGain();ambGain.gain.value=.05;ambGain.connect(master);
  const hum=AC.createOscillator();hum.type='sine';hum.frequency.value=55;
  const humG=AC.createGain();humG.gain.value=.5;hum.connect(humG);humG.connect(ambGain);hum.start();
  const noise=noiseSource();const nf=AC.createBiquadFilter();nf.type='lowpass';nf.frequency.value=320;
  const ng=AC.createGain();ng.gain.value=.35;noise.connect(nf);nf.connect(ng);ng.connect(ambGain);noise.start();
  // chase layer: low pulsing strings-ish saws through filter, gain driven by danger
  chaseGain=AC.createGain();chaseGain.gain.value=0;chaseGain.connect(master);
  for(const f of[73.4,110,146.8]){
    const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=f;
    const fl=AC.createBiquadFilter();fl.type='lowpass';fl.frequency.value=520;
    const og=AC.createGain();og.gain.value=.12;
    const lfo=AC.createOscillator();lfo.frequency.value=2.1;
    const lfoG=AC.createGain();lfoG.gain.value=.07;
    lfo.connect(lfoG);lfoG.connect(og.gain);
    o.connect(fl);fl.connect(og);og.connect(chaseGain);o.start();lfo.start();
  }
}
function noiseSource(){
  const len=AC.sampleRate*2,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
  const s=AC.createBufferSource();s.buffer=buf;s.loop=true;return s;
}
function blip(freq,dur=.12,type='sine',gain=.15,slide=0){
  if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();
  o.type=type;o.frequency.value=freq;
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),AC.currentTime+dur);
  g.gain.setValueAtTime(gain,AC.currentTime);
  g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+dur);
  o.connect(g);g.connect(master);o.start();o.stop(AC.currentTime+dur);
}
function noiseBurst(dur=.3,freq=900,gain=.2){
  if(!AC)return;const s=noiseSource(),f=AC.createBiquadFilter(),g=AC.createGain();
  f.type='bandpass';f.frequency.value=freq;
  g.gain.setValueAtTime(gain,AC.currentTime);
  g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+dur);
  s.connect(f);f.connect(g);g.connect(master);s.start();s.stop(AC.currentTime+dur);
}
const sfx={
  step(run){noiseBurst(.07,run?500:380,run?.10:.05);},
  door(){blip(180,.5,'sawtooth',.05,-90);noiseBurst(.4,700,.05);},
  locked(){blip(120,.15,'square',.1);setTimeout(()=>blip(110,.15,'square',.1),140);},
  pickup(){blip(660,.12,'sine',.16);setTimeout(()=>blip(990,.16,'sine',.16),90);},
  fuse(){blip(440,.2,'triangle',.2);setTimeout(()=>blip(880,.3,'triangle',.2),130);},
  card(){blip(880,.1,'square',.08);setTimeout(()=>blip(1320,.18,'square',.08),100);},
  scare(){noiseBurst(.7,1400,.5);blip(1200,.7,'sawtooth',.28,-900);},
  whisper(){noiseBurst(1.1,2400,.07);setTimeout(()=>noiseBurst(.8,1900,.05),500);},
  heartbeat(){blip(58,.16,'sine',.5);setTimeout(()=>blip(52,.14,'sine',.38),190);},
  elevator(){blip(880,.5,'sine',.2);setTimeout(()=>blip(1174,.7,'sine',.2),420);noiseBurst(1.4,180,.12);},
  ui(){blip(520,.06,'sine',.07);},
  monsterStep(){noiseBurst(.1,220,.14);},
};
// Arabic spoken voice for the hero (speechSynthesis), with subtitle always shown.
let arabicVoice=null,voiceQueue=[],speaking=false,lastSpokeAt=0;
function pickVoice(){
  if(!('speechSynthesis' in window))return;
  const vs=speechSynthesis.getVoices();
  arabicVoice=vs.find(v=>/^ar/i.test(v.lang))||null;
}
if('speechSynthesis' in window){pickVoice();speechSynthesis.onvoiceschanged=pickVoice;}
let subtitleTimer=null;
function showSubtitle(text,ms=3400){
  const el=$('subtitle');el.textContent='🗣 '+text;el.classList.remove('hidden');
  clearTimeout(subtitleTimer);subtitleTimer=setTimeout(()=>el.classList.add('hidden'),ms);
}
function speak(text,force=false){
  showSubtitle(text);
  window.__lastSpoken=text;
  if(settings.voice!=='on')return;
  if(!('speechSynthesis' in window)){sfx.whisper();return;}
  const now=performance.now();
  if(!force&&now-lastSpokeAt<2600)return; // don't spam
  lastSpokeAt=now;
  try{
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);
    u.lang='ar-SA';if(arabicVoice)u.voice=arabicVoice;
    u.rate=.96;u.pitch=.82;u.volume=1;
    u.onstart=()=>{speaking=true;window.__speaking=true;};
    u.onend=u.onerror=()=>{speaking=false;window.__speaking=false;};
    speechSynthesis.speak(u);
    window.__voiceCalls=(window.__voiceCalls||0)+1;
  }catch(e){sfx.whisper();}
}

// ---------- game state ----------
const S={mode:'menu',x:-14,z:6,yaw:0,pitch:0,fuses:0,installed:0,hasCard:false,
  battery:100,flashOn:true,hidden:false,hideSpot:null,dead:false,won:false,
  scareFlags:{},seenMonster:false,filesRead:0,time:0,introT:0,stepAcc:0,heartAcc:0,
  elevatorOpen:false,monsterAwake:false};
const keys={};let joyVec={x:0,y:0},runHeld=false,editing=false;
function toast(text,ms=3000){
  const el=$('toast');el.textContent=text;el.classList.remove('hidden');
  clearTimeout(toast._t);toast._t=setTimeout(()=>el.classList.add('hidden'),ms);
}
function objective(){
  const el=$('objText');
  if(S.won)el.textContent='هربت!';
  else if(S.installed>=5)el.textContent='ادخل المصعد واهرب!';
  else if(S.fuses>=5)el.textContent='ركّب الفيوزات في لوحة الكهرباء جنب المصعد';
  else el.textContent=`ابحث عن الفيوزات (${arNum(S.fuses)}/٥)`+(S.hasCard?'':' • البطاقة الحمراء في المكتب');
  $('fuseStat').textContent=`🔌 ${arNum(S.fuses)}/٥`;
  $('batteryStat').textContent=`🔋 ${arNum(Math.round(S.battery))}٪`;
}
function saveGame(){
  localStorage.setItem('hh_save',JSON.stringify({x:S.x,z:S.z,yaw:S.yaw,fuses:S.fuses,
    installed:S.installed,hasCard:S.hasCard,battery:S.battery,
    taken:pickups.map(p=>p.taken),filesRead:S.filesRead}));
}
function loadGame(){
  try{
    const d=JSON.parse(localStorage.getItem('hh_save'));if(!d)return false;
    Object.assign(S,{x:d.x,z:d.z,yaw:d.yaw,fuses:d.fuses,installed:d.installed,
      hasCard:d.hasCard,battery:d.battery,filesRead:d.filesRead||0});
    d.taken.forEach((t,i)=>{if(pickups[i]){pickups[i].taken=t;pickups[i].group.visible=!t;}});
    if(S.installed>=5)openElevator(false);
    updateSlots();objective();return true;
  }catch(e){return false;}
}
function updateSlots(){
  (window.__slots||[]).forEach((s,i)=>s.material.color.set(i<S.installed?0xffd54a:0x222222));
}
function openElevator(announce=true){
  S.elevatorOpen=true;
  if(window.__elev)window.__elev.lamp.material.color.set(0x37d67a);
  if(announce){sfx.elevator();speak('اشتغل المصعد! يلا، اهرب قبل ما يوصلك!',true);}
  objective();
}

// ---------- input: directions verified ----------
// yaw=0 faces -Z. Forward=(-sin yaw,-cos yaw). Right=(cos yaw,-sin yaw).
// W / joystick UP => forward. D / joystick RIGHT => right. Drag RIGHT => look right (yaw decreases).
function forwardVec(){return[-Math.sin(S.yaw),-Math.cos(S.yaw)];}
function rightVec(){return[Math.cos(S.yaw),-Math.sin(S.yaw)];}
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='KeyF')toggleFlash();
  if(e.code==='KeyE')interact();
  if(e.code==='KeyH'||e.code==='KeyC')toggleHide();
  if(e.code==='Escape'&&S.mode==='play')pauseGame();
});
addEventListener('keyup',e=>keys[e.code]=false);
canvas.addEventListener('click',()=>{
  if(S.mode==='play'&&!('ontouchstart' in window)&&document.pointerLockElement!==canvas)
    canvas.requestPointerLock();
});
document.addEventListener('mousemove',e=>{
  if(document.pointerLockElement!==canvas||S.mode!=='play')return;
  S.yaw-=e.movementX*.0022*settings.sens;           // mouse right -> look right
  S.pitch=clamp(S.pitch-e.movementY*.0022*settings.sens,-1.2,1.2);
});
// touch look: drag on right half of screen
let lookTouch=null;
canvas.addEventListener('touchstart',e=>{
  for(const t of e.changedTouches)
    if(t.clientX>innerWidth*.38&&!lookTouch)lookTouch={id:t.identifier,x:t.clientX,y:t.clientY};
},{passive:true});
canvas.addEventListener('touchmove',e=>{
  if(!lookTouch||S.mode!=='play')return;
  for(const t of e.changedTouches)if(t.identifier===lookTouch.id){
    const dx=t.clientX-lookTouch.x,dy=t.clientY-lookTouch.y;
    S.yaw-=dx*.0045*settings.sens;                   // drag right -> look right
    S.pitch=clamp(S.pitch-dy*.0045*settings.sens,-1.2,1.2);
    lookTouch.x=t.clientX;lookTouch.y=t.clientY;
  }
},{passive:true});
const endLook=e=>{for(const t of e.changedTouches)if(lookTouch&&t.identifier===lookTouch.id)lookTouch=null;};
canvas.addEventListener('touchend',endLook);canvas.addEventListener('touchcancel',endLook);
// joystick: up = forward, right = right (screen coords: dy negative when pushed up)
(function joystick(){
  const joy=$('joy'),knob=$('joyKnob');let id=null;
  const setKnob=(dx,dy)=>knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
  joy.addEventListener('touchstart',e=>{if(editing)return;id=e.changedTouches[0].identifier;e.preventDefault();},{passive:false});
  joy.addEventListener('touchmove',e=>{
    if(editing)return;
    for(const t of e.changedTouches)if(t.identifier===id){
      const r=joy.getBoundingClientRect();
      let dx=t.clientX-(r.left+r.width/2),dy=t.clientY-(r.top+r.height/2);
      const m=Math.hypot(dx,dy),max=r.width/2-8;
      if(m>max){dx*=max/m;dy*=max/m;}
      setKnob(dx,dy);
      joyVec={x:dx/max,y:-dy/max}; // y positive = pushed UP = forward
    }
    e.preventDefault();
  },{passive:false});
  const end=e=>{for(const t of e.changedTouches)if(t.identifier===id){id=null;joyVec={x:0,y:0};setKnob(0,0);}};
  joy.addEventListener('touchend',end);joy.addEventListener('touchcancel',end);
  // mouse fallback for desktop testing
  joy.addEventListener('mousedown',e=>{id='mouse';});
  addEventListener('mousemove',e=>{
    if(id!=='mouse')return;
    const r=joy.getBoundingClientRect();
    let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
    const m=Math.hypot(dx,dy),max=r.width/2-8;
    if(m>max){dx*=max/m;dy*=max/m;}
    setKnob(dx,dy);joyVec={x:dx/max,y:-dy/max};
  });
  addEventListener('mouseup',()=>{if(id==='mouse'){id=null;joyVec={x:0,y:0};setKnob(0,0);}});
})();
function bindHold(id,down,up){
  const el=$(id);
  el.addEventListener('touchstart',e=>{if(editing)return;e.preventDefault();down();},{passive:false});
  el.addEventListener('touchend',e=>{if(editing)return;e.preventDefault();up&&up();},{passive:false});
  el.addEventListener('mousedown',()=>{if(!editing)down();});
  el.addEventListener('mouseup',()=>up&&up());
}
bindHold('runBtn',()=>{runHeld=true;$('runBtn').classList.add('on');},
  ()=>{runHeld=false;$('runBtn').classList.remove('on');});
bindHold('actBtn',()=>interact());
bindHold('flashBtn',()=>toggleFlash());
bindHold('hideBtn',()=>toggleHide());
function toggleFlash(){
  if(S.mode!=='play')return;
  S.flashOn=!S.flashOn;sfx.ui();
  $('flashBtn').classList.toggle('on',S.flashOn);
}

// ---------- interactions ----------
function nearestInteractable(){
  let best=null,bd=2.1;
  const consider=(x,z,label,fn)=>{const d=dist2(S.x,S.z,x,z);if(d<bd){bd=d;best={label,fn,x,z};}};
  for(const p of pickups)if(!p.taken)
    consider(p.x,p.z,'خذ '+p.label,()=>takePickup(p));
  for(const d of doors)
    consider(d.x,d.z,(d.target?'أغلق':'افتح')+' الباب',()=>toggleDoor(d));
  for(const h of hideSpots)
    consider(h.x,h.z,S.hidden?'اخرج من الخزانة':'اختبئ في الخزانة',()=>toggleHide(h));
  consider(13.4,-7.4,'ركّب الفيوزات في اللوحة',installFuses);
  if(S.elevatorOpen)consider(15,-6.9,'ادخل المصعد واهرب',winGame);
  return best;
}
function interact(){
  if(S.mode!=='play'||S.dead)return;
  if(S.hidden){toggleHide();return;}
  const it=nearestInteractable();
  if(it)it.fn();
}
function takePickup(p){
  p.taken=true;p.group.visible=false;sfx.pickup();
  if(p.kind==='fuse'){
    S.fuses++;sfx.fuse();wakeMonster();
    speak(S.fuses>=5?'آخر فيوز! الحين على لوحة الكهرباء جنب المصعد، بسرعة!'
      :`لقيت فيوز… باقي ${5-S.fuses}. لا توقف، هو يسمعك.`);
    toast(`🔌 فيوز ${arNum(S.fuses)}/٥`);
  }else if(p.kind==='card'){
    S.hasCard=true;sfx.card();speak('البطاقة الحمراء! الحين أقدر أفتح غرفة العمليات.',true);
    toast('🟥 أخذت البطاقة الحمراء');
  }else if(p.kind==='battery'){
    S.battery=clamp(S.battery+45,0,100);speak('بطارية. زين، مصباحي بيصمد أكثر.');
    toast('🔋 +٤٥٪ بطارية');
  }else if(p.kind==='file'){
    S.filesRead++;S.mode='file';
    $('fileTitle').textContent=p.file[0];$('fileBody').textContent=p.file[1];
    $('fileView').classList.remove('hidden');
    if(S.filesRead>=6)speak('ملفي أنا؟! تاريخ الدخول قبل ثمانية وعشرين سنة… مستحيل!',true);
  }
  objective();saveGame();
}
function toggleDoor(d){
  if(d.locked==='card'&&!S.hasCard&&!d.unlocked){
    sfx.locked();speak('مقفل. يحتاج بطاقة حمراء… أكيد بالمكتب.');toast('🔒 يحتاج البطاقة الحمراء');return;
  }
  if(d.locked==='fuses2'&&S.fuses<2&&!d.unlocked){
    sfx.locked();speak('باب المشرحة ما يتحرك. يمكن يفتح بعد ما أجمع فيوزين.');toast('🔒 المشرحة تحتاج فيوزين أولاً');return;
  }
  d.unlocked=true;d.target=d.target?0:1;sfx.door();
  if(d.id==='bath')bathScare();
  if(d.id==='archive')doorScare();
}
function installFuses(){
  if(S.installed>=5){toast('اللوحة كاملة، ادخل المصعد!');return;}
  if(S.fuses<=S.installed){speak('ما عندي فيوزات أركّبها. لازم أدوّر أكثر.');toast('ما عندك فيوزات جديدة');return;}
  S.installed=S.fuses;updateSlots();sfx.fuse();wakeMonster(true);
  if(S.installed>=5)openElevator();
  else speak(`ركّبت ${S.installed} من خمسة. المصعد لسا يحتاج الباقي.`);
  objective();saveGame();
}
function toggleHide(spot){
  if(S.mode!=='play')return;
  if(S.hidden){
    S.hidden=false;S.hideSpot=null;document.body.classList.remove('hidden-locker');
    speak('طلعت… أتمنى إنه راح.');return;
  }
  const h=spot||hideSpots.find(h=>dist2(S.x,S.z,h.x,h.z)<2.1);
  if(!h){toast('ما في خزانة قريبة للاختباء');return;}
  S.hidden=true;S.hideSpot=h;document.body.classList.add('hidden-locker');
  S.x=h.x;S.z=h.z;
  const seenEntering=monster.seen&&losClear(monster.x,monster.z,S.x,S.z);
  if(seenEntering){monster.state='hunt';monster.target=[h.x,h.z];speak('شافني أدخل! لا لا لا…',true);}
  else{monster.seen=false;if(monster.state==='hunt')monster.state='search';
    speak('اختبأت. لا تتنفس بصوت عالي…');}
  sfx.door();
}
function wakeMonster(angry=false){
  if(!S.monsterAwake){
    S.monsterAwake=true;monster.state='patrol';monster.group.visible=true;
    setTimeout(()=>speak('وش ذا الصوت؟ في شي يمشي بالممر…',true),600);
  }
  if(angry&&monster.state==='patrol')monster.state='search';
}

// ---------- jumpscares (planned, setting-controlled) ----------
function scareLevel(){return settings.scare;}
function jumpScare(big=false){
  if(scareLevel()==='off')return;
  const el=$('jumpscare');el.classList.remove('hidden');
  $('scareFace').textContent=big?'😱':'👁️';
  sfx.scare();if(navigator.vibrate)navigator.vibrate(big?350:140);
  setTimeout(()=>el.classList.add('hidden'),scareLevel()==='light'?320:big?900:560);
}
function bathScare(){
  if(S.scareFlags.bath||scareLevel()==='off')return;S.scareFlags.bath=true;
  setTimeout(()=>{
    if(window.__mirror)window.__mirror.material.color.set(0x1a1a1a);
    sfx.whisper();speak('المراية… كان في أحد وراي. لا تلتفت. لا تلتفت!',true);
    if(scareLevel()==='full')jumpScare(false);
  },700);
}
function doorScare(){
  if(S.scareFlags.archive||scareLevel()==='off')return;S.scareFlags.archive=true;
  // monster face at archive door, then vanishes
  monster.group.visible=true;
  monster.x=9;monster.z=-1.2;monster.yaw=Math.PI;
  jumpScare(false);speak('يا ساتر! كان واقف بوجهي!',true);
  setTimeout(()=>{monster.x=16;monster.z=0;if(!S.monsterAwake)monster.group.visible=false;},650);
}
function corridorScare(){
  if(S.scareFlags.corridor||scareLevel()==='off')return;S.scareFlags.corridor=true;
  const wasOn=S.flashOn;S.flashOn=false;sfx.whisper();
  speak('المصباح طفى! في همس قريب من أذني…',true);
  setTimeout(()=>{S.flashOn=wasOn;},1900);
}

// ---------- monster AI ----------
function updateMonster(dt){
  const m=monster;
  if(!S.monsterAwake||S.dead||S.won)return;
  const d=dist2(m.x,m.z,S.x,S.z);
  const running=(runHeld||keys.ShiftLeft||keys.ShiftRight)&&movingNow;
  const canSee=!S.hidden&&d<13&&losClear(m.x,m.z,S.x,S.z);
  const heard=running&&d<11;
  // flashlight freeze: looking at monster with light on
  const[fx,fz]=forwardVec();
  const toM=[(m.x-S.x)/(d||1),(m.z-S.z)/(d||1)];
  const looking=S.flashOn&&S.battery>0&&(fx*toM[0]+fz*toM[1])>.86&&d<12&&losClear(S.x,S.z,m.x,m.z);
  m.frozen=looking;
  if(looking&&!S.scareFlags.freezeHint){
    S.scareFlags.freezeHint=true;
    speak('المصباح يجمّده! بس بطاريتي تخلص بسرعة…',true);
  }
  if(canSee||heard){
    if(!m.seen&&canSee&&!S.seenMonster){
      S.seenMonster=true;speak('هو ذا… المريض صفر! اهرب!',true);
    }
    m.seen=canSee;m.state='hunt';m.target=[S.x,S.z];m.lostT=0;
  }else if(m.state==='hunt'){
    m.lostT+=dt;
    if(m.lostT>3.5){m.state='search';m.seen=false;}
  }
  let speed=m.speed+(S.fuses*.09);
  if(m.state==='hunt')speed*=1.55;
  if(m.frozen)speed=0;
  // choose movement target
  let tx=null,tz=null;
  if(m.state==='hunt'&&m.target){[tx,tz]=m.target;}
  else{
    if(!m.path.length){
      const goal=m.state==='search'&&m.target?m.target:WAYPOINTS[Math.floor(Math.random()*7)];
      m.path=findPath(m.x,m.z,goal[0],goal[1]);
      if(m.state==='search'&&!m.path.length)m.state='patrol';
    }
    if(m.path.length){[tx,tz]=m.path[0];
      if(dist2(m.x,m.z,tx,tz)<.45)m.path.shift();}
  }
  let moving=false;
  if(tx!==null&&speed>0){
    // repath if direct line blocked and hunting
    if(m.state==='hunt'&&!losClear(m.x,m.z,tx,tz)&&(!m.path.length)){
      m.path=findPath(m.x,m.z,tx,tz);
      if(m.path.length)[tx,tz]=m.path[0];
    }
    const dx=tx-m.x,dz=tz-m.z,dd=Math.hypot(dx,dz);
    if(dd>.08){
      const step=Math.min(dd,speed*dt);
      let nx=m.x+dx/dd*step,nz=m.z+dz/dd*step;
      // monster opens doors it touches
      for(const door of doors)
        if(dist2(nx,nz,door.x,door.z)<.8&&!door.target){door.target=1;sfx.door();}
      [nx,nz]=collide(nx,nz,.34);
      moving=dist2(m.x,m.z,nx,nz)>.001;
      m.yaw=Math.atan2(-(nx-m.x),-(nz-m.z));
      m.x=nx;m.z=nz;
    }
  }
  // stuck recovery
  m.stuckT+=dt;
  if(m.stuckT>2.5){
    if(dist2(m.x,m.z,m.lastX,m.lastZ)<.25&&m.state!=='patrol'){m.path=[];m.state='search';}
    m.lastX=m.x;m.lastZ=m.z;m.stuckT=0;
  }
  // animate articulated walk
  if(moving)m.walkPhase+=dt*(m.state==='hunt'?9:6);
  const p=m.walkPhase,amp=moving?.65:.05;
  m.limbs.L.sh.rotation.x=Math.sin(p)*amp;m.limbs.R.sh.rotation.x=-Math.sin(p)*amp;
  m.limbs.L.el.rotation.x=-.5-Math.abs(Math.cos(p))*.5;
  m.limbs.R.el.rotation.x=-.5-Math.abs(Math.sin(p))*.5;
  m.limbs.L.hip.rotation.x=-Math.sin(p)*amp*.8;m.limbs.R.hip.rotation.x=Math.sin(p)*amp*.8;
  m.group.position.set(m.x,moving?Math.abs(Math.sin(p))*.05:0,m.z);
  m.group.rotation.y=m.yaw+Math.PI; // model faces +Z locally
  m.headG.rotation.z=.28+Math.sin(S.time*1.7)*.08;
  // danger audio + heartbeat
  const danger=m.state==='hunt'?clamp(1.15-d/13,0,1):clamp(.35-d/16,0,.35);
  if(chaseGain)chaseGain.gain.value=lerp(chaseGain.gain.value,danger*.5,.06);
  S.heartAcc+=dt*(danger>.25?1.4:.5);
  if(danger>.25&&S.heartAcc>1){S.heartAcc=0;sfx.heartbeat();}
  if(moving&&d<9&&Math.random()<dt*2.2)sfx.monsterStep();
  // catch
  if(d<.95&&!S.dead){
    if(S.hidden&&!(m.state==='hunt'&&m.target&&dist2(m.target[0],m.target[1],S.x,S.z)<1))return;
    die();
  }
}
function die(){
  S.dead=true;jumpScare(true);speak('مسكني… لااا!',true);
  if(chaseGain)chaseGain.gain.value=0;
  setTimeout(()=>{
    $('endTitle').textContent='مسكك المريض صفر';
    $('endBody').textContent='صحيت من جديد في العنبر. الفيوزات اللي جمعتها باقية معك.';
    $('end').classList.remove('hidden');S.mode='end';
    // respawn at ward, keep progress
    S.x=-14;S.z=6;S.yaw=0;S.dead=false;S.hidden=false;
    document.body.classList.remove('hidden-locker');
    monster.x=16;monster.z=0;monster.state='patrol';monster.path=[];
    saveGame();
  },1100);
}
function winGame(){
  if(S.won)return;S.won=true;sfx.elevator();
  speak('نزل المصعد… أنا طالع. أنا حي!',true);
  if(chaseGain)chaseGain.gain.value=0;
  setTimeout(()=>{
    $('endTitle').textContent='هربت من مستشفى الظلام 🎉';
    $('endBody').textContent=`جمعت ٥ فيوزات وقرأت ${arNum(S.filesRead)} ملفات. لكن ملفك ما زال هناك… ينتظرك.`;
    $('end').classList.remove('hidden');S.mode='end';
    localStorage.removeItem('hh_save');
  },1600);
}

// ---------- intro cinematic (storyboard beats) ----------
const INTRO=[
 {t:0,line:'راسي يوجعني… وين أنا؟',cam:[-14,1.2,7.4],look:[-14,1,2]},
 {t:3,line:'مستشفى؟ بس مهجور… الكهرباء مقطوعة والمصعد خربان.',cam:[-14,1.6,4.6],look:[-14,1.3,0]},
 {t:6.5,line:'لازم أجمع خمسة فيوزات وأشغّل المصعد عشان أهرب.',cam:[-8,1.7,0],look:[6,1.3,0]},
 {t:9.5,line:'بس… في شي يمشي بالممرات. ما لازم يسمعني.',cam:[4,1.7,0],look:[16,1.4,0]},
 {t:12,line:'يلا. لا تركض إلا إذا اضطررت.',cam:[-14,1.62,6],look:[-14,1.4,0]}];
function startIntro(){
  S.mode='intro';S.introT=0;S.introIdx=-1;
  $('menu').classList.add('hidden');$('intro').classList.remove('hidden');
  $('hud').classList.remove('hidden');$('touch').classList.add('hidden');
  monster.group.visible=true;monster.x=15.5;monster.z=0;monster.yaw=Math.PI/2;
  monster.group.position.set(15.5,0,0);monster.group.rotation.y=monster.yaw+Math.PI;
}
function updateIntro(dt){
  S.introT+=dt;
  const idx=INTRO.findIndex((b,i)=>S.introT>=b.t&&(i===INTRO.length-1||S.introT<INTRO[i+1].t));
  if(idx!==S.introIdx&&idx>=0){
    S.introIdx=idx;$('introLine').textContent=INTRO[idx].line;
    speak(INTRO[idx].line,true);
  }
  const cur=INTRO[Math.max(0,idx)],next=INTRO[Math.min(INTRO.length-1,idx+1)];
  const span=Math.max(.1,next.t-cur.t),k=clamp((S.introT-cur.t)/span,0,1);
  const ease=k*k*(3-2*k);
  camera.position.set(lerp(cur.cam[0],next.cam[0],ease),
    lerp(cur.cam[1],next.cam[1],ease),lerp(cur.cam[2],next.cam[2],ease));
  camera.lookAt(lerp(cur.look[0],next.look[0],ease),
    lerp(cur.look[1],next.look[1],ease),lerp(cur.look[2],next.look[2],ease));
  if(S.introT>14)endIntro();
}
function endIntro(){
  $('intro').classList.add('hidden');
  if('speechSynthesis' in window)speechSynthesis.cancel();
  beginPlay();
}
function beginPlay(){
  S.mode='play';
  $('menu').classList.add('hidden');$('end').classList.add('hidden');
  $('hud').classList.remove('hidden');
  if('ontouchstart' in window)$('touch').classList.remove('hidden');
  $('flashBtn').classList.toggle('on',S.flashOn);
  objective();
  if(!S.monsterAwake)monster.group.visible=false;
}

// ---------- main loop ----------
let movingNow=false,lastT=performance.now(),fpsAcc=0,fpsN=0,fpsT=0;
function updatePlayer(dt){
  if(S.hidden){movingNow=false;return;}
  let ix=joyVec.x,iy=joyVec.y;
  if(keys.KeyW||keys.ArrowUp)iy+=1;
  if(keys.KeyS||keys.ArrowDown)iy-=1;
  if(keys.KeyD||keys.ArrowRight)ix+=1;
  if(keys.KeyA||keys.ArrowLeft)ix-=1;
  const m=Math.hypot(ix,iy);
  movingNow=m>.12;
  if(!movingNow)return;
  ix/=Math.max(1,m);iy/=Math.max(1,m);
  const running=runHeld||keys.ShiftLeft||keys.ShiftRight;
  const speed=running?4.6:2.7;
  const[fx,fz]=forwardVec(),[rx,rz]=rightVec();
  let nx=S.x+(fx*iy+rx*ix)*speed*dt;
  let nz=S.z+(fz*iy+rz*ix)*speed*dt;
  [nx,nz]=collide(nx,nz,.34);
  S.x=clamp(nx,-17.6,17.6);S.z=clamp(nz,-7.6,7.6);
  S.stepAcc+=speed*dt;
  if(S.stepAcc>(running?2.4:1.9)){S.stepAcc=0;sfx.step(running);}
  // corridor scare trigger
  if(Math.abs(S.x)<1&&Math.abs(S.z)<2&&S.fuses>=1)corridorScare();
}
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-lastT)/1000);lastT=now;S.time+=dt;
  fpsAcc+=dt;fpsN++;fpsT+=dt;
  if(fpsT>.5){$('fpsStat').textContent=arNum(Math.round(fpsN/fpsAcc))+' FPS';fpsAcc=0;fpsN=0;fpsT=0;}
  // flickering lights
  for(const f of flickers)if(Math.random()<.12)f.color.setHex(Math.random()<.4?0x39544a:0xcfe4d2);
  // doors animate; collider removed when open
  for(const d of doors){
    d.open=lerp(d.open,d.target,dt*5);
    d.pivot.rotation.y=-d.open*1.85;
    const idx=colliders.indexOf(d.col);
    if(d.open>.55&&idx>=0)colliders.splice(idx,1);
    if(d.open<=.55&&idx<0)colliders.push(d.col);
  }
  // pickups bob/spin
  for(const p of pickups)if(!p.taken){
    p.group.position.y=p.y+Math.sin(S.time*2.4+p.x)*.05;
    p.group.rotation.y+=dt*1.6;
  }
  if(window.__elev&&S.elevatorOpen){
    window.__elev.dl.position.x=lerp(window.__elev.dl.position.x,-1.25,dt*3.5);
    window.__elev.dr.position.x=lerp(window.__elev.dr.position.x,1.25,dt*3.5);
  }
  if(S.mode==='intro'){updateIntro(dt);}
  else if(S.mode==='play'){
    updatePlayer(dt);updateMonster(dt);
    // battery
    if(S.flashOn&&S.battery>0){
      const drain=monster.frozen?3.2:.55;
      S.battery=clamp(S.battery-drain*dt,0,100);
      if(S.battery<=0){S.flashOn=false;$('flashBtn').classList.remove('on');
        speak('خلصت البطارية! الظلام… لازم ألقى بطارية بسرعة!',true);}
      if(Math.floor(S.time*2)!==Math.floor((S.time-dt)*2))objective();
    }
    const it=S.hidden?{label:'اخرج من الخزانة'}:nearestInteractable();
    const pr=$('prompt');
    if(it){pr.textContent='✋ '+it.label;pr.classList.remove('hidden');}
    else pr.classList.add('hidden');
  }
  if(S.mode!=='intro'){
    const bob=movingNow&&S.mode==='play'?Math.sin(S.time*9)*.035:0;
    camera.position.set(S.x,1.62+bob,S.z);
    camera.rotation.set(S.pitch,S.yaw,0);
  }
  // flashlight follows camera, flickers when battery low
  const[fx,fz]=forwardVec();
  flash.position.set(S.x,1.6,S.z);
  flash.target.position.set(S.x+fx*8,1.35+Math.tan(S.pitch)*6,S.z+fz*8);
  const flick=S.battery<18&&Math.random()<.25?.25:1;
  flash.intensity=S.flashOn&&S.battery>0?26*flick:0;
  glow.position.set(S.x,1.7,S.z);
  glow.intensity=S.flashOn?3.5:1.2;
  renderer.render(scene,camera);
}

// ---------- movable touch buttons ----------
const CTL_IDS=['joy','runBtn','actBtn','flashBtn','hideBtn'];
function applyButtonPositions(){
  const saved=JSON.parse(localStorage.getItem('hh_buttons')||'{}');
  for(const id of CTL_IDS){
    const el=$(id);
    if(saved[id]){el.style.left=saved[id].x+'px';el.style.top=saved[id].y+'px';
      el.style.right='auto';el.style.bottom='auto';}
    else{el.style.left='';el.style.top='';el.style.right='';el.style.bottom='';}
  }
}
function setEditing(on){
  editing=on;document.body.classList.toggle('editing',on);
  $('editBar').classList.toggle('hidden',!on);
  $('touch').classList.toggle('hidden',!on&&S.mode!=='play');
  if(on){$('settings').classList.add('hidden');$('touch').classList.remove('hidden');
    toast('اسحب الأزرار لأماكنك المفضلة');}
}
for(const id of CTL_IDS){
  const el=$(id);let drag=null;
  el.addEventListener('touchstart',e=>{
    if(!editing)return;
    const t=e.changedTouches[0],r=el.getBoundingClientRect();
    drag={id:t.identifier,dx:t.clientX-r.left,dy:t.clientY-r.top};e.preventDefault();
  },{passive:false});
  el.addEventListener('touchmove',e=>{
    if(!editing||!drag)return;
    for(const t of e.changedTouches)if(t.identifier===drag.id){
      el.style.left=clamp(t.clientX-drag.dx,0,innerWidth-el.offsetWidth)+'px';
      el.style.top=clamp(t.clientY-drag.dy,0,innerHeight-el.offsetHeight)+'px';
      el.style.right='auto';el.style.bottom='auto';
    }
    e.preventDefault();
  },{passive:false});
  el.addEventListener('touchend',()=>drag=null);
  el.addEventListener('mousedown',e=>{
    if(!editing)return;
    const r=el.getBoundingClientRect();drag={id:'m',dx:e.clientX-r.left,dy:e.clientY-r.top};
  });
  addEventListener('mousemove',e=>{
    if(!editing||!drag||drag.id!=='m')return;
    el.style.left=clamp(e.clientX-drag.dx,0,innerWidth-el.offsetWidth)+'px';
    el.style.top=clamp(e.clientY-drag.dy,0,innerHeight-el.offsetHeight)+'px';
    el.style.right='auto';el.style.bottom='auto';
  });
  addEventListener('mouseup',()=>{if(drag&&drag.id==='m')drag=null;});
}
function saveButtonPositions(){
  const out={};
  for(const id of CTL_IDS){const r=$(id).getBoundingClientRect();out[id]={x:r.left,y:r.top};}
  localStorage.setItem('hh_buttons',JSON.stringify(out));
}

// ---------- UI wiring ----------
function pauseGame(){
  if(S.mode!=='play')return;S.mode='pause';
  $('pause').classList.remove('hidden');
  if(document.pointerLockElement)document.exitPointerLock();
}
function syncSettingsUI(){
  $('quality').value=settings.quality;$('scare').value=settings.scare;
  $('voiceSel').value=settings.voice;$('sens').value=settings.sens;$('volume').value=settings.volume;
}
$('startBtn').onclick=()=>{
  initAudio();if(AC.state==='suspended')AC.resume();sfx.ui();
  localStorage.removeItem('hh_save');
  Object.assign(S,{x:-14,z:6,yaw:0,pitch:0,fuses:0,installed:0,hasCard:false,battery:100,
    flashOn:true,hidden:false,dead:false,won:false,scareFlags:{},seenMonster:false,
    filesRead:0,elevatorOpen:false,monsterAwake:false});
  pickups.forEach(p=>{p.taken=false;p.group.visible=true;});
  doors.forEach(d=>{d.target=0;d.open=0;d.unlocked=false;});
  monster.x=16;monster.z=0;monster.state='dormant';monster.path=[];
  updateSlots();objective();startIntro();
};
$('continueBtn').onclick=()=>{
  initAudio();if(AC.state==='suspended')AC.resume();sfx.ui();
  if(loadGame()){beginPlay();speak('رجعت… لازم أكمّل وأهرب.');}
};
$('skipIntro').onclick=()=>{sfx.ui();endIntro();};
$('settingsBtn').onclick=()=>{syncSettingsUI();$('settings').classList.remove('hidden');};
$('pauseSettings').onclick=()=>{syncSettingsUI();$('pause').classList.add('hidden');$('settings').classList.remove('hidden');};
$('closeSettings').onclick=()=>{
  $('settings').classList.add('hidden');
  if(S.mode==='pause')$('pause').classList.remove('hidden');
};
$('quality').onchange=e=>{settings.quality=e.target.value;saveSettings();applyQuality();};
$('scare').onchange=e=>{settings.scare=e.target.value;saveSettings();};
$('voiceSel').onchange=e=>{settings.voice=e.target.value;saveSettings();
  if(settings.voice==='on')speak('تمام، برجع أتكلم معك بالعربي.',true);};
$('sens').oninput=e=>{settings.sens=+e.target.value;saveSettings();};
$('volume').oninput=e=>{settings.volume=+e.target.value;saveSettings();
  if(master)master.gain.value=settings.volume;};
$('editBtn').onclick=()=>setEditing(true);
$('editDone').onclick=()=>{saveButtonPositions();setEditing(false);toast('انحفظت أماكن الأزرار ✓');
  if(S.mode!=='play')$('menu').classList.remove('hidden');};
const resetBtns=()=>{localStorage.removeItem('hh_buttons');applyButtonPositions();toast('رجعت الأزرار لأماكنها الأصلية');};
$('editReset').onclick=resetBtns;$('resetBtns').onclick=resetBtns;
$('pauseBtn').onclick=pauseGame;
$('resumeBtn').onclick=()=>{$('pause').classList.add('hidden');S.mode='play';};
$('restartBtn').onclick=()=>{$('pause').classList.add('hidden');$('startBtn').click();};
$('againBtn').onclick=()=>{$('end').classList.add('hidden');$('startBtn').click();};
$('closeFile').onclick=()=>{$('fileView').classList.add('hidden');S.mode='play';saveGame();};

// ---------- boot ----------
(async()=>{
  await buildGeometries();
  buildRooms();buildPickups();
  applyQuality();applyButtonPositions();objective();
  if(localStorage.getItem('hh_save'))$('continueBtn').classList.remove('hidden');
  // menu backdrop camera in corridor
  S.x=-8;S.z=0;S.yaw=-Math.PI/2;
  requestAnimationFrame(frame);
  window.__HH={S,monster,doors,pickups,hideSpots,interact,toggleHide,speak,
    forwardVec,rightVec,beginPlay,startIntro,endIntro,findPath,
    setJoy:(x,y)=>{joyVec={x,y};},keys,updatePlayer,updateMonster,
    voiceInfo:()=>({hasSynthesis:'speechSynthesis' in window,
      arabicVoice:arabicVoice?arabicVoice.name+' ('+arabicVoice.lang+')':null,
      calls:window.__voiceCalls||0,last:window.__lastSpoken||null})};
  window.__ready=true;
})();
