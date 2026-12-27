// المريض صفر — مستشفى الظلام | نسخة المراحل الخمس (بناء ليلي كامل)
// Models: "Free Modular 3D hospital environment" by Madduck (itch.io), simplified & embedded in models.js.
// License: usable in commercial/non-commercial projects, modification allowed, credit not required, no resale/redistribution as assets.
// All other graphics, textures, sounds, story and code are original. Three.js is MIT-licensed (vendored locally).
import * as THREE from 'three';
import { MODELS } from './models.js';

const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const dist2=(x1,z1,x2,z2)=>{const dx=x2-x1,dz=z2-z1;return dx*dx+dz*dz};
const arNum=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const errors=[];addEventListener('error',e=>errors.push(String(e.message||e.error||'error')));
const params=new URLSearchParams(location.search);

// ---------- settings & save ----------
const DEF_SET={quality:'auto',scare:'full',diff:'normal',voice:true,compass:true,volume:80,sens:100,subSize:'normal'};
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},
 set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let settings={...DEF_SET};try{Object.assign(settings,JSON.parse(store.get('pz_settings')||'{}'))}catch(e){}
if(!['auto','low','med','high'].includes(settings.quality))settings.quality='auto';
if(!['full','reduced','off'].includes(settings.scare))settings.scare='full';
if(!['easy','normal','hard'].includes(settings.diff))settings.diff='normal';
settings.voice=!!settings.voice;settings.compass=!!settings.compass;
if(!['normal','large'].includes(settings.subSize))settings.subSize='normal';
settings.volume=clamp(+settings.volume||0,0,100);settings.sens=clamp(+settings.sens||100,40,200);
const saveSettings=()=>store.set('pz_settings',JSON.stringify(settings));
const DEF_STATS={deaths:0,files:0,time:0,scares:0,hides:0,freezeTime:0,chases:0,bestTimes:{}};
let save={unlocked:1,completed:[],checkpoint:null,ach:[],stats:{...DEF_STATS}};
try{const s=JSON.parse(store.get('pz_save_v3')||'null');
 if(s&&typeof s==='object'){save.unlocked=clamp(parseInt(s.unlocked)||1,1,5);
  save.completed=Array.isArray(s.completed)?[...new Set(s.completed.filter(i=>Number.isInteger(i)&&i>=0&&i<5))]:[];
  save.ach=Array.isArray(s.ach)?s.ach.filter(a=>typeof a==='string'):[];
  save.checkpoint=(s.checkpoint&&Number.isInteger(s.checkpoint.stage)&&s.checkpoint.stage>=0&&s.checkpoint.stage<5
   &&s.checkpoint.progress&&typeof s.checkpoint.progress==='object')?s.checkpoint:null;
  if(s.stats&&typeof s.stats==='object')for(const k of Object.keys(DEF_STATS)){
   if(k==='bestTimes')save.stats.bestTimes=(s.stats.bestTimes&&typeof s.stats.bestTimes==='object')?s.stats.bestTimes:{};
   else save.stats[k]=Math.max(0,+s.stats[k]||0);}}}catch(e){}
const persist=()=>store.set('pz_save_v3',JSON.stringify(save));
const ACH={first_escape:'🏆 أول هروب — أكمل مرحلة',ghost:'👻 شبح — مرحلة بلا إمساكة',
 no_run:'🤫 لا تركض — مرحلة بلا ركض',reader:'📚 قارئ الملفات — اقرأ ١٠ ملفات',
 freezer:'🔦 المجمِّد — جمّد الوحش ١٠ ثوانٍ مجموعاً',hider:'🗄 المختبئ — ٥ اختباءات ناجحة',
 speed:'⚡ سريع — مرحلة تحت ٣ دقائق',truth:'👁 الحقيقة — أنهِ اللعبة'};
function unlockAch(id){if(!ACH[id]||save.ach.includes(id))return;save.ach.push(id);persist();
 setTimeout(()=>toast(ACH[id],4200),600);sfxUnlock();}

// ---------- stages ----------
const STAGES=[
{name:'الاستيقاظ',hemi:.62,wallTint:0xdfe8dd,floorTint:0xcfd8d2,place:'جناح المرضى — الطابق الثاني',tint:0x1a2b28,fog:0x060a09,amb:.55,monsterSpeed:1.55,monster:'dormant',
 intro:['فتحت عيني على سقف لا أعرفه… ورائحة مطهّر قديم.','اسمي مكتوب على سوار بيدي، لكن لا أتذكر شيئاً.','المصعد خربان. أحتاج فيوزات… وأحتاج أن أخرج من هنا.'],
 objectives:[{text:'ابحث عن فيوزين في الغرف',key:'fuse',need:2},{text:'ركّب الفيوزات في لوحة الكهرباء',key:'panel',need:1},{text:'اذهب إلى باب الخروج المضيء',key:'exit',need:1}],
 notes:[['ملف مريض — غرفة ٢٠٤','الحالة: فقدان ذاكرة بعد الحادث.\nملاحظة الممرضة: «يستيقظ كل ليلة في نفس الوقت… ويسأل عن المريض صفر.»'],['قصاصة على الحائط','إذا سمعت خطوات في الممر، لا تركض.\nهو يسمع الركض من بعيد.\nاختبئ في الخزانة واصمت.'],['دفتر الممرضة الليلية','الليلة الثالثة: مريض ٢٠٤ يستيقظ ٣:٠٠ تماماً ويسأل عن «المريض صفر».\nلا يوجد مريض بهذا الاسم في السجلات. لكن سرير غرفة العزل دافئ كل صباح.\nطلبت نقلي. رفضوا. كتبت اسمي هنا حتى يتذكره أحد.']],
 map:[
'######################',
'#P...#....#....#.....#',
'#....D.n..D....D..f..#',
'#....#....#....#.....#',
'##.###.####.####.###.#',
'#....................#',
'#.T....H....m....T...#',
'#....................#',
'##.###.####.####.###.#',
'#....#....#....#..E..#',
'#..f.D..a.D..n.D.....#',
'#..b.#.n..#....#.....#',
'######################']},
{name:'الصيدلية والأشعة',hemi:.55,wallTint:0xcfe0ee,floorTint:0xbcccd8,place:'الطابق الأول — الصيدلية',tint:0x16222e,fog:0x05080c,amb:.48,monsterSpeed:1.90,monster:'patrol',
 intro:['الطابق الأول أظلم… والأدوية مبعثرة كأن أحدهم هرب بسرعة.','بطاقة المفتاح الحمراء تفتح غرفة الفيوزات.','شيء ما يتحرك بين الأسِرّة.'],
 objectives:[{text:'اعثر على بطاقة المفتاح الحمراء',key:'keycard',need:1},{text:'اجمع فيوزين (أحدهما خلف الباب المقفل)',key:'fuse',need:2},{text:'ركّب الفيوزات في اللوحة',key:'panel',need:1},{text:'اذهب إلى باب الخروج',key:'exit',need:1}],
 notes:[['سجل الصيدلية','آخر صرفية: مهدّئات لغرفة العزل.\nالتوقيع: د. سامر — «لا تفتحوا غرفة العزل مهما سمعتم.»'],['تقرير أشعة','الصورة تُظهر مريضاً واقفاً خلف المريض.\nأعدنا التصوير ثلاث مرات.\nكان يقترب في كل مرة.'],['محضر الإخلاء','أُخلي المستشفى بالكامل بتوقيع المدير المناوب. العدد: ٤٧ مريضاً و١٢ موظفاً.\nملاحظة بخط اليد: «العدد ناقص واحد. لا تبحثوا عنه. أغلقوا الباب الأحمر وانسوا.»\nالبطاقة الحمراء نسخة واحدة. من يحملها يقرر من يخرج.']],
 map:[
'########################',
'#P....#......#....#....#',
'#.....D..k...D..n.D..f.#',
'#..b..#.n....#....#....#',
'###.####.#####.####.####',
'#......................#',
'#.H....T.....m....W..H.#',
'#......................#',
'###.####.#####.####.####',
'#....#......#....#..E..#',
'#..f.D..a...L..f.D.....#',
'#....#..n...#..b.#.....#',
'########################']},
{name:'المشرحة',hemi:.48,wallTint:0xc4e2d4,floorTint:0xaec6ba,place:'الطابق الأرضي — المشرحة',tint:0x12241f,fog:0x040806,amb:.42,monsterSpeed:2.15,monster:'patrol',
 intro:['رائحة المشرحة لا تُنسى… حتى لو نسيت كل شيء.','الرمز مخبأ في ملفات ثلاثة مرضى.','لا تفتح الأدراج التي تُصدر صوتاً.'],
 objectives:[{text:'اجمع ملفات المرضى الثلاثة لتعرف الرمز',key:'codefile',need:3},{text:'افتح قفل المشرحة بالرمز',key:'codelock',need:1},{text:'خذ الفيوز الرئيسي من المشرحة',key:'fuse',need:1},{text:'ركّب الفيوز في اللوحة',key:'panel',need:1},{text:'اذهب إلى باب الخروج',key:'exit',need:1}],
 codeNotes:[['ملف المريض ١','رقم السرير: {a}\n«كان يعدّ خطواتنا من خلف الباب.»'],['ملف المريض ٢','رقم الغرفة: {b}\n«إذا أطفأت المصباح، يقترب. إذا وجّهته إليه، يتجمد.»'],['ملف المريض ٣','رقم الملف: {c}\n«الرمز هو: سرير، غرفة، ملف. لا تنسَ.»']],
 notes:[['ملف لا يدخل الرمز','المريض ١٢ — سرير ٧، غرفة ٣، ملف ٥٥. توفي قبل الحادث بأسبوع.\n«إذا وجدت هذا الملف، فأنت تقرأ ملفات الموتى. الرمز عند الأحياء الثلاثة.»\nلا تضف رقمي إلى الرمز. أنا خارج الحكاية.']],
 map:[
'########################',
'#P....#......#....#....#',
'#..c..D...c..D..b.D..n.#',
'#.....#......#....#....#',
'###.####.#####.####.####',
'#......................#',
'#.H....W.....m....T..H.#',
'#......................#',
'###.####.#####.####.####',
'#....#......#....#..E..#',
'#..c.D..a...X..f.D.....#',
'#....#......#..b.#.....#',
'########################']},
{name:'المولّد',hemi:.44,wallTint:0xe8d2c0,floorTint:0xcbb4a2,place:'القبو — غرفة المولّدات',tint:0x2b1712,fog:0x0a0505,amb:.4,monsterSpeed:2.35,monster:'hunter',
 intro:['القبو يتنفس… أو هذا صوت الأنابيب.','المولّد يحتاج وقوداً، وصمام الضغط يحتاج يداً ثابتة.','هو يعرف أنني هنا الآن.'],
 objectives:[{text:'اجمع علبتي وقود',key:'fuel',need:2},{text:'شغّل المولّد بالوقود',key:'generator',need:1},{text:'أدر صمام الضغط ٣ لفات',key:'valve',need:3},{text:'اصعد إلى باب الخروج',key:'exit',need:1}],
 notes:[['دفتر المهندس','المولّد يشتغل بعلبتين.\nالصمام بعد المولّد مباشرة، وإلا انفجر الأنبوب.\n— أبو فادي'],['تحذير على الحائط','حين يشتغل المولّد، سيأتي على الصوت.\nجهّز خزانة قريبة.'],['تسجيل المهندس أبو فادي','المولّد يغذّي شيئين: المصعد… وغرفة العزل.\nكل مرة شغّلناه سمعنا الطرق من فوق، كأن أحداً يعدّ الثواني معنا.\nإذا شغّلته أنت، لا تقف عنده. الصمام، ثم اهرب.']],
 map:[
'########################',
'#P....#......#....#....#',
'#..j..D...n..D....D..j.#',
'#.....#......#....#....#',
'###.####.#####.####.####',
'#......................#',
'#.H....C.....m....C..H.#',
'#......................#',
'###.####.#####.####.####',
'#....#......#....#..E..#',
'#..v.D..g.n.D..b.D.....#',
'#....#.n....#....#.....#',
'########################']},
{name:'المصعد',hemi:.52,wallTint:0xdccfec,floorTint:0xc2b4d4,place:'الطابق الأخير — المصعد',tint:0x20142b,fog:0x070510,amb:.45,monsterSpeed:2.55,monster:'hunter',
 intro:['المصعد أمامي أخيراً… لكنه ميت.','فيوز أخير وبطاقة، ثم أركض ولا أنظر خلفي.','سامعك يا مريض صفر. تعال.'],
 objectives:[{text:'اعثر على بطاقة المفتاح',key:'keycard',need:1},{text:'خذ الفيوز الأخير خلف الباب المقفل',key:'fuse',need:1},{text:'ركّب الفيوز في لوحة المصعد',key:'panel',need:1},{text:'اصمد حتى يصل المصعد ثم ادخله',key:'exit',need:1}],
 notes:[['رسالة أخيرة','إذا وصلت هنا فأنت أقوى مما ظننا.\nالمصعد يحتاج ٤٠ ثانية ليصل.\nلا تتوقف عن الحركة.'],['ملفك أنت','الاسم: ———\nالحالة: المريض صفر؟\nملاحظة: «هو لا يطاردك. هو يحاول أن يتذكرك.»'],['رسالة بخطك أنت','إذا قرأت هذا فقد وصلت أبعد مما وصلتُ أنا.\nأنا من وقّع إخلاء هذا المكان، وأنا من ترك واحداً خلفه. أو تركتُ نفسي؟\nالمريض صفر لم يكن مريضاً. كان الاسم الذي أعطيناه لما تبقّى مني بعد الحادث.']],
 map:[
'########################',
'#P....#......#....#....#',
'#..b..D..k...D..n.D..b.#',
'#.....#......#....#....#',
'###.####.#####.####.####',
'#......................#',
'#.H....T.....m....W..H.#',
'#......................#',
'###.####.#####.####.####',
'#....#......#....#..E..#',
'#..n.D..a...L..f.D.....#',
'#....#......#..n.#.....#',
'########################']}
];
let CODE='4998'; // regenerated each morgue run; parts injected into code-file notes
function genCode(){const a=1+Math.floor(Math.random()*9),b=Math.floor(Math.random()*10);
 const c=String(10+Math.floor(Math.random()*90));CODE=''+a+b+c;return[a,b,c];}
const CELL=2,WALL_H=3.1;

