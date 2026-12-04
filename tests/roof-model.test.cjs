const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../prototype/index.html'), 'utf8');
const modelSource = html.slice(html.indexOf('function roofModel(){'), html.indexOf('/* ================= сборка'));
const liftSource = html.slice(html.indexOf('  const lift = new THREE.Vector3'), html.indexOf('  kit = { area:'));
const spanSource = html.slice(html.indexOf('function spanAt('),html.indexOf('function placeSkylight('));
// Only roofModel's vector operations are needed; no renderer or network dependency.
class Vector3 {
  constructor(x=0,y=0,z=0){ Object.assign(this,{x,y,z}); }
  add(v){ this.x+=v.x; this.y+=v.y; this.z+=v.z; return this; }
  clone(){ return new Vector3(this.x,this.y,this.z); }
  lerp(v,t){
    this.x+=(v.x-this.x)*t; this.y+=(v.y-this.y)*t; this.z+=(v.z-this.z)*t;
    return this;
  }
}

test('roof vent fits a small mansard when preferred heights miss the usable interval', () => {
  const context = vm.createContext({
    THREE:{Vector3}, S:{type:'gambrel',W:5,L:5,H:3.2,A:10,O:.2}, skylightMeshes:[], roofVents:[]
  });
  const ventSource = html.slice(html.indexOf('function overlapsVent('),html.indexOf('function addRoofVent('));
  vm.runInContext(modelSource+spanSource+ventSource+';globalThis.M=roofModel();',context);
  const slopes = context.M.slopes.map(pts => {
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),zs=pts.map(p=>p.z);
    const top=Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
    const width=Math.max(...zs)-Math.min(...zs);
    return {n:{x:1,z:0},uv:[[0,0],[width,0],[width,top],[0,top]]};
  });
  const vent=context.findRoofVent(slopes);
  assert.ok(vent,'enabled vent must be placed on an available slope');
  assert.ok(vent.point.every(Number.isFinite));
  const top=Math.max(...vent.s.uv.map(([,v])=>v));
  assert.ok(vent.point[1]>=1.2 && vent.point[1]<=top-.52);
});

test('roof dormer fits a wide slope and reserves room for nearby roof fixtures', () => {
  const context = vm.createContext({});
  vm.runInContext(spanSource, context);
  const s = {V:{x:0,y:0.5,z:Math.sqrt(0.75)}, uv:[[-4,0],[4,0],[1,5],[-1,5]], hasSnowGuard:true};
  s.dormer = context.dormerLayout(s);
  assert.ok(s.dormer);
  const {u,low,front,sideBack,ridgeBack} = s.dormer;
  assert.ok(front>1 && low<sideBack && sideBack<ridgeBack && ridgeBack<5);
  assert.equal(context.overlapsDormer(s,[u,low],0.4,0.6),true);
  assert.equal(context.overlapsDormer(s,[u+2.2,low],0.4,0.6),false);
  assert.equal(context.dormerLayout({...s,V:{x:0,y:0.17,z:0.98}}),null);
});

test('moving a roof fixture saves its position and respects slope limits and collisions', () => {
  const slope = { uv: [[-5,0],[5,0],[5,5],[-5,5]] };
  const skylight = { s:slope, frame:{}, lo:1, hi:4, point:[0,2], key:'1:0' };
  const vent = { s:slope, lo:1, hi:4, point:[2,2], key:'1:0', slopeIndex:1 };
  const state = { skylights:{}, vents:{} };
  const rendered = [];
  const context = vm.createContext({
    THREE:{ MathUtils:{ clamp:(value,min,max)=>Math.max(min,Math.min(max,value)) } },
    S:state, skylightMeshes:[skylight], roofVents:[vent],
    placeSkylight:item=>rendered.push(item), placeVent:item=>rendered.push(item)
  });
  const ventRules = html.slice(html.indexOf('function overlapsVent('),html.indexOf('function findRoofVent('));
  const movement = html.slice(html.indexOf('function moveRoofItem('),html.indexOf("canvas.addEventListener('pointermove'"));
  vm.runInContext(spanSource + ventRules + movement, context);

  assert.equal(context.moveRoofItem(skylight,0.1,2),true);
  assert.equal(state.skylights['1:0'],skylight.point);
  assert.equal(skylight.point[0],0.1);
  assert.equal(context.moveRoofItem(skylight,1.9,2),false);
  assert.equal(skylight.point[0],0.1);
  assert.equal(context.moveRoofItem(skylight,-10,2),true);
  assert.equal(skylight.point[0],-4.16);
  assert.equal(context.moveRoofItem(skylight,-11,2),false);
  assert.equal(context.moveRoofItem(vent,2,2.1),true);
  assert.deepEqual(Array.from(state.vents['1:0']),[1,2,2.1]);
  assert.deepEqual(rendered,[skylight,skylight,vent]);
});

