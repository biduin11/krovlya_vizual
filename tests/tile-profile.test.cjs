const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
function profile(){const s=fs.readFileSync('prototype/index.html','utf8');const a=s.indexOf('/* tile profile */');assert.ok(a>=0,'physical tile profile exists');const c=vm.createContext({});vm.runInContext(s.slice(a,s.indexOf('/* end tile profile */',a))+';globalThis.height=tileHeight;',c);return c.height;}
test('standing seam uses 515 mm panels, a single high lock and four distinct pan variants',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8'),a=html.indexOf('/* tile profile */'),c=vm.createContext({});
 vm.runInContext(html.slice(a,html.indexOf('/* end tile profile */',a)),c);
 assert.equal(typeof c.falzHeight,'function');
 const h=c.falzHeight;
 for(const pan of ['plain','ribs','narrow','wide'])for(const u of [-.6,0,.002,.17,.26,.4]){
  assert.ok(Math.abs(h(u,0,pan)-h(u+.515,2,pan))<1e-10,'continuous 515 mm panels');
 }
 assert.ok(h(.001,0,'plain')>.029,'high standing lock');
 assert.equal(h(.1,0,'plain'),h(.2575,0,'plain'),'smooth broad pan');
 assert.ok(h(.515/3,0,'ribs')-h(.12,0,'ribs')>.002,'two raised round ribs');
 assert.ok(h(.515/3,0,'narrow')-h(.12,0,'narrow')>.001,'two narrow flat bands');
 assert.ok(h(.2575,0,'wide')-h(.12,0,'wide')>.001,'single wide centre band');
});
test('Falznastil has a full-depth channel between paired seam ribs and flat pans',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8'),a=html.indexOf('/* tile profile */'),c=vm.createContext({});
 vm.runInContext(html.slice(a,html.indexOf('/* end tile profile */',a)),c);
 assert.equal(typeof c.falznastilHeight,'function');
 const h=c.falznastilHeight;
 for(const u of [-.7,0,.005,.068,.133,.3,.33])for(const v of [0,.15,.7]){
  assert.ok(Math.abs(h(u,v)-h(u+.33,v))<1e-10,'330 mm repeating panel');
  assert.equal(h(u,v),h(u,v+1),'no transverse tile courses');
 }
 assert.ok(h(.009,0)>.029,'high seam crest');
 assert.ok(h(.015,0)>.026,'second fold in the lock');
 assert.ok(h(0,0)<.002,'centre of the lock drops to the sheet level');
 assert.ok(h(.068,0)<h(.08,0) && h(.133,0)<h(.12,0),'both fine grooves fit inside the flat pan');
 for(const v of [0,.1,2]){
  assert.ok(h(.009,v)-h(0,v)>.027,'deep channel reaches the eave');
  assert.ok(Math.abs(h(.08,v)-h(.165,v))<1e-10,'wide pan stays flat');
  assert.ok(Math.abs(h(-.009,v)-h(.009,v))<1e-10,'two seam ribs flank the central channel');
 }
 assert.ok(Math.abs(h(.034-1e-6,0)-h(.034+1e-6,0))<1e-6,'seam foot joins the pan without a gap');
});
test('Eurobrus panels retain two 170 mm shelves, 20 mm relief and a fixed pitch at fence cuts',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8'),start=html.indexOf('/* tile profile */'),context=vm.createContext({});
 vm.runInContext(html.slice(start,html.indexOf('/* end tile profile */',start)),context);
 const {width,depth,fold}=context.eurobrusSection();
 assert.equal(width,.340);
 assert.equal(depth,.020);
 const complete=context.eurobrusPanelFace(width);
 assert.equal(complete.filter(([,z])=>Math.abs(z-depth)<1e-9).length,4);
 for(const y of [0,.170,.340]){
  assert.ok(complete.some(([position,z])=>Math.abs(position-y)<1e-9 && Math.abs(z)<1e-9));
 }
 for(const height of [.102,.34,.72,1.62,2.7]){
  const cut=context.eurobrusPanelFace(height);
  assert.equal(cut[0][0],0);
  assert.equal(cut.at(-1)[0],height);
  assert.ok(cut.every(([y,z],i)=>Number.isFinite(z) && z>=0 && z<=depth && (!i || y>cut[i-1][0])));
  assert.ok(cut.some(([y,z])=>Math.abs(y-fold)<1e-9 && Math.abs(z-depth)<1e-9),'unchanged bevel after cutting');
 }
});
test('C8 keeps its 115 mm step and 8 mm relief across full sheets and cuts',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8'),start=html.indexOf('/* tile profile */'),context=vm.createContext({});
 vm.runInContext(html.slice(start,html.indexOf('/* end tile profile */',start)),context);
 const {step,depth,trough,opening}=context.c8Section();
 assert.equal(step,.115);
 assert.equal(depth,.008);
 assert.equal(trough,.0525);
 assert.equal(opening,.0625);
 for(const x of [-.35,-.054,-.028,0,.02625,.03125,.06,1.15]){
  assert.ok(Math.abs(context.c8Height(x)-context.c8Height(x+step))<1e-10);
 }
 assert.equal(context.c8Height(0),0);
 assert.ok(Math.abs(context.c8Height(.0275)-.002)<1e-10);
 assert.equal(context.c8Height(.0575), .008);
 const face=context.c8PanelFace(-.03,1.15);
 assert.equal(face[0][0],-.03);
 assert.equal(face.at(-1)[0],1.15);
 assert.ok(face.every(([x,z],i)=>Number.isFinite(z) && z>=0 && z<=depth && (!i || x>face[i-1][0])));
});
test('Falznastil fence sections and gates keep the 330 mm pitch at cut edges',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8'),a=html.indexOf('/* tile profile */'),c=vm.createContext({});
 vm.runInContext(html.slice(a,html.indexOf('/* end tile profile */',a)),c);
 for(const width of [.21,1.225,2.535]){
  const face=c.falznastilPanelFace(width);
  assert.equal(face[0][0],0);
  assert.equal(face.at(-1)[0],width);
  assert.ok(face.every(([x,h],i)=>Number.isFinite(h) && h>=0 && h<=.030000001 && (!i || x-face[i-1][0]>1e-7)));
  assert.ok(face.every(([,h],i)=>Math.abs(h-face[face.length-i-1][1])<1e-9),'matching cut at both sides');
  if(width<.33) continue;
  const crests=face.filter(([,h])=>h>.0299).map(([x])=>x);
  assert.ok(crests.length>=8);
  assert.ok(crests.some(x=>crests.some(y=>Math.abs(y-x-.330)<1e-9)),'uncut locks retain their pitch');
  assert.ok(face.some(([,h])=>h<.0005),'thin pan grooves are sampled');
 }
});
test('tile has periodic longitudinal waves and transverse courses',()=>{const h=profile();for(const u of [-1.13,0,.024,.09,.4])for(const v of [-.6,0,.005,.15,.345]){assert.ok(Math.abs(h(u,v)-h(u+.1835,v))<1e-10);assert.ok(Math.abs(h(u,v)-h(u,v+.35))<1e-10);}});
test('pressed step has a steep face and broad pan, within 61 mm relief',()=>{const h=profile();const steep=(h(0,.009)-h(0,0))/.009;const pan=Math.abs(h(0,.2)-h(0,.1))/.1;assert.ok(steep>pan*5,'step must be sharper than pan');for(let u=0;u<.1835;u+=.003)for(let v=0;v<.35;v+=.003){const z=h(u,v);assert.ok(z>=0 && z<=.061+1e-9);}});