// ---------- renderer / scene ----------
const canvas=$('game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(1);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(72,1,.08,60);
camera.rotation.order='YXZ';
let renderScale=1;
function resize(){const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();
 const pr=settings.quality==='high'?Math.min(devicePixelRatio||1,2):settings.quality==='med'?Math.min(devicePixelRatio||1,1.5):1;
 renderer.setPixelRatio(pr*renderScale);renderer.setSize(w,h,false);}
addEventListener('resize',resize);

function canvasTex(w,h,draw,rx=1,ry=1){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.colorSpace=THREE.SRGBColorSpace;return t;}
const wallTex=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#7f8d84';g.fillRect(0,0,w,h);g.fillStyle='#5f7168';g.fillRect(0,84,w,44);
 g.strokeStyle='rgba(40,55,50,.55)';for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*32,0);g.lineTo(i*32,84);g.stroke();g.beginPath();g.moveTo(0,i*21);g.lineTo(w,i*21);g.stroke();}
 g.fillStyle='rgba(60,70,60,.35)';for(let i=0;i<26;i++)g.fillRect(Math.random()*w,Math.random()*h,3,9);
 g.fillStyle='#3d564c';g.fillRect(0,58,w,7);g.fillStyle='#5d6d64';g.fillRect(0,82,w,4);});
const floorTex=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#4c5754';g.fillRect(0,0,w,h);
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.fillStyle=(x+y)%2?'#55625e':'#46524e';g.fillRect(x*32,y*32,32,32);}
 g.strokeStyle='rgba(20,28,26,.8)';for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*32,0);g.lineTo(i*32,h);g.stroke();g.beginPath();g.moveTo(0,i*32);g.lineTo(w,i*32);g.stroke();}
 g.fillStyle='rgba(30,35,32,.4)';for(let i=0;i<18;i++)g.fillRect(Math.random()*w,Math.random()*h,7,3);},12,7);
const ceilTex=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#6d7772';g.fillRect(0,0,w,h);g.strokeStyle='rgba(35,45,42,.7)';
 for(let i=0;i<=2;i++){g.beginPath();g.moveTo(i*64,0);g.lineTo(i*64,h);g.stroke();g.beginPath();g.moveTo(0,i*64);g.lineTo(w,i*64);g.stroke();}
 g.fillStyle='rgba(90,80,55,.14)';g.beginPath();g.ellipse(90,40,26,14,0,0,7);g.fill();},12,7);
function signTex(text,bg='#12352c',fg='#c9f2df'){return canvasTex(512,128,(g,w,h)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);
 g.strokeStyle=fg;g.lineWidth=5;g.strokeRect(5,5,w-10,h-10);g.fillStyle=fg;g.font='bold 52px Tahoma,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+2);});}

const MATS={};
function mat(color,opts={}){const k=color+JSON.stringify(opts);if(!MATS[k])MATS[k]=new THREE.MeshLambertMaterial({color,...opts});return MATS[k];}
const boxGeo=new THREE.BoxGeometry(1,1,1);
function box(parent,color,x,y,z,sx,sy,sz,ry=0,opts={}){const m=new THREE.Mesh(boxGeo,opts.material||mat(color,opts.matOpts));
 m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.y=ry;parent.add(m);return m;}

// FBX model decoding (Ali's Madduck pack, simplified geometry in models.js)
async function inflateB64(b64){const bin=atob(b64),bytes=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
 return new Uint8Array(await new Response(stream).arrayBuffer());}
const geometries={};
async function buildGeometries(){for(const [name,m] of Object.entries(MODELS)){
 try{const vb=await inflateB64(m.v),ib=await inflateB64(m.i);
 const q=new Uint16Array(vb.buffer,vb.byteOffset,vb.byteLength/2);
 const idx=new Uint32Array(ib.buffer,ib.byteOffset,ib.byteLength/4);
 const pos=new Float32Array(m.nv*3);
 for(let i=0;i<m.nv;i++)for(let a=0;a<3;a++)pos[i*3+a]=(m.min[a]+q[i*3+a]/65535*m.size[a])*.01;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 g.setIndex(new THREE.BufferAttribute(idx,1));g.computeVertexNormals();g.computeBoundingBox();geometries[name]=g;}catch(e){errors.push('model '+name);}}}
function placeModel(parent,name,color,x,z,ry=0,targetH=0){
 const g=geometries[name];if(!g)return null;const bb=g.boundingBox;
 const h=bb.max.y-bb.min.y,s=targetH&&h>0?targetH/h:1;
 const mesh=new THREE.Mesh(g,mat(color));const holder=new THREE.Group();
 mesh.position.set(-(bb.min.x+bb.max.x)/2*s,-bb.min.y*s,-(bb.min.z+bb.max.z)/2*s);mesh.scale.setScalar(s);
 holder.add(mesh);holder.position.set(x,0,z);holder.rotation.y=ry;parent.add(holder);return holder;}

// ---------- game state ----------
const G={mode:'menu',stage:0,world:null,grid:[],W:0,H:0,doors:[],items:[],lockers:[],colliders:[],
 player:{x:3,z:3,yaw:0,pitch:0,battery:100,flash:true,hidden:false,run:false,stamina:100},
 monster:null,progress:{},objIndex:0,inventory:[],taken:new Set(),notesRead:[],time:0,stageTime:0,
 finale:false,finaleT:0,elevatorReady:false,scareFlags:{},checkpointData:null,paused:false,noteOpen:false,
 signs:[],graceT:0,stageDeaths:0,stageRan:false,eventT:40,shadow:null,shadowT:0,codeParts:null};
const cellAt=(cx,cz)=>{if(cz<0||cx<0||cz>=G.H||cx>=G.W)return '#';return G.grid[cz][cx];};
const isWallCell=(cx,cz)=>cellAt(cx,cz)==='#';
const toCell=(x,z)=>[Math.floor(x/CELL),Math.floor(z/CELL)];
const cellCenter=(cx,cz)=>[(cx+.5)*CELL,(cz+.5)*CELL];
function solidAt(x,z){const[cx,cz]=toCell(x,z);if(isWallCell(cx,cz))return true;
 for(const d of G.doors)if(!d.open&&Math.abs(x-d.x)<.55&&Math.abs(z-d.z)<.55)return true;
 for(const c of G.colliders)if(x>c.x1&&x<c.x2&&z>c.z1&&z<c.z2)return true;return false;}
function collideMove(p,nx,nz,r=.34){
 if(!solidAt(nx+(nx>p.x?r:-r),p.z)&&!solidAt(nx+(nx>p.x?r:-r),p.z+r*.7)&&!solidAt(nx+(nx>p.x?r:-r),p.z-r*.7))p.x=nx;
 if(!solidAt(p.x,nz+(nz>p.z?r:-r))&&!solidAt(p.x+r*.7,nz+(nz>p.z?r:-r))&&!solidAt(p.x-r*.7,nz+(nz>p.z?r:-r)))p.z=nz;
 p.x=clamp(p.x,r,G.W*CELL-r);p.z=clamp(p.z,r,G.H*CELL-r);}

let ambient,hemi,flash,exitLight,monsterLight;
function setupLights(stage){scene.fog=new THREE.Fog(stage.fog,stage===STAGES[3]?3:4,stage===STAGES[3]?20:26);scene.background=new THREE.Color(stage.fog);
 ambient=new THREE.AmbientLight(stage.tint,stage.amb);scene.add(ambient);
 hemi=new THREE.HemisphereLight(0x8fa8a0,0x14181a,stage.hemi??.55);scene.add(hemi);
 flash=new THREE.SpotLight(0xffe9c4,40,19,.7,.68,1.25);scene.add(flash);scene.add(flash.target);
 exitLight=new THREE.PointLight(0x39d98a,3.6,6.5,1.8);scene.add(exitLight);
 monsterLight=new THREE.PointLight(0xff2a1a,0,7,1.8);scene.add(monsterLight);}

const ITEM_DEF={
 f:{key:'fuse',label:'فيوز',icon:'🔌',color:0xffc44d,say:'فيوز! خطوة أقرب للخروج.'},
 k:{key:'keycard',label:'بطاقة المفتاح الحمراء',icon:'🪪',color:0xd93a2b,say:'بطاقة المفتاح الحمراء. أخيراً.'},
 b:{key:'battery',label:'بطارية مصباح',icon:'🔋',color:0x59d98c,say:'بطارية. المصباح هو صديقي الوحيد هنا.'},
 j:{key:'fuel',label:'علبة وقود',icon:'⛽',color:0xe07b39,say:'وقود للمولّد. ثقيلة… ورائحتها قوية.'},
 c:{key:'codefile',label:'ملف مريض',icon:'🗂',color:0xd8d2c2,say:'ملف مريض… فيه رقم.'},
 n:{key:'note',label:'ملف / قصاصة',icon:'📄',color:0xd8d2c2,say:'دعني أقرأ هذا.'},
 a:{key:'panel',label:'لوحة الكهرباء',icon:'⚡',color:0x3d4a52,say:''},
 g:{key:'generator',label:'المولّد',icon:'🏭',color:0x4a4238,say:''},
 v:{key:'valve',label:'صمام الضغط',icon:'🔴',color:0xb02a20,say:''},
 E:{key:'exit',label:'باب الخروج / المصعد',icon:'🛗',color:0x1d5c46,say:''}};
const SIGN_TEXT={E:'الخروج 🛗',a:'لوحة الكهرباء',g:'المولّدات',v:'صمام الضغط',L:'مقفل 🔒',X:'المشرحة'};

function buildStage(idx,restore=null){
 if(G.world){scene.remove(G.world);G.world.traverse(o=>{if(o.geometry&&o.geometry!==boxGeo&&!Object.values(geometries).includes(o.geometry))o.geometry.dispose();
   if(o.isInstancedMesh)o.dispose();
   if(o.material&&o.material.map&&o.material.map.isCanvasTexture){o.material.map.dispose();o.material.dispose();}});}
 scene.clear();const stage=STAGES[idx];setupLights(stage);
 G.stage=idx;G.grid=stage.map.map(r=>r.split(''));G.H=G.grid.length;G.W=Math.max(...G.grid.map(r=>r.length));
 G.doors=[];G.items=[];G.lockers=[];G.colliders=[];G.progress=restore?{...restore.progress}:{};G.objIndex=restore?restore.objIndex:0;
 G.inventory=restore&&Array.isArray(restore.inventory)?[...restore.inventory]:[];
 G.taken=new Set(restore&&Array.isArray(restore.taken)?restore.taken:[]);
 G.notesRead=restore&&Array.isArray(restore.notesRead)?[...restore.notesRead]:[];
 if(restore&&restore.progress&&typeof restore.progress==='object')
  for(const k of Object.keys(G.progress))G.progress[k]=Math.max(0,+G.progress[k]||0);
 G.objIndex=clamp(G.objIndex|0,0,STAGES[idx].objectives.length-1);
 G.stageTime=0;G.finale=false;G.finaleT=0;G.elevatorReady=false;G.signs=[];
 G.scareFlags=restore&&restore.scareFlags?{...restore.scareFlags}:{};
 if(!restore){G.stageDeaths=0;G.stageRan=false;}
 G.graceT=restore?3.5:0;G.eventT=34+Math.random()*22;G.shadow=null;G.shadowT=0;G.player.hidden=false;G.player.stamina=100;G.player.run=false;$('runBtn').classList.remove('on');G.player.battery=restore?clamp(Math.max(+restore.battery||0,35),0,100):100;G.player.flash=true;
 const world=new THREE.Group();G.world=world;scene.add(world);
 // floor & ceiling
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(G.W*CELL,G.H*CELL),new THREE.MeshLambertMaterial({map:floorTex,color:stage.floorTint||0xffffff}));
 floor.rotation.x=-Math.PI/2;floor.position.set(G.W*CELL/2,0,G.H*CELL/2);world.add(floor);
 const ceil=new THREE.Mesh(new THREE.PlaneGeometry(G.W*CELL,G.H*CELL),new THREE.MeshLambertMaterial({map:ceilTex}));
 ceil.rotation.x=Math.PI/2;ceil.position.set(G.W*CELL/2,WALL_H,G.H*CELL/2);world.add(ceil);
 // walls instanced
 const wallCells=[];for(let z=0;z<G.H;z++)for(let x=0;x<G.W;x++)if(G.grid[z][x]==='#')wallCells.push([x,z]);
 const wallMat=new THREE.MeshLambertMaterial({map:wallTex,color:stage.wallTint||0xffffff});
 const inst=new THREE.InstancedMesh(new THREE.BoxGeometry(CELL,WALL_H,CELL),wallMat,wallCells.length);
 const m4=new THREE.Matrix4();wallCells.forEach(([x,z],i)=>{const[cx,cz]=cellCenter(x,z);m4.makeTranslation(cx,WALL_H/2,cz);inst.setMatrixAt(i,m4);});
 inst.instanceMatrix.needsUpdate=true;world.add(inst);
 // ceiling light strips (emissive, cheap) + exit glow handled by one point light
 const stripMat=mat(0x8fa89c,{emissive:0x33473e});
 for(let z=2;z<G.H-1;z+=3)for(let x=2;x<G.W-1;x+=4)if(G.grid[z][x]!== '#'){const[cx,cz]=cellCenter(x,z);box(world,0,cx,WALL_H-.04,cz,1.15,.05,.26,0,{material:stripMat});}
 let loreIdx=0,codeIdx=0,monsterSpawn=null,exitPos=null;
 if(idx===2){if(restore&&restore.code&&/^\d{4}$/.test(restore.code)){CODE=restore.code;
   G.codeParts=[CODE[0],CODE[1],CODE.slice(2)];}else G.codeParts=genCode().map(String);}
 for(let z=0;z<G.H;z++)for(let x=0;x<G.W;x++){const ch=G.grid[z][x];const[cx,cz]=cellCenter(x,z);const id=x+','+z;
  if(ch==='P'){G.player.x=cx;G.player.z=cz;G.player.yaw=-Math.PI/2;G.player.pitch=0;}
  else if(ch==='m')monsterSpawn=[cx,cz];
  else if('DLX'.includes(ch))makeDoor(world,ch,cx,cz,x,z);
  else if(ch==='H'){makeLocker(world,cx,cz);G.lockers.push({x:cx,z:cz});}
  else if(ch==='T'){placeModel(world,'bed',0x6d7f85,cx,cz-.52,(x+z)%2?Math.PI/2:0,0.82)||box(world,0x77878c,cx,.45,cz-.52,1.9,.5,.95);
   G.colliders.push({x1:cx-.85,z1:cz-.97,x2:cx+.85,z2:cz-.07});}
  else if(ch==='W'){placeModel(world,'wheel_chair',0x4c5a60,cx,cz-.55,x,0.95)||box(world,0x5d6d74,cx,.5,cz-.55,.7,1,.7);
   G.colliders.push({x1:cx-.4,z1:cz-.95,x2:cx+.4,z2:cz-.15});}
  else if(ch==='C'){placeModel(world,'cabinet_1',0x4e5c54,cx,cz-.6,0,1.5)||box(world,0x6d7a72,cx,.85,cz-.6,1.1,1.7,.55);
   G.colliders.push({x1:cx-.55,z1:cz-.9,x2:cx+.55,z2:cz-.3});}
  else if(ITEM_DEF[ch]){const ni=ch==='c'?codeIdx++:ch==='n'?loreIdx++:0;
   const it=makeItem(world,ch,cx,cz,id,ni);
   if(ch==='E')exitPos=[cx,cz];if(it)G.items.push(it);}
 }
 // signs over special points
 for(const it of G.items)if(SIGN_TEXT[it.ch])addSign(world,SIGN_TEXT[it.ch],it.x,it.z);
 for(const d of G.doors)if(SIGN_TEXT[d.type])addSign(world,SIGN_TEXT[d.type],d.x,d.z);
 if(exitPos)exitLight.position.set(exitPos[0],2.4,exitPos[1]);
 G.monster=makeMonster(world,monsterSpawn||[G.W*CELL-4,G.H*CELL/2],stage);
 updateObjective();updateHUD();
 if(restore&&Array.isArray(restore.doors))for(const ds of restore.doors){
   const d=G.doors.find(dd=>dd.cx===ds[0]&&dd.cz===ds[1]);
   if(d){d.unlocked=!!ds[2];d.open=!!ds[3];d.target=d.open?1.85:0;d.angle=d.target;}}
 stageDecor(world,idx);
 {const N=140,pos=new Float32Array(N*3);let seed=idx*91+7;
  const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  for(let i=0;i<N;i++){pos[i*3]=2+rnd()*(G.W*CELL-4);pos[i*3+1]=.3+rnd()*2.5;pos[i*3+2]=2+rnd()*(G.H*CELL-4);}
  const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const dust=new THREE.Points(dg,new THREE.PointsMaterial({color:0xcfd8c8,size:.035,transparent:true,opacity:.5}));
  world.add(dust);G.dust=dust;}
 const sh=new THREE.Group();const shMat=new THREE.MeshBasicMaterial({color:0x020303});
 const shBody=new THREE.Mesh(new THREE.CylinderGeometry(.26,.42,1.9,8),shMat);shBody.position.y=.95;sh.add(shBody);
 const shHead=new THREE.Mesh(new THREE.SphereGeometry(.23,10,8),shMat);shHead.scale.set(.85,1.3,.95);shHead.position.y=2.12;sh.add(shHead);
 sh.visible=false;world.add(sh);G.shadow=sh;
 if(restore&&restore.px){G.player.x=restore.px;G.player.z=restore.pz;G.player.yaw=restore.yaw||0;}
 if(idx===4&&(G.progress.panel||0)>=1&&currentObjective()?.key==='exit'&&!G.elevatorReady){
   G.finale=true;G.finaleT=finaleDuration();}
 if(!G.suppressCheckpoint)snapshotCheckpoint(false);
}
function addSign(world,text,x,z){const t=signTex(text);const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.44),
 new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide}));m.position.set(x,2.45,z+.55);m.userData.sign=true;world.add(m);G.signs.push(m);return m;}
