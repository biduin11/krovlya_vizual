const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function load(){
 const html=fs.readFileSync('prototype/index.html','utf8');
 const start=html.indexOf('/* configuration helpers */');
 assert.ok(start>=0,'configuration helpers must exist');
 const code=html.slice(start,html.indexOf('/* end configuration helpers */',start));
 const facadeStart=html.indexOf('const EUROBRUS_OAK =');
 const facadeCode=html.slice(facadeStart,html.indexOf('const PLINTH',facadeStart));
 const context=vm.createContext({});
 const coats=html.slice(html.indexOf('const COATS ='),html.indexOf('const RAL ='));
 vm.runInContext(coats+facadeCode+code+';globalThis.api={encodeConfiguration,decodeConfiguration,facades:FACADE};',context);
 return context.api;
}
test('configuration round trips all options and camera',()=>{
 const api=load(), state={type:'hip',mat:'falz',coat:'matt',ral:'9003',W:14,L:5,H:7,A:55,O:.9,facade:9,plinth:3,frames:2,trims:false,snow:false,gutter:true,trees:false,hour:19.5,skyN:3,skyPos:.8,skylights:{'0:1':[1.25,2.5]},gutCol:'7024'};
 const camera={position:[20,15,30],target:[0,4,0]};
 const decoded=api.decodeConfiguration(api.encodeConfiguration(state,camera));
 assert.deepEqual(JSON.parse(JSON.stringify(decoded)),{state,camera});
});
test('standing seam pan variants survive links and reject unsupported variants',()=>{
 const api=load();
 for(const falzPan of ['plain','ribs','narrow','wide']){
  const state={mat:'falz',falzPan};
  assert.equal(api.decodeConfiguration(api.encodeConfiguration(state,null)).state.falzPan,falzPan);
 }
 assert.equal(api.decodeConfiguration(api.encodeConfiguration({mat:'falz',falzPan:'invalid'},null)).state.falzPan,undefined);
});
test('untrusted configurations discard invalid values and unknown properties',()=>{
 const api=load();const result=api.decodeConfiguration(encodeURIComponent(JSON.stringify({v:1,state:{type:'invalid',W:100,L:8,H:null,A:'55',trees:'false',ral:'<script>',skyN:1.5,mat:'falz',unknown:1},camera:{position:[Infinity,0,0],target:[0,0,0]}})));
 assert.equal(JSON.stringify(result.state),JSON.stringify({L:8,mat:'falz'}));assert.equal(result.camera,null);
});
test('broken or future-version links safely return defaults',()=>{
 const api=load();for(const input of ['%bad','null','',encodeURIComponent('{"v":2}'),encodeURIComponent('[]')]) assert.equal(api.decodeConfiguration(input),null);
});

test('skylight positions accept only supported window keys and finite coordinates',()=>{
 const api=load();
 const state={skylights:{'0:0':[1,2],'3:2':[-10,4],'4:0':[1,2],'0:3':[1,2],'1:0':[null,2],'2:0':[51,2],'2:2':[1,2,3]}};
 const decoded=api.decodeConfiguration(api.encodeConfiguration(state));
 assert.deepEqual(JSON.parse(JSON.stringify(decoded.state)),{skylights:{'0:0':[1,2],'3:2':[-10,4]}});
});

test('both new and original roofing profile links retain their profile',()=>{
 const api=load();
 for(const mat of ['tile','cascade','bavaria','finnera','andalucia','adamante','c21','prof','falz','falznastil','genoaCannoli','genevaCoffee','genevaRaisin']){
  assert.equal(api.decodeConfiguration(api.encodeConfiguration({mat},null)).state.mat,mat);
 }
});

test('facade links retain the palette indexes and discard invalid selections',()=>{
 const api=load();
 const indexFromLink=facade=>api.decodeConfiguration(api.encodeConfiguration({facade},null)).state.facade;
 for(const facade of [0,9,10,13,15,17,18,19,20,21,22]) assert.equal(indexFromLink(facade),facade);
 assert.equal(api.facades[9][2],'Серый камень');
 assert.deepEqual(Array.from(api.facades.slice(10),([kind])=>kind),[0,1,2,3,3,4,4,5,5,6,7,8,11]);
 for(const invalid of [-1,1.5,api.facades.length,'10']) assert.equal(indexFromLink(invalid),undefined);
});

test('ridge style is preserved in shared links and unknown styles are ignored',()=>{
 const api=load();
 for(const ridgeStyle of ['round','rect']){
  assert.equal(api.decodeConfiguration(api.encodeConfiguration({ridgeStyle},null)).state.ridgeStyle,ridgeStyle);
 }
 assert.equal(api.decodeConfiguration(api.encodeConfiguration({ridgeStyle:'invalid'},null)).state.ridgeStyle,undefined);
});

test('legacy roof vent links are migrated to a count',()=>{
 const api=load();
 for(const vent of [true,false]){
  assert.equal(api.decodeConfiguration(api.encodeConfiguration({vent},null)).state.ventN,Number(vent));
 }
 assert.equal(api.decodeConfiguration(api.encodeConfiguration({vent:'true'},null)).state.ventN,undefined);
});