test('Monterrey matches the specified wave and course heights',()=>{
 const h=profile(), trough=.1835/2, lip=.35*.018;
 assert.ok(Math.abs(h(0,0)-h(trough,0)-.036)<1e-9);
 assert.ok(Math.abs(h(0,lip)-h(0,0)-.025)<1e-9);
 assert.ok(Math.abs(h(trough,lip)-h(trough,0)-.025)<1e-9);
});

test('relief mesh stays inside rectangular, hip and triangular slopes with finite vertices',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8');
 class Geometry{constructor(){this.attributes={};}setAttribute(k,v){this.attributes[k]=v;}setIndex(v){this.index=v;}computeBoundingSphere(){}}
 class Attribute{constructor(array,size){this.array=array;this.itemSize=size;}}
 const c=vm.createContext({THREE:{BufferGeometry:Geometry,Float32BufferAttribute:Attribute}});
 vm.runInContext(html.slice(html.indexOf('/* tile profile */'),html.indexOf('function flatGeometry'))+html.slice(html.indexOf('function spanAt('),html.indexOf('function build(){'))+';globalThis.make=roofReliefGeometry;',c);
 for(const uv of [[[0,0],[4,0],[4,3],[0,3]],[[0,0],[4,0],[3,3],[1,3]],[[0,0],[4,0],[2,3]]]){
  const s={uv,o:{x:0,y:0,z:0},U:{x:1,y:0,z:0},V:{x:0,y:.6,z:-.8},n:{x:0,y:.8,z:.6}};
  for(const material of [{prof:0,per:.1835,height:.061},{prof:3,per:.183,height:.045},{prof:4,per:.255,height:.074},{prof:6,per:.190,height:.052},{prof:7,per:.27125,height:.050},{prof:8,per:.225,height:.060},{prof:1,per:.1,height:.021},{prof:1,per:.2,height:.035},{prof:5,per:.510,height:.030},...['plain','ribs','narrow','wide'].map(pan=>({prof:2,per:.515,height:.030,pan}))]){
   const g=c.make(s,material),p=g.attributes.position.array,m=g.attributes.aM.array;
   assert.ok(p.length>100,'surface must contain physical relief');
   assert.ok(p.every(Number.isFinite));
   assert.ok(g.index.every(i=>Number.isInteger(i)&&i>=0&&i<p.length/3));
   let maxHeight=0;
   for(let i=0;i<p.length/3;i++){
    const u=m[i*2],v=m[i*2+1],height=p[i*3+1]*.8+p[i*3+2]*.6;
    assert.ok(u>=-1e-8&&u<=4+1e-8&&v>=-1e-8&&v<=3+1e-8);
    if([6,7,8].includes(material.prof)){
     const alongSlope=p[i*3+1]*.6-p[i*3+2]*.8;
     const inset=(4-uv[2][0])*alongSlope/3;
     assert.ok(alongSlope>=-1e-8 && alongSlope<=3+1e-8);
     assert.ok(u>=inset-1e-8 && u<=4-inset+1e-8,'scalloped rows stay inside the cut edges');
    }
    assert.ok(height>=-1e-8&&height<=material.height+1e-8);
    assert.ok(Math.abs(g.attributes.reliefHeight.array[i]-height)<1e-8);
    maxHeight=Math.max(maxHeight,height);
   }
   assert.ok(maxHeight>material.height*.87,'mesh must reach the raised lip');
  }
 }
});