const POSTERS=[['لا تركض','#3a1414','#f0c9c9'],['اغسل يديك','#12352c','#c9f2df'],['الصمت شفاء','#1c2438','#c9d4f2'],
 ['غرفة العزل','#33240f','#f2dfae'],['ممنوع الدخول','#3a1414','#f0c9c9'],['ابتسم… أنت مراقب','#22282c','#d5ddd8']];
function stageDecor(world,idx){
 const stage=STAGES[idx];
 // posters on corridor walls (north wall of corridor row z=4 cells, facing south)
 let pi=idx;
 for(let x=3;x<G.W-2;x+=5){if(G.grid[4][x]==='#'&&G.grid[5][x]!== '#'){
   const[cx,cz]=cellCenter(x,5);const[txt,bg,fg]=POSTERS[pi++%POSTERS.length];
   const m=new THREE.Mesh(new THREE.PlaneGeometry(1.15,.58),
    new THREE.MeshBasicMaterial({map:signTex(txt,bg,fg)}));
   m.position.set(cx,1.85,cz-CELL+.06);world.add(m);}}
 // floor stains (instanced, deterministic)
 const stainGeo=new THREE.CircleGeometry(.55,10);
 const stainMat=new THREE.MeshBasicMaterial({color:0x141a17,transparent:true,opacity:.55,depthWrite:false});
 let seed=idx*37+11;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
 const spots=[];for(let i=0;i<60&&spots.length<16;i++){const cx=1+Math.floor(rnd()*(G.W-2)),cz=1+Math.floor(rnd()*(G.H-2));
   if(G.grid[cz][cx]!== '#')spots.push([cx,cz,rnd()]);}
 const inst=new THREE.InstancedMesh(stainGeo,stainMat,spots.length);
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,0));
 spots.forEach(([cx,cz,r],i)=>{const[x,z]=cellCenter(cx,cz);
   m4.compose(new THREE.Vector3(x+(r-.5),.012,z+(r-.5)*.8),q,new THREE.Vector3(.7+r,0.7+r*.6,1));inst.setMatrixAt(i,m4);});
 inst.instanceMatrix.needsUpdate=true;world.add(inst);
 // IV stands in corridor
 for(const x of[4,G.W-5]){if(G.grid[6]&&G.grid[6][x]!== '#'){const[cx,cz]=cellCenter(x,6);
   const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,1.9,6),mat(0x9aa8ad));
   pole.position.set(cx+.55,.95,cz-.6);world.add(pole);
   box(world,0xcfe0d8,cx+.55,1.62,cz-.6,.2,.34,.07);
   }}
 if(idx===1){ // pharmacy shelves, bottles as one InstancedMesh
   const bottlePos=[];
   for(const x of[3,8,13]){const[cx,cz]=cellCenter(x,6);
     box(world,0x39504a,cx,1.05,cz-1.62,1.7,2.1,.34);
     for(let r=0;r<3;r++)for(let b=0;b<5;b++)bottlePos.push([cx-.64+b*.32,.55+r*.62,cz-1.4,(b+r)%4]);}
   const bottles=new THREE.InstancedMesh(new THREE.BoxGeometry(.15,.3,.15),
     new THREE.MeshLambertMaterial({color:0xffffff}),bottlePos.length);
   const cols=[0x7fb069,0xd9a441,0x9db8c4,0xc46a5a].map(c=>new THREE.Color(c));
   bottlePos.forEach(([x,y,z,ci],i)=>{m4.makeTranslation(x,y,z);bottles.setMatrixAt(i,m4);
     bottles.setColorAt(i,cols[ci]);});
   bottles.instanceMatrix.needsUpdate=true;if(bottles.instanceColor)bottles.instanceColor.needsUpdate=true;
   world.add(bottles);}
 if(idx===2){ // morgue drawer wall (instanced fronts + handles)
   const fronts=new THREE.InstancedMesh(new THREE.BoxGeometry(1.9,.7,.12),mat(0x5d6d74),12);
   const handles=new THREE.InstancedMesh(new THREE.BoxGeometry(.5,.07,.05),mat(0x39454c),12);
   let di=0;for(let r=0;r<3;r++)for(let c=0;c<4;c++){const x=6+c*2.05,y=.55+r*.78;
     m4.makeTranslation(x,y,1.06);fronts.setMatrixAt(di,m4);
     m4.makeTranslation(x,y,1.14);handles.setMatrixAt(di,m4);di++;}
   fronts.instanceMatrix.needsUpdate=true;handles.instanceMatrix.needsUpdate=true;
   world.add(fronts);world.add(handles);}
 if(idx===3){ // ceiling pipes + valve wheels
   for(const zoff of[-.5,.1]){const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,G.W*CELL-4,8),mat(0x6d4a3a));
     pipe.rotation.z=Math.PI/2;pipe.position.set(G.W*CELL/2,2.82,13+zoff);world.add(pipe);}
   for(const x of[8,16,24,32]){const w=new THREE.Mesh(new THREE.TorusGeometry(.24,.04,6,16),mat(0x8e2f24));
     w.position.set(x,2.55,12.9);world.add(w);}}
 if(idx===4){ // elevator lobby pillars + red carpet strip
   box(world,0x4a2030,G.W*CELL-6,.015,13,10,.03,2.2);
   for(const x of[G.W*CELL-10,G.W*CELL-4])for(const z of[10.6,15.4])
     box(world,0x3d3550,x,1.55,z,.55,3.1,.55);}
 if(idx===0){ // waiting chairs row (instanced)
   const seats=new THREE.InstancedMesh(new THREE.BoxGeometry(.95,.09,.9),mat(0x44586b),4);
   const backs=new THREE.InstancedMesh(new THREE.BoxGeometry(.95,.75,.09),mat(0x394a5c),4);
   const legs=new THREE.InstancedMesh(new THREE.BoxGeometry(.85,.48,.75),mat(0x2c3531),4);
   for(let i=0;i<4;i++){const x=12+i*1.15;
     m4.makeTranslation(x,.48,10.35);seats.setMatrixAt(i,m4);
     m4.makeTranslation(x,.85,10.02);backs.setMatrixAt(i,m4);
     m4.makeTranslation(x,.24,10.35);legs.setMatrixAt(i,m4);}
   for(const im of[seats,backs,legs]){im.instanceMatrix.needsUpdate=true;world.add(im);}}
}
function finaleDuration(){return settings.diff==='easy'?26:settings.diff==='hard'?46:38;}
function makeDoor(world,type,x,z,cx,cz){
 const vertical=isWallCell(cx,cz-1)&&isWallCell(cx,cz+1); // wall runs N-S, door slab along z
 const holder=new THREE.Group();holder.position.set(x,0,z);world.add(holder);
 const frameC=0x39454c;
 if(vertical){box(holder,frameC,-.95,1.25,0,.16,2.5,.24);box(holder,frameC,.95,1.25,0,.16,2.5,.24);box(holder,frameC,0,2.56,0,2.05,.18,.24);}
 else{box(holder,frameC,0,1.25,-.95,.24,2.5,.16);box(holder,frameC,0,1.25,.95,.24,2.5,.16);box(holder,frameC,0,2.56,0,.24,.18,2.05);}
 const hinge=new THREE.Group();hinge.position.set(vertical?0:-.88,0,vertical?-.88:0);holder.add(hinge);
 const slabColor=type==='D'?0x5f7268:type==='L'?0x7a2e26:0x44586b;
 const slab=vertical?box(hinge,slabColor,0,1.22,.88,.1,2.44,1.76):box(hinge,slabColor,.88,1.22,0,1.76,2.44,.1);
 box(hinge,0xd8c98a,vertical?.1:1.62,1.05,vertical?1.62:.1,.09,.09,.09); // handle
 box(hinge,0x222e33,vertical?.06:.88,1.78,vertical?.88:.06,vertical?.05:.7,.62,vertical?.7:.05); // window
 const door={type,x,z,cx,cz,open:false,angle:0,target:0,hinge,vertical,unlocked:type==='D'};
 G.doors.push(door);return door;}
function makeLocker(world,x,z){const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
 box(g,0x24382f,0,1.05,0,1.12,2.16,.66);box(g,0x223a30,0,1.05,.34,.92,1.92,.05);box(g,0x18261f,0,2.18,0,1.18,.08,.7);
 for(let i=0;i<4;i++)box(g,0x101a16,0,1.62-i*.16,.36,.62,.05,.02);
 box(g,0xd8c98a,.36,1.02,.38,.07,.22,.05);
 G.colliders.push({x1:x-.55,z1:z-.34,x2:x+.55,z2:z+.34});}