for (const type of ['shed','gable','hip','pyramid','gambrel']) {
  test(`${type}: roof lift preserves shape and eave detection across parameter limits`, () => {
    for(const [W,L] of [[8,10],[14,5],[5,5],[14,18]]) for(const A of [10,30,55]) for(const O of [.2,.9]) {
      const context = vm.createContext({THREE:{Vector3}, S:{type,W,L,H:3.2,A,O}});
      vm.runInContext(modelSource + ';globalThis.M=roofModel();', context);
      const {M} = context;
      const before = new Map([...M.slopes.flat(), ...M.ridges.flat()].map(p=>[p,p.y]));
      vm.runInContext(liftSource, context);
      for(const [p,y] of before) assert.ok(Math.abs(p.y-y-.04)<1e-9, `${type} vertex must move exactly 4 cm`);
      let eaves=0;
      for(const pts of M.slopes) for(let i=0;i<pts.length;i++) {
        const a=pts[i],b=pts[(i+1)%pts.length];
        if(Math.abs(a.y-b.y)<1e-3 && Math.abs(a.y-M.y0)<1e-3) eaves++;
      }
      assert.equal(eaves, {shed:1,gable:2,hip:4,pyramid:4,gambrel:2}[type]);
    }
  });
}

test('ridge caps are placed on four lower corner ends only on hip and pyramid roofs', () => {
  const endSource = html.slice(html.indexOf('function ridgeEaveEnd('),html.indexOf('function addRidgeEndCap('));
  const context = vm.createContext({THREE:{Vector3}});
  vm.runInContext(modelSource+endSource,context);
  for(const type of ['shed','gable','hip','pyramid','gambrel']) for(const [W,L] of [[8,10],[14,5],[5,5]]){
    context.S={type,W,L,H:3.2,A:35,O:.5};
    const model = context.roofModel();
    const ends = model.ridges.map(([a,b])=>{
      const end = context.ridgeEaveEnd(type,a,b,model.y0);
      assert.equal(context.ridgeEaveEnd(type,b,a,model.y0),end);
      return end;
    }).filter(Boolean);
    assert.equal(ends.length,['hip','pyramid'].includes(type) ? 4 : 0,type);
    assert.equal(new Set(ends.map(({x,z})=>`${Math.sign(x)},${Math.sign(z)}`)).size,ends.length);
    for(const end of ends){
      assert.ok(Math.abs(Math.abs(end.x)-(W/2+model.effectiveOverhang))<1e-8,type);
      assert.ok(Math.abs(Math.abs(end.z)-(L/2+model.effectiveOverhang))<1e-8,type);
    }
  }
});

test('C8 soffit covers the overhang ring without covering walls on every roof shape', () => {
  const profile = html.slice(html.indexOf('function c8Section('),html.indexOf('// Assembled standing seam'));
  const soffit = html.slice(html.indexOf('function clipSoffit('),html.indexOf('function addC8Soffit('));
  const context = vm.createContext({THREE:{Vector3}});
  vm.runInContext(modelSource+profile+soffit,context);
  for(const type of ['shed','gable','hip','pyramid','gambrel']) for(const [W,L] of [[8,10],[14,5],[5,5]]){
    context.S={type,W,L,H:3.2,A:30,O:.5};
    const model = context.roofModel();
    const O = model.effectiveOverhang;
    let area = 0;
    for(const slope of model.slopes){
      for(const {points,axis} of context.c8SoffitStrips(slope,W,L)){
        const vertices = context.c8SoffitVertices(points,axis);
        for(let i=0;i<vertices.length;i+=9){
          const [ax,ay,az,bx,by,bz,cx,cy,cz] = vertices.slice(i,i+9);
          const x = (ax+bx+cx)/3, z = (az+bz+cz)/3;
          assert.ok(Math.abs(x)>=W/2-1e-8 || Math.abs(z)>=L/2-1e-8, type);
          assert.ok([ay,by,cy].every(Number.isFinite), type);
          const downwardArea = ((bx-ax)*(cz-az)-(bz-az)*(cx-ax))/2;
          assert.ok(downwardArea>0, type);
          area += downwardArea;
        }
      }
    }
    assert.ok(Math.abs(area-((W+2*O)*(L+2*O)-W*L))<1e-7, type);
  }
});