test('overview mesh respects a 32000 triangle budget even for a large slope',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8');
 class Geometry{constructor(){this.attributes={}}setAttribute(k,v){this.attributes[k]=v}setIndex(v){this.index=v}computeBoundingSphere(){}}
 class Attribute{constructor(array,size){this.array=array;this.itemSize=size}}
 const c=vm.createContext({THREE:{BufferGeometry:Geometry,Float32BufferAttribute:Attribute}});
 vm.runInContext(html.slice(html.indexOf('/* tile profile */'),html.indexOf('function flatGeometry'))+html.slice(html.indexOf('function spanAt('),html.indexOf('function build(){'))+';globalThis.make=roofReliefGeometry;',c);
 const s={uv:[[0,0],[20,0],[20,16],[0,16]],o:{x:0,y:0,z:0},U:{x:1,y:0,z:0},V:{x:0,y:.6,z:-.8},n:{x:0,y:.8,z:.6}};
 for(const material of [{prof:0,per:.1835,height:.061},{prof:3,per:.183,height:.045},{prof:4,per:.255,height:.074},{prof:6,per:.190,height:.052},{prof:7,per:.27125,height:.050},{prof:8,per:.225,height:.060}]){
  const overview=c.make(s,material,'overview'),detail=c.make(s,material,'detail');
  assert.ok(overview.index.length/3<=32000,'overview exceeds triangle budget');
  assert.ok(detail.index.length>overview.index.length,'close-up should retain more detail');
  assert.ok(detail.index.length/3<=96000,'close-up exceeds triangle budget');
 }
});