function makeItem(world,ch,x,z,id,noteIdx){
 const def=ITEM_DEF[ch];const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
 const taken=G.taken.has(id);
 if(ch==='E'){box(g,0x2c3a40,0,1.35,-.75,1.9,2.7,.28);box(g,0x3d4c54,-.46,1.3,-.58,.86,2.5,.1);box(g,0x46565f,.46,1.3,-.58,.86,2.5,.1);box(g,0x222e33,0,1.3,-.52,.05,2.5,.04);
  box(g,0,0,2.82,-.58,.5,.16,.06,0,{material:mat(0x39d98a,{emissive:0x1d9c5f})});
  G.colliders.push({x1:x-1,z1:z-1,x2:x+1,z2:z-.45});}
 else if(ch==='a'){box(g,0x39454c,0,1.25,-.72,1.25,1.7,.3);box(g,0x1c262b,0,1.45,-.55,.95,.8,.06);
  for(let i=0;i<3;i++)box(g,0,(-.3+i*.3),1.5,-.5,.15,.26,.05,0,{material:mat(0x8a6a20,{emissive:0x4a3400})});
  for(let i=0;i<4;i++)box(g,i%2?0xb02a20:0x2e7d6b,-.36+i*.24,1.02,-.53,.13,.2,.05);
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),
   new THREE.MeshBasicMaterial({color:(G.progress.panel||0)>=1?0x39d98a:0xd93a2b}));
  lamp.position.set(.45,1.95,-.52);g.add(lamp);g.userData.lamp=lamp;
  box(g,0xd8c98a,-.5,1.25,-.53,.06,.3,.05);
  G.colliders.push({x1:x-.65,z1:z-1,x2:x+.65,z2:z-.5});}
 else if(ch==='g'){box(g,0x4a4238,0,.75,0,1.7,1.5,1.05);box(g,0x332c24,0,1.62,0,1.3,.24,.8);
  box(g,0,0,.85,.55,.7,.5,.05,0,{material:mat(0x7a4a20,{emissive:0x2a1401})});
  for(let i=0;i<5;i++)box(g,0x241e16,-.62,.35+i*.22,.54,.42,.09,.04);
  const dial=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.05,16),mat(0xd8d2c2));
  dial.rotation.x=Math.PI/2;dial.position.set(.48,1.18,.55);g.add(dial);
  box(g,0xb02a20,.48,1.24,.59,.03,.13,.02);
  const exh=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,1.5,8),mat(0x5d4a3a));
  exh.position.set(-.6,2.2,-.2);g.add(exh);
  G.colliders.push({x1:x-.9,z1:z-.6,x2:x+.9,z2:z+.6});}
 else if(ch==='v'){const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,2.4,10),mat(0x6d4a3a));
  pipe.position.set(0,1.2,-.6);g.add(pipe);const wheel=new THREE.Mesh(new THREE.TorusGeometry(.34,.055,8,20),mat(0xb02a20));
  wheel.position.set(0,1.35,-.32);g.add(wheel);g.userData.wheel=wheel;
  G.colliders.push({x1:x-.4,z1:z-1,x2:x+.4,z2:z-.35});}
 else{ // pickup on a small stand, shape per item type
  box(g,0x39454c,0,.26,0,.58,.52,.58);
  const core=new THREE.Group();core.position.y=.88;g.add(core);g.userData.core=core;
  const cm=mat(def.color,{emissive:def.color,emissiveIntensity:.28});
  if(ch==='f'){const c=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.34,10),cm);c.rotation.z=Math.PI/2;core.add(c);
   box(core,0xd8d8d8,-.2,0,0,.07,.16,.16);box(core,0xd8d8d8,.2,0,0,.07,.16,.16);}
  else if(ch==='k'){box(core,0,0,0,0,.42,.27,.03,0,{material:cm});box(core,0x2b2b2b,0,.07,.025,.42,.07,.01);}
  else if(ch==='b'){const c=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.3,10),cm);core.add(c);
   box(core,0xd8d8d8,0,.18,0,.08,.06,.08);}
  else if(ch==='j'){box(core,0,0,-.02,0,.34,.42,.2,0,{material:cm});
   box(core,0x8a4a1e,0,.26,0,.26,.07,.1);box(core,0x2b2b2b,.13,.2,.06,.09,.09,.09);}
  else{box(core,0,0,0,0,.34,.44,.035,0,{material:mat(0xe6dfca,{emissive:0x55503e,emissiveIntensity:.35})});
   for(let i=0;i<4;i++)box(core,0x8a8474,0,.13-i*.09,.025,.26,.025,.01);}
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.3,.025,6,24),mat(def.color,{emissive:def.color,emissiveIntensity:.28}));
  ring.rotation.x=Math.PI/2;ring.position.y=.56;g.add(ring);}
 const it={ch,id,x,z,group:g,def,noteIdx,taken,done:false};
 if(ch==='n'||ch==='c'){const stage=STAGES[G.stage];
  const src=ch==='c'?(stage.codeNotes||stage.notes):stage.notes;
  const raw=src[Math.min(noteIdx,src.length-1)]||['ملف','…'];
  const parts=G.codeParts||['٤','٩','٩٨'];
  it.noteTitle=raw[0];it.noteBody=raw[1].replace('{a}',arNum(parts[0])).replace('{b}',arNum(parts[1])).replace('{c}',arNum(parts[2]));}
 if(taken&&!['a','g','v','E'].includes(ch))g.visible=false;
 return it;}

// ---------- monster ----------
function makeMonster(world,spawn,stage){
 const g=new THREE.Group();g.position.set(spawn[0],0,spawn[1]);world.add(g);
 const skin=0x6e7568,cloth=0x232b27;
 const torso=box(g,cloth,0,1.42,0,.52,.95,.3);torso.rotation.x=.14;
 const head=new THREE.Group();head.position.set(0,2.05,.08);g.add(head);
 box(g,cloth,0,1.86,0,.62,.16,.32);
 const skull=new THREE.Mesh(new THREE.SphereGeometry(.24,14,12),mat(skin));skull.scale.set(.78,1.38,.9);head.add(skull);
 box(head,0x050505,-.09,.04,.21,.09,.14,.04);box(head,0x050505,.09,.04,.21,.09,.14,.04);
 const eyeMat=new THREE.MeshBasicMaterial({color:0xff3b2a});
 for(const ex of[-.09,.09]){const e=new THREE.Mesh(new THREE.SphereGeometry(.022,8,6),eyeMat);
  e.position.set(ex,.05,.24);head.add(e);}box(g,0x1e2622,0,1.1,.17,.54,.1,.03);
 box(head,0x140606,0,-.17,.19,.11,.2,.04);head.rotation.z=.16;
 const mkLimb=(x,y,len,r,color)=>{const pivot=new THREE.Group();pivot.position.set(x,y,0);g.add(pivot);
  const limb=new THREE.Mesh(new THREE.CylinderGeometry(r,r*.75,len,8),mat(color));limb.position.y=-len/2;pivot.add(limb);return pivot;};
 const armL=mkLimb(-.34,1.82,1.28,.07,0x5c645a),armR=mkLimb(.34,1.82,1.34,.07,0x5c645a);
 for(const arm of[armL,armR])box(arm,0x5c645a,0,-1.4,.02,.13,.32,.04);const gown=new THREE.Mesh(new THREE.CylinderGeometry(.3,.46,.85,10),mat(0x333d38));gown.position.y=.72;g.add(gown);box(g,skin,0,1.98,.04,.16,.22,.16);
 const legL=mkLimb(-.15,.98,.98,.095,cloth),legR=mkLimb(.15,.98,.98,.095,cloth);
 const blob=new THREE.Mesh(new THREE.CircleGeometry(.55,14),
  new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.5,depthWrite:false}));
 blob.rotation.x=-Math.PI/2;blob.position.y=.02;g.add(blob);
 const diffMul=settings.diff==='easy'?.82:settings.diff==='hard'?1.18:1;
 return {group:g,head,armL,armR,legL,legR,x:spawn[0],z:spawn[1],yaw:0,state:stage.monster==='dormant'?'dormant':'patrol',
  speed:stage.monsterSpeed*diffMul,path:[],repath:0,anim:0,seenHide:false,lastKnown:null,lostTimer:0,freeze:0,spawn};}
function bfsPath(sx,sz,tx,tz){
 const key=(x,z)=>z*1000+x,prev=new Map(),q=[[sx,sz]];prev.set(key(sx,sz),null);
 const pass=(x,z)=>{if(isWallCell(x,z))return false;const d=G.doors.find(d=>d.cx===x&&d.cz===z);return !d||d.open||d.unlocked;};
 while(q.length){const[x,z]=q.shift();if(x===tx&&z===tz){const path=[];let cur=[x,z];
   while(cur){path.unshift(cur);cur=prev.get(key(cur[0],cur[1]));}return path;}
  for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz;
   if(!prev.has(key(nx,nz))&&pass(nx,nz)){prev.set(key(nx,nz),[x,z]);q.push([nx,nz]);}}}
 return[];}
function los(x1,z1,x2,z2){const steps=Math.ceil(Math.hypot(x2-x1,z2-z1)/.25);
 for(let i=1;i<steps;i++){const t=i/steps;if(solidAt(lerp(x1,x2,t),lerp(z1,z2,t)))return false;}return true;}
function updateMonster(dt){
 const m=G.monster,p=G.player;if(!m)return;
 const d=Math.hypot(p.x-m.x,p.z-m.z);
 const seeRange=(p.flash&&p.battery>0)?12:8.5;
 const canSee=!p.hidden&&d<seeRange&&los(m.x,m.z,p.x,p.z);
 const hearRange=(settings.diff==='hard'?13:11);
 const hears=G.moving&&!p.hidden&&((p.running&&d<hearRange)||(!p.silent&&d<3.5));
 // flashlight freeze
 let frozen=false;
 if(m.enrageT>0)m.enrageT-=dt; if(m.freezeImmune>0)m.freezeImmune-=dt;
 if(canSee&&p.flash&&p.battery>0&&d<8.5&&!(m.freezeImmune>0)){const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
  const dot=((m.x-p.x)*fx+(m.z-p.z)*fz)/(d||1);if(dot>.82){frozen=true;m.freeze+=dt;
   save.stats.freezeTime+=dt;if(save.stats.freezeTime>=10)unlockAch('freezer');
   if(m.freeze>.25&&!G.scareFlags.froze){G.scareFlags.froze=1;say('تجمد! المصباح يوقفه… لكن ليس للأبد.');}
   if(m.freeze>=4){frozen=false;m.freeze=0;m.freezeImmune=2;m.enrageT=3;
    sfxSting();say('كسر التجميد! اهرب الآن!');}}}
 if(!frozen&&m.freezeImmune<=0)m.freeze=Math.max(0,m.freeze-dt*1.5);
 if(m.state==='dormant'){if(G.objIndex>=1||d<5)m.state='patrol';}
 else if((canSee||hears)&&!(G.graceT>0)){if(m.state!=='chase'){m.state='chase';m.chaseT=0;onChaseStart();}
  m.lastKnown=[p.x,p.z];m.lostTimer=0;}
 else if(m.state==='chase'){m.lostTimer+=dt;
  if(p.hidden&&!m.seenHide&&m.lostTimer>2.5){m.state='patrol';m.lastKnown=null;
   save.stats.hides++;save.stats.chases++;persist();unlockAch('hider');
   if(save.stats.hides>=5)unlockAch('hider');say('ذهب… قلبي سيخرج من صدري.');}
  else if(m.lostTimer>6){m.state='patrol';m.lastKnown=null;save.stats.chases++;persist();}}
 if(m.state==='chase')m.chaseT=(m.chaseT||0)+dt;
 if(!p.hidden)m.seenHide=false;
 let target=null,speed=m.speed;
 if(m.state==='chase')target=p.hidden&&m.seenHide?[p.x,p.z]:(canSee?[p.x,p.z]:m.lastKnown),speed=m.speed*(G.finale?1.2:1.12)*(m.enrageT>0?1.25:1);
 else if(m.state==='patrol'){speed=m.speed*.55;
  if(!m.patrolTarget||Math.hypot(m.patrolTarget[0]-m.x,m.patrolTarget[1]-m.z)<.8){
   m.patrolTarget=null;const[mcx,mcz]=toCell(m.x,m.z);
   for(let tries=0;tries<24;tries++){const cx=1+Math.floor(Math.random()*(G.W-2)),cz=1+Math.floor(Math.random()*(G.H-2));
    if(G.grid[cz][cx]!== '#'&&bfsPath(mcx,mcz,cx,cz).length){m.patrolTarget=cellCenter(cx,cz);break;}}}
  target=m.patrolTarget;}
 if(m.state==='patrol'){m.stuckT=(m.stuckT||0)+dt;
  if(m.stuckT>4){m.stuckT=0;m.patrolTarget=null;m.path=[];}}
 if(target&&!frozen&&m.state!=='dormant'){
  m.repath-=dt;
  if(m.repath<=0){m.repath=.45;const[mcx,mcz]=toCell(m.x,m.z),[tcx,tcz]=toCell(target[0],target[1]);
   m.path=bfsPath(mcx,mcz,tcx,tcz).slice(1).map(([x,z])=>cellCenter(x,z));
   if(canSee)m.path=[[p.x,p.z]];if(!m.path.length&&m.state==='patrol')m.patrolTarget=null;}
  const wp=m.path[0];
  if(wp){const dx=wp[0]-m.x,dz=wp[1]-m.z,wd=Math.hypot(dx,dz);
   if(wd<.28)m.path.shift();else{const vx=dx/wd*speed*dt,vz=dz/wd*speed*dt;
    const ox=m.x,oz=m.z;collideMove(m,m.x+vx,m.z+vz,.36);
    m.yaw=Math.atan2(m.x-ox,m.z-oz);
    if(Math.abs(m.x-ox)+Math.abs(m.z-oz)<speed*dt*.25){ // stuck: open door ahead / nudge
     const door=G.doors.find(dd=>Math.hypot(dd.x-m.x,dd.z-m.z)<1.5&&dd.unlocked);
     if(door&&!door.open){door.open=true;door.target=1.85;sfxDoor();}
     m.path.shift();}}
   m.anim+=dt*speed*2.6;}}
 const sw=frozen?0:Math.sin(m.anim)*.62;
 m.armL.rotation.x=sw;m.armR.rotation.x=-sw;m.legL.rotation.x=-sw*.85;m.legR.rotation.x=sw*.85;
 m.head.rotation.z=.16+Math.sin(performance.now()*.0013)*.07;
 m.group.position.set(m.x,frozen?0:Math.abs(Math.sin(m.anim))*.05,m.z);
 m.group.rotation.y=m.yaw;
 monsterLight.position.set(m.x,1.9,m.z);
 monsterLight.intensity=m.state==='chase'?4.5:0;
 // heartbeat + damage vignette by proximity
 AudioSys.heartRate=m.state==='chase'?clamp(150-d*9,72,150):clamp(86-d*3,52,86);
 $('damage').style.opacity=m.state==='chase'?clamp(.75-d*.055,0,.75):clamp(.3-d*.03,0,.3);
 if(d<.95&&!p.hidden&&!frozen)catchPlayer();
 else if(d<1.15&&p.hidden&&m.seenHide)catchPlayer();
}
function onChaseStart(){sfxSting();say('إنه هنا! اركض أو اختبئ!');maybeScare('chase');}