test('vent count and coordinates are preserved and invalid placements are ignored',()=>{
 const api=load(), state={ventN:3,vents:{0:[1,-2,2.5],2:[3,1,3],3:[4,0,3],6:[0,0,3],1:[0,0,'3']}};
 const decoded=api.decodeConfiguration(api.encodeConfiguration(state,null)).state;
 assert.deepEqual(JSON.parse(JSON.stringify(decoded)),{ventN:3,vents:{0:[1,-2,2.5],2:[3,1,3]}});
 assert.equal(api.decodeConfiguration(api.encodeConfiguration({vent:true,ventN:0},null)).state.ventN,0);
});

test('per-slope counts and vent positions survive shared links',()=>{
 const api=load();
 const state={slopeWindows:[0,2,0,1],slopeVents:[2,0,0,1],vents:{'0:1':[0,2,3],'3:0':[3,1,3],'4:0':[3,1,3]}};
 const decoded=api.decodeConfiguration(api.encodeConfiguration(state,null)).state;
 assert.deepEqual(JSON.parse(JSON.stringify(decoded)),{...state,vents:{'0:1':[0,2,3],'3:0':[3,1,3]}});
 const invalid=api.decodeConfiguration(api.encodeConfiguration({slopeWindows:[4],slopeVents:[1,0.5]},null)).state;
 assert.equal(invalid.slopeWindows,undefined);
 assert.equal(invalid.slopeVents,undefined);
});

test('fence and both bay settings survive shared links',()=>{
 const api=load();
 for(const fence of ['none','corrugated','c8','falznastil','picket','siding','eurobrus','louver']) for(const fencePost of ['metal','stone']){
  const state={fence,fencePost,fenceRal:'6005',bayFaces:['front','left'],slopeDormers:[0,3]};
  const decoded=api.decodeConfiguration(api.encodeConfiguration(state,null)).state;
  assert.deepEqual(JSON.parse(JSON.stringify(decoded)),state);
 }
 const invalid=api.decodeConfiguration(api.encodeConfiguration({
  fence:'invalid',fencePost:3,fenceRal:'invalid',bayFaces:['front','front','garage'],slopeDormers:[1,4,'2']
 },null)).state;
 assert.deepEqual(JSON.parse(JSON.stringify(invalid)),{bayFaces:['front'],slopeDormers:[1]});
});

test('fence height survives shared links on the supported slider steps',()=>{
 const api=load();
 const readHeight = state => api.decodeConfiguration(api.encodeConfiguration(state,null)).state.fenceHeight;
 for(const fenceHeight of [1,1.9,2.35,3]){
  assert.equal(readHeight({fenceHeight}),fenceHeight);
 }
 assert.equal(readHeight({fenceHeight:2.34}),2.35);
 for(const fenceHeight of [0.95,3.05,'2.35',null]){
  assert.equal(readHeight({fenceHeight}),undefined);
 }
 assert.equal(readHeight({fence:'picket'}),undefined);
});

test('Eurobrus links migrate their old finish into the shared fence palette',()=>{
 const api=load();
 assert.equal(api.facades[21][2],'Сайдинг Евробрус, золотой дуб');
 const read=state=>JSON.parse(JSON.stringify(api.decodeConfiguration(api.encodeConfiguration(state,null)).state));
 for(const [eurobrusFinish,fencePattern] of [['oak','golden-oak'],['ral','solid']]){
  const state={facade:21,fence:'eurobrus',fenceRal:'8017'};
  assert.deepEqual(read({...state,eurobrusFinish,fencePattern:'01-green-grass'}),{...state,fencePattern});
 }
 assert.deepEqual(read({fence:'eurobrus',eurobrusFinish:'invalid'}),{fence:'eurobrus'});
 assert.deepEqual(read({fence:'siding',eurobrusFinish:'oak',fencePattern:'01-green-grass'}),{fence:'siding',fencePattern:'01-green-grass'});
});

test('C8 facade, fence and soffit survive shared links independently',()=>{
 const api=load();
 assert.equal(api.facades[22][2],'Профнастил С8, коричневый');
 for(const state of [{facade:22},{fence:'c8',fenceRal:'8017'},{soffit:'c8'},{facade:22,fence:'c8',soffit:'c8'}]){
  assert.deepEqual(JSON.parse(JSON.stringify(api.decodeConfiguration(api.encodeConfiguration(state,null)).state)),state);
 }
 assert.equal(api.decodeConfiguration(api.encodeConfiguration({soffit:'unknown'})).state.soffit,undefined);
});

test('fence prints survive shared links and old links retain their solid-color default',()=>{
 const api=load();
 const readPattern = state => api.decodeConfiguration(api.encodeConfiguration(state,null)).state.fencePattern;
 for(const fencePattern of ['solid','01-green-grass','golden-oak']){
  for(const fence of ['corrugated','c8','falznastil','picket','siding','eurobrus','louver']){
   assert.equal(readPattern({fence,fencePattern}),fencePattern);
  }
 }
 assert.equal(readPattern({fence:'corrugated'}),undefined);
 for(const fencePattern of ['02-weathered-print','03-silver-slate','04-beige-stone','unknown']){
  assert.equal(readPattern({fence:'corrugated',fencePattern}),undefined);
 }
});

test('Rooftop Бархат retains its five RAL colors and falls back to RAL 8004',()=>{
 const api=load();
 for(const ral of ['8004','8017','7024','8019','9005','9003',undefined]){
  const state={coat:'rooftopBarhat',ral};
  const decoded=api.decodeConfiguration(api.encodeConfiguration(state,null));
  assert.equal(decoded.state.coat,'rooftopBarhat');
  assert.equal(decoded.state.ral,ral===undefined || ral==='9003' ? '8004' : ral);
 }
});