test('Finnera repeats six 22 mm waves across 1140 mm and two 30 mm steps over 660 mm',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8'), a=html.indexOf('/* tile profile */');
 const c=vm.createContext({});
 vm.runInContext(html.slice(a,html.indexOf('/* end tile profile */',a)),c);
 const h=c.finneraHeight, crest=.013, trough=.095, face=.006;
 const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} differs from ${expected}`);
 for(const u of [-.08,0,.024,trough]) for(const v of [-.17,0,.008,.21]){
  near(h(u,v),h(u+.190,v));
  near(h(u,v),h(u+1.140,v));
  near(h(u,v),h(u,v+.330));
  near(h(u,v),h(u,v+.660));
 }
 near(h(crest,0)-h(trough,0),.022);
 near(h(trough,face)-h(trough,0),.030);
 near(h(crest,face),.052);
 assert.ok(h(0,0)<h(crest,0),'shallow fold between the crest shoulders');
 assert.ok(c.finneraCourseOffset(trough)<c.finneraCourseOffset(crest),'the wide trough projects towards the eave');
});

test('Andalucia follows the supplied drawing: 1085 mm coverage, R70 and R18, and 350 mm courses',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8'), start=html.indexOf('/* tile profile */');
 const context=vm.createContext({});
 vm.runInContext(html.slice(start,html.indexOf('/* end tile profile */',start)),context);
 const a=context.andaluciaSection(), h=context.andaluciaHeight, wave=context.andaluciaWave;
 const near=(actual,expected,tolerance=1e-9)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} differs from ${expected}`);
 near(a.pitch*4,1.085);
 near(a.pitch-2*a.waveEnd,.139,.0002);
 near(a.crestRadius,.070);
 near(a.footRadius,.018);
 near(a.course,.350);
 near(a.firstStep,.025);
 const trough=a.pitch/2;
 near(wave(0)-wave(trough),.030);
 near(h(trough,a.firstStep+a.face)-h(trough,a.firstStep),.020);
 near(h(0,a.firstStep+a.face),.050);
 for(const u of [-.08,0,.048,.075,trough]) for(const v of [-.17,0,.026,.210]){
  near(h(u,v),h(u+a.pitch,v));
  near(h(u,v),h(u,v+a.course));
 }
 assert.ok(context.andaluciaCourseOffset(0)>context.andaluciaCourseOffset(trough),'the step curves upslope across the crest');
 for(const join of [a.crestEnd,a.waveEnd]){
  const shift=1e-5;
  near((wave(join)-wave(join-shift))/shift,(wave(join+shift)-wave(join))/shift,.003);
 }
});