// ---------- audio (original WebAudio) ----------
const AudioSys={ctx:null,master:null,heartRate:60,heartT:0,chaseT:0,started:false,
 init(){if(this.ctx)return;try{this.ctx=new(window.AudioContext||window.webkitAudioContext)();
  this.master=this.ctx.createGain();this.master.gain.value=settings.volume/100*.9;this.master.connect(this.ctx.destination);
  this.ambient();this.started=true;}catch(e){}},
 resume(){if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume();},
 setVolume(){if(this.master)this.master.gain.value=settings.volume/100*.9;},
 tone(freq,dur,type='sine',vol=.2,slideTo=null,delay=0){if(!this.ctx)return;const t=this.ctx.currentTime+delay;
  const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo),t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(this.master);o.start(t);o.stop(t+dur+.05);},
 noise(dur,vol=.2,filterFreq=800,delay=0,type='bandpass'){if(!this.ctx)return;const t=this.ctx.currentTime+delay;
  const len=Math.max(1,this.ctx.sampleRate*dur),buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
  const src=this.ctx.createBufferSource();src.buffer=buf;const f=this.ctx.createBiquadFilter();f.type=type;f.frequency.value=filterFreq;
  const g=this.ctx.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  src.connect(f);f.connect(g);g.connect(this.master);src.start(t);},
 ambient(){const c=this.ctx;const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=52;this.ambOsc=o;
  g.gain.value=.045;o.connect(g);g.connect(this.master);o.start();
  const o2=c.createOscillator(),g2=c.createGain();o2.type='triangle';o2.frequency.value=104.5;this.ambOsc2=o2;g2.gain.value=.014;
  o2.connect(g2);g2.connect(this.master);o2.start();
  const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=.07;lg.gain.value=.02;
  lfo.connect(lg);lg.connect(g.gain);lfo.start();},
 tick(dt,chasing){if(!this.ctx||G.mode!=='playing')return;this.heartT-=dt;
  if(this.heartT<=0){this.heartT=60/this.heartRate;this.tone(58,.16,'sine',.5,40);this.tone(52,.13,'sine',.34,38,.17);}
  if(chasing){this.chaseT-=dt;if(this.chaseT<=0){this.chaseT=.42;
   this.tone(196,.3,'sawtooth',.055,185);this.tone(233,.3,'sawtooth',.045,220,.02);this.noise(.12,.05,2400);}}},
 step(run){this.noise(.09,run?.16:.09,run?500:380);},
};
function sfxDoor(){AudioSys.tone(140,.5,'sawtooth',.05,72);AudioSys.noise(.35,.06,900);}
function sfxPickup(){AudioSys.tone(660,.16,'sine',.18);AudioSys.tone(990,.22,'sine',.16,null,.1);}
function sfxSting(){AudioSys.tone(880,.7,'sawtooth',.12,220);AudioSys.tone(932,.7,'sawtooth',.1,233,.03);AudioSys.noise(.5,.14,3200);}
function sfxScream(){AudioSys.tone(1400,1,'sawtooth',.28,300);AudioSys.noise(1,.3,1800);AudioSys.tone(700,.9,'square',.14,180,.05);}
function sfxWhisper(){AudioSys.noise(1.4,.16,1600);AudioSys.noise(1,.1,2300,.35);}
function sfxGenerator(){AudioSys.tone(50,2.4,'sawtooth',.22,50);AudioSys.tone(100,2.4,'square',.1,100,.1);AudioSys.noise(.4,.2,500);}
function sfxLocked(){AudioSys.tone(180,.14,'square',.14);AudioSys.tone(150,.18,'square',.14,null,.16);}
function sfxUnlock(){AudioSys.tone(520,.14,'sine',.18);AudioSys.tone(780,.24,'sine',.18,null,.13);}
function sfxUi(){AudioSys.tone(440,.08,'sine',.08);}
function sfxAlarm(){for(let i=0;i<6;i++){AudioSys.tone(880,.32,'square',.09,null,i*.5);
 AudioSys.tone(660,.32,'square',.09,null,i*.5+.25);}}
function sfxKnock(){for(let i=0;i<3;i++)AudioSys.tone(95,.18,'sine',.4,55,i*.42);}
function sfxDing(){AudioSys.tone(1046,.9,'sine',.16);AudioSys.tone(1568,1.1,'sine',.1,null,.12);}
function sfxMonitor(){AudioSys.tone(1250,.14,'sine',.09);AudioSys.tone(1250,.14,'sine',.09,null,.28);}
function sfxHiss(){AudioSys.noise(1.6,.13,5200,0,'highpass');}

// ---------- Arabic voice + subtitles ----------
let subTimer=null,arabicVoice=null;
function pickVoice(){try{const vs=speechSynthesis.getVoices();
 arabicVoice=vs.find(v=>v.lang&&v.lang.toLowerCase().startsWith('ar'))||null;}catch(e){}}
if('speechSynthesis' in window){pickVoice();speechSynthesis.onvoiceschanged=pickVoice;}
function say(text,ms=3400){const el=$('subtitle');el.textContent='🗣 '+text;el.classList.remove('hidden');
 clearTimeout(subTimer);subTimer=setTimeout(()=>el.classList.add('hidden'),ms);
 if(settings.voice&&'speechSynthesis' in window){try{speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);u.lang='ar-SA';if(arabicVoice)u.voice=arabicVoice;
  u.rate=.96;u.pitch=.85;speechSynthesis.speak(u);}catch(e){}}}
function toast(text,ms=3000){const el=$('toast');el.textContent=text;el.classList.remove('hidden');
 clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.add('hidden'),ms);}

// ---------- objectives / interaction ----------
function currentObjective(){return STAGES[G.stage].objectives[G.objIndex]||null;}
function objProgress(o){return Math.min(G.progress[o.key]||0,o.need);}
function updateObjective(){const o=currentObjective(),stage=STAGES[G.stage];
 $('objStage').textContent=`المرحلة ${arNum(G.stage+1)} — ${stage.name}`;
 if(o){let txt=o.text+(o.need>1?` (${arNum(objProgress(o))}/${arNum(o.need)})`:'');
  if(G.stage===4&&o.key==='exit'&&G.finale&&!G.elevatorReady)
   txt=`اصمد حتى يصل المصعد — ${arNum(Math.ceil(G.finaleT))} ثانية`;
  if(G.stage===4&&o.key==='exit'&&G.elevatorReady)txt='وصل المصعد! ادخله الآن!';
  $('objText').textContent=txt;
  $('objFill').style.width=(G.objIndex/stage.objectives.length*100)+'%';}
 else{$('objText').textContent='اهرب!';$('objFill').style.width='100%';}
 updateHUD();}
function advanceObjectives(){let o;let advanced=false;
 while((o=currentObjective())&&o.key!=='exit'&&(G.progress[o.key]||0)>=o.need){G.objIndex++;advanced=true;}
 if(advanced){const n=currentObjective();toast('✅ هدف جديد: '+(n?n.text:'اهرب'));sfxUnlock();snapshotCheckpoint(true);}
 updateObjective();}
function addProgress(key,n=1){G.progress[key]=(G.progress[key]||0)+n;advanceObjectives();}
function snapshotCheckpoint(notify){if(G.suppressCheckpoint)return;G.checkpointData={stage:G.stage,progress:{...G.progress},objIndex:G.objIndex,
 inventory:[...G.inventory],taken:[...G.taken],notesRead:[...G.notesRead],battery:G.player.battery,
 px:G.player.x,pz:G.player.z,yaw:G.player.yaw,code:CODE,scareFlags:{...G.scareFlags},
 doors:G.doors.map(d=>[d.cx,d.cz,d.unlocked?1:0,d.open?1:0])};
 save.checkpoint=G.checkpointData;persist();if(notify)toast('💾 نقطة تفتيش محفوظة',1800);}
function nearestInteract(){const p=G.player;let best=null,bs=2.35;
 const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
 const consider=(cand,x,z)=>{const d=Math.hypot(x-p.x,z-p.z);if(d>2.35)return;
  if(cand.kind==='item'&&d>1.45&&!los(p.x,p.z,x,z))return; // no picking items through walls
  const dot=d>.01?((x-p.x)*fx+(z-p.z)*fz)/d:1;const score=d-dot*.85; // prefer what player faces
  if(score<bs){bs=score;best={...cand,d};}};
 for(const it of G.items){if(it.taken&&!['a','g','v','E'].includes(it.ch))continue;consider({kind:'item',it},it.x,it.z);}
 for(const door of G.doors)consider({kind:'door',door},door.x,door.z);
 for(const l of G.lockers)consider({kind:'locker',locker:l},l.x,l.z);
 return best;}
function promptText(n){if(!n)return'';
 if(n.kind==='door')return n.door.open?'✋ أغلق الباب':n.door.type==='L'?'🔒 باب مقفل — يحتاج بطاقة':n.door.type==='X'?'🔢 قفل برمز':'✋ افتح الباب';
 if(n.kind==='locker')return G.player.hidden?'🗄 اخرج من الخزانة':'🗄 اختبئ في الخزانة';
 const it=n.it;return `${it.def.icon} ${it.def.label}`;}
function interact(){if(G.mode!=='playing'||G.paused||G.noteOpen)return;
 if(G.player.hidden){toggleHide();return;}
 const n=nearestInteract();if(!n)return;AudioSys.init();AudioSys.resume();
 if(n.kind==='locker'){toggleHide(n.locker);return;}
 if(n.kind==='door'){const d=n.door;
  if(d.open){if(Math.hypot(G.player.x-d.x,G.player.z-d.z)<0.85){
     toast('🚪 ابتعد عن الباب أولاً');return;}
    d.open=false;d.target=0;sfxDoor();return;}
  if(d.type==='L'&&!d.unlocked){if(G.inventory.includes('keycard')){d.unlocked=true;d.open=true;d.target=1.85;
    sfxUnlock();toast('🪪 فتحت الباب بالبطاقة');say('فتح… كنت أعرف أن البطاقة مهمة.');}
   else{sfxLocked();toast('🔒 مقفل. أحتاج بطاقة المفتاح الحمراء.');say('مقفل. أحتاج البطاقة الحمراء.');}return;}
  if(d.type==='X'&&!d.unlocked){openKeypad(d);return;}
  d.open=true;d.target=1.85;sfxDoor();maybeDoorScare(d);return;}
 const it=n.it,stage=STAGES[G.stage];
 if(['f','k','j'].includes(it.ch)){it.taken=true;G.taken.add(it.id);it.group.visible=false;
  G.inventory.push(it.def.key);sfxPickup();snapshotCheckpoint(false);toast(`${it.def.icon} أخذت: ${it.def.label}`);say(it.def.say);addProgress(it.def.key);
  if(it.ch==='f'&&G.stage===0&&(G.progress.fuse||0)>=2&&!G.scareFlags.doorSlam){G.scareFlags.doorSlam=1;
   setTimeout(()=>{if(G.mode!=='playing')return;const open=G.doors.filter(d=>d.open);
    if(open.length){const d=open[0];d.open=false;d.target=0;}sfxDoor();flashFlicker();sfxWhisper();
    say('أنا ما سكّرت الباب… مين سكّره؟');wakeMonsterPatrol();},900);}
  if(it.ch==='k'&&G.stage===1&&!G.scareFlags.alarm){G.scareFlags.alarm=1;sfxAlarm();
   say('إنذار! أكيد سمعه… اختبئ أو اهرب، بسرعة!');
   if(G.monster){G.monster.state='chase';G.monster.lastKnown=[it.x,it.z];G.monster.lostTimer=0;}}}
 else if(it.ch==='b'){it.taken=true;G.taken.add(it.id);it.group.visible=false;
  G.player.battery=clamp(G.player.battery+45,0,100);sfxPickup();toast('🔋 بطارية +٤٥٪');say(it.def.say);updateHUD();}
 else if(it.ch==='n'||it.ch==='c'){
  if(!G.notesRead.includes(it.id)){G.notesRead.push(it.id);save.stats.files++;persist();
   if(save.stats.files>=10)unlockAch('reader');
   if(it.ch==='c'){addProgress('codefile');
    if(G.stage===2&&(G.progress.codefile||0)===2&&!G.scareFlags.knock){G.scareFlags.knock=1;
     setTimeout(()=>{sfxKnock();flashFlicker();say('طرق من داخل الدرج… لن أفتحه. لن أفتحه.');},700);}}}
  openNote(it.noteTitle||'ملف',it.noteBody||'…');say(it.def.say);}
 else if(it.ch==='a'){const fuses=G.inventory.filter(i=>i==='fuse').length;
  const need=stage.objectives.find(o=>o.key==='fuse')?.need||1;
  if((G.progress.panel||0)>=1){toast('⚡ اللوحة تعمل');return;}
  if(fuses>=need){G.inventory=G.inventory.filter(i=>i!=='fuse');sfxGenerator();addProgress('panel');
   toast('⚡ اشتغلت الكهرباء!');say(G.stage===4?'المصعد حي! اركض إليه الآن!':'اشتغلت الكهرباء… لكن الصوت سيجلبه.');
   const lamp=it.group.userData.lamp;if(lamp)lamp.material.color.set(0x39d98a);
   if(G.stage===4)startFinale();else wakeMonster();}
  else{sfxLocked();toast(`⚡ تحتاج ${arNum(need)} فيوز (معك ${arNum(fuses)})`);say('اللوحة تحتاج فيوزات أولاً.');}}
 else if(it.ch==='g'){const fuel=G.inventory.filter(i=>i==='fuel').length;
  if((G.progress.generator||0)>=1){toast('🏭 المولّد يعمل');return;}
  if(fuel>=2){G.inventory=G.inventory.filter(i=>i!=='fuel');sfxGenerator();addProgress('generator');
   toast('🏭 اشتغل المولّد! افتح صمام الضغط');say('اشتغل! والآن الصمام… وهو قادم على الصوت.');wakeMonster();}
  else{sfxLocked();toast(`⛽ المولّد يحتاج علبتي وقود (معك ${arNum(fuel)})`);}}
 else if(it.ch==='v'){if((G.progress.generator||0)<1){sfxLocked();toast('🔴 الصمام لا يتحرك قبل تشغيل المولّد');return;}
  if((G.progress.valve||0)>=3){toast('🔴 الصمام مفتوح');return;}
  if(it.group.userData.wheel)it.group.userData.wheel.rotation.z+=2.1;
  AudioSys.noise(.9,.2,650);AudioSys.tone(90,.7,'sawtooth',.1,55);
  addProgress('valve');const turns=G.progress.valve||0;
  if(turns<3){toast(`🔴 لفة ${arNum(turns)} من ٣ — أكمل أو اختبئ!`);
   say(turns===1?'لفة… الصرير سيجلبه.':'بدأ يتحرك! لفة أخيرة!');
   if(G.monster){G.monster.state='chase';G.monster.lastKnown=[G.player.x,G.player.z];G.monster.lostTimer=0;}}
  else{toast('🔴 فُتح صمام الضغط!');say('تم! إلى باب الخروج قبل أن يصل.');}}
 else if(it.ch==='E'){const o=currentObjective();
  if(o&&o.key==='exit'&&G.stage===4&&!G.elevatorReady){
   sfxLocked();toast(`🛗 المصعد في الطريق… باقي ${arNum(Math.ceil(G.finaleT))} ثانية. اختبئ!`);
   say('لم يصل بعد… اصمد.');}
  else if(o&&o.key==='exit')completeStage();
  else{sfxLocked();toast('🛗 لا يعمل بعد — أكمل الهدف الحالي أولاً');say('ليس بعد. أكمل ما جئت لأجله.');}}
 updateHUD();}
