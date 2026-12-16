const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const block=(start,end)=>{
  const a=html.indexOf(start), b=html.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,`Missing source ${start}`);
  return html.slice(a,b);
};
const run=(code,context={})=>{vm.createContext(context);vm.runInContext(code,context);return context;};

// Renaming the battery item preserves its key, answer, notes, photos and electrical variant.
{
  const rows=[{serial:'gs90d - 3766',model:'GS-5390',drive:'Diesel'},{serial:'ELEC',model:'GS-3246DC',drive:'Bateriový'}];
  const c=run(block('function quarterlyIsDiesel(', 'const introSteps'),{
    normalizeModelKey:v=>String(v||'').trim().toUpperCase(),
    normalizeSerial:v=>String(v||'').replace(/\s/g,'').toLowerCase(),
    revizeMachineRows:()=>rows,
    detectProtocolType:()=> 'scissor',
    COMMON_SECTIONS:{A:[],B:[],D:[{k:'D14',l:'Hydraulický olej'},{k:'D15',l:'Předepsané množství elektrolytu',desc:true}]},
    SECTION_VARIANTS:{scissor:{C:[],E:[]}},
    cloneSectionItems:a=>a.map(x=>({...x})),
    renumberControlSections:x=>x,
    addTiltOrLevelCheck:x=>x
  });
  const record={vc:'GS90D - 3766',typ:'GS-5390',D15:'ANO',D15_p:'Baterie v pořádku',issuePhotos:{D15:{url:'photo'}}};
  const before=JSON.stringify(record);
  assert.equal(c.getSectionsForRecord(record).D[1].l,'Kontrola baterie');
  assert.equal(c.getSectionsForRecord({vc:'ELEC',typ:'GS-3246DC'}).D[1].l,'Předepsané množství elektrolytu');
  assert.equal(c.quarterlyIsDiesel({typ:'unknown',chargerPresent:'BEZ'}),false);
  rows.push({serial:'ONLY-QUARTERLY',model:'GS-5390',drive:''});
  assert.equal(c.quarterlyIsDiesel({vc:'ONLY-QUARTERLY',typ:'GS-5390'}),true,'missing serial drive may use unambiguous model evidence');
  rows.push({serial:'CONFLICT',model:'GS-5390',drive:'Bateriový'});
  assert.equal(c.quarterlyIsDiesel({typ:'GS-5390'}),false,'ambiguous drive must not be guessed');
  assert.equal(c.quarterlyIsDiesel({vc:'ELEC',pohon:'Diesel'}),true,'explicit drive takes priority');
  assert.equal(JSON.stringify(record),before);
}
// Existing archive aliases are read, never migrated or deleted; titles are escaped at rendering.
{
  const c=run(block('function repairArchiveTitle(', 'function renderRepairSavedList'),{
    repairFirstValue:(r,keys)=>keys.map(k=>r[k]).find(v=>v!=null&&String(v).trim())||''
  });
  assert.equal(c.repairArchiveTitle({vc:'GS90D-3766'}),'GS90D-3766');
  assert.equal(c.repairArchiveTitle({vyrobni_cislo:'LEGACY'}),'LEGACY');
  assert.equal(c.repairArchiveTitle({}),'Zápis o opravě / pravidelném servisu');
  assert.ok(!block('function renderRepairSavedList(', 'function openRepairArchiveModal').includes("'Z&aacute;pis"));
  assert.ok(block('function renderRepairSavedList(', 'function openRepairArchiveModal').includes('escapeHtml(repairArchiveTitle(r))'));
}
// Quarterly navigation commits the user's spelling and keeps lookup identity unchanged.
{
  const input={value:'GS90D - 3766'}, rec={vc:'gs90d - 3766',id:'same-id'};
  const c=run(block('function normalizeQuarterlyStepValue(', 'async function saveQuarterlyEditedProtocolFromWizard'),{
    rec,stepIndex:0,getStepsForRecord:()=>[{k:'vc'}],
    document:{getElementById:id=>id==='mainInput'?input:null},normalizeCanonicalBranch:x=>x
  });
  c.syncQuarterlyCurrentStepInputs();
  assert.equal(rec.vc,input.value);assert.equal(rec.id,'same-id');
  const serial=run(block('function normalizeSerial(', 'function archiveSerialKey'));
  assert.equal(serial.normalizeSerial(rec.vc),serial.normalizeSerial('gs90d-3766'));
  assert.ok(block('function applyRevizeDefaultsFromSerial(', 'function arrangeRevizeDeviceFirst').includes("set('rz_vyrobni_cislo', serial, true)"));
}
// Weekly editing includes saved Tuesday and current Friday; does not mutate schedule records.
{
  const elements={workPlanEditingWeek:{},workPlanDate:{value:'2026-12-11'},workPlanTech:{value:'Test Technik'},workPlanPlace:{value:'Friday'},workPlanNote:{value:'Rozpracováno'}};
  const schedule=[{id:'tue',date:'2026-12-08',technician:'Test Technik',place:'Tuesday'}];
  const before=JSON.stringify(schedule);
  const c=run(block('function renderWorkPlanEditingWeek(', "document.getElementById('workPlanFormWrap')?.addEventListener"),{
    document:{getElementById:id=>elements[id]},scheduleData:schedule,editingWorkPlanId:null,syncWorkExtraPlacesFromRows(){},
    parseCzechDateInput:x=>x,parseExtraPlaces:()=>[],
    startOfWeek:()=>new Date(2026,11,7),addDays:(date,n)=>new Date(date.getFullYear(),date.getMonth(),date.getDate()+n),
    ymd:d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,
    formatDateLong:x=>x,escapeHtml:x=>x,getWorkPlanPlaceLabels:r=>[r.place].filter(Boolean)
  });
  c.renderWorkPlanEditingWeek();
  assert.ok(elements.workPlanEditingWeek.innerHTML.includes('Tuesday'));
  assert.ok(elements.workPlanEditingWeek.innerHTML.includes('Friday'));
  assert.equal((elements.workPlanEditingWeek.innerHTML.match(/work-editing-day/g)||[]).length,7);
  assert.equal(JSON.stringify(schedule),before);
  assert.ok(block('function showSection(', 'function formatHumanDate').includes("scheduleOverviewUpdate('home-navigation')"));
}
function storage(){const map=new Map([['draft','keep'],['outbox-photo','keep']]);return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};}
// Execute the actual update controller: active work blocks click/timer/controllerchange,
// then updates automatically after closing the form without touching draft/outbox data.
{
  const callbacks={}, intervals=[], timeouts=[];
  const button={addEventListener:(name,fn)=>callbacks.button=fn};
  const banner={classList:{add(){},remove(){}}};
  const c={console,URL,Date,Map,protocolSaveInProgress:false,revizeSaveInProgress:false,faultSaveInProgress:false,partSaveInProgress:false,workPlanSaveInProgress:false,unsavedPartRecord:null,versionedRecordWrites:new Map(),blocked:true,
    document:{hidden:false,getElementById:id=>id==='appUpdateBanner'?banner:button,querySelector:()=>c.blocked?{}:null,addEventListener(){}},
    navigator:{serviceWorker:{addEventListener:(event,fn)=>callbacks[event]=fn}},
    localStorage:storage(),sessionStorage:storage(),
    location:{href:'https://example.test/liftcheck/index.html',reload:()=>callbacks.reloaded=true,replace:url=>callbacks.replaced=url},
    setTimeout:(fn,ms)=>{timeouts.push({fn,ms});return 1},clearTimeout(){},setInterval:(fn,ms)=>intervals.push({fn,ms}),
    window:{addEventListener(){}}
  };
  c.window.localStorage=c.localStorage;
  run(html.slice(html.lastIndexOf("if ('serviceWorker' in navigator)"),html.lastIndexOf('</script>')),c);
  callbacks.button();
  assert.equal(callbacks.reloaded,undefined);
  callbacks.controllerchange();
  intervals.find(x=>x.ms===3000).fn();
  assert.equal(callbacks.reloaded,undefined);
  c.blocked=false;
  intervals.find(x=>x.ms===3000).fn();
  assert.equal(callbacks.reloaded,true);
  for(const store of [c.localStorage,c.sessionStorage]){
    assert.equal(store.getItem('draft'),'keep');assert.equal(store.getItem('outbox-photo'),'keep');
  }
}
(async()=>{
  const handlers={},deleted=[],cached=new Map([['./index.html',new Response('old cached app')]]);
  let online=true,skip=0;
  run(sw,{
    self:{location:{origin:'https://example.test'},addEventListener:(event,fn)=>handlers[event]=fn,clients:{claim:async()=>{}},skipWaiting:()=>skip++},
    caches:{open:async()=>({match:async key=>cached.get(key),put:async(key,value)=>cached.set(key,value),addAll:async()=>{}}),keys:async()=>['foreign-data','liftcontrol-cz-v1-6-5-138',require('../version.json').cacheName],delete:async key=>deleted.push(key)},
    fetch:async()=>{if(!online)throw Error('offline');return new Response('new online app')},
    Request:class{constructor(path,options){this.path=path;this.options=options}},URL,console,setTimeout,clearTimeout,AbortController
  });
  let pending;handlers.install({waitUntil:p=>pending=p});await pending;
  assert.equal(skip,0,'installation must not force a controllerchange while a form is open');
  handlers.message({data:{type:'SKIP_WAITING'}});assert.equal(skip,1);
  handlers.activate({waitUntil:p=>pending=p});await pending;
  assert.deepEqual(deleted,['liftcontrol-cz-v1-6-5-138']);
  let response;const event={request:{url:'https://example.test/index.html?v=5.138',method:'GET',mode:'navigate'},waitUntil(){},respondWith:p=>response=p};
  handlers.fetch(event);assert.equal(await (await response).text(),'new online app');
  online=false;handlers.fetch(event);assert.equal(await (await response).text(),'new online app','offline keeps last successful shell');
  const version=JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8'));
  assert.ok(html.includes(`APP_CURRENT_VERSION = '${version.version}'`));assert.ok(sw.includes(version.cacheName));
  assert.ok(!html.includes('<h2>LiftControl CZ</h2>'));
  assert.ok(html.includes('Vytvořeno v aplikaci LiftCheck CZ'));
  console.log('production-seven-fixes: serial identity, legacy archive, diesel/electric battery, weekly overview, guarded update, offline shell and cache preservation passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