test('Adamante repeats five 30 mm waves across 1125 mm and uses 30 mm steps on 350 mm courses',()=>{
 const html=fs.readFileSync('prototype/index.html','utf8'), start=html.indexOf('/* tile profile */');
 const context=vm.createContext({});
 vm.runInContext(html.slice(start,html.indexOf('/* end tile profile */',start)),context);
 const a=context.adamanteSection(), h=context.adamanteHeight, wave=context.adamanteWave;
 const near=(actual,expected,tolerance=1e-9)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} differs from ${expected}`);
 near(a.pitch,.225);
 near(5*a.pitch,1.125);
 near(a.course,.350);
 near(2*a.crestHalf,.085);
 near(a.pitch-2*a.panStart,.110);
 const trough=a.pitch/2;
 near(wave(0)-wave(trough),.030);
 near(h(trough,a.firstStep+a.face)-h(trough,a.firstStep),.030);
 near(h(0,a.firstStep+a.face),.060);
 for(const u of [-.08,0,.043,.053,trough]) for(const v of [-.17,0,.103,.210]){
  near(h(u,v),h(u+a.pitch,v));
  near(h(u,v),h(u,v+a.course));
 }
 assert.ok(context.adamanteCourseOffset(0)>context.adamanteCourseOffset(trough),'the step curves upslope across the crest');
 for(const join of [a.crestHalf,a.panStart]){
  const shift=1e-6;
  near((wave(join)-wave(join-shift))/shift,(wave(join+shift)-wave(join))/shift,.001);
 }
});

test('Bavaria: 255 mm pitch, 44 mm wave, 30 mm step (74 mm profile), round convex crest, R60 into a flat pan',()=>{
 const s=fs.readFileSync('prototype/index.html','utf8'),a=s.indexOf('/* tile profile */');
 const c=vm.createContext({});vm.runInContext(s.slice(a,s.indexOf('/* end tile profile */',a))+';globalThis.h=bavariaHeight;globalThis.B=bavariaSection();',c);const h=c.h,B=c.B;
 const mid=.2;// середина ряда: ступень уже сошла на нет
 for(const u of [0,.05,.1,.17])for(const v of [.01,.1,.3]){
  assert.ok(Math.abs(h(u,v)-h(u+.255,v))<1e-10);assert.ok(Math.abs(h(u,v)-h(u,v+.35))<1e-10);
  assert.ok(Math.abs(h(u,v)-h(u+1.02,v))<1e-10,'4 waves on the 1020 mm useful width');
 }
 const trough=h(.1275,mid);
 assert.ok(Math.abs(h(0,mid)-trough-.044)<1e-9,'wave height 44 mm');
 assert.ok(Math.abs(h(.1275,.35*.06)-h(.1275,0)-.030)<1e-9,'course step 30 mm');
 assert.ok(Math.abs(h(0,.35*.06)-h(.1275,0)-.074)<1e-9,'full profile height 74 mm');
 // гребень выпуклый от вершины до перегиба: без плоской вершины и прямых участков
 assert.ok(h(0,mid)-h(.012,mid)>.0004,'crest has no flat top');
 for(let u=.002;u<=B.a1-.002;u+=.002) assert.ok(h(u-.002,mid)+h(u+.002,mid)-2*h(u,mid)<-1e-7,'crest is convex at '+u.toFixed(3));
 for(let u=.1095;u<=.1455;u+=.004) assert.ok(Math.abs(h(u,mid)-trough)<1e-9,'flat pan 36 mm');
 assert.ok(Math.abs(B.Rt-.060)<1e-12,'R60 into the pan');
  // самый крутой участок — точка перегиба между дугами, около 44°
 const slope=(h(B.a1-.0001,mid)-h(B.a1+.0001,mid))/.0002;
 assert.ok(Math.abs(Math.atan(slope)*180/Math.PI-43.8)<0.5,'flank angle');
 for(let u=.001;u<.127;u+=.0005){const d1=(h(u,mid)-h(u-.0005,mid))/.0005,d2=(h(u+.0005,mid)-h(u,mid))/.0005;assert.ok(Math.abs(d1-d2)<.05,'no kink at '+u.toFixed(4));}
});