function wakeMonsterPatrol(){if(G.monster&&G.monster.state==='dormant')G.monster.state='patrol';}
function wakeMonster(){if(G.monster&&G.monster.state==='dormant')G.monster.state='patrol';
 if(G.monster){G.monster.state='chase';G.monster.lastKnown=[G.player.x,G.player.z];}}
function startFinale(){G.finale=true;G.finaleT=finaleDuration();G.elevatorReady=false;
 const m=G.monster,p=G.player;
 if(m){let placed=false;
  for(const[dist,ang]of[[7,0],[6,.7],[6,-.7],[5,1.4],[5,-1.4],[8,Math.PI]]){
   const sx=p.x+Math.sin(p.yaw+ang)*dist,sz=p.z+Math.cos(p.yaw+ang)*dist;
   const[scx,scz]=toCell(sx,sz),[pcx,pcz]=toCell(p.x,p.z);
   if(!isWallCell(scx,scz)&&bfsPath(scx,scz,pcx,pcz).length){m.x=sx;m.z=sz;placed=true;break;}}
  if(!placed){m.x=m.spawn[0];m.z=m.spawn[1];}
  m.state='chase';m.lastKnown=[p.x,p.z];m.path=[];m.seenHide=false;}
 sfxSting();maybeScare('finale');updateObjective();
 say(`المصعد قادم… أحتاج أن أصمد ${arNum(G.finaleT)} ثانية. اختبئ ولا تتوقف.`);}
function toggleHide(locker){const p=G.player;
 if(p.hidden){p.hidden=false;$('lockerView').classList.add('hidden');say('أخرج… بحذر.');return;}
 const near=locker||G.lockers.find(l=>Math.hypot(l.x-p.x,l.z-p.z)<2.4);
 if(!near){toast('🗄 لا توجد خزانة قريبة');return;}
 if(G.monster&&G.monster.state!=='dormant'&&Math.hypot(G.monster.x-p.x,G.monster.z-p.z)<11
   &&los(G.monster.x,G.monster.z,p.x,p.z))G.monster.seenHide=true;
 p.hidden=true;p.x=near.x;p.z=near.z+1.05;$('lockerView').classList.remove('hidden');
 AudioSys.noise(.4,.1,600);say('اصمت… لا تتنفس بصوت عالٍ.');
 if(!G.scareFlags.lockerScare&&settings.scare!=='off'){G.scareFlags.lockerScare=1;
  setTimeout(()=>{if(G.player.hidden){sfxWhisper();
   $('damage').style.opacity=.45;setTimeout(()=>$('damage').style.opacity=0,700);
   say('شيء يتنفس خارج الخزانة…');}},1600);}}
function openNote(title,body){G.noteOpen=true;$('noteTitle').textContent=title;$('noteBody').textContent=body;
 $('note').classList.remove('hidden');sfxUi();}
let keypadDoor=null,keyEntry='';
function openKeypad(door){keypadDoor=door;keyEntry='';G.noteOpen=true;renderKeypad();$('keypad').classList.remove('hidden');}
function renderKeypad(){$('keyDisplay').textContent=(keyEntry+'____').slice(0,4);}
function buildKeypad(){const grid=$('keyGrid');grid.innerHTML='';
 for(const k of['1','2','3','4','5','6','7','8','9','C','0','⌫']){const b=document.createElement('button');b.textContent=k;
  b.onclick=()=>{AudioSys.init();sfxUi();if(k==='C')keyEntry='';else if(k==='⌫')keyEntry=keyEntry.slice(0,-1);
   else if(keyEntry.length<4)keyEntry+=k;renderKeypad();
   if(keyEntry.length===4){if(keyEntry===CODE){keypadDoor.unlocked=true;keypadDoor.open=true;keypadDoor.target=1.85;
      $('keypad').classList.add('hidden');G.noteOpen=false;sfxUnlock();addProgress('codelock');
      toast('🔓 فُتح قفل المشرحة');say('٤-٩-٩-٨… فتح. لا أريد أن أدخل، لكن يجب.');maybeScare('morgue');}
     else{sfxLocked();toast('❌ رمز خاطئ — راجع ملفات المرضى');keyEntry='';renderKeypad();}}};
  grid.appendChild(b);}}
function ambientEvent(dt){if(G.mode!=='playing'||G.paused||G.noteOpen)return;
 if(G.shadowT>0){G.shadowT-=dt;if(G.shadowT<=0&&G.shadow)G.shadow.visible=false;}
 G.eventT-=dt;if(G.eventT>0)return;G.eventT=38+Math.random()*26;
 if(G.monster&&G.monster.state==='chase')return;
 if(settings.scare==='off')return;
 const kind=G.stage;
 if(kind===0){sfxWhisper();flashFlicker();say('سمعت همساً… أو أنني أتخيل.');}
 else if(kind===1){sfxMonitor();setTimeout(()=>sfxMonitor(),900);}
 else if(kind===2){sfxKnock();}
 else if(kind===3){sfxHiss();flashFlicker();}
 else{sfxDing();}
 if(settings.scare==='full'&&G.shadow&&Math.random()<.55){const p=G.player;
  const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
  const sx=p.x+fx*8.5,sz=p.z+fz*8.5;
  if(!solidAt(sx,sz)&&los(p.x,p.z,sx,sz)){G.shadow.position.set(sx,0,sz);
   G.shadow.rotation.y=Math.atan2(p.x-sx,p.z-sz);G.shadow.visible=true;G.shadowT=.85;
   save.stats.scares++;persist();}}}
 // jumpscares (planned, setting-aware)
function maybeScare(kind){if(settings.scare==='off')return;if(G.scareFlags['scare_'+kind])return;
 const now=performance.now();if(G.lastScare&&now-G.lastScare<45000&&kind!=='finale')return;G.lastScare=now;
 G.scareFlags['scare_'+kind]=1;save.stats.scares++;persist();
 const reduced=settings.scare==='reduced';
 if(kind==='door'||kind==='morgue'){sfxWhisper();flashFlicker();
  if(!reduced)setTimeout(()=>{if(G.mode==='playing')showScareFace(650);},420);}
 else if(kind==='chase'||kind==='finale'){sfxWhisper();flashFlicker();}}
function maybeDoorScare(door){if(G.stage===0&&!G.scareFlags.doorScare){G.scareFlags.doorScare=1;
 setTimeout(()=>maybeScare('door'),350);say('من هناك؟! …لا أحد. أو هكذا أتمنى.');}}
let flickerT=0;function flashFlicker(){flickerT=1.1;}
let scareFaceTimer=null;
function showScareFace(ms){$('scareFace').classList.remove('hidden');sfxScream();
 clearTimeout(scareFaceTimer);
 scareFaceTimer=setTimeout(()=>$('scareFace').classList.add('hidden'),ms);}
function catchPlayer(){if(G.mode!=='playing')return;G.mode='caught';save.stats.deaths++;G.stageDeaths++;persist();
 if(settings.scare!=='off')showScareFace(settings.scare==='reduced'?500:950);else sfxSting();
 $('damage').style.opacity=1;$('lockerView').classList.add('hidden');G.player.hidden=false;
 setTimeout(()=>{if(G.mode!=='caught')return;$('damage').style.opacity=0;$('hud').classList.add('hidden');$('touch').classList.add('hidden');
  $('caughtText').textContent=`المرحلة ${arNum(G.stage+1)} — ${STAGES[G.stage].name}. ستعود لآخر نقطة تفتيش دون خسارة أغراضك.`;
  $('caught').classList.remove('hidden');},settings.scare==='off'?250:1000);}
function completeStage(){G.mode='done';sfxUnlock();AudioSys.tone(523,.4,'sine',.18);AudioSys.tone(784,.6,'sine',.18,null,.22);
 const idx=G.stage;if(!save.completed.includes(idx))save.completed.push(idx);
 const prevBest=save.stats.bestTimes[idx];
 if(!prevBest||G.stageTime<prevBest)save.stats.bestTimes[idx]=Math.round(G.stageTime);
 unlockAch('first_escape');if(G.stageDeaths===0)unlockAch('ghost');
 if(!G.stageRan)unlockAch('no_run');if(G.stageTime<180)unlockAch('speed');
 save.unlocked=Math.max(save.unlocked,Math.min(5,idx+2));save.checkpoint=null;persist();
 $('hud').classList.add('hidden');$('touch').classList.add('hidden');$('lockerView').classList.add('hidden');
 const mins=Math.floor(G.stageTime/60),secs=Math.floor(G.stageTime%60);
 if(idx===4){unlockAch('truth');
  const totalFiles=16,readAll=save.stats.files>=totalFiles;
  const rank=(save.stats.deaths===0&&readAll)?'S':save.stats.deaths<=3?'A':save.stats.deaths<=8?'B':'C';
  $('endingStats').innerHTML=(readAll
   ?'تذكّرت اسمك… وتذكّرت من تركتَه خلفك. المريض صفر لم يكن يطاردك، كان ينتظر أن تتذكره.<br>'
   :'هربت بعد '+arNum(Math.floor(save.stats.time/60))+' دقيقة لعب، وقرأت '+arNum(save.stats.files)+' ملفاً.<br>لكن في المصعد… سمعت خطوات فوق السقف.<br>')
   +`الإمساكات: ${arNum(save.stats.deaths)} • الاختباءات الناجحة: ${arNum(save.stats.hides)} • الإنجازات: ${arNum(save.ach.length)}/${arNum(Object.keys(ACH).length)}<br><b>رتبتك: ${rank}</b>`
   +(readAll?'':'<br>اقرأ كل الملفات لتكشف الحقيقة كاملة.');
  $('ending').classList.remove('hidden');say(readAll?'تذكرت… أخيراً تذكرت كل شيء.':'خرجت… أخيراً خرجت.');}
 else{$('doneTitle').textContent=`أكملت المرحلة ${arNum(idx+1)} — ${STAGES[idx].name}`;
  $('doneStats').textContent=`الوقت: ${arNum(mins)}:${arNum(String(secs).padStart(2,'0'))} • فُتحت المرحلة ${arNum(idx+2)}: ${STAGES[idx+1].name}`;
  $('stageDone').classList.remove('hidden');say('نجوت من هذه المرحلة… لكن المستشفى لم ينتهِ مني.');}
 refreshMenu();}

// ---------- HUD / inventory ----------
function updateHUD(){const inv=G.inventory;const counts={};
 for(const i of inv)counts[i]=(counts[i]||0)+1;
 const names={fuse:'🔌 فيوز',keycard:'🪪 بطاقة',fuel:'⛽ وقود'};
 const parts=Object.entries(counts).map(([k,v])=>`${names[k]||k}×${arNum(v)}`);
 $('invStat').textContent='🎒 '+(parts.length?parts.join(' '):'—');
 $('batteryStat').textContent='🔋 '+arNum(Math.round(G.player.battery))+'٪';
 $('batteryStat').style.color=G.player.battery<22?'#ff7a6b':'';
 $('compass').style.display=settings.compass?'flex':'none';}
function objectiveTarget(){const o=currentObjective();if(!o)return null;
 const want={fuse:'f',keycard:'k',codefile:'c',panel:'a',generator:'g',valve:'v',exit:'E',fuel:'j',codelock:'X'}[o.key];
 if(o.key==='codelock'){const d=G.doors.find(d=>d.type==='X');return d?[d.x,d.z]:null;}
 const cands=G.items.filter(i=>i.ch===want&&!i.taken&&!G.notesRead.includes(i.id));
 if(!cands.length)return null;
 cands.sort((a,b)=>dist2(a.x,a.z,G.player.x,G.player.z)-dist2(b.x,b.z,G.player.x,G.player.z));
 return[cands[0].x,cands[0].z];}
function renderInventory(){const stage=STAGES[G.stage];let html='';
 const counts={};for(const i of G.inventory)counts[i]=(counts[i]||0)+1;
 const names={fuse:'🔌 فيوز',keycard:'🪪 بطاقة المفتاح الحمراء',fuel:'⛽ علبة وقود'};
 html+='<h3>الأغراض</h3>'+(Object.keys(counts).length?Object.entries(counts).map(([k,v])=>`<div class="file">${names[k]||k} × ${arNum(v)}</div>`).join(''):'<p>الحقيبة فارغة.</p>');
 html+='<h3>الملفات المقروءة</h3>';
 const read=G.items.filter(i=>(i.ch==='n'||i.ch==='c')&&G.notesRead.includes(i.id));
 html+=read.length?read.map(i=>`<div class="file"><b>${i.noteTitle||'ملف'}</b><br>${(i.noteBody||'').replace(/\n/g,'<br>')}</div>`).join('')
  :'<p>لم تقرأ ملفات في هذه المرحلة بعد.</p>';
 const achList=Object.keys(ACH).filter(id=>save.ach.includes(id));
 html+='<h3>الإنجازات</h3>'+(achList.length?achList.map(id=>`<div class="file">${ACH[id]}</div>`).join('')
  :'<p>لا إنجازات بعد — اهرب أولاً.</p>');
 $('invList').innerHTML=html;}

// ---------- input ----------
const keys={};let joyVec={x:0,y:0},lookDrag=null,editing=false;
addEventListener('keydown',e=>{keys[e.code]=true;
 if(e.code==='KeyE'||e.code==='Space'){e.preventDefault();interact();}
 if(G.mode==='playing'&&e.code==='KeyF')toggleFlash();
 if(G.mode==='playing'&&e.code==='KeyH')toggleHide();
 if(e.code==='KeyI')openInventory();
 if(e.code==='Escape'){let closed=false;
  for(const id of['keypad','note','inventory','settings'])if(!$(id).classList.contains('hidden')){
   hide(id);if(id!=='settings')G.noteOpen=false;closed=true;break;}
  if(!closed)togglePause();}});
addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&G.mode==='playing'&&!G.paused)togglePause(true);});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;joyVec={x:0,y:0};lookDrag=null;});
function toggleFlash(){G.player.flash=!G.player.flash;$('flashBtn').classList.toggle('on',G.player.flash);
 AudioSys.tone(G.player.flash?900:600,.07,'square',.07);}
function openInventory(){if(G.mode!=='playing'||G.noteOpen||G.paused)return;renderInventory();G.noteOpen=true;$('inventory').classList.remove('hidden');}
function inputVector(){let x=joyVec.x,y=joyVec.y; // x: right+, y: down+ (screen space)
 if(keys.KeyW||keys.ArrowUp)y-=1;if(keys.KeyS||keys.ArrowDown)y+=1;
 if(keys.KeyA||keys.ArrowLeft)x-=1;if(keys.KeyD||keys.ArrowRight)x+=1;
 const len=Math.hypot(x,y);if(len>1){x/=len;y/=len;}return{x,y};}
