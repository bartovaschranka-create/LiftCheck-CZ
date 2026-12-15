const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const candidate = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const baseline = execFileSync('git', ['show', 'origin/main:index.html'], {cwd:root, encoding:'utf8'});

function block(source, start, end){
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'Missing block: ' + start);
  return source.slice(a,b);
}
function harness(source){
  const code = block(source,'const COMMON_SECTIONS','const introSteps')
    + block(source,'const REVIZE_A_COMMON','const REVIZE_ELECTRO')
    + block(source,'function revizeAllA(type)','const REVIZE_LOCAL_KEY')
    + source.match(/function inferRevizeDeviceType\(text\)[^\n]+/)[0]
    + `
function normalizeSearchText(v){return String(v||'').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/\\s+/g,'').trim();}
function revizeHasElectricalEquipment(){return true;}
function revizeYesNoValue(v){if(!String(v||'').trim())return '';return ['NE','BEZ','NO','FALSE','0'].includes(String(v).toUpperCase())?'NE':'ANO';}
return {getSectionsForRecord,revizeAllA,revizeAllB,labels:typeof liftMechanismLabels==='function'?liftMechanismLabels:null};`;
  return new Function(code)();
}
const previous = harness(baseline), updated = harness(candidate);
const cases = [
  ['Genie GS-5390','scissor'],['JLG ES1932','scissor'],
  ['JLG 450 AJ','articulated'],['Genie Z-45','articulated'],['Skyjack SJ45 AJ+','articulated'],
  ['JLG 660 SJ','telescopic'],['JLG Toucan 10E','mast'],['JLG Toucan 12E','mast'],
  ['Niftylift 120T','trailer'],['Ommelift 1700 EXBP','trailer'],
  ['Manitou MRT1840','telehandler'],['Manitou MRT1845','telehandler'],
  ['260MRT','scissor'],['Neznámý model XYZ','unknown'],['JLG ES1530L','scissor'],
  ['1532 R','scissor'],['MT625','telehandler'],['1300 EB-P','trailer']
];
let verified = 0;
for(const [model, kind] of cases){
  // Both existing completed records and drafts use the same presentation path.
  for(const draft of [false,true]){
    const record = {
      id:'original-id',protokol:'123RZ/25',datum:'2025-01-03',datum_kontroly:'2025-01-03',savedAt:'2025-01-03T12:00:00Z',draft,
      typ:model,model,typ_zarizeni:'scissor',skupina:'B/3',norma:'Původní norma',staticka_zatez:'Původní zatížení',deck:'ANO',
      checks:{A_scissor:'NE',A_kloub:'NE',A_teleskop:'NE',A_sloup:'NE',B_spec:'NE'},
      notes:{A_scissor:'Původní závada',A_sloup:'Původní poznámka'},
      C5:'NE',C5_p:'Původní závada',issuePhotos:{C5:[{url:'https://example.test/original.jpg'}]},
      photos:[{url:'https://example.test/original.jpg'}],techSignature:'original-signature'
    };
    const before = JSON.stringify(record);
    const quarterly = updated.getSectionsForRecord(record);
    const a = updated.revizeAllA(record), b = updated.revizeAllB(record);
    assert.equal(updated.labels(record).type,kind,model);
    assert.equal(quarterly.C.find(item=>item.k==='C5').l,updated.labels(record).damage,model);
    assert.equal(a.some(row=>/nůžkov/i.test(row[1])),kind==='scissor',model);
    assert.equal(b.some(row=>/nůžkov/i.test(row[1])),kind==='scissor',model);
    assert.deepEqual(a.map(row=>row[0]),previous.revizeAllA(record).map(row=>row[0]),'Revision A keys: '+model);
    assert.deepEqual(b.map(row=>row[0]),previous.revizeAllB(record).map(row=>row[0]),'Revision B keys: '+model);
    assert.deepEqual(a.map(([key])=>record.checks[key]),previous.revizeAllA(record).map(([key])=>record.checks[key]),'Existing negative answers: '+model);
    assert.deepEqual(Object.fromEntries(Object.entries(quarterly).map(([key,rows])=>[key,rows.map(row=>row.k)])),Object.fromEntries(Object.entries(previous.getSectionsForRecord(record)).map(([key,rows])=>[key,rows.map(row=>row.k)])),'Quarterly keys: '+model);
    assert.equal(JSON.stringify(record),before,'Existing record was changed: '+model);
    if(kind==='mast')assert.ok(a.some(row=>/zdvihacích řetězů/.test(row[1])),'Toucan chains missing');
    verified++;
  }
}
// Test natural types, not only historical records incorrectly marked scissor.
for(const [model,type] of cases.filter(([,type])=>!['unknown','telehandler'].includes(type))){
  const record={model,typ:model,typ_zarizeni:type,checks:{},deck:'NE'};
  assert.deepEqual(updated.revizeAllA(record).map(row=>row[0]),previous.revizeAllA(record).map(row=>row[0]),model);
  assert.deepEqual(updated.revizeAllB(record).map(row=>row[0]),previous.revizeAllB(record).map(row=>row[0]),model);
}
// Rendering completed archive records and printing route through these same functions.
assert.ok(block(candidate,'function renderPaper(r)','// Keep the renderer').includes('getSectionsForRecord(r)'));
assert.ok(candidate.includes('rows(revizeAllA(r))'));
assert.ok(candidate.includes('rows(revizeAllB(r))'));
assert.ok(candidate.includes('revizeCheckRows(revizeAllA(r),r'));
for(const script of candidate.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi))new Function(script[1]);
console.log('mechanism-labels: '+verified+' completed/draft cases, original negative answers, keys, IDs, dates, groups, loads, notes, photos and archive rendering paths passed');