test('changing material and RAL updates the scene caption immediately', () => {
  const elements = new Map();
  const material = () => ({color:{set(){} }});
  const context = vm.createContext({
    THREE:{Vector3}, roofSurfaceMeshes:[], skylightMeshes:[], needsRender:false,
    document:{getElementById(id){if(!elements.has(id)) elements.set(id,{children:[]});return elements.get(id);}},
    roofMat:material(), trimMat:material(), roofBackingMat:material(), wallMat:material(), plinthMat:material(),
    frameMat:material(), fenceMetalMat:material(), gutterMat:material(), doorMat:material(),
    updateFencePattern(){},
    U:{uProfile:{},uPer:{},uHeight:{},uCoatingGrainScale:{},uFalzPan:{}}, WU:{uKind:{}}
  });
  const data = html.slice(html.indexOf('const S ='), html.indexOf('/* configuration helpers */'));
  const look = html.slice(html.indexOf('function updateStats('), html.indexOf('/* ================= UI'));
  const profiles = html.slice(html.indexOf('/* tile profile */'), html.indexOf('/* end tile profile */'));
  vm.runInContext(data + modelSource + profiles + look + ";S.mat='falz';S.ral='9003';applyLook();", context);
  assert.match(elements.get('stats').innerHTML, /Фальц, RAL 9003/);
  vm.runInContext("S.coat='rooftopBarhat';applyLook();", context);
  assert.match(elements.get('stats').innerHTML, /Rooftop Бархат, RAL 8004/);
  assert.ok(context.U.uCoatingGrainScale.value > 1);
});

test('rapid slider changes build once per frame using the latest state', () => {
  const frames=[];const built=[];
  const context=vm.createContext({tileQuality:'detail',requestAnimationFrame:cb=>frames.push(cb),build:()=>built.push(context.value)});
  const scheduling=html.slice(html.indexOf('let pendingBuild'),html.indexOf('// ширина ската'));
  vm.runInContext(scheduling+';scheduleBuild();value=1;scheduleBuild();value=2;',context);
  assert.equal(frames.length,1);
  frames.shift()();
  assert.deepEqual(built,[2]);
  vm.runInContext('scheduleBuild()',context);
  assert.equal(frames.length,1);
});


test('mansard eaves remain above 1.8 m at the smallest wall height', () => {
  const context=vm.createContext({THREE:{Vector3},S:{type:'gambrel',W:14,L:18,H:2.6,A:55,O:.9}});
  vm.runInContext(modelSource+';globalThis.M=roofModel()',context);
  assert.ok(context.M.y0>=1.8,'eaves must remain above the minimum clearance');
  assert.ok(context.M.effectiveOverhang>=.2 && context.M.effectiveOverhang<.9);
});

test('idle scene renders once and redraws after changes or camera movement',()=>{
  let frame,renders=0,moved=false;
  const context=vm.createContext({
    renderer:{setAnimationLoop(cb){frame=cb},render(){renders++}},
    controls:{autoRotate:false,update:()=>moved},
    sky:{position:{copy(){}}},camera:{position:{}},scene:{},needsRender:true,roofItemDrag:null
  });
  const start=html.lastIndexOf('renderer.setAnimationLoop(');
  vm.runInContext(html.slice(start,html.indexOf('} catch(error)',start)),context);
  frame();frame();frame();assert.equal(renders,1);
  context.needsRender=true;frame();assert.equal(renders,2);
  moved=true;frame();assert.equal(renders,3);
  moved=false;context.controls.autoRotate=true;frame();frame();assert.equal(renders,5);
});