function stepMovement(dt,vec=null){const p=G.player;if(p.hidden){G.moving=false;p.running=false;return false;}
 const v=vec||inputVector();const mag=Math.hypot(v.x,v.y);G.moving=mag>.12;
 if(!G.moving)return false;
 const wantRun=(keys.ShiftLeft||keys.ShiftRight||p.run)&&p.stamina>2&&mag>.55;
 const speed=wantRun?4.1:(1.35+1.2*Math.min(1,mag)); // half-push joystick = slow silent walk
 p.running=wantRun;p.silent=!wantRun&&mag<.52;
 if(wantRun){p.stamina=Math.max(0,p.stamina-dt*20);p.stamDelay=1;
  if(p.stamina<=2&&!G.scareFlags.tired){G.scareFlags.tired=1;say('تعبت… لا أستطيع الركض أكثر.');}}
 else if(p.stamDelay>0)p.stamDelay-=dt;
 else p.stamina=Math.min(100,p.stamina+dt*11);
 const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),rx=Math.cos(p.yaw),rz=-Math.sin(p.yaw);
 if(wantRun)G.stageRan=true;
 const fwd=-v.y,right=v.x;
 const vx=(fx*fwd+rx*right)*speed*dt,vz=(fz*fwd+rz*right)*speed*dt;
 const ox=p.x,oz=p.z;collideMove(p,p.x+vx,p.z+vz,.34);
 G.stepAcc=(G.stepAcc||0)+Math.hypot(p.x-ox,p.z-oz);
 if(G.stepAcc>(wantRun?2.5:1.9)){G.stepAcc=0;AudioSys.step(wantRun);}
 return true;}
// joystick (explicit LTR positioning; RTL page must not flip axes)
function setupTouch(){
 const joy=$('joy'),knob=$('joyKnob');let joyId=null;
 const setKnob=(dx,dy)=>knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
 joy.addEventListener('pointerdown',e=>{if(editing)return;joyId=e.pointerId;try{joy.setPointerCapture(e.pointerId);}catch(err){}moveJoy(e);});
 joy.addEventListener('pointermove',e=>{if(e.pointerId===joyId)moveJoy(e);});
 const endJoy=e=>{if(e.pointerId===joyId){joyId=null;joyVec={x:0,y:0};setKnob(0,0);}};
 joy.addEventListener('pointerup',endJoy);joy.addEventListener('pointercancel',endJoy);
 function moveJoy(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  let dx=e.clientX-cx,dy=e.clientY-cy;const max=r.width/2-8,len=Math.hypot(dx,dy);
  if(len>max){dx*=max/len;dy*=max/len;}setKnob(dx,dy);joyVec={x:dx/max,y:dy/max};}
 // look drag on canvas (right half / anywhere not on controls)
 canvas.addEventListener('pointerdown',e=>{lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY};});
 addEventListener('pointermove',e=>{if(!lookDrag||e.pointerId!==lookDrag.id||G.mode!=='playing'||editing)return;
  const dx=e.clientX-lookDrag.x,dy=e.clientY-lookDrag.y;lookDrag.x=e.clientX;lookDrag.y=e.clientY;
  applyLook(dx,dy);});
 addEventListener('pointerup',e=>{if(lookDrag&&e.pointerId===lookDrag.id)lookDrag=null;});
 const bind=(id,fn)=>$(id).addEventListener('click',e=>{if(editing)return;AudioSys.init();AudioSys.resume();fn();});
 bind('actBtn',interact);bind('flashBtn',toggleFlash);bind('hideBtn',()=>toggleHide());bind('invBtn',openInventory);
 $('runBtn').addEventListener('click',()=>{if(editing)return;G.player.run=!G.player.run;
  $('runBtn').classList.toggle('on',G.player.run);});
}
function applyLook(dx,dy){const s=.0042*(settings.sens/100);
 G.player.yaw-=dx*s;G.player.pitch=clamp(G.player.pitch-dy*s,-1.15,1.15);}
// movable buttons
const BTN_IDS=['joy','runBtn','actBtn','flashBtn','hideBtn','invBtn'];
function loadButtonLayout(){try{const l=JSON.parse(store.get('pz_buttons')||'null');if(!l)return;
 for(const id of BTN_IDS)if(l[id]&&isFinite(l[id].x)&&isFinite(l[id].y)){const el=$(id);
  el.style.left=clamp(l[id].x,0,Math.max(0,innerWidth-60))+'px';
  el.style.top=clamp(l[id].y,0,Math.max(0,innerHeight-60))+'px';
  el.style.right='auto';el.style.bottom='auto';}}catch(e){}}
function saveButtonLayout(){const l={};for(const id of BTN_IDS){const r=$(id).getBoundingClientRect();
 l[id]={x:Math.round(r.left),y:Math.round(r.top)};}store.set('pz_buttons',JSON.stringify(l));}
function setupButtonEditing(){let drag=null;
 for(const id of BTN_IDS){const el=$(id);
  el.addEventListener('pointerdown',e=>{if(!editing)return;e.preventDefault();
   const r=el.getBoundingClientRect();drag={el,dx:e.clientX-r.left,dy:e.clientY-r.top};try{el.setPointerCapture(e.pointerId);}catch(err){}});
  el.addEventListener('pointermove',e=>{if(!drag||drag.el!==el)return;
   el.style.left=clamp(e.clientX-drag.dx,0,innerWidth-el.offsetWidth)+'px';
   el.style.top=clamp(e.clientY-drag.dy,0,innerHeight-el.offsetHeight)+'px';
   el.style.right='auto';el.style.bottom='auto';});
  el.addEventListener('pointerup',()=>{if(drag&&drag.el===el){drag=null;saveButtonLayout();}});}}

// ---------- flow / menus ----------
function show(id){$(id).classList.remove('hidden');}
function hide(id){$(id).classList.add('hidden');}
function refreshMenu(){const has=!!save.checkpoint;
 $('continueBtn').classList.toggle('hidden',!has);
 $('startBtn').className=has?'ghost':'primary';
 if(has)$('continueBtn').textContent=`▶ متابعة — المرحلة ${arNum(save.checkpoint.stage+1)}`;
 $('menuStats').textContent=(save.completed.length||save.ach.length)
  ?`أكملت ${arNum(save.completed.length)} من ٥ مراحل • ملفات: ${arNum(save.stats.files)} • إنجازات: ${arNum(save.ach.length)}/${arNum(Object.keys(ACH).length)}`:'';
 const list=$('stageList');list.innerHTML='';
 STAGES.forEach((s,i)=>{const b=document.createElement('button');
  const locked=i+1>save.unlocked;
  const best=save.stats.bestTimes[i];
  b.innerHTML=`${locked?'🔒':save.completed.includes(i)?'✅':'▶'} المرحلة ${arNum(i+1)} — ${s.name}<small>${s.place}${best?' • أفضل وقت '+arNum(Math.floor(best/60))+':'+arNum(String(best%60).padStart(2,'0')):''}</small>`;
  b.disabled=locked;b.onclick=()=>{hide('stageSelect');startStage(i,true);};list.appendChild(b);});}
let introTimer=null;
function startStage(idx,withIntro=true,restore=null){
 AudioSys.init();AudioSys.resume();buildStage(idx,restore);
 if(AudioSys.ambOsc){const base=[52,46,41,38,49][idx]||52;
  AudioSys.ambOsc.frequency.value=base;if(AudioSys.ambOsc2)AudioSys.ambOsc2.frequency.value=base*2.01;}
 clearTimeout(introTimer);
 hide('menu');hide('stageDone');hide('caught');hide('ending');hide('pause');hide('stageSelect');
 hide('note');hide('keypad');hide('inventory');hide('settings');hide('lockerView');hide('scareFace');
 $('damage').style.opacity=0;G.paused=false;G.noteOpen=false;
 const begin=()=>{hide('intro');show('hud');show('touch');G.mode='playing';
  $('flashBtn').classList.toggle('on',G.player.flash);updateObjective();
  say(STAGES[idx].intro[STAGES[idx].intro.length-1]);};
 if(withIntro&&!restore){G.mode='intro';show('intro');hide('hud');hide('touch');
  $('introKicker').textContent=`المرحلة ${arNum(idx+1)} من ٥ • ${STAGES[idx].place}`;
  $('introTitle').textContent=STAGES[idx].name;
  let li=0;const lines=STAGES[idx].intro;
  const showLine=()=>{if(li>=lines.length){begin();return;}
   $('introLine').textContent=lines[li];say(lines[li],2600);li++;
   introTimer=setTimeout(showLine,2700);};
  showLine();$('skipIntro').onclick=()=>{clearTimeout(introTimer);begin();};}
 else begin();}
function togglePause(force){if(G.mode!=='playing')return;
 G.paused=force!==undefined?force:!G.paused;
 if(G.paused)try{speechSynthesis.cancel();}catch(e){}
 $('pause').classList.toggle('hidden',!G.paused);
 if(G.paused)$('pauseInfo').textContent=`المرحلة ${arNum(G.stage+1)} — ${STAGES[G.stage].name} • ${(currentObjective()||{}).text||''}`;}
function toMenu(){G.mode='menu';G.paused=false;G.noteOpen=false;G.player.hidden=false;G.finale=false;
 clearTimeout(introTimer);
 try{speechSynthesis.cancel();}catch(e){}
 hide('hud');hide('touch');hide('pause');hide('stageDone');hide('note');hide('keypad');
 hide('inventory');hide('settings');hide('intro');hide('scareFace');
 hide('caught');hide('ending');hide('lockerView');$('damage').style.opacity=0;show('menu');refreshMenu();
 if(G.monster){/* keep last scene as backdrop */}}
function bindUI(){
 $('startBtn').onclick=()=>startStage(0,true);
 $('continueBtn').onclick=()=>{const c=save.checkpoint;if(c)startStage(c.stage,false,c);};
 $('stagesBtn').onclick=()=>{refreshMenu();show('stageSelect');};
 $('settingsBtn').onclick=()=>show('settings');
 $('testBtn').onclick=()=>runSelfTest();
 $('pauseBtn').onclick=()=>togglePause();
 $('resumeBtn').onclick=()=>togglePause(false);
 $('restartStageBtn').onclick=()=>startStage(G.stage,false);
 $('pauseSettingsBtn').onclick=()=>show('settings');
 $('quitBtn').onclick=toMenu;$('doneMenuBtn').onclick=toMenu;$('caughtMenuBtn').onclick=toMenu;
 $('endingMenuBtn').onclick=toMenu;
 $('nextStageBtn').onclick=()=>startStage(Math.min(4,G.stage+1),true);
 $('checkpointBtn').onclick=()=>{const c=G.checkpointData||save.checkpoint;
  if(c)startStage(c.stage,false,c);else startStage(G.stage,false);};
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{hide(b.dataset.close);
  if(['note','keypad','inventory'].includes(b.dataset.close))G.noteOpen=false;saveSettings();});
 const bindSet=(id,key,parse=v=>v)=>{const el=$(id);
  if(el.type==='checkbox')el.checked=!!settings[key];else el.value=settings[key];
  const apply=()=>{settings[key]=el.type==='checkbox'?el.checked:parse(el.value);
   saveSettings();AudioSys.setVolume();resize();updateHUD();
   if(key==='diff'&&G.monster){const mul=settings.diff==='easy'?.82:settings.diff==='hard'?1.18:1;
    G.monster.speed=STAGES[G.stage].monsterSpeed*mul;}
   if(key==='voice'&&!settings.voice)try{speechSynthesis.cancel();}catch(e){}
   if(key==='quality'&&settings.quality!=='auto'){renderScale=1;resize();}
   if(key==='subSize')document.body.classList.toggle('subLarge',settings.subSize==='large');};
  el.addEventListener('change',apply);el.addEventListener('input',apply);};
 bindSet('setQuality','quality');bindSet('setScare','scare');bindSet('setDiff','diff');
 bindSet('setVoice','voice');bindSet('setCompass','compass');
 bindSet('setVolume','volume',Number);bindSet('setSens','sens',Number);bindSet('setSubSize','subSize');
 document.body.classList.toggle('subLarge',settings.subSize==='large');
 $('editBtns').onclick=()=>{hide('settings');hide('menu');hide('pause');show('touch');show('editBar');editing=true;
  document.body.classList.add('editing');toast('اسحب كل زر لمكانه، ثم اضغط تم');};
 $('editDone').onclick=()=>{editing=false;document.body.classList.remove('editing');hide('editBar');
  saveButtonLayout();
  if(G.mode==='playing'&&G.paused)show('pause');
  else if(G.mode!=='playing'){hide('touch');show('menu');refreshMenu();}
  toast('✅ حُفظت أماكن الأزرار');};
 $('resetBtns').onclick=()=>{store.del('pz_buttons');
  for(const id of BTN_IDS){const el=$(id);el.style.left=el.style.top=el.style.right=el.style.bottom='';}
  toast('↩ رجعت الأزرار لأماكنها الأصلية');};
}

// ---------- main loop ----------
let lastT=performance.now(),fpsAcc=0,fpsN=0,fpsShow=0,qualityTimer=0,saveTimer=0;
function frame(now){requestAnimationFrame(frame);
 const rawDt=Math.max(0,(now-lastT)/1000);const dt=clamp(rawDt,0,1/12);lastT=now;
 fpsAcc+=rawDt;fpsN++;fpsShow+=rawDt;
 if(fpsShow>=.5){const fps=Math.round(fpsN/fpsAcc);$('fpsStat').textContent=fps+' FPS';
  G.fps=fps;fpsAcc=0;fpsN=0;fpsShow=0;
  if(settings.quality==='auto'&&G.mode==='playing'){qualityTimer+=.5;
   if(fps<24&&renderScale>.55){renderScale=Math.max(.55,renderScale-.15);resize();
    if(!G.scareFlags.qDrop){G.scareFlags.qDrop=1;toast('⚙ خفّضت الجودة تلقائياً لسلاسة اللعب');}}
   else if(fps>50&&renderScale<1){renderScale=Math.min(1,renderScale+.1);resize();}}}
 const p=G.player;
 if(G.mode==='playing'&&!G.paused&&!G.noteOpen){
  G.stageTime+=dt;G.time+=dt;save.stats.time+=dt;
  saveTimer+=dt;if(saveTimer>10){saveTimer=0;persist();}
  const sub=Math.max(1,Math.ceil(dt/(1/60)));for(let i=0;i<sub;i++)stepMovement(dt/sub);
  // battery
  if(p.flash&&p.battery>0){const diffDrain=settings.diff==='easy'?.75:settings.diff==='hard'?1.25:1;
   const drain=(G.monster&&G.monster.freeze>0?3.0:1.0)*diffDrain;
   p.battery=Math.max(0,p.battery-dt*drain);if(p.battery===0){p.flash=false;
    $('flashBtn').classList.remove('on');say('انطفأ المصباح! أحتاج بطارية.');}
   if(p.battery<22&&p.battery>0&&!G.scareFlags.lowBatt){G.scareFlags.lowBatt=1;
    say('البطارية توشك أن تنتهي… أحتاج بطارية أخرى.');}
   if(Math.floor(G.stageTime*2)!==Math.floor((G.stageTime-dt)*2))updateHUD();}
  for(const d of G.doors){d.angle=lerp(d.angle,d.target,Math.min(1,dt*5));
   d.hinge.rotation.y=d.vertical?d.angle:-d.angle;}
  const t=now*.001;
  for(const it of G.items)if(it.group.userData.core&&it.group.visible){
   it.group.userData.core.rotation.y=t*2.2;
   it.group.userData.core.position.y=.88+Math.sin(t*2.6+it.x)*.07;
   it.group.userData.core.rotation.y=['k','n','c'].includes(it.ch)?Math.sin(t*1.6+it.x)*.55:t*2.2;}
  for(const sg of G.signs)sg.lookAt(camera.position.x,sg.position.y,camera.position.z);
  if(G.dust)G.dust.rotation.y=Math.sin(now*.00005)*.02;
  if(G.finale&&!G.elevatorReady){const before=Math.ceil(G.finaleT);G.finaleT-=dt;
   const after=Math.ceil(G.finaleT);
   if(after!==before){updateObjective();
    if([30,20,10].includes(after)){sfxDing();say(`باقي ${arNum(after)} ثانية…`);}}
   if(G.finaleT<=0){G.finaleT=0;G.elevatorReady=true;sfxDing();sfxDoor();
    toast('🛗 وصل المصعد! ادخله الآن!');say('وصل! إلى المصعد، الآن الآن!');updateObjective();
    if(G.monster){G.monster.state='chase';G.monster.lastKnown=[G.player.x,G.player.z];}}}
  if(G.graceT>0)G.graceT-=dt;
  ambientEvent(dt);
  updateMonster(dt);
  AudioSys.tick(dt,G.monster&&G.monster.state==='chase');
  // prompt + compass
  const n=p.hidden?{kind:'locker'}:nearestInteract();
  const pr=$('prompt');const txt=promptText(n);
  if(txt){pr.textContent=txt;pr.classList.remove('hidden');}else pr.classList.add('hidden');
  if(settings.compass){const tgt=objectiveTarget();
   if(tgt){const ang=Math.atan2(-(tgt[0]-p.x),-(tgt[1]-p.z));
    let rel=ang-p.yaw;while(rel>Math.PI)rel-=2*Math.PI;while(rel<-Math.PI)rel+=2*Math.PI;
    $('compassNeedle').style.transform=`rotate(${-rel*180/Math.PI}deg)`;
    $('compassDist').textContent=arNum(Math.round(Math.hypot(tgt[0]-p.x,tgt[1]-p.z)))+'م';}}}
 // camera
 const bob=G.moving&&!p.hidden?Math.sin(now*.011)*(p.running?.05:.03):0;
 camera.position.set(p.x,1.62+bob,p.z);
 camera.rotation.y=p.yaw;camera.rotation.x=p.pitch;
 camera.rotation.z=G.monster&&G.monster.state==='chase'?Math.sin(now*.02)*.004:0;
 if(flash){const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
  flash.position.set(p.x,1.6,p.z);
  flash.target.position.set(p.x+fx*8,1.35+p.pitch*6,p.z+fz*8);
  let inten=p.flash&&p.battery>0?40:(G.mode==='playing'?4.5:0); // faint emergency glow at 0 battery
  if(flickerT>0){flickerT-=dt;inten*=Math.random()>.45?1:.12;}
  if(p.battery<18&&p.flash)inten*= .75+Math.random()*.35;
  flash.intensity=inten;}
 if(exitLight)exitLight.intensity=3.4+Math.sin(now*.004)*1.1;
 renderer.render(scene,camera);
 G.renderInfo={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};}

// ---------- self test (runs on the player's own device) ----------
async function runSelfTest(){
 show('testPanel');const out=$('testOut');const lines=[];
 const log=(name,ok,detail='')=>{lines.push(`${ok?'✅':'❌'} ${name}${detail?' — '+detail:''}`);out.textContent=lines.join('\n');};
 out.textContent='جارٍ الاختبار… لا تغلق الصفحة';
 const prevMode=G.mode;
 try{
  const savedCheckpoint=save.checkpoint;
  G.suppressCheckpoint=true;buildStage(0);
  G.mode='playing';show('hud');show('touch');hide('menu');
  const p=G.player;const start={x:p.x,z:p.z,yaw:p.yaw};
  const dirTest=(name,yaw,vec,expect)=>{p.x=20;p.z=13;p.yaw=yaw;const ox=p.x,oz=p.z;
   for(let i=0;i<30;i++)stepMovement(1/60,vec);
   const dx=p.x-ox,dz=p.z-oz;const ok=expect(dx,dz);
   log(name,ok,`dx=${dx.toFixed(2)} dz=${dz.toFixed(2)}`);return ok;};
  // corridor centre (20,13) is open floor in stage 1
  dirTest('جويستيك للأمام (واجهة شرق)',-Math.PI/2,{x:0,y:-1},(dx,dz)=>dx>1&&Math.abs(dz)<.3);
  dirTest('جويستيك للخلف',-Math.PI/2,{x:0,y:1},(dx,dz)=>dx<-1);
  dirTest('جويستيك لليمين (واجهة شرق = جنوب)',-Math.PI/2,{x:1,y:0},(dx,dz)=>dz>1);
  dirTest('جويستيك لليسار',-Math.PI/2,{x:-1,y:0},(dx,dz)=>dz<-1);
  dirTest('أمام واجهة شمال',0,{x:0,y:-1},(dx,dz)=>dz<-1);
  dirTest('يمين واجهة شمال = شرق',0,{x:1,y:0},(dx,dz)=>dx>1);
  const yaw0=p.yaw;applyLook(120,0);log('سحب النظر يميناً يدوّر يميناً',p.yaw<yaw0);
  applyLook(-240,0);log('سحب النظر يساراً يدوّر يساراً',p.yaw>yaw0);
  p.x=start.x;p.z=start.z;p.yaw=start.yaw;
  log('تصادم الجدران',solidAt(.5,.5)===true);
  const door=G.doors[0];p.x=door.x;p.z=door.z+1.6;interact();
  log('فتح باب',door.open===true);
  const fuse=G.items.find(i=>i.ch==='f');p.x=fuse.x;p.z=fuse.z+1.2;interact();
  log('التقاط فيوز',G.inventory.includes('fuse'));
  log('الوحش موجود ومتحرك',!!G.monster&&!!G.monster.group);
  log('المراحل الخمس كاملة',STAGES.length===5&&STAGES.every(st=>st.objectives.length>=3));
  log('ملفات كل مرحلة قابلة للوصول',STAGES.every(st=>{
    const lore=st.map.join('').split('n').length-1,code=st.map.join('').split('c').length-1;
    return lore===(st.notes||[]).length&&code===(st.codeNotes||[]).length;}));
  log('أزرار اللمس داخل الشاشة',BTN_IDS.every(id=>{const r=$(id).getBoundingClientRect();
    return r.width>=44&&r.height>=44;}));
  log('حفظ التقدم',!!store.get('pz_save_v3'));
  log('صوت عربي في الجهاز',!!arabicVoice,arabicVoice?arabicVoice.name:'لا يوجد صوت عربي — ستظهر الترجمة المكتوبة');
  // FPS measure 3s from corridor centre facing east (representative view)
  p.x=20;p.z=13;p.yaw=-Math.PI/2;p.pitch=0;
  if(G.monster){G.monster.state='dormant';G.monster.x=2;G.monster.z=2;}
  out.textContent=lines.join('\n')+'\n⏳ قياس FPS لمدة ٣ ثوانٍ…';
  const frames=await new Promise(res=>{let n=0;const t0=performance.now();
   const tick=()=>{n++;if(performance.now()-t0<3000)requestAnimationFrame(tick);else res(n);};
   requestAnimationFrame(tick);});
  const fps=Math.round(frames/3);G.fps=fps;
  log('FPS على هذا الجهاز',fps>=24,fps+' FPS');
  const info=G.renderInfo||renderer.info.render;
  log('حمل الرسم',info.calls<220,`draw calls=${info.calls} triangles=${info.triangles}`);
  log('أخطاء جافاسكربت',errors.length===0,errors.slice(0,3).join(' | ')||'لا أخطاء');
  lines.push('');lines.push('إذا كان FPS أقل من ٢٤: اختر الجودة «خفيفة» من الإعدادات.');
  out.textContent=lines.join('\n');
 }catch(e){out.textContent=lines.join('\n')+'\n❌ خطأ أثناء الاختبار: '+e.message;}
 G.suppressCheckpoint=false;save.checkpoint=savedCheckpoint;persist();
 G.mode=prevMode==='playing'?'playing':'menu';
 if(G.mode==='menu'){hide('hud');hide('touch');show('menu');refreshMenu();}
}

// ---------- test hooks (automation / screenshots) ----------
window.__PZ={G,STAGES,settings,save,errors,startStage,buildStage,interact,stepMovement,applyLook,
 toggleHide,completeStage,runSelfTest,nearestInteract,currentObjective,snapshotCheckpoint,catchPlayer,ACH,unlockAch,bfsPath,los,updateMonster,toCell,cellCenter,
 teleport(x,z,yaw){G.player.x=x;G.player.z=z;if(yaw!==undefined)G.player.yaw=yaw;},
 gotoItem(ch){const it=G.items.find(i=>i.ch===ch&&!i.taken&&!G.notesRead.includes(i.id))||G.items.find(i=>i.ch===ch);
  if(it){G.player.x=it.x;G.player.z=it.z+1.25;G.player.yaw=0;}return it;},
 monsterFront(d=3.2){const p=G.player,m=G.monster;if(!m)return;
  m.x=p.x-Math.sin(p.yaw)*d;m.z=p.z-Math.cos(p.yaw)*d;m.yaw=Math.atan2(p.x-m.x,p.z-m.z);m.state='chase';m.lastKnown=[p.x,p.z];},
 renderer,scene,camera};


// scripted full playthrough for automated verification (?autoplay=1)
async function autoplay(){const R=[];const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const calm=()=>{if(G.monster){G.monster.state='dormant';G.monster.x=2;G.monster.z=2;}G.finale=false;};
 const goItem=async ch=>{calm();const it=window.__PZ.gotoItem(ch);await wait(60);interact();await wait(60);
  $('note').classList.add('hidden');G.noteOpen=false;calm();return it;};
 const goDoor=async type=>{calm();const d=G.doors.find(d=>d.type===type&&!d.open);if(!d)return null;
  G.player.x=d.x;G.player.z=d.z+1.45;G.player.yaw=0;await wait(60);interact();await wait(60);calm();return d;};
 try{for(let st=0;st<5;st++){startStage(st,false);await wait(150);calm();
   const objs=STAGES[st].objectives;
   for(const o of objs){calm();
    if(o.key==='fuse')for(let i=0;i<o.need;i++){await goDoor('L');await goItem('f');}
    else if(o.key==='keycard')await goItem('k');
    else if(o.key==='fuel')for(let i=0;i<o.need;i++)await goItem('j');
    else if(o.key==='codefile')for(let i=0;i<o.need;i++)await goItem('c');
    else if(o.key==='codelock'){await goDoor('X');
     for(const d of CODE){[...$('keyGrid').children].find(b=>b.textContent===d).click();await wait(40);}}
    else if(o.key==='panel')await goItem('a');
    else if(o.key==='generator')await goItem('g');
    else if(o.key==='valve')for(let i=0;i<o.need;i++)await goItem('v');
    else if(o.key==='exit'){if(st===4){G.elevatorReady=true;G.finaleT=0;}await goItem('E');}
    calm();await wait(80);R.push('  obj '+o.key+' progress='+JSON.stringify(G.progress)+' inv='+JSON.stringify(G.inventory));}
   R.push(`stage${st+1}: mode=${G.mode} objIndex=${G.objIndex}/${objs.length} progress=${JSON.stringify(G.progress)}`);
  }
  // hide + checkpoint + caught checks
  startStage(1,false);await wait(120);calm();
  const locker=G.lockers[0];G.player.x=locker.x;G.player.z=locker.z+1.2;toggleHide(locker);
  R.push('hide: hidden='+G.player.hidden);toggleHide();R.push('unhide: hidden='+G.player.hidden);
  R.push('checkpoint saved='+!!store.get('pz_save_v3'));
  R.push('unlocked='+save.unlocked+' completed='+JSON.stringify(save.completed));
  R.push('errors='+JSON.stringify(errors));
  R.push('drawcalls='+renderer.info.render.calls+' triangles='+renderer.info.render.triangles+' fps='+(G.fps||'?'));
 }catch(e){R.push('AUTOPLAY ERROR '+e.message+' '+e.stack);}
 const pre=document.createElement('pre');pre.id='autoplayResult';pre.textContent=R.join('\n');document.body.appendChild(pre);
 document.title='AUTOPLAY_DONE';}

// ---------- init ----------
(async()=>{resize();buildKeypad();setupTouch();setupButtonEditing();loadButtonLayout();bindUI();
 await buildGeometries();
 if(G.mode==='menu'){G.suppressCheckpoint=true;buildStage(0);G.suppressCheckpoint=false;
  refreshMenu();show('menu');}
 requestAnimationFrame(frame);
 const stageParam=params.get('stage');
 if(params.get('autoplay')==='1')autoplay();
 else if(params.get('test')==='1')runSelfTest();
 else if(stageParam!==null){const i=clamp(parseInt(stageParam)||0,0,4);
  startStage(i,params.get('intro')==='1');
  if(params.get('shot')==='monster')setTimeout(()=>window.__PZ.monsterFront(3.4),600);
  if(params.get('shot')==='dark'){G.player.flash=false;}
 }
})();
