'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const file=path.join(__dirname,'../alpha/Restriction_Manager_Guided_Alpha.user.js');
const src=fs.readFileSync(file,'utf8');
new vm.Script(src,{filename:file});
const a=require(file);
// 4.0.2: Advanced Calendar wizard helpers (fake DOM).
const calWiz={
 find:(dlg,tag,pred)=>dlg.querySelectorAll(tag).find(pred),
 inp:(dlg,key,val)=>dlg.querySelectorAll('input').find(i=>i.dataset&&i.dataset[key]===val),
 fire:(el,ev)=>{for(const fn of (el.listeners[ev]||[]))fn({});},
 set:(dlg,key,val,value,ev='input')=>{const el=calWiz.inp(dlg,key,val);assert.ok(el,'Calendar wizard input '+key+'='+val+' missing on step '+dlg.dataset.guidedCalStep);el.value=value;calWiz.fire(el,ev);return el;},
 err:dlg=>(calWiz.find(dlg,'p',p=>p.dataset?.guidedCalStepError==='true')||{}).textContent||'',
 next:dlg=>{const b=calWiz.find(dlg,'button',b=>b.dataset?.guidedCalNext==='true');
  assert.ok(b,'Next button missing on step '+dlg.dataset.guidedCalStep);
  assert.equal(b.disabled,false,'Next must be enabled on step '+dlg.dataset.guidedCalStep+': '+calWiz.err(dlg));b.click();},
 to:(dlg,step)=>{for(let g=0;g<8&&dlg.dataset.guidedCalStep!==step;g++)calWiz.next(dlg);
  assert.equal(dlg.dataset.guidedCalStep,step,'Calendar wizard must reach step '+step);},
 type:(dlg,t)=>{const r=calWiz.inp(dlg,'guidedCalTypeOption',t);assert.ok(r,'Type option '+t);r.checked=true;calWiz.fire(r,'change');},
 save:dlg=>{const b=calWiz.find(dlg,'button',b=>b.dataset?.guidedCalSaveBtn==='true');assert.ok(b,'Save button missing on step '+dlg.dataset.guidedCalStep);
  assert.equal(b.disabled,false,'Save must be enabled: '+dlg.querySelectorAll('p').filter(p=>p.dataset?.guidedCalendarPreviewError).map(p=>p.textContent).join('|'));b.click();}
};
function assertSingleGatedWriteEntry(){
 const matches=src.match(/\bupdateSegment\s*\(/g)||[];
 assert.equal(matches.length,1,'Phase 3 allows exactly one gated updateSegment call site');
 const fnStart=src.indexOf('async function executeControlledSegmentWrite(');
 const fnEnd=src.indexOf('async function readPermits(',fnStart);
 assert.ok(fnStart>0&&fnEnd>fnStart,'executeControlledSegmentWrite must exist before readPermits');
 const body=src.slice(fnStart,fnEnd);
 assert.equal((body.match(/\bupdateSegment\s*\(/g)||[]).length,1,
  'The sole updateSegment call must live inside executeControlledSegmentWrite');
 assert.ok(!/\bEditing\s*\.\s*save\s*\(/.test(src),'WME Save must remain strictly manual');
 assert.ok(!/\bfetch\s*\(/.test(src),'Beta must not call window.fetch');
 assert.ok(/\/\/\s*@grant\s+GM_xmlhttpRequest\b/.test(src),'Phase 5D/6C must declare @grant GM_xmlhttpRequest');
 assert.ok(/\/\/\s*@connect\s+nagerholidays\.com\b/.test(src),'Phase 5D must allow @connect nagerholidays.com');
 assert.ok(/\/\/\s*@connect\s+script\.google\.com\b/.test(src),'Phase 6C must allow @connect script.google.com');
 assert.ok(/\/\/\s*@connect\s+script\.googleusercontent\.com\b/.test(src),'Phase 6C must allow @connect script.googleusercontent.com');
 const bodyAfterHeader=src.slice(src.indexOf('// ==/UserScript==')).replace(/^\s*(cal|exp)_network_denied:.*$/gm,'');
 const gmRefs=bodyAfterHeader.match(/\bGM_xmlhttpRequest\b/g)||[];
 const fetchFnStart=src.indexOf('function fetchPublicHolidays(');
 const fetchFnEnd=src.indexOf('async function buildHolidaySnapshotFromApi(',fetchFnStart);
 assert.ok(fetchFnStart>0&&fetchFnEnd>fetchFnStart,'fetchPublicHolidays must exist');
 const fetchBody=src.slice(fetchFnStart,fetchFnEnd);
 const sheetFnStart=src.indexOf('function callExpirySheetApi(');
 const sheetFnEnd=src.indexOf('// Expose pure functions only in Node',sheetFnStart);
 assert.ok(sheetFnStart>0&&sheetFnEnd>sheetFnStart,'callExpirySheetApi must exist');
 const sheetBody=src.slice(sheetFnStart,sheetFnEnd);
 const allowedGmCount=(fetchBody.match(/\bGM_xmlhttpRequest\b/g)||[]).length+
  (sheetBody.match(/\bGM_xmlhttpRequest\b/g)||[]).length;
 assert.equal(gmRefs.length,allowedGmCount,
  'GM_xmlhttpRequest may only be referenced inside fetchPublicHolidays and callExpirySheetApi');
 assert.ok(fetchBody.includes('HOLIDAY_API'),'fetchPublicHolidays must target hard-coded HOLIDAY_API');
 assert.ok(sheetBody.includes('isValidExpirySheetUrl'),'callExpirySheetApi must validate script.google.com Web App URL');
}
assertSingleGatedWriteEntry();
assert.deepEqual(a.normalizeAdvanced({minPassengers:null,permitIds:[]},null),{minPassengers:null,permitIds:[],verified:false});
assert.deepEqual(a.normalizeAdvanced({minPassengers:3,permitIds:['pass1','pass1']},[{id:'pass1',name:'Example'}]),{minPassengers:3,permitIds:['pass1'],verified:false});
for(const bad of [0,1,-1,1.5,NaN,Infinity,'2']) {
    assert.throws(()=>a.normalizeAdvanced({minPassengers:bad,permitIds:[]},[]),/Invalid occupancy/);
}
assert.throws(()=>a.normalizeAdvanced({minPassengers:null,permitIds:['unlisted']},[]),/Unrecognized country permit/);
assert.throws(()=>a.normalizeAdvanced({minPassengers:null,permitIds:['pass1']},null),/Unrecognized country permit/);
assert.throws(()=>a.normalizeAdvanced({minPassengers:null,permitIds:'pass1'},null),/Invalid permits/);
assert.ok(src.includes('if(step===6) {'),'Advanced step must precede the summary');
assert.ok(src.includes('if(!isStep4Valid())return;') &&
          src.includes('normalizeDraft(draft,primaryEntry.segment,activeCriteriaInput());'),
  'Next handler must validate unified rule rows before reaching summary');
assert.ok(src.includes('JSON.stringify(fresh.permits)!==JSON.stringify(current.permits)'),
  'Changes to country permit choices must abort the wizard');
assert.deepEqual(a.availableDirections({isAtoB:true}),['FWD']);
assert.deepEqual(a.availableDirections({isBtoA:true}),['REV']);
assert.deepEqual(a.availableDirections({isTwoWay:true}),['FWD','REV','BOTH']);
assert.deepEqual(a.availableDirections({}),[]);
assert.deepEqual(a.countryIdentity({country:{id:1,name:'Italy'}}),{id:1,name:'Italy',code:null});
assert.equal(a.countryIdentity(null),null);
assert.equal(a.countryIdentity({country:{name:'Italy'}}),null);
assert.equal(a.normalizeLabel(' + Aggiungi   restrizioni '),'aggiungi restrizioni');
assert.equal(a.SCOPES.length,4);
assert.equal(a.LANES.length,6);
assert.deepEqual(a.RESTRICTION_TYPES,['BLOCKED','ALLOWED','TOLL']);
assert.deepEqual(a.DEFAULT_TYPES,{BLOCKED:'BLOCKED',ALLOWED:'BLOCKED',TOLL:'TOLL'});
assert.ok(!a.RESTRICTION_TYPES.includes('FREE'),'Do not confuse wizard intents with SDK defaultType FREE');
assert.deepEqual(a.VEHICLE_TYPES,['PRIVATE','EV','MOTORCYCLE','PUBLIC_TRANSPORTATION','TAXI']);
assert.equal(new Set(a.VEHICLE_TYPES).size,5);
const excludedSdkTypes=[
 'BUS','CAV','CLEAN_FUEL','HAZARDOUS_MATERIALS','HOV_2','HOV_3',
 'HYBRID','RV','TOWING_VEHICLE','TRUCK'
];
for(const excluded of excludedSdkTypes){
 assert.throws(()=>a.selectedVehicleTypes([excluded]),/Invalid vehicle selection/);
 for(const restrictionType of a.RESTRICTION_TYPES){
  assert.throws(()=>a.normalizeDraft({
   direction:'FWD',scope:'segment',lane:'lane_none',
   restrictionType,vehicleTypes:[excluded]
  },{isAtoB:true}),/Invalid vehicle selection/);
 }
 assert.throws(()=>a.normalizeVehicleRules([excluded],{},null),/Invalid vehicle selection/);
}
assert.deepEqual(a.selectedVehicleTypes(['TAXI','PRIVATE','EV','MOTORCYCLE','PUBLIC_TRANSPORTATION']),
 ['PRIVATE','EV','MOTORCYCLE','PUBLIC_TRANSPORTATION','TAXI']);
assert.equal(a.OVERRIDE_TYPES.BLOCKED,'FREE');
assert.equal(a.OVERRIDE_TYPES.ALLOWED,'FREE');
assert.equal(a.OVERRIDE_TYPES.TOLL,'FREE');
assert.deepEqual(a.selectedVehicleTypes(['TAXI','PRIVATE','TAXI']),['PRIVATE','TAXI']);
assert.throws(()=>a.selectedVehicleTypes(['INVENTED']));
assert.throws(()=>a.selectedVehicleTypes('BUS'));
assert.ok(!a.SCOPES.includes('scope_none'));
assert.ok(!a.SCOPES.includes(null));
assert.ok(a.SCOPES.includes('segment'));
assert.ok(a.SCOPES.includes('left') && a.SCOPES.includes('center') && a.SCOPES.includes('right'));
assert.ok(a.LANES.includes('lane_none'));
for(const scope of a.SCOPES)for(const lane of a.LANES){
    const draft=a.normalizeDraft({direction:'FWD',scope,lane,restrictionType:'BLOCKED',vehicleTypes:[]},{isAtoB:true});
    assert.equal(draft.verified,false);
    assert.equal(draft.lane,lane);
}
assert.throws(()=>a.normalizeDraft({direction:'REV',scope:'left',lane:'hov',restrictionType:'BLOCKED',vehicleTypes:[]},{isAtoB:true}));
assert.throws(()=>a.normalizeDraft({direction:'FWD',scope:'left',lane:'invented',restrictionType:'BLOCKED',vehicleTypes:[]},{isAtoB:true}));
assert.throws(()=>a.normalizeDraft({direction:'FWD',scope:'segment',lane:null,restrictionType:'BLOCKED',vehicleTypes:[]},{isAtoB:true}));
assert.throws(()=>a.normalizeDraft({direction:'FWD',scope:'random',lane:'hov',restrictionType:'BLOCKED',vehicleTypes:[]},{isAtoB:true}));
assert.throws(()=>a.normalizeDraft({direction:'FWD',scope:'scope_none',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},{isAtoB:true}));
assert.throws(()=>a.normalizeDraft({direction:'FWD',scope:null,lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},{isAtoB:true}));
assert.deepEqual(a.normalizeDraft({direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},{isAtoB:true}),{
  direction:'FWD',scope:'segment',lane:'lane_none',restrictionIntent:'BLOCKED',
  defaultType:'BLOCKED',overrideType:'FREE',vehicleTypes:[],description:null,verified:false
});
const redBase={direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED'};
const redAll=a.normalizeDraft({...redBase,vehicleTypes:[]},{isAtoB:true});
assert.equal(redAll.defaultType,'BLOCKED');
assert.deepEqual(redAll.vehicleTypes,[]);
const redOnlyMotor=a.normalizeDraft({...redBase,vehicleTypes:['MOTORCYCLE']},{isAtoB:true});
assert.equal(redOnlyMotor.defaultType,'FREE');
assert.equal(redOnlyMotor.overrideType,'BLOCKED');
assert.deepEqual(redOnlyMotor.vehicleTypes,['MOTORCYCLE']);
const redTwo=a.normalizeDraft({...redBase,vehicleTypes:['MOTORCYCLE','PRIVATE']},{isAtoB:true});
assert.equal(redTwo.defaultType,'FREE');
assert.equal(redTwo.overrideType,'BLOCKED');
assert.deepEqual(redTwo.vehicleTypes,['PRIVATE','MOTORCYCLE']);
assert.ok(src.includes('addField("summary_rule_label",tr("blocked_everyone"))'), 'All forbidden summary must be explicit without SDK jargon');
assert.ok(src.includes('tr("blocked_only_selected")'), 'Selective red prohibition must preserve other vehicle access');
assert.ok(src.includes('"FREE":DEFAULT_TYPES[draft.restrictionType]'), 'Selective red default must switch to FREE');
assert.ok(src.includes('"BLOCKED":OVERRIDE_TYPES[draft.restrictionType]'), 'Selective red vehicle rules must be BLOCKED');
assert.ok(src.includes('tr("blocked_vehicle_step")'), 'Red vehicle question must refer to prohibited, not exempt types');
assert.ok(src.includes('motorDraft.conditions'), 'Motor conditions must be tracked separately');
assert.ok(src.includes('motor_select_fuel') && src.includes('motor_select_electric'), 'Native-style fuel/electric UI missing');
assert.ok(src.includes('motor_limit_cc') && src.includes('motor_limit_kw'), 'Native-style cc/kW thresholds missing');

for (const restrictionType of a.RESTRICTION_TYPES) {
  const draft={direction:'FWD',scope:'segment',lane:'lane_none',restrictionType,vehicleTypes:['MOTORCYCLE','TAXI']};
  const result=a.normalizeDraft(draft,{isAtoB:true});
  assert.equal(result.restrictionIntent,restrictionType);
  assert.equal(result.defaultType,restrictionType==='BLOCKED'?'FREE':a.DEFAULT_TYPES[restrictionType]);
  assert.equal(result.overrideType,restrictionType==='BLOCKED'?'BLOCKED':a.OVERRIDE_TYPES[restrictionType]);
  assert.deepEqual(result.vehicleTypes,['MOTORCYCLE','TAXI']);
  assert.equal(result.verified,false);
  assert.deepEqual(draft.vehicleTypes,['MOTORCYCLE','TAXI'],'Input must not be modified');
}
for (const restrictionType of ['ALLOWED','TOLL']) {
  const expected=restrictionType==='ALLOWED'?/ALLOWED requires at least one authorized vehicle type/:/TOLL requires explicit vehicle exemption rules/;
  assert.throws(()=>a.normalizeDraft({direction:'FWD',scope:'segment',lane:'lane_none',restrictionType,vehicleTypes:[]},{isAtoB:true}),expected);
}
// White-list mode must NOT produce an SDK FREE default (which allows all vehicles).
const whitelist={direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'ALLOWED',vehicleTypes:['PRIVATE','EV']};
assert.deepEqual(a.normalizeDraft(whitelist,{isAtoB:true}),{
 direction:'FWD',scope:'segment',lane:'lane_none',restrictionIntent:'ALLOWED',
 defaultType:'BLOCKED',overrideType:'FREE',vehicleTypes:['PRIVATE','EV'],description:null,verified:false
});
const passOnly={...whitelist,vehicleTypes:[]};
assert.equal(a.hasAllowedCriteria(passOnly,{minPassengers:null,permitIds:['pass1']}),false);
assert.equal(a.hasAllowedCriteria(passOnly,{minPassengers:2,permitIds:[]}),false);
assert.equal(a.hasAllowedCriteria(passOnly,{minPassengers:null,permitIds:[]}),false);
assert.equal(a.hasAllowedCriteria(whitelist),true);
assert.throws(()=>a.normalizeDraft(passOnly,{isAtoB:true},{minPassengers:3,permitIds:[]}),
  /ALLOWED requires at least one authorized vehicle type/);
assert.throws(()=>a.normalizeDraft(passOnly,{isAtoB:true},{minPassengers:null,permitIds:['pass1']}),
  /ALLOWED requires at least one authorized vehicle type/);
assert.throws(()=>a.normalizeDraft(passOnly,{isAtoB:true},{minPassengers:null,permitIds:[]}),
  /ALLOWED requires at least one authorized vehicle type/);
assert.equal(a.normalizeDraft(whitelist,{isAtoB:true}).defaultType,'BLOCKED');
assert.throws(()=>a.normalizeDraft({...whitelist,restrictionType:'FREE'},{isAtoB:true}),/Invalid restriction intent/);
assert.throws(()=>a.normalizeDraft({direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'FAKE',vehicleTypes:[]},{isAtoB:true}));
assert.throws(()=>a.normalizeDraft({direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['FAKE']},{isAtoB:true}));
assert.ok(src.includes('next.disabled=(step===0&&(!SCOPES.includes(draft.scope)||!LANES.includes(draft.lane)))'),
  'User cannot progress from Step 0 without valid scope and lane');
assert.ok(src.includes('if ((step === 0 || step === 1) && !SCOPES.includes(draft.scope)) return;'),
  'Programmatic progression must enforce scope selection');
assert.ok(src.includes('warning.setAttribute("role","alert")'),
  'Missing selection must display an accessible warning');
assert.ok(src.includes('const draft={direction:activeDirs().at(-1),scope:"segment",lane:"lane_none",restrictionType:"BLOCKED",vehicleTypes:[],description:""};'),
  'Unified Step 0 preselects whole segment and regular lane defaults');
assert.ok(src.includes('(draft.restrictionType==="TOLL"||draft.restrictionType==="ALLOWED")'),
  'Both ALLOWED and TOLL steps must require at least one selected vehicle');
assert.ok(src.includes('if (step===4 && (draft.restrictionType==="TOLL"||draft.restrictionType==="ALLOWED")'),
  'Advance must enforce selection, not just disable the button');
assert.ok(src.includes('(step===4&&!isStep4Valid())'),
  'Next button must be disabled when green whitelist or blue exemption rules are invalid');
assert.ok(src.includes('normalizeDraft(draft,primaryEntry.segment,activeCriteriaInput())') &&
          src.includes('normalizeCriteriaRules(ruleRows,current.permits)'),
  'Unified Step 4 rule rows must be validated before proceeding and in the summary');
assert.ok(src.includes('draft.restrictionType==="ALLOWED" && !hasAllowedCriteria(draft)'),
  'ALLOWED requires vehicle types irrespective of passes and occupancy');
assert.ok(src.includes('for(const key of Object.keys(vehicleRules))delete vehicleRules[key];') &&
          src.includes('motorDraft.enabled=false;motorDraft.conditions=[];'),
  'Changing restriction intent must clear stale per-vehicle and motor conditions');
assert.ok(src.includes('node("p",tr("others_blocked"))'),
  'Whitelist summary must clearly state the default prohibition');
// Sorting and typeahead must be locale aware, accent-insensitive, and non-mutating.
const rawPermits=[
  {id:'z',name:'ZTL Zeta'},
  {id:'a',name:'Àrea centrale'},
  {id:'b',name:'area nord'},
  {id:'c',name:'Èlite'},
  {id:'d',name:'Carpool 10'},
  {id:'e',name:'Carpool 2'}
];
assert.deepEqual(a.sortPermits(rawPermits,'it').map(p=>p.id),['a','b','e','d','c','z']);
assert.equal(rawPermits[0].id,'z','Sorting must not mutate SDK data');
assert.deepEqual(a.filterPermits(rawPermits,'AREA','it').map(p=>p.id),['a','b']);
assert.deepEqual(a.filterPermits(rawPermits,'elite','it').map(p=>p.id),['c']);
assert.deepEqual(a.filterPermits(rawPermits,'CARPOOL','it').map(p=>p.id),['e','d']);
assert.deepEqual(a.filterPermits(rawPermits,'no-match','it'),[]);
assert.deepEqual(a.filterPermits(rawPermits,'','it').map(p=>p.id),['a','b','e','d','c','z']);
assert.ok(src.includes('search.setAttribute("role","combobox")'),
  'Pass search must expose accessible autocomplete');
assert.ok(src.includes('search.addEventListener("input"'),
  'Pass autocomplete must refresh on each keystroke');
assert.ok(src.includes('search.addEventListener("keydown"'),
  'Pass autocomplete must support keyboard input');
assert.ok(src.includes('matches=filterPermits(current.permits,search.value,lang);'),
  'Visible pass list must be sorted and filtered by WME locale via filterPermits');
assert.ok(src.includes('rule.permitIds=rule.permitIds.includes(id)?'),
  'Autocomplete and checkboxes must share a persistent per-vehicle selection');
assert.ok(src.includes('next.disabled=(step===0&&(!SCOPES.includes(draft.scope)||!LANES.includes(draft.lane)))'),
  'Next button must still guard scope and lane');
// 4.0.16: all five writable WME AddableVehicleType categories are valid in a new draft.
assert.ok(src.includes('const VEHICLE_TYPES = Object.freeze(["PRIVATE", "EV", "MOTORCYCLE", "PUBLIC_TRANSPORTATION", "TAXI"]);'));
assert.ok(src.includes('for (const type of VEHICLE_TYPES)'),
 'The wizard must render exclusively the validated shortlist');
assert.ok(src.includes('selectedVehicleTypes(draft.vehicleTypes)'),
 'Next validation must reject types outside the shortlist');
assert.ok(!src.includes('for (const type of ["BUS"'),
 'The wizard must not hardcode previously exposed SDK categories');
// Alpha 9: conditions are attached to INDIVIDUAL authorized vehicle types.
const selectedVehicles=['PRIVATE','MOTORCYCLE','EV','TAXI'];
const vehicleRules={
  PRIVATE:{requiresPass:true,requiresOccupancy:false,permitIds:['zone'],minPassengers:null},
  MOTORCYCLE:{requiresPass:true,requiresOccupancy:false,permitIds:['zone'],minPassengers:null},
  EV:{requiresPass:false,requiresOccupancy:false,permitIds:[],minPassengers:null},
  TAXI:{requiresPass:false,requiresOccupancy:false,permitIds:[],minPassengers:null}
};
const knownPermits=[{id:'zone',name:'ZTL zone'}];
const mixed=a.normalizeVehicleRules(selectedVehicles,vehicleRules,knownPermits);
assert.equal(mixed.verified,false);
assert.deepEqual(mixed.vehicles.map(v=>[v.vehicleType,v.access]),[
  ['PRIVATE','CONDITIONAL'],['EV','DIRECT'],['MOTORCYCLE','CONDITIONAL'],['TAXI','DIRECT']
]);
for(const direct of ['EV','TAXI']){
  const row=mixed.vehicles.find(v=>v.vehicleType===direct);
  assert.deepEqual(row.permitIds,[]);
  assert.equal(row.minPassengers,null);
}
for(const conditional of ['MOTORCYCLE','PRIVATE']){
  const row=mixed.vehicles.find(v=>v.vehicleType===conditional);
  assert.deepEqual(row.permitIds,['zone']);
  assert.equal(row.minPassengers,null);
}
assert.deepEqual(vehicleRules.PRIVATE.permitIds,['zone'],'Validation must not mutate source');
assert.equal(a.normalizeDraft({...whitelist,vehicleTypes:selectedVehicles},{isAtoB:true}).defaultType,'BLOCKED');
assert.deepEqual(a.normalizeVehicleRules(['EV'],{},null).vehicles[0],{
  vehicleType:'EV',access:'DIRECT',requiresPass:false,
  requiresOccupancy:false,requiresPlate:false,permitIds:[],minPassengers:null,licensePlateRule:null
});
const minOnly={PRIVATE:{requiresPass:false,requiresOccupancy:true,permitIds:[],minPassengers:3}};
assert.equal(a.normalizeVehicleRules(['PRIVATE','EV'],minOnly,null).vehicles.find(v=>v.vehicleType==='EV').access,'DIRECT');
assert.equal(a.normalizeVehicleRules(['PRIVATE','EV'],minOnly,null).vehicles.find(v=>v.vehicleType==='PRIVATE').minPassengers,3);
const both={PRIVATE:{requiresPass:true,requiresOccupancy:true,permitIds:['zone'],minPassengers:2}};
assert.equal(a.normalizeVehicleRules(['PRIVATE'],both,knownPermits).vehicles[0].access,'CONDITIONAL');
assert.throws(()=>a.normalizeVehicleRules([],{},knownPermits),/No authorized vehicle/);
assert.throws(()=>a.normalizeVehicleRules(['EV'],{PRIVATE:vehicleRules.PRIVATE},knownPermits),/unselected vehicle/);
assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{PRIVATE:{
  requiresPass:true,requiresOccupancy:false,permitIds:[],minPassengers:null
}},knownPermits),/Missing vehicle permit/);
assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{PRIVATE:{
  requiresPass:true,requiresOccupancy:false,permitIds:['not-listed'],minPassengers:null
}},knownPermits),/Unrecognized vehicle permit/);
assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{PRIVATE:{
  requiresPass:true,requiresOccupancy:false,permitIds:['zone'],minPassengers:null
}},null),/Unrecognized vehicle permit/);
assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{PRIVATE:{
  requiresPass:false,requiresOccupancy:true,permitIds:[],minPassengers:null
}},knownPermits),/Invalid vehicle occupancy/);
assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{PRIVATE:{
  requiresPass:false,requiresOccupancy:true,permitIds:[],minPassengers:1
}},knownPermits),/Invalid vehicle occupancy/);
assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{PRIVATE:{
  requiresPass:false,requiresOccupancy:false,permitIds:['zone'],minPassengers:null
}},knownPermits),/Inactive permit/);
assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{PRIVATE:{
  requiresPass:false,requiresOccupancy:false,permitIds:[],minPassengers:3
}},knownPermits),/Inactive occupancy/);
assert.ok(src.includes('if(!passCheck.checked)row.permitIds=[];') &&
  src.includes('if(nextAny)row.vehicleTypes=[];'),'Deselection must clear stale row conditions and vehicle types');
assert.ok(src.includes('normalizeCriteriaRules(ruleRows,current.permits)'),
  'Whitelist next-step validation must use rule-row validation');
assert.ok(src.includes('vehiclePermitPicker("row-"+rowIdx,row)') &&
  src.includes('search.setAttribute("role","combobox")'),
  'Rule rows requiring permits must retain searchable autocomplete');
assert.ok(src.includes('resolveCriteriaRulesInput("ALLOWED",draft,activeCriteriaInput(),current.permits)') &&
  src.includes('tr(isToll?"toll_preview":"vehicle_rules_summary")'),
  'Summary must distinguish rule-by-rule criteria');
assert.ok(src.includes('if(rule.access==="DIRECT")box.append(node("p",tr("direct_access")))'),
  'Summary must clearly label direct access');
assert.ok(src.includes('(step===5&&!isAdvancedValid())'),
  'Next button must be blocked on invalid per-vehicle requirements');
// Alpha 10 red flow: skip permits/occupancy entirely, except optional motorcycle engine.
for(const types of [[],['PRIVATE'],['TAXI']]){
 assert.equal(a.nextWizardStep(4,'BLOCKED',types),7);
 assert.equal(a.previousWizardStep(7,'BLOCKED',types),4);
}
assert.equal(a.nextWizardStep(4,'BLOCKED',['MOTORCYCLE']),5);
assert.equal(a.nextWizardStep(4,'BLOCKED',['PRIVATE','MOTORCYCLE']),5);
assert.equal(a.nextWizardStep(5,'BLOCKED',['MOTORCYCLE']),7);
assert.equal(a.nextWizardStep(7,'BLOCKED',['MOTORCYCLE']),6);
assert.equal(a.previousWizardStep(6,'BLOCKED',['MOTORCYCLE']),7);
assert.equal(a.previousWizardStep(7,'BLOCKED',['MOTORCYCLE']),5);
assert.equal(a.previousWizardStep(5,'BLOCKED',['MOTORCYCLE']),4);
assert.equal(a.nextWizardStep(4,'ALLOWED',['MOTORCYCLE']),7);
assert.equal(a.nextWizardStep(7,'ALLOWED',['MOTORCYCLE']),6);
assert.equal(a.previousWizardStep(6,'ALLOWED',['MOTORCYCLE']),7);
assert.equal(a.previousWizardStep(7,'ALLOWED',['MOTORCYCLE']),4);
// The blue exemption uses the same unified Step 4 rules screen as ALLOWED.
for(const types of [['PRIVATE'],['PRIVATE','TAXI'],['MOTORCYCLE','EV']]){
 assert.equal(a.nextWizardStep(4,'TOLL',types),7);
 assert.equal(a.nextWizardStep(7,'TOLL',types),6);
 assert.equal(a.previousWizardStep(6,'TOLL',types),7);
 assert.equal(a.previousWizardStep(7,'TOLL',types),4);
}
const tollDraft=a.normalizeDraft({
 direction:'FWD',scope:'segment',lane:'lane_none',
 restrictionType:'TOLL',vehicleTypes:['PRIVATE','TAXI']
},{isAtoB:true});
assert.equal(tollDraft.defaultType,'TOLL');
assert.equal(tollDraft.overrideType,'FREE');
assert.deepEqual(tollDraft.vehicleTypes,['PRIVATE','TAXI']);
assert.deepEqual(a.normalizeTollActivationDraft(tollDraft,[101]),{
 segmentIds:[101],hasToll:true,directions:'BOTH',
 required:true,applied:false,verified:false
});
const multiToll=a.normalizeTollActivationDraft(tollDraft,[101,202]);
assert.deepEqual(multiToll.segmentIds,[101,202]);
assert.throws(()=>a.normalizeTollActivationDraft(
 {...tollDraft,restrictionIntent:'BLOCKED'},[101]),/Toll intent required/);
for(const bad of [[],[0],[-3],['101'],[1,1],[1.5]]){
 assert.throws(()=>a.normalizeTollActivationDraft(tollDraft,bad),/Invalid toll target segments/);
}
assert.ok(src.includes('if(step===4&&(intent==="TOLL"||intent==="ALLOWED"))return 7;'),
 'Unified Step 4 for ALLOWED and TOLL must advance directly to the calendar');
assert.ok(src.includes('if(step===7&&(intent==="ALLOWED"||intent==="TOLL"))return 4;'),
 'Back from ALLOWED/TOLL schedule returns directly to unified Step 4 rules');
assert.ok(src.includes('tr("toll_rule_native_note")'),
 'Toll summary and Step 4 must explain live-verified native TOLL behavior');
assert.ok(src.includes('checkTollRoadCompatibility('),
 'Wizard and write gate must enforce WME mutual exclusion between global Toll road and TOLL-free rules');
assert.ok(src.includes('const scheduleTitle=draft.restrictionType==="ALLOWED"?"green_schedule"') &&
 src.includes('draft.restrictionType==="TOLL"?"toll_schedule":"red_schedule"'),
 'Scheduling must display green, blue or red localized headings');
assertSingleGatedWriteEntry();
const redSchedule={
 startDate:'2026-12-01',endDate:'2027-01-15',
 weekdays:['MONDAY','FRIDAY'],allDay:false,
 slots:[{fromTime:'07:00',toTime:'09:00'},{fromTime:'17:30',toTime:'19:00'}]
};
assert.deepEqual(a.normalizeRedSchedule(redSchedule),{
 timeFrames:[{startDate:'2026-12-01',endDate:'2027-01-15',
   weekdays:['MONDAY','FRIDAY'],fromTime:'07:00',toTime:'09:00',
   timeZone:null,verified:false},
  {startDate:'2026-12-01',endDate:'2027-01-15',
   weekdays:['MONDAY','FRIDAY'],fromTime:'17:30',toTime:'19:00',
   timeZone:null,verified:false}],
 verified:false
});
assert.equal(a.normalizeRedSchedule({...redSchedule,allDay:true}).timeFrames.length,1);
assert.equal(a.normalizeRedSchedule({
 ...redSchedule,startDate:'',endDate:''
}).timeFrames[0].startDate,null);
assert.equal(redSchedule.slots[0].fromTime,'07:00','Validation must not mutate calendar input');
for(const date of ['2026-02-30','2026-13-01','not-date']){
 assert.throws(()=>a.normalizeRedSchedule({...redSchedule,startDate:date}),/Invalid dates/);
}
assert.throws(()=>a.normalizeRedSchedule({...redSchedule,
 endDate:'2026-11-30'}),/Invalid dates/);
assert.throws(()=>a.normalizeRedSchedule({...redSchedule,weekdays:[]}),/Invalid weekdays/);
assert.throws(()=>a.normalizeRedSchedule({...redSchedule,
 weekdays:['MONDAY','MONDAY']}),/Invalid weekdays/);
const overnightDraft={
 startDate:'2026-12-06',endDate:'2026-12-06',weekdays:['SUNDAY'],allDay:false,
 slots:[{fromTime:'22:00',toTime:'06:00'}]
};
const overnightFrames=a.normalizeRedSchedule(overnightDraft).timeFrames;
assert.deepEqual(overnightFrames,[{
 startDate:'2026-12-06',endDate:'2026-12-06',weekdays:['SUNDAY'],
 fromTime:'22:00',toTime:'06:00',timeZone:null,verified:false
}],'A night range keeps its start weekday and date in one read-only frame');
assert.equal(a.normalizeRedSchedule({...overnightDraft,slots:[{fromTime:'22:00',toTime:'00:00'}]})
 .timeFrames[0].toTime,'00:00');
assert.equal(a.normalizeRedSchedule({...overnightDraft,slots:[
 ...overnightDraft.slots,{fromTime:'08:00',toTime:'09:00'}
]}).timeFrames.length,2);
const nightBudget=a.estimateSafe12Budget([],overnightFrames);
assert.equal(nightBudget.projectedRestrictions,1);
assert.equal(nightBudget.projectedFrames,1);
assert.equal(a.normalizeRedSchedule({...overnightDraft,slots:Array(20).fill(overnightDraft.slots[0])})
 .timeFrames.length,20);
for(const slot of [null,{}, {fromTime:'24:00',toTime:'06:00'},
 {fromTime:'22:00',toTime:'06:60'}, {fromTime:'22:00',toTime:['06:00']}]){
 assert.throws(()=>a.normalizeRedSchedule({...overnightDraft,slots:[slot]}),/Invalid time range/);
}
assert.throws(()=>a.normalizeRedSchedule({...overnightDraft,slots:Array(1)}),/Invalid time range/);
assert.throws(()=>a.normalizeRedSchedule({...redSchedule,
 slots:[{fromTime:'09:00',toTime:'09:00'}]}),/Invalid time range/);
assert.throws(()=>a.normalizeRedSchedule({...redSchedule,
 slots:Array(21).fill(overnightDraft.slots[0])}),/SAFE12/);
assert.throws(()=>a.normalizeRedSchedule({...redSchedule,
 allDay:false,slots:[]}),/SAFE12/);
assert.deepEqual(a.normalizeMotorDraft({enabled:false,conditions:[]},true),
 {mode:'ALL_MOTORCYCLES',conditions:[],verified:false});
assert.deepEqual(a.normalizeMotorDraft({enabled:true,conditions:[
 {engineType:'FUEL',operator:'LT',capacityThreshold:125},
 {engineType:'ELECTRIC',operator:'LTE',capacityThreshold:11.5}
]},true),{
 mode:'MATCHING_ENGINES',
 conditions:[{engineType:'FUEL',operator:'LT',capacityThreshold:125},
             {engineType:'ELECTRIC',operator:'LTE',capacityThreshold:11.5}],
 verified:false
});
assert.deepEqual(a.normalizeMotorDraft({enabled:true,conditions:[
 {engineType:'FUEL',operator:'ALL',capacityThreshold:null}
]},true).conditions[0],{
 engineType:'FUEL',operator:'ALL',capacityThreshold:null
});
assert.throws(()=>a.normalizeMotorDraft({enabled:true,conditions:[]},true),
 /Select at least one motorcycle engine/);
assert.throws(()=>a.normalizeMotorDraft({enabled:true,conditions:[
 {engineType:'ELECTRIC',operator:'LT',capacityThreshold:null}
]},true),/Invalid motorcycle engine threshold/);
assert.throws(()=>a.normalizeMotorDraft({enabled:true,conditions:[
 {engineType:'FUEL',operator:'LTE',capacityThreshold:1.3}
]},true),/Invalid motorcycle engine threshold/);
assert.throws(()=>a.normalizeMotorDraft({enabled:true,conditions:[
 {engineType:'FUEL',operator:'ALL',capacityThreshold:125}
]},true),/ALL engine condition cannot have threshold/);
assert.throws(()=>a.normalizeMotorDraft({enabled:true,conditions:[
 {engineType:'FUEL',operator:'ALL',capacityThreshold:null},
 {engineType:'FUEL',operator:'LT',capacityThreshold:125}
]},true),/Invalid motorcycle engine condition/);
assert.throws(()=>a.normalizeMotorDraft({enabled:true,conditions:[
 {engineType:'FAKE',operator:'ALL',capacityThreshold:null}
]},true),/Invalid motorcycle engine condition/);
assert.throws(()=>a.normalizeMotorDraft({enabled:true,conditions:[
 {engineType:'FUEL',operator:'FAKE',capacityThreshold:null}
]},true),/Invalid motorcycle engine condition/);
assert.throws(()=>a.normalizeMotorDraft({enabled:true,conditions:[
 {engineType:'FUEL',operator:'ALL',capacityThreshold:null}
]},false),/Motorcycle type not selected/);
const sampleRaw={W:{model:{segments:{getObjectById:()=>({
 attributes:{restrictions:[{getDriveProfileList:()=>({
  getDriveProfiles:()=>[{getEngineCapacities:()=>[
    {attributes:{vehicleType:'MOTORCYCLE',engineType:'NATIVE-X'}},
    {attributes:{vehicleType:'PRIVATE',engineType:'NOT-MOTOR'}}
  ]}]
 })}]}
})}}}};
assert.deepEqual(a.observedMotorTypes(sampleRaw,1),['NATIVE-X']);
assert.deepEqual(a.observedMotorTypes({},1),[]);
assert.equal(a.countInternalEngineConditions(sampleRaw,1),2);
const rawSegmentWith=restrictions=>({W:{model:{segments:{
 getObjectById:()=>({attributes:{restrictions}})
}}}});
const profileWith=conditions=>({getDriveProfileList:group=>{
 assert.equal(group,'BLOCKED');
 return {getDriveProfiles:()=>[{getEngineCapacities:()=>conditions}]};
}});
assert.equal(a.countInternalEngineConditions(rawSegmentWith([
 profileWith([{attributes:{engineType:'PRIVATE-MOTOR-VALUE'}}]),profileWith([{}])
]),1),2,'Only the segment-wide count is returned');
assert.equal(a.countInternalEngineConditions(rawSegmentWith([profileWith([])]),1),0);
assert.equal(a.countInternalEngineConditions(rawSegmentWith([profileWith(undefined)]),1),0,
 'The native getter returns undefined when the profile contains no engine conditions');
for(const page of [{},rawSegmentWith([{}]),rawSegmentWith([profileWith(Array(2))]),
 rawSegmentWith([profileWith(null)]),rawSegmentWith([{getDriveProfileList:()=>({getDriveProfiles:()=>[{}]})}]),
 rawSegmentWith([{getDriveProfileList(){throw Error('Unavailable');}}])]){
 assert.equal(a.countInternalEngineConditions(page,1),null,'Unavailable data must not look like zero conditions');
}
const sdkEngineRow={direction:'FWD',defaultType:'FREE',laneScope:'WHOLE_SEGMENT',laneType:null};
const fuelRule=Object.freeze({vehicleType:'MOTORCYCLE',engineType:'PRIVATE_FUEL_VALUE',
 operator:'PRIVATE_OPERATOR',capacityThreshold:110});
const electricRule=Object.freeze({...fuelRule,engineType:'PRIVATE_ELECTRIC_VALUE',capacityThreshold:5});
const nativeEngineRow=(identity,direct,stored)=>({
 getDriveProfileList:group=>{
  assert.equal(group,'BLOCKED');
  return {getDriveProfiles:()=>direct.map(conditions=>({
   getEngineCapacities:()=>Object.freeze(conditions.map(attributes=>({attributes})))
  }))};
 },
 toJSON:()=>({...identity,driveProfiles:{BLOCKED:stored.map(engineCapacities=>({engineCapacities}))}})
});
const engineSegment={id:1,restrictions:[sdkEngineRow]};
const sameEngines=nativeEngineRow(sdkEngineRow,[[fuelRule,electricRule]],
 [[electricRule,{...fuelRule,capacityThreshold:'110'}]]);
const matched=a.inspectInternalEnginePreservation(rawSegmentWith([sameEngines]),engineSegment);
assert.deepEqual(matched,{count:2,rows:[{index:1,count:2,status:'MATCH'}],internalRows:[]});
assert.doesNotMatch(JSON.stringify(matched),/PRIVATE_|capacityThreshold|110/);
const mixedEngineProfiles={
 getDriveProfileList:()=>({getDriveProfiles:()=>[
  {getEngineCapacities:()=>undefined},
  {getEngineCapacities:()=>Object.freeze([fuelRule,electricRule])}
 ]}),
 toJSON:()=>({...sdkEngineRow,driveProfiles:{BLOCKED:[{},{engineCapacities:[fuelRule,electricRule]}]}})
};
assert.deepEqual(a.inspectInternalEnginePreservation(rawSegmentWith([mixedEngineProfiles]),engineSegment),
 matched,'A plain profile must not hide confirmed engine conditions on another profile');
assert.deepEqual(a.findEnginePreservationGaps(matched),[{index:1,count:2}]);
const compareNativeLane=(privateFields,publicFields={})=>a.inspectInternalEnginePreservation(rawSegmentWith([
 nativeEngineRow({direction:'FWD',defaultType:'FREE',...privateFields},[[fuelRule,electricRule]],
  [[electricRule,fuelRule]])
]),{id:1,restrictions:[{...sdkEngineRow,...publicFields}]});
for(const [disposition,laneScope] of ['NONE','WHOLE_SEGMENT','LEFT_LANE','MIDDLE_LANE','RIGHT_LANE'].entries()){
 assert.deepEqual(compareNativeLane({disposition,laneType:null},{laneScope}),matched);
}
for(const [index,laneType] of ['HOV','HOT','EXPRESS','BUS','FAST'].entries()){
 assert.deepEqual(compareNativeLane({disposition:2,laneType:index+1},{laneScope:'LEFT_LANE',laneType}),matched);
}
assert.deepEqual(compareNativeLane({laneScope:'WHOLE_SEGMENT',disposition:1}),matched,
 'A decoded legacy field may agree with the current field');
for(const [privateFields,fields] of [
 [{disposition:0},['laneScope']],
 [{disposition:99},['laneScope']],
 [{disposition:'1'},['laneScope']],
 [{laneScope:'WHOLE_SEGMENT',disposition:4},['laneScope']],
 [{disposition:1,laneType:0},['laneType']],
 [{disposition:1,laneType:99},['laneType']]
]){
 const report=compareNativeLane(privateFields);
 assert.equal(report.rows[0].status,'UNPAIRED');
 assert.deepEqual(report.rows[0].fields,fields);
 assert.deepEqual(report.internalRows,matched.rows);
}
assert.equal(compareNativeLane({disposition:1},{laneScope:1}).rows[0].status,'UNPAIRED',
 'The private bridge must not change the public SDK contract');
for(const [direct,stored] of [
 [[[fuelRule,electricRule]],[[fuelRule]]],
 [[[fuelRule]],[[{...fuelRule,capacityThreshold:120}]]],
 [[[fuelRule],[electricRule]],[[electricRule],[fuelRule]]],
 [[[fuelRule],[electricRule]],[[fuelRule,electricRule]]]
]){
 const report=a.inspectInternalEnginePreservation(rawSegmentWith([
  nativeEngineRow(sdkEngineRow,direct,stored)
 ]),engineSegment);
 assert.equal(report.rows[0].status,'DIFFERENT');
}
const badStored=nativeEngineRow(sdkEngineRow,[[fuelRule]],[[{...fuelRule,capacityThreshold:'UNKNOWN'}]]);
assert.deepEqual(a.inspectInternalEnginePreservation(rawSegmentWith([badStored]),engineSegment),
 {count:1,rows:[{index:1,count:1,status:'UNAVAILABLE'}],internalRows:[]});
const unpairedEngine=(index,reason,fields=[])=>({index,count:null,status:'UNPAIRED',reason,fields});
const internalMatch={index:1,count:2,status:'MATCH'};
const unknownJson={...sameEngines,toJSON(){throw Error('PRIVATE_JSON_ERROR');}};
assert.deepEqual(a.inspectInternalEnginePreservation(rawSegmentWith([unknownJson]),engineSegment),
 {count:2,rows:[unpairedEngine(1,'native_engine_pair_json')],
  internalRows:[{index:1,count:2,status:'UNAVAILABLE'}]});
assert.deepEqual(a.inspectInternalEnginePreservation(rawSegmentWith([sameEngines,sameEngines]),engineSegment),
 {count:4,rows:[unpairedEngine(1,'native_engine_pair_count')],
  internalRows:[internalMatch,{...internalMatch,index:2}]});
assert.deepEqual(a.inspectInternalEnginePreservation({},engineSegment),
 {count:null,rows:[unpairedEngine(1,'native_engine_pair_model')],internalRows:[]});
const missingDirection=nativeEngineRow({},[[fuelRule,electricRule]],[[electricRule,fuelRule]]);
assert.deepEqual(a.inspectInternalEnginePreservation(rawSegmentWith([missingDirection]),engineSegment),
 {count:2,rows:[unpairedEngine(1,'native_engine_pair_direction_missing')],internalRows:[internalMatch]},
 'The internal comparison remains available without an SDK association');
const opaqueDirection=nativeEngineRow({direction:99},[[fuelRule,electricRule]],[[electricRule,fuelRule]]);
assert.deepEqual(a.inspectInternalEnginePreservation(rawSegmentWith([opaqueDirection]),engineSegment),
 {count:2,rows:[unpairedEngine(1,'native_engine_pair_direction')],internalRows:[internalMatch]});
const sensitiveScope=nativeEngineRow({...sdkEngineRow,laneScope:'PRIVATE_SCOPE'},
 [[fuelRule,electricRule]],[[fuelRule]]);
const scopeMismatch=a.inspectInternalEnginePreservation(rawSegmentWith([sensitiveScope]),engineSegment);
assert.deepEqual(scopeMismatch,{count:2,rows:[unpairedEngine(1,'native_engine_pair_fields',['laneScope'])],
 internalRows:[{index:1,count:2,status:'DIFFERENT'}]});
assert.doesNotMatch(JSON.stringify(scopeMismatch),/PRIVATE_|capacityThreshold/);
const reverseEngineRow={...sdkEngineRow,direction:'REV'};
assert.deepEqual(a.inspectInternalEnginePreservation(rawSegmentWith([sameEngines]),{
 ...engineSegment,restrictions:[reverseEngineRow]
}),{count:2,rows:[unpairedEngine(1,'native_engine_pair_fields',['direction'])],internalRows:[internalMatch]});
const secondNativeEngineRow=nativeEngineRow(reverseEngineRow,[[fuelRule]],[[fuelRule]]);
assert.deepEqual(a.inspectInternalEnginePreservation(rawSegmentWith([secondNativeEngineRow,sameEngines]),{
 ...engineSegment,restrictions:[sdkEngineRow,reverseEngineRow]
}),{count:3,rows:[{index:1,count:2,status:'MATCH'},{index:2,count:1,status:'MATCH'}],internalRows:[]},
 'Association uses SDK-visible evidence, independent of internal list order');
assert.deepEqual(a.inspectInternalEnginePreservation(rawSegmentWith([sameEngines,sameEngines]),{
 ...engineSegment,restrictions:[sdkEngineRow,{...sdkEngineRow}]
}),{count:4,rows:[unpairedEngine(1,'native_engine_pair_ambiguous'),unpairedEngine(2,'native_engine_pair_ambiguous')],
 internalRows:[internalMatch,{...internalMatch,index:2}]},
 'Equal row counts and same direction do not resolve ambiguous association');
assert.deepEqual(a.findEnginePreservationGaps({
 count:2,rows:[unpairedEngine(1,'native_engine_pair_fields',['laneScope']),
  {index:2,count:2,status:'DIFFERENT'},{index:3,count:null,status:'UNAVAILABLE'},
  {index:4,count:0,status:'MATCH'}],internalRows:[internalMatch]
}),[],'Only positive matching evidence paired to a specific SDK restriction yields a warning');

let currentEngineRows=[sameEngines],engineReadCount=0;
const liveEngineModel={W:{model:{segments:{getObjectById:()=>{
 engineReadCount++;
 return {attributes:{restrictions:currentEngineRows}};
}}}}};
const trackEngines=a.trackInternalEnginePreservation(liveEngineModel,engineSegment);
assert.equal(engineReadCount,0,'Opening the summary does not read private engine conditions');
assert.deepEqual(trackEngines(),{...matched,changes:[]},'The first match establishes the baseline');
currentEngineRows=[nativeEngineRow(sdkEngineRow,[[electricRule,fuelRule]],[[fuelRule,electricRule]])];
assert.deepEqual(trackEngines().changes,[{index:1,status:'SAME'}],'Condition order within a profile may vary');
const changedFuelRule={...fuelRule,capacityThreshold:12345};
currentEngineRows=[nativeEngineRow(sdkEngineRow,[[changedFuelRule,electricRule]],[[changedFuelRule,electricRule]])];
const changedEngines=trackEngines();
assert.deepEqual(changedEngines,{...matched,changes:[{index:1,status:'CHANGED'}]},
 'Both current reads agree and the count is unchanged, but the first verified threshold differs');
assert.doesNotMatch(JSON.stringify(changedEngines),/PRIVATE_|capacityThreshold|snapshot|12345/);
currentEngineRows=[nativeEngineRow(sdkEngineRow,[[changedFuelRule,electricRule]],[[fuelRule,electricRule]])];
assert.deepEqual(trackEngines().changes,[{index:1,status:'UNKNOWN'}],
 'Disagreeing reads cannot confirm a change');
currentEngineRows=[sameEngines,sameEngines];
assert.deepEqual(trackEngines().changes,[{index:1,status:'UNKNOWN'}],
 'Losing the unique SDK association makes a reread inconclusive');
currentEngineRows=[nativeEngineRow(sdkEngineRow,[],[])];
assert.deepEqual(trackEngines().changes,[{index:1,status:'CHANGED'}],'Removing the conditions is a change');
currentEngineRows=[sameEngines];
assert.deepEqual(trackEngines().changes,[{index:1,status:'SAME'}],
 'Intermediate discrepancies do not replace the first verified baseline');
assert.deepEqual(a.trackInternalEnginePreservation(liveEngineModel,engineSegment)().changes,[],
 'Each new summary starts with an independent baseline');
const trackLateRead=a.trackInternalEnginePreservation(liveEngineModel,engineSegment);
currentEngineRows=null;
assert.deepEqual(trackLateRead().changes,[],'An unavailable read does not set the baseline');
currentEngineRows=[nativeEngineRow(sdkEngineRow,[],[])];
assert.deepEqual(trackLateRead().changes,[]);
currentEngineRows=[nativeEngineRow(sdkEngineRow,[[]],[[]])];
assert.deepEqual(trackLateRead().changes,[],'Profile changes with no engine conditions produce no engine alert');
currentEngineRows=[sameEngines];
assert.deepEqual(trackLateRead().changes,[{index:1,status:'CHANGED'}],'New engine conditions are detected');

const sdkCalendar=Object.freeze({startDate:'2026-11-25',endDate:'2026-12-25',
 fromTime:'22:00',toTime:'06:00',repeatYearly:false,dayAlternation:'EVEN_DAYS',
 weekdays:Object.freeze(['SUNDAY','MONDAY']),timeZone:'Europe/Rome'});
const nativeCalendar=Object.freeze({startDate:sdkCalendar.startDate,endDate:sdkCalendar.endDate,
 fromTime:sdkCalendar.fromTime,toTime:sdkCalendar.toTime,repeatYearly:false,
 daysOfMonth:715827882,weekdays:65,timeZone:sdkCalendar.timeZone});
const nativeCalendarRow=timeFrames=>({toJSON:()=>({direction:'FWD',defaultType:'FREE',
 disposition:1,timeFrames})});
const compareCalendar=(sdkFrames,internalFrames)=>a.inspectInternalCalendarPreservation(
 rawSegmentWith([nativeCalendarRow(internalFrames)]),
 {id:1,restrictions:[{...sdkEngineRow,timeFrames:sdkFrames}]})[0];
const calendarMatch={index:1,status:'MATCH',frameCount:1,fields:[],timeZones:['Europe/Rome']};
assert.deepEqual(compareCalendar([sdkCalendar],[nativeCalendar]),calendarMatch,
 'Native weekday bits start with Monday, regardless of SDK array order');
assert.deepEqual(compareCalendar([{...sdkCalendar,timeZone:null,dayAlternation:'ODD_DAYS',
 weekdays:a.WEEKDAYS}], [{...nativeCalendar,timeZone:null,daysOfMonth:1431655765,weekdays:null}]),
 {...calendarMatch,timeZones:[null]},'Native null weekdays mean all days, and a null zone is left unset');
assert.deepEqual(compareCalendar([{...sdkCalendar,weekdays:[]}],[{...nativeCalendar,weekdays:0}]),
 calendarMatch,'Zero weekday bits mean an empty SDK list');
assert.deepEqual(compareCalendar([{...sdkCalendar,weekdays:[]}],[{...nativeCalendar,weekdays:127}]),
 {...calendarMatch,status:'DIFFERENT',fields:['timeFrames[0].weekdays']});
assert.deepEqual(compareCalendar([sdkCalendar],[{...nativeCalendar,weekdays:128,daysOfMonth:1}]),
 {...calendarMatch,status:'UNKNOWN',fields:['timeFrames[0].weekdays','timeFrames[0].dayAlternation']});
assert.deepEqual(compareCalendar([{...sdkCalendar,weekdays:['MONDAY','MONDAY']}],[nativeCalendar]),
 {...calendarMatch,status:'UNKNOWN',fields:['timeFrames[0].weekdays']});
assert.deepEqual(compareCalendar([sdkCalendar],[{...nativeCalendar,timeZone:'America/Los_Angeles'}]),
 {...calendarMatch,status:'DIFFERENT',fields:['timeFrames[0].timeZone'],timeZones:[]});
assert.deepEqual(compareCalendar([sdkCalendar],
 [{...nativeCalendar,startDate:'2026-11-24',toTime:'05:00',repeatYearly:true}]),
 {...calendarMatch,status:'DIFFERENT',fields:['timeFrames[0].startDate','timeFrames[0].toTime',
  'timeFrames[0].repeatYearly']});
assert.deepEqual(compareCalendar([sdkCalendar],
 [{...nativeCalendar,endDate:'2026-11-31',weekdays:undefined}]),
 {...calendarMatch,status:'UNKNOWN',fields:['timeFrames[0].endDate','timeFrames[0].weekdays']});
const opaqueZone='PRIVATE-UNVERIFIED-ZONE';
const redactedCalendar=compareCalendar([{...sdkCalendar,timeZone:opaqueZone}],
 [{...nativeCalendar,timeZone:opaqueZone}]);
assert.deepEqual(redactedCalendar,
 {...calendarMatch,status:'UNKNOWN',fields:['timeFrames[0].timeZone'],timeZones:[]});
assert.doesNotMatch(JSON.stringify(redactedCalendar),/PRIVATE/);
assert.deepEqual(compareCalendar([sdkCalendar],null),
 {...calendarMatch,status:'UNKNOWN',frameCount:null,fields:['timeFrames'],timeZones:[]});
assert.deepEqual(compareCalendar([sdkCalendar],[]),
 {...calendarMatch,status:'DIFFERENT',frameCount:null,fields:['timeFrames'],timeZones:[]});
assert.deepEqual(compareCalendar([],[]),{...calendarMatch,frameCount:0,timeZones:[]});
const noCalendarPair=a.inspectInternalCalendarPreservation(
 rawSegmentWith([nativeCalendarRow([nativeCalendar]),nativeCalendarRow([nativeCalendar])]),
 {id:1,restrictions:Array.from({length:2},()=>({...sdkEngineRow,timeFrames:[sdkCalendar]}))});
assert.deepEqual(noCalendarPair.map(({status,reason,timeZones})=>({status,reason,timeZones})),
 Array.from({length:2},()=>({status:'UNPAIRED',reason:'native_engine_pair_ambiguous',timeZones:[]})));

assert.ok(src.includes('if(step===7&&RESTRICTION_TYPES.includes(draft.restrictionType))'),
 'Date and time screen must include red, green and blue');
assert.ok(src.includes('const destination=nextWizardStep(step,draft.restrictionType,draft.vehicleTypes);'),
 'Next navigation must use intent-aware flow');
assert.ok(src.includes('const previous=previousWizardStep(step,draft.restrictionType,draft.vehicleTypes);'),
 'Back navigation must mirror the correct flow');
assert.ok(src.includes('(step===7&&!isScheduleValid())'),
 'Invalid red schedule must block Next');
assert.ok(src.includes('normalizeMotorDraft(motorDraft,draft.vehicleTypes.includes("MOTORCYCLE"));'),
 'Optional motor guard must be checked before advancing');
assert.ok(src.includes('if(draft.restrictionType==="BLOCKED"){') &&
 src.includes('headingWithTip("h3",tr("motorcycle_step"),"tip_step_conditions")'),
 'Red motorcycle path must not show permit/occupancy controls');
// Alpha 12: read-only SDK inspection must never be mistaken for geographic eligibility.
const observedSegment={
 id:204,isAtoB:true,isBtoA:true,isTwoWay:true,
 restrictions:[
  {direction:'FWD',defaultType:'BLOCKED',laneScope:'ALL',laneType:'HOV',
   timeFrames:[{startDate:'2026-11-23',timeZone:'Europe/Rome'}],vehicleRules:{FREE:[]},
   editable:true,description:'Test local restriction'},
  {direction:'REV',defaultType:'FREE',laneScope:'RIGHT',laneType:'BUS',
   timeFrames:[{timeZone:'Europe/Rome'},{timeZone:null}],vehicleRules:{BLOCKED:[]},
   editable:false},
  {direction:'REV',defaultType:'FREE',laneScope:'RIGHT',laneType:'BUS',
   timeFrames:[],vehicleRules:{BLOCKED:[]},editable:null}
 ]
};
const observedReport=a.inspectRestrictionCapabilities(observedSegment);
assert.deepEqual(observedReport,{
 available:true,count:3,laneScopes:['ALL','RIGHT'],
 laneTypes:['BUS','HOV'],defaultTypes:['BLOCKED','FREE'],
 timeZones:['Europe/Rome'],editable:{yes:1,no:1,unknown:1},verified:false
});
assert.deepEqual(a.inspectRestrictionCapabilities({id:5,restrictions:[]}),{
 available:true,count:0,laneScopes:[],laneTypes:[],defaultTypes:[],
 timeZones:[],editable:{yes:0,no:0,unknown:0},verified:false
});
assert.equal(a.inspectRestrictionCapabilities({id:5}).available,false);
assert.equal(a.restrictionSnapshot({id:5}),null);
const baseline=a.restrictionSnapshot(observedSegment);
assert.ok(typeof baseline==='string');
assert.equal(a.restrictionSnapshot(observedSegment),baseline,'Same SDK data must preserve fingerprint');
assert.notEqual(a.restrictionSnapshot({...observedSegment,isBtoA:false}),baseline,
 'Direction change must invalidate draft');
assert.notEqual(a.restrictionSnapshot({...observedSegment,restrictions:[
 ...observedSegment.restrictions.slice(0,1),{...observedSegment.restrictions[1],
  timeFrames:[{timeZone:'Europe/Rome',fromTime:'18:00'}]},observedSegment.restrictions[2]
]}),baseline,'Time-range modification must invalidate draft');
assert.notEqual(a.restrictionSnapshot({...observedSegment,restrictions:[
 {...observedSegment.restrictions[0],vehicleRules:{FREE:[{vehicleTypes:['BUS']}]}},
 ...observedSegment.restrictions.slice(1)
]}),baseline,'Vehicle-rule modification must invalidate draft');
assert.notEqual(a.restrictionSnapshot({...observedSegment,restrictions:[
 {...observedSegment.restrictions[0],laneScope:'LEFT'},
 ...observedSegment.restrictions.slice(1)
]}),baseline,'Lane-scope modification must invalidate draft');
assert.notEqual(a.restrictionSnapshot({...observedSegment,restrictions:[
 {...observedSegment.restrictions[0],editable:false},
 ...observedSegment.restrictions.slice(1)
]}),baseline,'Edit permission change must invalidate draft');
const [firstObserved,...otherObserved]=observedSegment.restrictions;
const snapshotWith=fields=>a.restrictionSnapshot({...observedSegment,restrictions:[
 {...firstObserved,...fields},...otherObserved
]});
assert.notEqual(snapshotWith({isExpired:true}),snapshotWith({isExpired:false}));
assert.notEqual(snapshotWith({opaque:{category:1}}),snapshotWith({opaque:{category:2}}));
assert.equal(snapshotWith({opaque:{a:1,b:2}}),snapshotWith({opaque:{b:2,a:1}}));
for(const opaque of [undefined,NaN,Infinity,new Date(),Array(1),Symbol(),()=>{}]){
 assert.equal(snapshotWith({opaque}),null,'Values JSON could discard or coerce must not become equal');
}
let accessorEvaluated=false;
const opaqueAccessor={get unexpected(){accessorEvaluated=true;return 1;}};
assert.equal(snapshotWith({opaque:opaqueAccessor}),null);
assert.equal(accessorEvaluated,false,'Snapshot must not evaluate native accessors');
const cyclic={id:20,isAtoB:true,restrictions:[{direction:'FWD'}]};
cyclic.restrictions[0].timeFrames=cyclic.restrictions;
assert.equal(a.restrictionSnapshot(cyclic),null,'Unserializable SDK state must be unknown, not guessed');
assert.ok(src.includes('const baselineSnapshotById=new Map(allEntries.map(e=>[String(e.segment.id),restrictionSnapshot(e.segment,true)]));') &&
 src.includes('const baselineSnapshot=baselineSnapshotById.get(String(primaryEntry.segment.id))??restrictionSnapshot(primaryEntry.segment,true);'),
 'The wizard must capture initial SDK restrictions');
assert.ok(src.includes('if(baselineSnapshot!==latestSnapshot)'),
 'Next must abort if observed SDK restrictions or direction changed');
assert.ok(src.includes('showDraftContextProblem(reason)') && src.includes('node("p",tr(reason))'),
 'Stale drafts must show a clear message');
assert.ok(!src.includes('node("summary",tr("inspection_title"))'),
 'Redundant technical inspection box must stay removed from the cleaned-up sidebar');
// 4.0.16: green whitelist and blue exemption share unified Step 4 before the calendar.
assert.ok(src.includes('if(step===5&&intent==="BLOCKED")return 7;'),
 'Red motorcycle conditions must continue to the shared calendar');
assert.ok(src.includes('if(step===7&&RESTRICTION_TYPES.includes(intent))return 6;'),
 'Every restriction type must go from calendar to summary');
assert.ok(src.includes('if(step===7&&(intent==="ALLOWED"||intent==="TOLL"))return 4;'),
 'Back from green/blue schedule must return to unified Step 4 rules');
assert.equal((src.match(/renderScheduleSummary\(schedule,summaryCard\);/g)||[]).length,3,
 'All 3 restriction type summaries (ALLOWED/BLOCKED/TOLL) must share renderScheduleSummary');
assert.ok(src.includes('tr("schedule_overnight")')&&src.includes('tr("schedule_next_day")'),
 'The calendar editor and summary must identify the next-day ending');
const proposedFrames=[
 {weekdays:['MONDAY'],fromTime:'08:00',toTime:'11:00'},
 {weekdays:['MONDAY'],fromTime:'16:00',toTime:'19:00'}
];
const emptyBudget=a.estimateSafe12Budget([],proposedFrames);
assert.deepEqual(emptyBudget,{
 status:'WITHIN_ESTIMATE',segmentCount:1,maxSegmentRestrictions:2,maxSegmentFrames:2,
 existingRestrictions:0,existingFrames:0,
 proposedRestrictions:2,proposedFrames:2,projectedRestrictions:2,projectedFrames:2,
 limit:20,verified:false
});
const existingRestrictions=[
 {timeFrames:[{fromTime:'09:00',toTime:'10:00'}]},
 {timeFrames:[{fromTime:'10:00',toTime:'11:00'},{fromTime:'14:00',toTime:'15:00'}]}
];
const within=a.estimateSafe12Budget(existingRestrictions,proposedFrames);
assert.equal(within.status,'WITHIN_ESTIMATE');
assert.equal(within.existingRestrictions,2);
assert.equal(within.existingFrames,3);
assert.equal(within.projectedRestrictions,4);
assert.equal(within.projectedFrames,5);
assert.equal(within.verified,false,'An estimate must never be marked verified');
assert.equal(existingRestrictions[0].timeFrames.length,1,'Inspector must never mutate SDK restrictions');
const overByRules=a.estimateSafe12Budget(
 Array.from({length:19},()=>({timeFrames:[]})),proposedFrames);
assert.equal(overByRules.status,'OVER');
assert.equal(overByRules.projectedRestrictions,21);
const overByFrames=a.estimateSafe12Budget(
 [{timeFrames:Array.from({length:19},()=>({weekdays:['TUESDAY']}))}],
 proposedFrames);
assert.equal(overByFrames.status,'OVER');
assert.equal(overByFrames.projectedRestrictions,3);
assert.equal(overByFrames.projectedFrames,21);
const exactLimit=a.estimateSafe12Budget(
 Array.from({length:18},()=>({timeFrames:[{}]})),proposedFrames);
assert.equal(exactLimit.status,'WITHIN_ESTIMATE');
assert.equal(exactLimit.projectedRestrictions,20);
assert.equal(exactLimit.projectedFrames,20);
for(const unknown of [
 a.estimateSafe12Budget(null,proposedFrames),
 a.estimateSafe12Budget([{description:'no-frames'}],proposedFrames),
 a.estimateSafe12Budget([null],proposedFrames),
 a.estimateSafe12Budget(Array(1),proposedFrames),
 a.estimateSafe12Budget([{timeFrames:Array(1)}],proposedFrames),
 a.estimateSafe12Budget([],[]),
 a.estimateSafe12Budget([],null),
 a.estimateSafe12Budget([],Array(1)),
 a.estimateSafe12Budget([],['invalid'])
]){
 assert.equal(unknown.status,'UNKNOWN','Incomplete SDK data cannot be guessed');
 assert.equal(unknown.projectedFrames,null);
 assert.equal(unknown.verified,false);
}
const allDayRule={timeFrames:[{}]};
assert.deepEqual(a.countSafe12Operation([[allDayRule],[]]),{
 restrictions:1,timeFrames:1,overLimit:false
});
assert.deepEqual(a.countSafe12Operation([
 Array(12).fill(allDayRule),Array(8).fill(allDayRule)
]),{restrictions:20,timeFrames:20,overLimit:false});
assert.deepEqual(a.countSafe12Operation([
 Array(11).fill({timeFrames:[]}),Array(10).fill(allDayRule)
]),{restrictions:21,timeFrames:10,overLimit:true},'Restriction cap applies across all segments');
assert.deepEqual(a.countSafe12Operation([
 [{timeFrames:Array(11).fill({})}],[{timeFrames:Array(10).fill({})}]
]),{restrictions:2,timeFrames:21,overLimit:true},'Frame cap applies across all segments');
assert.equal(a.countSafe12Operation([Array(21).fill(allDayRule),[{timeFrames:[null]}]]),null,
 'A malformed segment cannot produce an authoritative aggregate even when another exceeds the cap');
const oneNewFrame=[proposedFrames[0]];
const budgetForCounts=(left,right)=>a.estimateGuidedOperationBudget([
 {existingRestrictions:left,proposedTimeFrames:oneNewFrame},
 {existingRestrictions:right,proposedTimeFrames:oneNewFrame}
]);
// 4.0.9: SAFE20 is per segment; totals across segments are informative only.
const operationWithin=budgetForCounts(Array(9).fill(allDayRule),Array(9).fill(allDayRule));
assert.deepEqual(operationWithin,{
 status:'WITHIN_ESTIMATE',segmentCount:2,maxSegmentRestrictions:10,maxSegmentFrames:10,
 existingRestrictions:18,existingFrames:18,
 proposedRestrictions:2,proposedFrames:2,projectedRestrictions:20,projectedFrames:20,
 limit:20,verified:false
});
const operationSpread=budgetForCounts(Array(15).fill(allDayRule),Array(15).fill(allDayRule));
assert.equal(operationSpread.status,'WITHIN_ESTIMATE','32 rows spread over 2 segments (16 each) must fit');
assert.equal(operationSpread.projectedRestrictions,32);
assert.equal(operationSpread.maxSegmentRestrictions,16);
const operationOverRules=budgetForCounts(Array(9).fill({timeFrames:[]}),Array(20).fill({timeFrames:[]}));
assert.equal(operationOverRules.status,'OVER','One segment above 20 restrictions blocks the operation');
assert.equal(operationOverRules.maxSegmentRestrictions,21);
const operationOverFrames=budgetForCounts([{timeFrames:Array(9).fill({})}],[{timeFrames:Array(20).fill({})}]);
assert.equal(operationOverFrames.status,'OVER');
assert.equal(operationOverFrames.maxSegmentFrames,21);
// A 20-frame schedule applied to 20 empty segments fits SAFE20.
const twentyFrames=Array.from({length:20},(_,i)=>({...proposedFrames[0],fromTime:String(i).padStart(2,'0')+':00',toTime:String(i).padStart(2,'0')+':30'}));
const twentyByTwenty=a.estimateGuidedOperationBudget(Array.from({length:20},()=>({existingRestrictions:[],proposedTimeFrames:twentyFrames})));
assert.equal(twentyByTwenty.status,'WITHIN_ESTIMATE','20 frames x 20 segments must be allowed');
assert.equal(twentyByTwenty.projectedRestrictions,400);
assert.equal(twentyByTwenty.maxSegmentFrames,20);
assert.equal(a.estimateGuidedOperationBudget(Array.from({length:21},()=>({existingRestrictions:[],proposedTimeFrames:[proposedFrames[0]]}))).status,'OVER',
 'More than 20 segments stays blocked');
assert.equal(a.countSafe20PerSegment([Array(20).fill(allDayRule),Array(20).fill(allDayRule)]).overLimit,false);
assert.equal(a.countSafe20PerSegment([Array(21).fill(allDayRule),[]]).overLimit,true);
assert.equal(a.countSafe20PerSegment([[allDayRule],[{timeFrames:[null]}]]),null,'Malformed segment data stays UNKNOWN');
assert.equal(budgetForCounts(Array(20).fill(allDayRule),[{}]).status,'UNKNOWN');
assert.equal(a.estimateGuidedOperationBudget(Array(1)).status,'UNKNOWN');
assert.ok(src.includes('tr("budget_total")+": "') && !src.includes('const budgetBox=node("section");'),
 'Step 6 shows SAFE20 total directly in the Before/After plan without the redundant legacy budgetBox');
const previewSchedule=a.normalizeRedSchedule({...overnightDraft,slots:[
 ...overnightDraft.slots,{fromTime:'08:00',toTime:'09:00'}
]});
const previewInput=Object.freeze({restrictions:Object.freeze([
 Object.freeze({editable:false,licensePlateRule:'PRIVATE-PLATE'}),
 Object.freeze({vehicleRules:{BLOCKED:[{vehicleTypes:['MOTORCYCLE'],engineType:'PRIVATE-ENGINE'}]}})
])});
const projectedDraft=a.previewDraftBeforeAfter(previewInput,previewSchedule);
assert.deepEqual(projectedDraft.before,[1,2]);
assert.deepEqual(projectedDraft.after.retained,[1,2]);
assert.notEqual(projectedDraft.before,projectedDraft.after.retained);
assert.equal(projectedDraft.after.additions.length,2);
assert.deepEqual(projectedDraft.after.additions[0],{
 startDate:'2026-12-06',endDate:'2026-12-06',weekdays:['SUNDAY'],fromTime:'22:00',toTime:'06:00'
});
assert.notEqual(projectedDraft.after.additions[0].weekdays,previewSchedule.timeFrames[0].weekdays);
assert.doesNotMatch(JSON.stringify(projectedDraft),/PRIVATE-|sdkWritePayload/);
assert.equal(projectedDraft.saveAllowed,false);
assert.equal(projectedDraft.verified,false);
const unknownDraftPreview=a.previewDraftBeforeAfter({restrictions:null},previewSchedule);
assert.equal(unknownDraftPreview.before,null);
assert.equal(unknownDraftPreview.after.retained,null,'An unavailable list must not look empty');
assert.deepEqual(unknownDraftPreview.after.additions,projectedDraft.after.additions);
assert.deepEqual(a.previewDraftBeforeAfter({restrictions:[]},previewSchedule).after.retained,[]);
assert.deepEqual(a.previewDraftBeforeAfter({restrictions:Array(1)},previewSchedule).after.retained,[1]);
assert.equal(a.listExistingRestrictions({restrictions:Array(1)}).entries[0].index,1,
 'An unreadable list slot is still shown as an existing row');
// Alpha 16: proposed laneScope values are NOT a verified SDK write contract.
assert.deepEqual(a.LANE_SCOPE_CANDIDATES,{
 segment:'WHOLE_SEGMENT',left:'LEFT_LANE',
 center:'MIDDLE_LANE',right:'RIGHT_LANE'
});
for(const scope of a.SCOPES){
 const report=a.inspectLaneDraft({scope,lane:'lane_none'},[]);
 assert.deepEqual(report,{
  designScope:scope,laneScopeCandidate:a.LANE_SCOPE_CANDIDATES[scope],
  observedScope:false,readAvailable:true,
  designLaneType:'lane_none',sdkLaneType:null,
  laneTypeStatus:'NONE_REQUESTED',observedLaneTypes:[],
  verified:false
 });
}
const existingLaneRows=[
 {laneScope:'LEFT_LANE',laneType:'HOV'},
 {disposition:'RIGHT_LANE',laneType:'BUS'},
 {laneScope:'LEFT_LANE',laneType:'HOV'},
 {laneScope:null,laneType:null},
 {laneScope:'WHOLE_SEGMENT',laneType:'EXPRESS'}
];
const leftReport=a.inspectLaneDraft({scope:'left',lane:'hov'},existingLaneRows);
assert.equal(leftReport.laneScopeCandidate,'LEFT_LANE');
assert.equal(leftReport.observedScope,true);
assert.equal(leftReport.laneTypeStatus,'MAPPED');
assert.equal(leftReport.sdkLaneType,'HOV','Live-verified HOV lane type maps directly to SDK HOV');
assert.deepEqual(leftReport.observedLaneTypes,['BUS','EXPRESS','HOV']);
assert.equal(leftReport.verified,false,'Existing values are not proof of new restriction eligibility');
assert.equal(a.inspectLaneDraft({scope:'right',lane:'lane_none'},existingLaneRows).observedScope,true,
 'Read deprecated disposition as evidence, but do not write that deprecated field');
assert.equal(a.inspectLaneDraft({scope:'center',lane:'fast'},existingLaneRows).observedScope,false);
const unavailableLane=a.inspectLaneDraft({scope:'segment',lane:'express'},null);
assert.equal(unavailableLane.readAvailable,false);
assert.equal(unavailableLane.observedScope,false);
assert.deepEqual(unavailableLane.observedLaneTypes,[]);
for(const badScope of [null,'unknown','LEFT_LANE']){
 assert.throws(()=>a.inspectLaneDraft({scope:badScope,lane:'lane_none'},[]),/Invalid lane scope/);
}
for(const badType of [null,'HOV','bus','invented']){
 assert.throws(()=>a.inspectLaneDraft({scope:'segment',lane:badType},[]),/Invalid special lane type/);
}
assert.ok(src.includes('tr("lane_hot_toll_note")') && !src.includes('const laneBox=node("section");'),
 'Step 2 shows clean HOT toll note without obsolete unverified-lane or technical boxes');
assertSingleGatedWriteEntry();
// Alpha 17: WME changes the native panel action when restrictions exist.
const nativeActions={
  add:['Aggiungi restrizioni','Aggiungi restrizione','Add restrictions','Add restriction',
       'Ajouter des restrictions','Añadir restricciones','Beschränkungen hinzufügen',
       'Adicionar restrições'],
  edit:['Modifica restrizioni','Modifica restrizione','Edit restrictions','Edit restriction',
        'Modifier les restrictions','Editar restricciones','Beschränkungen bearbeiten',
        'Editar restrições']
};
for(const [action,names] of Object.entries(nativeActions)){
 for(const name of names){
  assert.equal(a.nativeRestrictionAction(name),action,name+' should be recognized');
  assert.equal(a.nativeRestrictionAction('  + '+name.toUpperCase()+'  '),action,
    'Native restriction action must support normalized visual labels');
 }
}
for(const unrelated of [
 'Modifica segmento','Modifica dettagli','Modifica velocità','Aggiungi passaggio',
 '1 Restrizioni di Guida','Modifica restrizioni strada','Edit turn restrictions',''
]){
 assert.equal(a.nativeRestrictionAction(unrelated),null,
  'Do not inject guided button next to unrelated native control: '+unrelated);
}
assert.ok(src.includes('const nativeEditLabels = new Set('),
 'The script must support native edit labels, not just add labels');
assert.ok(src.includes("button,[role=\"button\"],wz-button,a,[role=\"link\"]"),
 'The native anchor must search accessible buttons AND links');
assert.ok(src.includes("document.querySelectorAll('span,strong,div,p')"),
 'Provide a guarded fallback when native edit restrictions has no button semantics');
assert.ok(src.includes('if(outer.length>1)return null;') &&
  src.includes('return textLeaves.length===1?textLeaves[0]:null;'),
 'Ambiguous matching native actions must fall back to the script sidebar');
assert.ok(src.includes('nativeButton.addEventListener("pointerdown",event=>event.stopPropagation());') &&
 src.includes('nativeButton.addEventListener("mousedown",event=>event.stopPropagation());'),
 'A nested guided button must not trigger the WME native edit handler');
assert.ok(src.includes('root.append(launch);'),
 'The independent sidebar wizard launch must always remain available');
// Alpha 18: SDK write-contract review must be pure, deterministic and fail closed.
const conversionSegment={id:901,isAtoB:true,restrictions:[]};
const conversionSchedule={startDate:'2026-12-01',endDate:'2026-12-31',
 weekdays:['MONDAY','FRIDAY'],allDay:false,
 slots:[{fromTime:'08:00',toTime:'10:00'},{fromTime:'17:00',toTime:'19:00'}]};
const baseConversion={direction:'FWD',scope:'segment',lane:'lane_none'};
const noMotor={enabled:false,conditions:[]};
const localeCountry={id:1,name:'Italy'};
const redNoVehicles=a.reviewSdkConversion({...baseConversion,
 restrictionType:'BLOCKED',vehicleTypes:[]},conversionSegment,
 conversionSchedule,{},[],noMotor,localeCountry);
assert.equal(redNoVehicles.defaultType,'BLOCKED');
assert.equal(redNoVehicles.overrideType,null);
assert.deepEqual(redNoVehicles.vehicleConditionRows,[]);
assert.equal(redNoVehicles.proposedFrameCount,2);
assert.equal(redNoVehicles.plannedHasToll,null);
assert.equal(redNoVehicles.status,'BLOCKED');
assert.equal(redNoVehicles.saveAllowed,false);
assert.equal(redNoVehicles.verified,false);
assert.equal(redNoVehicles.sdkWritePayload,null);
assert.ok(redNoVehicles.blockers.includes('conversion_sdk_contract'));
assert.ok(redNoVehicles.blockers.includes('conversion_schedule'));
assert.ok(redNoVehicles.blockers.includes('conversion_safe12'));
assert.ok(redNoVehicles.blockers.includes('conversion_country'));
assert.ok(!redNoVehicles.blockers.includes('conversion_preserve'));
const redSelected=a.reviewSdkConversion({...baseConversion,
 restrictionType:'BLOCKED',vehicleTypes:['PRIVATE','MOTORCYCLE']},
 conversionSegment,conversionSchedule,{},[],noMotor,localeCountry);
assert.equal(redSelected.defaultType,'FREE');
assert.equal(redSelected.overrideType,'BLOCKED');
assert.deepEqual(redSelected.vehicleConditionRows.map(r=>r.vehicleType),['PRIVATE','MOTORCYCLE']);
assert.ok(redSelected.vehicleConditionRows.every(row=>row.ruleType==='BLOCKED'));
assert.equal(redSelected.vehicleConditionRows.find(r=>r.vehicleType==='MOTORCYCLE').engineFilter,'ALL_MOTORCYCLES');
const motorFilter={enabled:true,conditions:[
 {engineType:'FUEL',operator:'LT',capacityThreshold:125}]};
const redMotor=a.reviewSdkConversion({...baseConversion,
 restrictionType:'BLOCKED',vehicleTypes:['MOTORCYCLE']},
 conversionSegment,conversionSchedule,{},[],motorFilter,localeCountry);
assert.ok(redMotor.blockers.includes('conversion_engine'));
assert.equal(redMotor.vehicleConditionRows[0].engineFilter,'MATCHING_ENGINES');
assert.equal(redMotor.sdkWritePayload,null);
const greenPerVehicle={
 PRIVATE:{requiresPass:true,requiresOccupancy:true,permitIds:['resident'],minPassengers:3},
 EV:{requiresPass:false,requiresOccupancy:false,permitIds:[],minPassengers:null}
};
const greenInput={...baseConversion,restrictionType:'ALLOWED',vehicleTypes:['PRIVATE','EV']};
const green=a.reviewSdkConversion(greenInput,conversionSegment,conversionSchedule,
 greenPerVehicle,[{id:'resident',name:'Local permit'}],noMotor,localeCountry);
assert.equal(green.defaultType,'BLOCKED');
assert.equal(green.overrideType,'FREE');
assert.equal(green.vehicleConditionRows[0].vehicleType,'PRIVATE');
assert.equal(green.vehicleConditionRows[0].access,'CONDITIONAL');
assert.equal(green.vehicleConditionRows[0].permitCount,1);
assert.equal(green.vehicleConditionRows[0].minPassengers,3);
assert.equal(green.vehicleConditionRows[1].vehicleType,'EV');
assert.equal(green.vehicleConditionRows[1].access,'DIRECT');
assert.equal(green.vehicleConditionRows[1].permitCount,0);
assert.equal(green.vehicleConditionRows[1].minPassengers,null);
assert.ok(green.blockers.includes('conversion_conditions'));
assert.equal(green.sdkWritePayload,null);
const greenDirect=a.reviewSdkConversion(greenInput,conversionSegment,conversionSchedule,
 {},[],noMotor,localeCountry);
assert.ok(!greenDirect.blockers.includes('conversion_conditions'));
const toll=a.reviewSdkConversion({...baseConversion,
 restrictionType:'TOLL',vehicleTypes:['TAXI']},
 conversionSegment,conversionSchedule,{},[],noMotor,localeCountry);
assert.equal(toll.defaultType,'TOLL');
assert.equal(toll.overrideType,'FREE');
assert.deepEqual(toll.vehicleConditionRows,[{
 vehicleType:'TAXI',ruleType:'FREE',access:'TOLL_EXEMPT'
}]);
assert.equal(toll.plannedHasToll,true);
assert.ok(toll.blockers.includes('conversion_toll_atomic'));
assert.equal(toll.sdkWritePayload,null);
const existingSegment={...conversionSegment,restrictions:[{
 defaultType:'FREE',editable:false,timeFrames:[{weekdays:1,fromTime:'07:00',toTime:'08:00'}],
 vehicleRules:{BLOCKED:[{vehicleTypes:['BUS']}]}
}]};
const withExisting=a.reviewSdkConversion(greenInput,existingSegment,conversionSchedule,
 greenPerVehicle,[{id:'resident',name:'Local permit'}],noMotor,localeCountry);
assert.ok(withExisting.blockers.includes('conversion_preserve'));
assert.equal(withExisting.existingRestrictionCount,1);
assert.deepEqual(existingSegment.restrictions[0].vehicleRules,
 {BLOCKED:[{vehicleTypes:['BUS']}]},'Existing native rules must remain untouched');
const unknownExisting=a.reviewSdkConversion({...baseConversion,
 restrictionType:'BLOCKED',vehicleTypes:[]},
 {...conversionSegment,restrictions:null},
 conversionSchedule,{},[],noMotor,localeCountry);
assert.ok(unknownExisting.blockers.includes('conversion_unknown'));
assert.equal(unknownExisting.budgetStatus,'UNKNOWN');
assert.equal(unknownExisting.budget.status,'UNKNOWN');
const overConversion=a.reviewSdkConversion({...baseConversion,
 restrictionType:'TOLL',vehicleTypes:['TAXI']},
 {...conversionSegment,restrictions:Array.from({length:20},()=>({timeFrames:[]}))},
 conversionSchedule,{},[],noMotor,localeCountry);
assert.equal(overConversion.budgetStatus,'OVER');
assert.equal(overConversion.budget.projectedRestrictions,20+overConversion.proposedFrameCount);
assert.ok(overConversion.blockers.includes('conversion_overbudget'));
assert.equal(overConversion.saveAllowed,false);
assert.throws(()=>a.reviewSdkConversion({...baseConversion,
 restrictionType:'ALLOWED',vehicleTypes:['PRIVATE']},conversionSegment,
 conversionSchedule,{PRIVATE:{requiresPass:true,requiresOccupancy:false,
 permitIds:[],minPassengers:null}},[],noMotor,localeCountry),
 /Missing vehicle permit/);
assert.throws(()=>a.reviewSdkConversion({...baseConversion,
 restrictionType:'TOLL',vehicleTypes:[]},conversionSegment,
 conversionSchedule,{},[],noMotor,localeCountry),/TOLL requires/);
assert.ok(src.includes('const conversion=reviewSdkConversion(') &&
 !src.includes('node("summary",tr("conversion_title"))') &&
 !src.includes('node("p",tr("conversion_blocked"))'),
 'Step 6 must use the active Phase 3/4A controlled apply box instead of the obsolete always-blocked conversion details');
assertSingleGatedWriteEntry();
// Alpha 19: preserve ALL existing native restrictions; never serialize read model
// as SegmentRestrictionData, and never interpret unknown vehicle rules as writable.
const noRestrictionAudit=a.auditRestrictionPreservation({id:10,isAtoB:true,restrictions:[]});
assert.deepEqual(noRestrictionAudit,{
 status:'NO_EXISTING',count:0,frameCount:0,nonEditable:0,editabilityUnknown:0,
 opaqueVehicleRules:0,legacyFields:0,incomplete:0,entries:[],writeReady:false,verified:false
});
const untouchedNative={id:20,isAtoB:true,restrictions:[
 {defaultType:'BLOCKED',editable:false,timeFrames:[{fromTime:'08:00',toTime:'10:00'}],
  vehicleRules:{FREE:[{vehicleTypes:['BUS']}]},disposition:'RIGHT_LANE'},
 {defaultType:'FREE',editable:true,timeFrames:[],vehicleRules:{BLOCKED:[{
  vehicleTypes:['HAZARDOUS_MATERIALS']}]},driveProfiles:{BLOCKED:[]}},
 {defaultType:'TOLL',timeFrames:[{},{}],vehicleRules:{}}
]};
const beforeNative=JSON.stringify(untouchedNative);
const audited=a.auditRestrictionPreservation(untouchedNative);
const {entries:auditedEntries,...auditedTotals}=audited;
assert.deepEqual(auditedTotals,{
 status:'REQUIRES_ROUNDTRIP',count:3,frameCount:3,nonEditable:1,
 editabilityUnknown:1,opaqueVehicleRules:2,legacyFields:2,
 incomplete:0,writeReady:false,verified:false
});
assert.deepEqual(auditedEntries.map(entry=>entry.index),[1,2,3]);
assert.ok(auditedEntries[0].issues.some(issue=>issue.field==='editable'));
assert.ok(auditedEntries[1].issues.some(issue=>issue.field==='driveProfiles / vehicleRules'));
assert.ok(auditedEntries[2].issues.some(issue=>issue.field==='vehicleRules.FREE'));
assert.equal(JSON.stringify(untouchedNative),beforeNative,
 'The preservation audit must never alter any native restrictions');
const incompleteNative={id:22,isBtoA:true,restrictions:[
 {defaultType:'BLOCKED',editable:true,vehicleRules:{},timeFrames:[]},
 {defaultType:'INVALID',editable:true,vehicleRules:{},timeFrames:[]},
 {defaultType:'FREE',editable:true,timeFrames:[]}
]};
const missing=a.auditRestrictionPreservation(incompleteNative);
assert.equal(missing.status,'UNKNOWN');
assert.equal(missing.count,3);
assert.equal(missing.incomplete,2);
assert.equal(missing.writeReady,false);
assert.deepEqual(a.auditRestrictionPreservation({id:23,restrictions:null}),{
 status:'UNKNOWN',count:null,frameCount:null,nonEditable:null,
 editabilityUnknown:null,opaqueVehicleRules:null,legacyFields:null,
 incomplete:null,entries:[],writeReady:false,verified:false
});
const circularSegment={id:24,restrictions:[{
 defaultType:'FREE',editable:true,timeFrames:[],vehicleRules:{BLOCKED:[]}
}]};
circularSegment.restrictions[0].vehicleRules.SELF=circularSegment.restrictions;
const circularAudit=a.auditRestrictionPreservation(circularSegment);
assert.equal(circularAudit.status,'UNKNOWN',
 'Circular or unserializable native data must fail closed');
assert.deepEqual(circularAudit.entries[0].issues[0],{
 field:'vehicleRules.[…][0]',reason:'preservation_snapshot_cycle'
});
assert.ok(circularAudit.entries[0].issues.some(issue=>issue.field==='direction'),
 'An opaque field must not stop inspection of other readable fields in the same row');

const publicSoleRule={vehicleTypes:['PUBLIC_TRANSPORTATION'],minPassengers:0,
 licensePlateRule:'ENDS_WITH_7',subscriptions:['PRIVATE-SUBSCRIPTION-ID']};
const publicFrame={startDate:'2026-12-06',endDate:'2026-12-06',
 fromTime:'22:00',toTime:'06:00',weekdays:['SUNDAY'],timeZone:'Europe/Rome',
 repeatYearly:false,dayAlternation:null,daysOfMonth:null};
const publicRestriction={defaultType:'FREE',description:'PRIVATE-DESCRIPTION',direction:'FWD',
 laneScope:'LEFT_LANE',disposition:'LEFT_LANE',laneType:'BUS',timeFrames:[publicFrame],
 vehicleRules:{BLOCKED:[publicSoleRule]},driveProfiles:{BLOCKED:[{...publicSoleRule}]},
 editable:true,isExpired:false};
const preservedShape=a.auditRestrictionPreservation({restrictions:[publicRestriction]});
assert.deepEqual(preservedShape.entries,[{index:1,issues:[]}],
 'A documented SDK vehicle category can match the SDK shape outside the wizard shortlist');
assert.ok(a.VEHICLE_TYPES.includes('PUBLIC_TRANSPORTATION'));
assert.equal(preservedShape.status,'REQUIRES_ROUNDTRIP');
assert.equal(preservedShape.writeReady,false);
const sdkReadback={
 ...publicRestriction,description:undefined,
 timeFrames:[{...publicFrame,toTime:undefined}],
 vehicleRules:{BLOCKED:[{...publicSoleRule,minPassengers:undefined}]},
 driveProfiles:{BLOCKED:[{...publicSoleRule}]}
};
const privateField='PRIVATE-ARBITRARY-KEY';
sdkReadback[privateField]={privateValue:undefined};
let preservationGetterCalls=0;
Object.defineProperty(sdkReadback,'laneScope',{
 get(){preservationGetterCalls++;throw new Error('PRIVATE-GETTER-ERROR');}
});
const partialSegment={restrictions:[sdkReadback,publicRestriction]};
assert.equal(a.restrictionSnapshot(partialSegment),null,
 'Partial diagnostics must not make an opaque snapshot comparable');
const partialAudit=a.auditRestrictionPreservation(partialSegment);
assert.equal(partialAudit.status,'UNKNOWN');
assert.equal(partialAudit.writeReady,false);
assert.equal(partialAudit.verified,false);
assert.equal(preservationGetterCalls,0);
assert.deepEqual(partialAudit.entries[0].issues.slice(0,5),[
 {field:'[…].[…]',reason:'preservation_snapshot_undefined'},
 {field:'description',reason:'preservation_snapshot_undefined'},
 {field:'laneScope',reason:'preservation_snapshot_accessor'},
 {field:'timeFrames[0].toTime',reason:'preservation_snapshot_undefined'},
 {field:'vehicleRules.BLOCKED[0].minPassengers',reason:'preservation_snapshot_undefined'}
]);
assert.ok(!partialAudit.entries[0].issues.some(issue=>issue.field==='driveProfiles / vehicleRules'),
 'A partially unreadable current rule does not establish a difference from the previous one');
assert.deepEqual(partialAudit.entries[1],{index:2,issues:[]});
assert.doesNotMatch(JSON.stringify(partialAudit),/PRIVATE-|ENDS_WITH_7/);
const withSdkAliases=(rule,aliases)=>{
 for(const key of aliases)Object.defineProperty(rule,key,{enumerable:true, get(){
  preservationGetterCalls++;throw new Error('PRIVATE-GETTER-ERROR');
 }});
 return rule;
};
const nativeAliasRule=()=>withSdkAliases({...publicSoleRule,vehicleTypes:['MOTORCYCLE']},
 ['numPassengers','licensePlateNumber']);
const dynamicAliases=withSdkAliases({
 ...publicRestriction,vehicleRules:{BLOCKED:[nativeAliasRule()]},driveProfiles:{BLOCKED:[nativeAliasRule()]},
 timeFrames:[withSdkAliases({...publicFrame},['daysOfMonth'])]
},['disposition']);
const aliasAudit=a.auditRestrictionPreservation({restrictions:[dynamicAliases]});
assert.equal(a.restrictionSnapshot({restrictions:[dynamicAliases]}),null);
const freshnessSnapshot=rule=>a.restrictionSnapshot({id:1,restrictions:[rule]},true);
const wrappedAliases=withSdkAliases({
 ...publicRestriction,vehicleRules:{BLOCKED:[nativeAliasRule()]},
 timeFrames:[withSdkAliases({...publicFrame},['daysOfMonth'])]
},['disposition','driveProfiles']);
const initialFreshness=freshnessSnapshot(wrappedAliases);
assert.equal(typeof initialFreshness,'string');
const canonicalOnly={
 ...publicRestriction,vehicleRules:{BLOCKED:[{...publicSoleRule,vehicleTypes:['MOTORCYCLE']}]},
 timeFrames:[{...publicFrame}]
};
delete canonicalOnly.disposition;
delete canonicalOnly.driveProfiles;
delete canonicalOnly.timeFrames[0].daysOfMonth;
assert.equal(freshnessSnapshot(canonicalOnly),initialFreshness,
 'Observed derived getters do not affect the SDK freshness projection');
assert.notEqual(freshnessSnapshot({...canonicalOnly,disposition:'WHOLE_SEGMENT'}),initialFreshness,
 'An explicit legacy data property remains part of the comparison');
assert.notEqual(freshnessSnapshot(withSdkAliases({
 ...publicRestriction,vehicleRules:{BLOCKED:[withSdkAliases({
  ...publicSoleRule,vehicleTypes:['MOTORCYCLE'],minPassengers:3
 },['numPassengers','licensePlateNumber'])]},
 timeFrames:[withSdkAliases({...publicFrame},['daysOfMonth'])]
},['disposition','driveProfiles'])),initialFreshness,'A canonical condition change remains visible');
assert.equal(freshnessSnapshot(withSdkAliases({direction:'FWD'},['disposition'])),null,
 'A deprecated getter cannot stand in for a missing canonical field');
assert.equal(freshnessSnapshot(withSdkAliases({...publicRestriction,opaque:{}},['opaqueAlias'])),null,
 'Unrecognized getters remain opaque');
assert.equal(freshnessSnapshot(Object.defineProperty({...publicRestriction},'disposition',{
 get:()=>publicRestriction.laneScope,set(){throw Error('Do not call SDK accessors');}
})),null,'Accessor with a setter is not the observed deprecated SDK getter');
assert.equal(preservationGetterCalls,0,'Deprecation recognition must not evaluate native getters');
assert.equal(aliasAudit.status,'UNKNOWN');
assert.equal(aliasAudit.writeReady,false);
assert.deepEqual(aliasAudit.entries[0].issues,[
 {field:'disposition',reason:'preservation_snapshot_alias'},
 {field:'driveProfiles.BLOCKED[0].licensePlateNumber',reason:'preservation_snapshot_alias'},
 {field:'driveProfiles.BLOCKED[0].numPassengers',reason:'preservation_snapshot_alias'},
 {field:'timeFrames[0].daysOfMonth',reason:'preservation_snapshot_alias'},
 {field:'vehicleRules.BLOCKED[0].licensePlateNumber',reason:'preservation_snapshot_alias'},
 {field:'vehicleRules.BLOCKED[0].numPassengers',reason:'preservation_snapshot_alias'},
 {field:'vehicleRules.BLOCKED[0]',reason:'native_engine_review'}
]);
const unrelatedGetterAudit=a.auditRestrictionPreservation({restrictions:[withSdkAliases({
 ...publicRestriction,disposition:'RIGHT_LANE',driveProfiles:{BLOCKED:[]}
},['description'])]});
assert.deepEqual(unrelatedGetterAudit.entries[0].issues,[
 {field:'description',reason:'preservation_snapshot_accessor'},
 {field:'disposition / laneScope',reason:'preservation_field_alias'},
 {field:'driveProfiles / vehicleRules',reason:'preservation_field_alias'}
]);

class NativeRule {
 constructor(fields){Object.assign(this,fields);}
}
const nativeWithPrototype={restrictions:[new NativeRule({...publicRestriction,editable:false})]};
assert.equal(a.restrictionSnapshot(nativeWithPrototype),null);
assert.deepEqual(a.auditRestrictionPreservation(nativeWithPrototype).entries[0].issues,[
 {field:'SegmentRestriction',reason:'preservation_snapshot_object'},
 {field:'editable',reason:'preservation_field_permission'}
]);
const sparseFrames={restrictions:[{...publicRestriction,timeFrames:Array(2)}]};
assert.equal(a.restrictionSnapshot(sparseFrames),null);
assert.deepEqual(a.auditRestrictionPreservation(sparseFrames).entries[0].issues,[
 {field:'timeFrames',reason:'preservation_snapshot_array'}
]);
const opaqueRestriction={...publicRestriction,editable:false,disposition:'RIGHT_LANE',
 'PRIVATE-KEY-PAYLOAD':true,timeFrames:[{...publicFrame,weekdays:127,daysOfMonth:'EVEN_DAYS'}],
 vehicleRules:{BLOCKED:[{...publicSoleRule,minPassengers:1,numPassengers:2,
  licensePlateNumber:'ENDS_WITH_0',vehicleTypes:['HAZARDOUS_MATERIALS'],
  engineType:'PRIVATE-ENGINE-TYPE'}]}};
const opaqueBefore=JSON.stringify(opaqueRestriction);
const opaqueAudit=a.auditRestrictionPreservation({restrictions:[publicRestriction,opaqueRestriction]});
assert.deepEqual(opaqueAudit.entries[1].issues.map(issue=>issue.field),[
 'SegmentRestriction','editable','disposition / laneScope','driveProfiles / vehicleRules',
 'vehicleRules.BLOCKED[0]','vehicleRules.BLOCKED[0].minPassengers',
 'vehicleRules.BLOCKED[0].vehicleTypes','vehicleRules.BLOCKED[0].numPassengers / minPassengers',
 'vehicleRules.BLOCKED[0].licensePlateNumber / licensePlateRule',
 'timeFrames[0].weekdays','timeFrames[0].daysOfMonth / dayAlternation'
]);
assert.equal(JSON.stringify(opaqueRestriction),opaqueBefore);
for(const secret of ['PRIVATE-KEY-PAYLOAD','PRIVATE-DESCRIPTION','PRIVATE-ENGINE-TYPE',
 'PRIVATE-SUBSCRIPTION-ID','ENDS_WITH_7','ENDS_WITH_0']){
 assert.ok(!JSON.stringify(opaqueAudit).includes(secret),'Audit results should contain field paths only');
}
const mixedAudit=a.auditRestrictionPreservation({restrictions:[
 circularSegment.restrictions[0],publicRestriction
]});
assert.equal(mixedAudit.status,'UNKNOWN');
assert.deepEqual(mixedAudit.entries,[...circularAudit.entries,{index:2,issues:[]}]);
const sampleReviewSchedule={startDate:'',endDate:'',weekdays:['MONDAY'],
 allDay:true,slots:[]};
const liveReview=a.reviewSdkConversion({direction:'FWD',scope:'segment',
 lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 untouchedNative,sampleReviewSchedule,{},[],{enabled:false,conditions:[]},
 {id:1,name:'Italy'});
assert.equal(liveReview.preservation.status,'REQUIRES_ROUNDTRIP');
assert.ok(liveReview.blockers.includes('conversion_preservation_gate'));
assert.ok(liveReview.blockers.includes('conversion_preserve'));
assert.equal(liveReview.saveAllowed,false);
assert.equal(liveReview.sdkWritePayload,null);
const noNativeReview=a.reviewSdkConversion({direction:'FWD',scope:'segment',
 lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 {id:25,isAtoB:true,restrictions:[]},sampleReviewSchedule,{},
 [],{enabled:false,conditions:[]},{id:1,name:'Italy'});
assert.equal(noNativeReview.preservation.status,'NO_EXISTING');
assert.ok(!noNativeReview.blockers.includes('conversion_preservation_gate'));
assert.equal(noNativeReview.saveAllowed,false,
 'No existing restrictions does NOT authorize SDK mutation');
const unknownNativeReview=a.reviewSdkConversion({direction:'FWD',scope:'segment',
 lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 {id:26,isAtoB:true,restrictions:null},sampleReviewSchedule,{},
 [],{enabled:false,conditions:[]},{id:1,name:'Italy'});
assert.equal(unknownNativeReview.preservation.status,'UNKNOWN');
assert.ok(unknownNativeReview.blockers.includes('conversion_unknown'));
assert.ok(unknownNativeReview.blockers.includes('conversion_preservation_gate'));
assert.ok(src.includes('planBox.dataset.guidedPlanStatus="true";') &&
 !src.includes('node("p",tr("preservation_warning"))'),
 'Step 6 shows structured per-restriction preservation status inside Before/After instead of the legacy conversion details');
assertSingleGatedWriteEntry();
// Alpha 20: show all existing restrictions and catch only defensible overlaps.
const existingBase={id:77,isAtoB:true,isBtoA:true,isTwoWay:true,restrictions:[{
 defaultType:'FREE',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,
 description:'Evening rule',editable:true,isExpired:false,
 timeFrames:[{startDate:'2026-12-01',endDate:'2026-12-31',
  weekdays:['MONDAY','FRIDAY'],fromTime:'08:00',toTime:'11:00',timeZone:'Europe/Rome'}],
 vehicleRules:{BLOCKED:[{vehicleTypes:['BUS']}]}
}]};
const beforeExisting=JSON.stringify(existingBase);
const listed=a.listExistingRestrictions(existingBase);
assert.equal(listed.available,true);
assert.equal(listed.entries.length,1);
assert.deepEqual(listed.entries[0],{
 index:1,defaultType:'FREE',direction:'FWD',laneScope:'WHOLE_SEGMENT',
 laneType:null,editable:true,expired:false,description:'Evening rule',
 frames:[{startDate:'2026-12-01',endDate:'2026-12-31',
  fromTime:'08:00',toTime:'11:00',weekdays:['MONDAY','FRIDAY'],
  timeZone:'Europe/Rome',repeatYearly:null,dayAlternation:null,reviewRequired:false}],framesKnown:true,
 ruleGroups:['BLOCKED'],verified:false
});
assert.equal(JSON.stringify(existingBase),beforeExisting,
 'Listing existing restrictions must not mutate the SDK segment');
assert.deepEqual(a.listExistingRestrictions({id:77,restrictions:null}),
 {available:false,entries:[],verified:false});
assert.deepEqual(a.listExistingRestrictions({id:77,restrictions:[]}),
 {available:true,entries:[],verified:false});
const draftOverlap={direction:'FWD',scope:'segment',lane:'lane_none',
 restrictionType:'BLOCKED',vehicleTypes:[]};
const scheduleOverlap={startDate:'2026-12-01',endDate:'2026-12-31',
 weekdays:['MONDAY'],allDay:false,
 slots:[{fromTime:'09:00',toTime:'10:00'}]};
const verify=(segment,draft,schedule,status)=>{
 const result=a.previewRestrictionConflicts(draft,segment,schedule);
 assert.equal(result.status,status);
 assert.equal(result.saveAllowed,false);
 assert.equal(result.verified,false);
 return result;
};
const overlap=verify(existingBase,draftOverlap,scheduleOverlap,'POTENTIAL_CONFLICT');
assert.equal(overlap.items[0].status,'POTENTIAL_CONFLICT');
assert.equal(overlap.items[0].reason,'conflict_reason_common');
verify({...existingBase,restrictions:[{...existingBase.restrictions[0],
 defaultType:'BLOCKED'}]},draftOverlap,scheduleOverlap,'OVERLAP_REVIEW');
const reverseOnly={...existingBase,restrictions:[{...existingBase.restrictions[0],
 direction:'REV'}]};
assert.equal(verify(reverseOnly,draftOverlap,scheduleOverlap,'SEPARATE').items[0].reason,
 'conflict_reason_direction');
const separateLane={...existingBase,restrictions:[{...existingBase.restrictions[0],
 laneScope:'LEFT_LANE'}]};
assert.equal(verify(separateLane,{...draftOverlap,scope:'right'},
 scheduleOverlap,'SEPARATE').items[0].reason,'conflict_reason_lane');
verify({...separateLane,restrictions:[{...separateLane.restrictions[0],disposition:'RIGHT_LANE'}]},
 {...draftOverlap,scope:'right'},scheduleOverlap,'UNKNOWN');
const separateDates={...existingBase,restrictions:[{...existingBase.restrictions[0],
 timeFrames:[{...existingBase.restrictions[0].timeFrames[0],
 startDate:'2026-11-01',endDate:'2026-11-30'}]}]};
assert.equal(verify(separateDates,draftOverlap,scheduleOverlap,'SEPARATE').items[0].reason,
 'conflict_reason_time');
const separateDays={...existingBase,restrictions:[{...existingBase.restrictions[0],
 timeFrames:[{...existingBase.restrictions[0].timeFrames[0],weekdays:['TUESDAY']}]}]};
verify(separateDays,draftOverlap,scheduleOverlap,'SEPARATE');
const separateHours={...existingBase,restrictions:[{...existingBase.restrictions[0],
 timeFrames:[{...existingBase.restrictions[0].timeFrames[0],
 fromTime:'11:00',toTime:'13:00'}]}]};
verify(separateHours,draftOverlap,scheduleOverlap,'SEPARATE');
const unknownWeekdays={...existingBase,restrictions:[{...existingBase.restrictions[0],
 timeFrames:[{...existingBase.restrictions[0].timeFrames[0],weekdays:127}]}]};
verify(unknownWeekdays,draftOverlap,scheduleOverlap,'UNKNOWN');
const unknownDirection={...existingBase,restrictions:[{...existingBase.restrictions[0],
 direction:null}]};
verify(unknownDirection,draftOverlap,scheduleOverlap,'UNKNOWN');
const overnightTime={...existingBase,restrictions:[{...existingBase.restrictions[0],
 timeFrames:[{...existingBase.restrictions[0].timeFrames[0],
 fromTime:'22:00',toTime:'06:00'}]}]};
verify(overnightTime,draftOverlap,scheduleOverlap,'UNKNOWN');
const reviewFrame=(fields,schedule=scheduleOverlap,status='UNKNOWN')=>{
 const native={...existingBase.restrictions[0].timeFrames[0],...fields};
 const segment={...existingBase,restrictions:[{...existingBase.restrictions[0],timeFrames:[native]}]};
 verify(segment,draftOverlap,schedule,status);
 return a.listExistingRestrictions(segment).entries[0].frames[0];
};
const recurring=reviewFrame({startDate:'2024-12-01',endDate:'2024-12-31',repeatYearly:true});
assert.equal(recurring.repeatYearly,true);
assert.equal(recurring.reviewRequired,true,'Annual recurrence cannot be excluded by comparing absolute dates');
for(const fields of [
 {dayAlternation:'EVEN_DAYS'}, {daysOfMonth:'EVEN_DAYS'},
 {dayAlternation:'EVEN_DAYS',daysOfMonth:'EVEN_DAYS'}
]){
 const alternation=reviewFrame(fields);
 assert.equal(alternation.dayAlternation,'EVEN_DAYS');
 assert.equal(alternation.reviewRequired,true);
}
assert.equal(reviewFrame({dayAlternation:'ODD_DAYS',daysOfMonth:'EVEN_DAYS'}).dayAlternation,null);
assert.equal(reviewFrame({dayAlternation:null,daysOfMonth:'EVEN_DAYS'}).dayAlternation,null);
assert.equal(reviewFrame({weekdays:127}).weekdays,'127');
assert.equal(reviewFrame({weekdays:null}).reviewRequired,true);
assert.equal(reviewFrame({fromTime:{hour:8},toTime:null}).reviewRequired,true);
assert.equal(reviewFrame({someNewCalendarAttribute:true}).reviewRequired,true);
assert.equal(reviewFrame({weekdays:['MONDAY'],fromTime:'22:00',toTime:'06:00'},
 {...scheduleOverlap,weekdays:['TUESDAY'],slots:[{fromTime:'01:00',toTime:'02:00'}]}).reviewRequired,true,
 'A next-day portion of an overnight frame cannot be excluded by comparing weekday labels');
assert.equal(reviewFrame({startDate:'2026-12-07',endDate:'2026-12-07',weekdays:['MONDAY'],
 fromTime:'05:00',toTime:'07:00'},overnightDraft).reviewRequired,false,
 'A Sunday draft can overlap an existing Monday frame after the final start date');
verify(reverseOnly,draftOverlap,overnightDraft,'SEPARATE');
const nightConversion=a.reviewSdkConversion(draftOverlap,existingBase,overnightDraft,
 {},[],{enabled:false,conditions:[]},{id:1,name:'Italy'});
assert.equal(nightConversion.proposedFrameCount,1);
assert.equal(nightConversion.status,'BLOCKED');
assert.equal(nightConversion.saveAllowed,false);
assert.equal(nightConversion.sdkWritePayload,null);
assert.equal(reviewFrame({fromTime:'10:00',toTime:'13:00'}).reviewRequired,false,
 'Touching time boundaries remain uncertain even when both windows have a supported shape');
assert.equal(reviewFrame({repeatYearly:false,dayAlternation:null,daysOfMonth:null},
 scheduleOverlap,'POTENTIAL_CONFLICT').reviewRequired,false);
verify({...existingBase,restrictions:[]},draftOverlap,scheduleOverlap,'NONE');
verify({id:77,isAtoB:true,restrictions:null},draftOverlap,scheduleOverlap,'UNKNOWN');
const mixedExisting={...existingBase,restrictions:[
 reverseOnly.restrictions[0],existingBase.restrictions[0],unknownWeekdays.restrictions[0]
]};
const mixedResult=verify(mixedExisting,draftOverlap,scheduleOverlap,'POTENTIAL_CONFLICT');
assert.deepEqual(mixedResult.items.map(x=>x.status),
 ['SEPARATE','POTENTIAL_CONFLICT','UNKNOWN']);
assert.equal(JSON.stringify(existingBase),beforeExisting,
 'Conflict analysis cannot modify existing native restrictions');
const greenOverlap=verify(existingBase,{...draftOverlap,
 restrictionType:'ALLOWED',vehicleTypes:['PRIVATE']},
 scheduleOverlap,'POTENTIAL_CONFLICT');
assert.equal(greenOverlap.saveAllowed,false);
const tollOverlap=verify(existingBase,{...draftOverlap,
 restrictionType:'TOLL',vehicleTypes:['TAXI']},
 scheduleOverlap,'POTENTIAL_CONFLICT');
assert.equal(tollOverlap.saveAllowed,false);
assert.ok(src.includes('function renderExistingRestrictionList(') &&
 src.includes('root.append(renderExistingRestrictionList(context.segment,true));'),
 'Existing restrictions must be visible immediately in the guided sidebar');
assert.ok(src.includes('dialog.append(renderExistingRestrictionList(primaryEntry.segment,true,{allowGuidedActions:!isMulti}));'),
 'Existing restrictions must be visible before filling in a new draft');
assert.ok(src.includes('else details.append(renderExistingRestrictionList(primaryEntry.segment,false,{allowGuidedActions:false}));') &&
 src.includes('dialog.append(renderBeforeAfterPreview(schedule,conversion));'),
 'Existing restrictions remain accessible in the final review');
assert.ok(src.includes('feedback.append(renderConflictPreflight(draft,remainingSegmentFor(primaryEntry.segment),redSchedule,conflictProposal));'),
 'Conflict review must be visible on Step 7 before reaching the final summary');
assert.ok(src.includes('nativeRestrictionAction(') &&
 src.includes('anchor.click();') &&
 src.includes('if(dialog?.open)dialog.close();'),
 'Existing restrictions must be edited only in the native WME panel after a user click');
assert.ok(src.includes('restrictionSnapshot(context?.segment,true)'),
 'Sidebar must refresh after a restriction change even if count stays unchanged');
assert.ok(src.includes('conflict_uncertain'),
 'Collision analysis must warn about unknown SDK rules and recurring calendars');
assertSingleGatedWriteEntry();
// Alpha 21: safe vehicle-by-vehicle effects, without assuming distinct SDK
// classes are exclusive and without treating nested conditions as unconditional.
const simpleMotoNative={defaultType:'FREE',vehicleRules:{
 BLOCKED:[{vehicleTypes:['MOTORCYCLE']}]}
};
const simpleMotoSnapshot=JSON.stringify(simpleMotoNative);
const draftSimple=type=>a.normalizeDraft({direction:'FWD',scope:'segment',
 lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[type]},
 {isAtoB:true});
const sameMotor=a.reviewVehicleConflictEffects(
 simpleMotoNative,draftSimple('MOTORCYCLE'));
assert.deepEqual(sameMotor.rows.map(r=>[r.vehicleType,r.existingEffect,r.proposedEffect,r.relation]),[
 ['PRIVATE','FREE','FREE','SAME'],
 ['EV','FREE','FREE','SAME'],
 ['MOTORCYCLE','UNKNOWN','BLOCKED','UNKNOWN'],
 ['PUBLIC_TRANSPORTATION','FREE','FREE','SAME'],
 ['TAXI','FREE','FREE','SAME']
]);
assert.equal(sameMotor.status,'UNKNOWN','Public SDK cannot exclude an engine filter');
assert.equal(sameMotor.verified,false);
assert.equal(sameMotor.saveAllowed,false);
const differentTaxi=a.reviewVehicleConflictEffects(simpleMotoNative,draftSimple('TAXI'));
assert.equal(differentTaxi.status,'POSSIBLE_DIFFERENCE');
assert.deepEqual(differentTaxi.rows.filter(r=>r.relation==='DIFFERENT').map(r=>r.vehicleType),
 ['TAXI']);
const sameDefaultExisting={...existingBase,restrictions:[{
 ...existingBase.restrictions[0],vehicleRules:{
 BLOCKED:[{vehicleTypes:['MOTORCYCLE']}]}
}]};
const differentDraft={direction:'FWD',scope:'segment',lane:'lane_none',
 restrictionType:'BLOCKED',vehicleTypes:['TAXI']};
const differentOverlap=a.previewRestrictionConflicts(differentDraft,sameDefaultExisting,
 scheduleOverlap,{motorDraft:{enabled:false,conditions:[]}});
assert.equal(differentOverlap.status,'POTENTIAL_CONFLICT');
assert.equal(differentOverlap.items[0].reason,'conflict_reason_vehicle');
assert.equal(differentOverlap.items[0].vehicleReview.status,'POSSIBLE_DIFFERENCE');
const sameDraft={...differentDraft,vehicleTypes:['MOTORCYCLE']};
const sameOverlap=a.previewRestrictionConflicts(sameDraft,sameDefaultExisting,
 scheduleOverlap,{motorDraft:{enabled:false,conditions:[]}});
assert.equal(sameOverlap.status,'OVERLAP_REVIEW');
assert.equal(sameOverlap.items[0].vehicleReview.status,'UNKNOWN');
assert.notEqual(sameOverlap.status,'SEPARATE','An unknown motor filter cannot exclude a conflict');
const existingWithEV={defaultType:'BLOCKED',vehicleRules:{
 FREE:[{vehicleTypes:['EV']}]}
};
const greenDesign=a.normalizeDraft({direction:'FWD',scope:'segment',lane:'lane_none',
 restrictionType:'ALLOWED',vehicleTypes:['PRIVATE','EV']},{isAtoB:true});
const greenPerClass={PRIVATE:{requiresPass:true,requiresOccupancy:false,
 permitIds:['residents'],minPassengers:null},
 EV:{requiresPass:false,requiresOccupancy:false,permitIds:[],minPassengers:null}};
const greenReview=a.reviewVehicleConflictEffects(existingWithEV,greenDesign,
 {vehicleRules:greenPerClass});
assert.equal(greenReview.status,'CONDITIONAL');
assert.equal(greenReview.rows.find(x=>x.vehicleType==='EV').proposedEffect,'FREE');
assert.equal(greenReview.rows.find(x=>x.vehicleType==='EV').relation,'SAME');
assert.equal(greenReview.rows.find(x=>x.vehicleType==='PRIVATE').proposedEffect,'CONDITIONAL');
assert.equal(greenReview.rows.find(x=>x.vehicleType==='PRIVATE').relation,'CONDITIONAL');
assert.equal(a.reviewVehicleConflictEffects(existingWithEV,greenDesign).rows
 .find(x=>x.vehicleType==='PRIVATE').relation,'UNKNOWN',
 'Missing green vehicle-specific state must not become a direct authorization');
const nativeWithConditions={defaultType:'FREE',vehicleRules:{
 BLOCKED:[{vehicleTypes:['MOTORCYCLE'],licensePlateNumber:'ENDS_WITH_0'}]
}};
assert.equal(a.reviewVehicleConflictEffects(nativeWithConditions,
 draftSimple('MOTORCYCLE')).rows[2].existingEffect,'CONDITIONAL');
assert.equal(a.reviewVehicleConflictEffects(nativeWithConditions,
 draftSimple('MOTORCYCLE')).rows[2].relation,'CONDITIONAL');
const nativeRepeated={defaultType:'FREE',vehicleRules:{
 BLOCKED:[{vehicleTypes:['MOTORCYCLE']},
          {vehicleTypes:['MOTORCYCLE']}]}
};
for(const rules of [
 [{vehicleTypes:['MOTORCYCLE'],unrecognized:true},{vehicleTypes:['MOTORCYCLE']}],
 [{vehicleTypes:['MOTORCYCLE']},{vehicleTypes:['MOTORCYCLE'],unrecognized:true}]
]){
 const result=a.reviewVehicleConflictEffects({...nativeRepeated,vehicleRules:{BLOCKED:rules}},
  draftSimple('MOTORCYCLE'));
 assert.equal(result.rows.find(row=>row.vehicleType==='MOTORCYCLE').relation,'UNKNOWN');
 assert.equal(result.status,'UNKNOWN');
}
const repeated=a.reviewVehicleConflictEffects(nativeRepeated,
 draftSimple('MOTORCYCLE'));
assert.equal(repeated.rows.find(row=>row.vehicleType==='MOTORCYCLE').existingEffect,
 'UNKNOWN','Repeated motorcycle rules may have unreported motor filters');
assert.equal(repeated.status,'UNKNOWN');
const repeatedTaxi=a.reviewVehicleConflictEffects({defaultType:'FREE',vehicleRules:{
 BLOCKED:[{vehicleTypes:['TAXI']},{vehicleTypes:['TAXI']}]
}},draftSimple('TAXI'));
assert.equal(repeatedTaxi.status,'CONDITIONAL','Multiple native rules for a category need precedence verification');
const nativeUnsupported={defaultType:'FREE',vehicleRules:{
 BLOCKED:[{vehicleTypes:['BUS']}]
}};
const unknownNative=a.reviewVehicleConflictEffects(nativeUnsupported,
 draftSimple('MOTORCYCLE'));
assert.equal(unknownNative.unmodeledNativeTypes,true);
assert.equal(unknownNative.status,'UNKNOWN');
assert.ok(unknownNative.rows.every(x=>x.existingEffect==='UNKNOWN'));
const withLegacy={defaultType:'BLOCKED',vehicleRules:{},
 driveProfiles:{FREE:[{vehicleTypes:['TAXI']}]}};
assert.equal(a.reviewVehicleConflictEffects(withLegacy,
 draftSimple('MOTORCYCLE')).status,'UNKNOWN');
assert.equal(a.reviewVehicleConflictEffects({defaultType:'FREE'},
 draftSimple('MOTORCYCLE')).status,'UNKNOWN');
const blue=a.normalizeDraft({direction:'FWD',scope:'segment',lane:'lane_none',
 restrictionType:'TOLL',vehicleTypes:['TAXI']},{isAtoB:true});
const tollExisting={defaultType:'TOLL',vehicleRules:{
 FREE:[{vehicleTypes:['TAXI']}]}
};
const tollReview=a.reviewVehicleConflictEffects(tollExisting,blue);
assert.equal(tollReview.status,'SAME_EFFECT');
assert.equal(tollReview.rows.find(x=>x.vehicleType==='TAXI').existingEffect,'FREE');
assert.equal(tollReview.rows.find(x=>x.vehicleType==='PRIVATE').proposedEffect,'TOLL');
const conditionalEngine=a.reviewVehicleConflictEffects(simpleMotoNative,
 draftSimple('MOTORCYCLE'),{motorDraft:{enabled:true,conditions:[
 {engineType:'FUEL',operator:'LT',capacityThreshold:125}]}});
assert.equal(conditionalEngine.rows.find(x=>x.vehicleType==='MOTORCYCLE').proposedEffect,
 'CONDITIONAL');
assert.equal(conditionalEngine.status,'UNKNOWN');
const numericDaysVehicle=a.previewRestrictionConflicts(sameDraft,
 unknownWeekdays,scheduleOverlap);
assert.equal(numericDaysVehicle.status,'UNKNOWN',
 'Numeric SDK weekdays should still block the final conflict determination');
assert.ok(numericDaysVehicle.items[0].vehicleReview,
 'Vehicle analysis can be displayed as partial evidence even with unknown dates');
assert.equal(JSON.stringify(simpleMotoNative),simpleMotoSnapshot,
 'Vehicle inspection must not mutate the existing restriction');
assert.ok(src.includes('reviewVehicleConflictEffects(') &&
 src.includes('const vehicleReview=reviewVehicleConflictEffects('),
 'The conflict preflight must actually perform per-vehicle comparisons');
assert.ok(src.includes('node("summary",tr("vehicle_conflict_title"))'),
 'Vehicle-level details must be visible in the conflict viewer');
assert.ok(src.includes('tr("vehicle_compare_caution")'),
 'The UI must explain overlapping categories and unverified AND/OR and precedence');
assert.ok(src.includes('tr("vehicle_compare_unmodeled")'),
 'Native categories outside the four-option shortlist must not be hidden');
// Alpha 22: inspect native read-only conditions without leaking permit IDs
// or license-plate values, and recognize identical legacy representations.
const nativeSimple={vehicleTypes:['MOTORCYCLE'],subscriptions:[],
 licensePlateNumber:'',engineCapacities:[]};
assert.deepEqual(a.inspectNativeVehicleCondition(nativeSimple),{
 status:'UNKNOWN',types:['MOTORCYCLE'],anyVehicle:false,passCount:0,
 minPassengers:null,occupancyFields:[],occupancyStatus:'NOT_REPORTED',
 hasPlate:false,hasEngine:false,
 unknownFields:[],conditions:[],verified:false
});
const nativeResident={vehicleTypes:['PRIVATE'],subscriptions:['SECRET-PASS-ID'],
 numPassengers:3,licensePlateNumber:'ENDS_WITH_7'};
const residentInspection=a.inspectNativeVehicleCondition(nativeResident);
assert.equal(residentInspection.status,'CONDITIONAL');
assert.equal(residentInspection.passCount,1);
assert.equal(residentInspection.minPassengers,3);
assert.deepEqual(residentInspection.occupancyFields,['numPassengers']);
assert.equal(residentInspection.occupancyStatus,'MINIMUM');
assert.equal(residentInspection.hasPlate,true);
assert.deepEqual(residentInspection.conditions,['PASS','OCCUPANCY','PLATE']);
assert.ok(!JSON.stringify(residentInspection).includes('SECRET-PASS-ID'));
assert.ok(!JSON.stringify(residentInspection).includes('ENDS_WITH_7'));
assert.equal(JSON.stringify(nativeResident).includes('SECRET-PASS-ID'),true,
 'The inspection must not modify the source data');
const nativeEngine=a.inspectNativeVehicleCondition({
 vehicleTypes:['MOTORCYCLE'],engineType:'UNKNOWN-NATIVE-ENGINE',
 operator:'LTE',capacityThreshold:125
});
assert.equal(nativeEngine.status,'CONDITIONAL');
assert.equal(nativeEngine.hasEngine,true);
assert.deepEqual(nativeEngine.conditions,['ENGINE']);
assert.ok(!JSON.stringify(nativeEngine).includes('UNKNOWN-NATIVE-ENGINE'),
 'Private engine values must not be disclosed in diagnostic output');
const opaqueCondition=a.inspectNativeVehicleCondition({
 vehicleTypes:['TAXI'],mysteryFlag:true,subscriptions:[]
});
assert.equal(opaqueCondition.status,'UNKNOWN');
assert.deepEqual(opaqueCondition.unknownFields,['mysteryFlag']);
for(const field of ['minPassengers','numPassengers']){
 const zero=a.inspectNativeVehicleCondition({...nativeSimple,[field]:0});
 assert.equal(zero.status,'UNKNOWN');
 assert.equal(zero.occupancyStatus,'ZERO');
 assert.equal(zero.minPassengers,null);
 assert.deepEqual(zero.occupancyFields,[field]);
 assert.deepEqual(zero.unknownFields,[]);
 assert.deepEqual(zero.conditions,[],'Zero is reported without asserting an occupancy requirement');
 for(const value of [2,3,4]){
  const native=a.inspectNativeVehicleCondition({...nativeSimple,[field]:value});
  assert.equal(native.status,'CONDITIONAL');
  assert.equal(native.occupancyStatus,'MINIMUM');
  assert.equal(native.minPassengers,value);
  assert.deepEqual(native.occupancyFields,[field]);
  assert.deepEqual(native.unknownFields,[]);
  assert.deepEqual(native.conditions,['OCCUPANCY']);
 }
 for(const value of [1,5,-1,2.5,NaN,Infinity,null,undefined,'2','PRIVATE-VALUE']){
  const invalid=a.inspectNativeVehicleCondition({...nativeSimple,[field]:value});
  assert.equal(invalid.status,'UNKNOWN');
  assert.equal(invalid.occupancyStatus,'UNKNOWN');
  assert.equal(invalid.minPassengers,null);
  assert.deepEqual(invalid.unknownFields,[]);
  assert.deepEqual(invalid.conditions,[]);
  assert.ok(!JSON.stringify(invalid).includes('PRIVATE-VALUE'));
 }
}
const bothPassengerFields=['minPassengers','numPassengers'];
for(const value of [0,3]){
 const matching=a.inspectNativeVehicleCondition({...nativeSimple,numPassengers:value,minPassengers:value});
 assert.deepEqual(matching.occupancyFields,bothPassengerFields);
 assert.equal(matching.occupancyStatus,value===0?'ZERO':'MINIMUM');
 assert.deepEqual(matching.conditions,value===0?[]:['OCCUPANCY']);
}
for(const [current,legacy] of [[3,4],[0,2],[2,0],[null,3],[3,undefined]]){
 const disagreement=a.inspectNativeVehicleCondition({
  ...nativeSimple,minPassengers:current,numPassengers:legacy
 });
 assert.equal(disagreement.status,'UNKNOWN');
 assert.equal(disagreement.occupancyStatus,'UNKNOWN');
 assert.equal(disagreement.minPassengers,null);
 assert.deepEqual(disagreement.occupancyFields,bothPassengerFields);
 assert.deepEqual(disagreement.conditions,[]);
}
assert.equal(a.inspectNativeVehicleCondition({vehicleTypes:['TAXI'],subscriptions:[42]}).status,
 'UNKNOWN','Invalid native subscription representation must stay unknown');
assert.equal(a.inspectNativeVehicleCondition({vehicleTypes:[1024]}).status,'UNKNOWN',
 'Numeric vehicle types cannot be silently converted without an SDK mapping');
assert.equal(a.inspectNativeVehicleCondition({vehicleTypes:[]}).status,'UNKNOWN');
assert.equal(a.inspectNativeVehicleCondition(null).status,'UNKNOWN');
const sameLegacyOriginal={FREE:[{vehicleTypes:['EV'],subscriptions:[]}]};
const sameLegacyCopy={FREE:[{subscriptions:[],vehicleTypes:['EV']}]};
assert.notEqual(sameLegacyOriginal,sameLegacyCopy);
assert.equal(a.compareLegacyVehicleRules(sameLegacyOriginal,sameLegacyCopy),'SAME',
 'Equivalent but separately allocated deprecated/current fields should compare equal');
assert.equal(a.compareLegacyVehicleRules(sameLegacyOriginal,
 {FREE:[{vehicleTypes:['TAXI']}]}),'DIFFERENT');
assert.equal(a.compareLegacyVehicleRules(sameLegacyOriginal,null),'ABSENT');
assert.equal(a.compareLegacyVehicleRules(sameLegacyOriginal,{}),'ABSENT');
const legacyCycle={FREE:[]};legacyCycle.FREE.push(legacyCycle);
assert.equal(a.compareLegacyVehicleRules(sameLegacyOriginal,legacyCycle),'UNKNOWN');
assert.equal(a.compareLegacyVehicleRules(legacyCycle,legacyCycle),'UNKNOWN');
assert.equal(a.compareLegacyVehicleRules(sameLegacyOriginal,[]),'UNKNOWN');
assert.equal(a.compareLegacyVehicleRules(sameLegacyOriginal,false),'UNKNOWN');
assert.equal(a.compareLegacyVehicleRules({FREE:[{field:null}]},{FREE:[{field:NaN}]}),'UNKNOWN');
const sharedRow={vehicleTypes:['EV']};
assert.equal(a.compareLegacyVehicleRules({FREE:[sharedRow,sharedRow]},
 {FREE:[{vehicleTypes:['EV']},{vehicleTypes:['EV']}]}),'SAME');
const legacyMatchingRestriction={defaultType:'BLOCKED',
 vehicleRules:sameLegacyOriginal,driveProfiles:sameLegacyCopy};
const legacyMatchingDraft=a.normalizeDraft({
 direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'ALLOWED',
 vehicleTypes:['EV']},{isAtoB:true});
const matchingReview=a.reviewVehicleConflictEffects(
 legacyMatchingRestriction,legacyMatchingDraft,
 {vehicleRules:{EV:{requiresPass:false,requiresOccupancy:false,permitIds:[],
  minPassengers:null}}});
assert.equal(matchingReview.rows.find(row=>row.vehicleType==='EV').existingEffect,'FREE');
assert.equal(matchingReview.rows.find(row=>row.vehicleType==='EV').relation,'SAME');
assert.equal(matchingReview.status,'SAME_EFFECT');
assert.deepEqual(a.inspectNativeVehicleRules(legacyMatchingRestriction),{
 available:true,legacyComparison:'SAME',
 rows:[{group:'FREE',index:1,status:'UNCONDITIONAL',types:['EV'],anyVehicle:false,
  passCount:0,minPassengers:null,occupancyFields:[],occupancyStatus:'NOT_REPORTED',
  hasPlate:false,hasEngine:false,
  unknownFields:[],conditions:[],verified:false}],verified:false
});
const nativeMotorcycleRule=Object.freeze({
 vehicleTypes:Object.freeze(['MOTORCYCLE']),subscriptions:Object.freeze([]),minPassengers:0
});
const motorcycleGroups=Object.freeze({BLOCKED:Object.freeze([nativeMotorcycleRule])});
const existingMotorcycleRestriction=Object.freeze({defaultType:'FREE',
 vehicleRules:motorcycleGroups,driveProfiles:{BLOCKED:[{...nativeMotorcycleRule}]}});
const motorcycleBefore=JSON.stringify(existingMotorcycleRestriction);
const motorcycleInspection=a.inspectNativeVehicleRules(existingMotorcycleRestriction);
assert.equal(motorcycleInspection.legacyComparison,'SAME');
assert.equal(motorcycleInspection.rows[0].status,'UNKNOWN');
assert.equal(motorcycleInspection.rows[0].occupancyStatus,'ZERO');
assert.deepEqual(motorcycleInspection.rows[0].unknownFields,[]);
const motorcycleReview=a.reviewVehicleConflictEffects(existingMotorcycleRestriction,{
 defaultType:'FREE',restrictionIntent:'BLOCKED',vehicleTypes:['MOTORCYCLE']
});
assert.equal(motorcycleReview.rows.find(row=>row.vehicleType==='MOTORCYCLE').existingEffect,'UNKNOWN');
assert.equal(motorcycleReview.status,'UNKNOWN');
assert.equal(motorcycleReview.saveAllowed,false);
assert.equal(JSON.stringify(existingMotorcycleRestriction),motorcycleBefore);
assert.equal(a.compareLegacyVehicleRules(motorcycleGroups,{
 BLOCKED:[{vehicleTypes:['MOTORCYCLE'],subscriptions:[],numPassengers:0}]
}),'DIFFERENT','Structural comparison preserves differences between legacy and current SDK objects');
assert.equal(a.inspectNativeVehicleRules({vehicleRules:null}).available,false);
const diagnosticRules={defaultType:'BLOCKED',vehicleRules:{
 FREE:[{vehicleTypes:['EV'],subscriptions:[]},
       {vehicleTypes:['PRIVATE'],licensePlateRule:'ENDS_WITH_9'}]
}};
const conditionDetails=a.inspectNativeVehicleRules(diagnosticRules);
assert.equal(conditionDetails.rows.length,2);
assert.equal(conditionDetails.rows[1].hasPlate,true);
assert.equal(conditionDetails.rows[1].status,'CONDITIONAL');
assert.ok(!JSON.stringify(conditionDetails).includes('ENDS_WITH_9'),
 'Plate suffix must not appear in a diagnostic JSON object');
for(const fields of [
 {licensePlateRule:'ENDS_WITH_0'},
 {licensePlateNumber:'ENDS_WITH_EVEN'},
 {licensePlateRule:'ENDS_WITH_ODD',licensePlateNumber:'ENDS_WITH_ODD'}
]){
 const plate=a.inspectNativeVehicleCondition({vehicleTypes:['PRIVATE'],...fields});
 assert.equal(plate.status,'CONDITIONAL');
 assert.deepEqual(plate.conditions,['PLATE']);
 assert.equal(plate.hasPlate,true);
 assert.ok(!JSON.stringify(plate).includes('ENDS_WITH_'));
}
for(const fields of [
 {licensePlateRule:{type:'SUFFIX',value:'PRIVATE-SUFFIX'}},
 {licensePlateNumber:'7'},
 {licensePlateRule:'ENDS_WITH_10'},
 {licensePlateRule:'ENDS_WITH_ODD',licensePlateNumber:'ENDS_WITH_EVEN'},
 {licensePlateRule:null,licensePlateNumber:'ENDS_WITH_0'}
]){
 const plate=a.inspectNativeVehicleCondition({vehicleTypes:['PRIVATE'],...fields});
 assert.equal(plate.status,'UNKNOWN');
 assert.equal(plate.hasPlate,true);
 assert.ok(!JSON.stringify(plate).includes('PRIVATE-SUFFIX'));
 assert.ok(!JSON.stringify(plate).includes('ENDS_WITH_'));
}
assert.equal(a.inspectNativeVehicleCondition({...nativeSimple,vehicleTypes:['TAXI'],licensePlateRule:null}).status,
 'UNCONDITIONAL','The documented null and legacy empty value indicate no observed plate condition');
const diagExisting=a.reviewVehicleConflictEffects(
 diagnosticRules,legacyMatchingDraft,
 {vehicleRules:{EV:{requiresPass:false,requiresOccupancy:false,
 permitIds:[],minPassengers:null}}});
assert.equal(diagExisting.rows.find(row=>row.vehicleType==='EV').relation,'SAME');
assert.equal(diagExisting.rows.find(row=>row.vehicleType==='PRIVATE').existingEffect,
 'CONDITIONAL');
assert.ok(src.includes('const diagnostics=inspectNativeVehicleRules(') &&
 !src.includes('item.append(nativeDetails);') &&
 !src.includes('tr("native_engine_check")') &&
 !src.includes('tr("edit_native_hint")'),
 'Existing restrictions must show concise vehicle/motor summaries without obsolete debug boxes or outdated read-only hints');
assert.ok(src.includes('const nativeData=inspectNativeVehicleRules(') &&
 src.includes('tr("native_conditions_title")'),
 'Conflict review must expose condition diagnostics where interpretation is incomplete');
assertSingleGatedWriteEntry();
// Alpha 40: read-only segment permissions, drivability and toll-state preflight.
const headerVersion=/^\/\/ @version\s+(\S+)/m.exec(src)?.[1];
assert.ok(headerVersion && src.includes(`const VERSION = "${headerVersion}";`),
 'Userscript @version header and runtime VERSION constant must match');
const tollSegmentEmpty=Object.freeze({id:40,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,restrictions:Object.freeze([])});
const tollSegmentWithFree=Object.freeze({...tollSegmentEmpty,restrictions:Object.freeze([Object.freeze({defaultType:'FREE',editable:true})])});
const tollSegmentWithToll=Object.freeze({...tollSegmentEmpty,restrictions:Object.freeze([Object.freeze({defaultType:'TOLL',editable:true})])});
const tollSegmentIncomplete=Object.freeze({...tollSegmentEmpty,restrictions:[{defaultType:'UNKNOWN_TYPE'}]});
const tollSegmentSparse={...tollSegmentEmpty,restrictions:Array(1)};
const tollSegmentThrowing={...tollSegmentEmpty,restrictions:[Object.defineProperty({},'defaultType',{get(){throw Error('boom');}})]};
assert.deepEqual(a.inspectSegmentTollState(tollSegmentEmpty,false),{
 status:'NOT_TOLL',isTollSegment:false,existingTollRestrictions:0,
 rollbackVerified:false,writeReady:false,verified:false
});
assert.equal(a.inspectSegmentTollState(tollSegmentWithFree,false).status,'NOT_TOLL');
assert.deepEqual(a.inspectSegmentTollState(tollSegmentWithToll,false),{
 status:'UNKNOWN',isTollSegment:false,existingTollRestrictions:1,
 rollbackVerified:false,writeReady:false,verified:false
},'isTollSegment=false contradicting an existing TOLL restriction must fail closed');
assert.equal(a.inspectSegmentTollState({...tollSegmentEmpty,restrictions:null},false).status,'UNKNOWN');
assert.equal(a.inspectSegmentTollState(tollSegmentSparse,false).status,'UNKNOWN');
assert.deepEqual(a.inspectSegmentTollState(tollSegmentEmpty,true),{
 status:'TOLL_WITHOUT_TOLL_RESTRICTION',isTollSegment:true,existingTollRestrictions:0,
 rollbackVerified:false,writeReady:false,verified:false
});
assert.equal(a.inspectSegmentTollState(tollSegmentWithFree,true).status,'TOLL_WITHOUT_TOLL_RESTRICTION');
assert.deepEqual(a.inspectSegmentTollState(tollSegmentWithToll,true),{
 status:'AMBIGUOUS_WITH_TOLL_RESTRICTION',isTollSegment:true,existingTollRestrictions:1,
 rollbackVerified:false,writeReady:false,verified:false
});
for(const ambiguous of [{...tollSegmentEmpty,restrictions:null},tollSegmentIncomplete,tollSegmentSparse,tollSegmentThrowing]){
 const state=a.inspectSegmentTollState(ambiguous,true);
 assert.equal(state.status,'AMBIGUOUS_UNKNOWN_RESTRICTIONS');
 assert.equal(state.existingTollRestrictions,null);
 assert.equal(state.rollbackVerified,false);
 assert.equal(state.writeReady,false);
}
for(const badToll of [null,undefined,1,'true',{}]){
 const state=a.inspectSegmentTollState(tollSegmentEmpty,badToll);
 assert.equal(state.status,'UNKNOWN');
 assert.equal(state.isTollSegment,null);
}
assert.deepEqual(a.inspectSegmentEligibility(tollSegmentEmpty,{hasPermissions:false,isRoadTypeDrivable:true}),{
 status:'BLOCKED_NO_PERMISSION',hasAnyPermission:false,drivable:true,hasNonEditableRestrictions:false,
 writeReady:false,verified:false
});
assert.deepEqual(a.inspectSegmentEligibility({...tollSegmentEmpty,isDrivable:undefined},{hasPermissions:true,isRoadTypeDrivable:false}),{
 status:'BLOCKED_NON_DRIVABLE',hasAnyPermission:true,drivable:false,hasNonEditableRestrictions:false,
 writeReady:false,verified:false
});
assert.equal(a.inspectSegmentEligibility({...tollSegmentEmpty,isDrivable:false},{hasPermissions:true,isRoadTypeDrivable:null}).status,'BLOCKED_NON_DRIVABLE');
assert.deepEqual(a.inspectSegmentEligibility({...tollSegmentEmpty,isDrivable:true},{hasPermissions:true,isRoadTypeDrivable:false}),{
 status:'UNKNOWN',hasAnyPermission:true,drivable:null,hasNonEditableRestrictions:false,
 writeReady:false,verified:false
},'Conflicting segment.isDrivable and isRoadTypeDrivable readings must fail closed');
assert.deepEqual(a.inspectSegmentEligibility(tollSegmentEmpty,{hasPermissions:true,isRoadTypeDrivable:true}),{
 status:'NEEDS_NATIVE_PERMISSION_CHECK',hasAnyPermission:true,drivable:true,hasNonEditableRestrictions:false,
 writeReady:false,verified:false
},'General segment permission never proves restriction or toll write permission');
assert.equal(a.inspectSegmentEligibility(tollSegmentEmpty,{}).status,'UNKNOWN');
assert.equal(a.inspectSegmentEligibility({...tollSegmentEmpty,restrictions:[{editable:true},{editable:false}]},{}).hasNonEditableRestrictions,true);
assert.equal(a.inspectSegmentEligibility({...tollSegmentEmpty,restrictions:[{editable:true},{editable:null}]},{}).hasNonEditableRestrictions,null);
assert.equal(a.inspectSegmentEligibility(tollSegmentSparse,{}).hasNonEditableRestrictions,null);
assert.equal(a.inspectSegmentEligibility({...tollSegmentEmpty,restrictions:null},{}).hasNonEditableRestrictions,null);
const alpha40Schedule={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]};
const alpha40NoMotor={enabled:false,conditions:[]};
const alpha40Country={id:1,name:'Italy'};
const alpha40RedDraft={direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]};
const alpha40TollDraft={direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'TOLL',vehicleTypes:['TAXI']};
const noPermReview=a.reviewSdkConversion(alpha40RedDraft,tollSegmentEmpty,alpha40Schedule,{},[],alpha40NoMotor,alpha40Country,
 {access:{hasPermissions:false,isRoadTypeDrivable:true},isTollSegment:false});
assert.ok(noPermReview.blockers.includes('conversion_no_permission'));
assert.ok(!noPermReview.blockers.includes('conversion_non_drivable'));
assert.ok(!noPermReview.blockers.includes('conversion_toll_state_unknown'));
assert.equal(noPermReview.saveAllowed,false);
assert.equal(noPermReview.sdkWritePayload,null);
const nonDrivableReview=a.reviewSdkConversion(alpha40RedDraft,{...tollSegmentEmpty,isDrivable:false},alpha40Schedule,{},[],alpha40NoMotor,alpha40Country,
 {access:{hasPermissions:false,isRoadTypeDrivable:false},isTollSegment:null});
assert.ok(nonDrivableReview.blockers.includes('conversion_no_permission'));
assert.ok(nonDrivableReview.blockers.includes('conversion_non_drivable'));
assert.ok(!nonDrivableReview.blockers.includes('conversion_toll_state_unknown'));
const tollNotTollReview=a.reviewSdkConversion(alpha40TollDraft,tollSegmentEmpty,alpha40Schedule,{},[],alpha40NoMotor,alpha40Country,
 {access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false});
assert.equal(tollNotTollReview.tollState.status,'NOT_TOLL');
assert.ok(tollNotTollReview.blockers.includes('conversion_toll_atomic'));
assert.ok(!tollNotTollReview.blockers.includes('conversion_toll_state_unknown'));
const tollRoadOnlyReview=a.reviewSdkConversion(alpha40TollDraft,tollSegmentWithFree,alpha40Schedule,{},[],alpha40NoMotor,alpha40Country,
 {access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:true});
assert.equal(tollRoadOnlyReview.tollState.status,'TOLL_WITHOUT_TOLL_RESTRICTION');
assert.ok(tollRoadOnlyReview.blockers.includes('conversion_toll_atomic'));
assert.ok(!tollRoadOnlyReview.blockers.includes('conversion_toll_state_unknown'));
const tollAmbiguousReview=a.reviewSdkConversion(alpha40TollDraft,tollSegmentWithToll,alpha40Schedule,{},[],alpha40NoMotor,alpha40Country,
 {access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:true});
assert.equal(tollAmbiguousReview.tollState.status,'AMBIGUOUS_WITH_TOLL_RESTRICTION');
assert.ok(tollAmbiguousReview.blockers.includes('conversion_toll_atomic'));
assert.ok(tollAmbiguousReview.blockers.includes('conversion_toll_state_unknown'));
const tollUnknownReview=a.reviewSdkConversion(alpha40TollDraft,tollSegmentEmpty,alpha40Schedule,{},[],alpha40NoMotor,alpha40Country,
 {access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:null});
assert.equal(tollUnknownReview.tollState.status,'UNKNOWN');
assert.ok(tollUnknownReview.blockers.includes('conversion_toll_state_unknown'));
assert.ok(!src.includes('node("p",tr("inspection_permissions")+": "+tr(permissionLabel(eligibility)))') &&
 src.includes('if(eligibility.hasAnyPermission===false)blockers.push("conversion_no_permission");'),
 'Permissions and drivability are enforced directly by the write gate instead of cluttering the sidebar');
assert.ok(src.includes('if(draft.restrictionType==="TOLL"){') &&
 src.includes('details.append(node("p",tr("inspection_toll_state")+": "+tr(tollStateLabel(conversion.tollState))));'),
 'Before/After preview must show baseline SDK toll state for blue toll drafts');
assert.ok(src.includes('JSON.stringify(fresh.access)!==JSON.stringify(primaryEntry.access)') &&
 src.includes('fresh.isTollSegment!==primaryEntry.isTollSegment'),
 'Draft context check must detect permission, drivability and toll-state changes');
for(const key of ['conversion_no_permission','conversion_non_drivable','conversion_toll_state_unknown',
 'eligibility_no_permission','eligibility_some_permission',
 'eligibility_non_drivable','inspection_toll_state',
 'toll_state_not_toll','toll_state_road_only','toll_state_ambiguous_restriction','toll_state_ambiguous_unknown',
 'existing_alert_title','existing_alert_body','existing_alert_unknown','edit_or_delete_native',
 'conflict_gate_potential','conflict_gate_overlap','conflict_gate_unknown','conversion_conflict_blocked']){
 const match=new RegExp(`\\b${key}:\\[([^\\]]+)\\]`).exec(src);
 assert.ok(match,'Missing label key: '+key);
 const entries=JSON.parse('['+match[1]+']');
 assert.equal(entries.length,7,'Label key must provide 7 language translations: '+key);
 assert.ok(entries.every(text=>typeof text==='string'&&text.trim().length>0),'Empty translation in key: '+key);
}
// Alpha 41: immediate existing-restriction warning and hard conflict gate.
assert.deepEqual(a.inspectExistingRestrictionNotice({restrictions:[]}),{
 present:false,unknown:false,count:0,verified:false
});
assert.deepEqual(a.inspectExistingRestrictionNotice({restrictions:[{defaultType:'BLOCKED'},{defaultType:'FREE'}]}),{
 present:true,unknown:false,count:2,verified:false
});
assert.deepEqual(a.inspectExistingRestrictionNotice({restrictions:null}),{
 present:true,unknown:true,count:null,verified:false
});
assert.deepEqual(a.evaluateConflictGate({status:'NONE'}),{
 blocked:false,status:'NONE',reason:null,editExistingRecommended:false,verified:false
});
assert.deepEqual(a.evaluateConflictGate({status:'SEPARATE'}),{
 blocked:false,status:'SEPARATE',reason:null,editExistingRecommended:false,verified:false
});
assert.deepEqual(a.evaluateConflictGate({status:'POTENTIAL_CONFLICT'}),{
 blocked:true,status:'POTENTIAL_CONFLICT',reason:'conflict_gate_potential',
 editExistingRecommended:true,verified:false
});
assert.deepEqual(a.evaluateConflictGate({status:'OVERLAP_REVIEW'}),{
 blocked:true,status:'OVERLAP_REVIEW',reason:'conflict_gate_overlap',
 editExistingRecommended:true,verified:false
});
for(const uncertain of [{status:'UNKNOWN'},{status:'UNEXPECTED'},{},null,undefined]){
 assert.deepEqual(a.evaluateConflictGate(uncertain),{
  blocked:true,status:'UNKNOWN',reason:'conflict_gate_unknown',
  editExistingRecommended:true,verified:false
 });
}
const alpha41DaySchedule={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'08:00',toTime:'10:00'}]};
const alpha41Frame={startDate:null,endDate:null,fromTime:'08:00',toTime:'10:00',weekdays:['MONDAY'],timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null};
const alpha41BaseSegment={id:41,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true};
const alpha41Separate=a.reviewSdkConversion(alpha40RedDraft,{...alpha41BaseSegment,restrictions:[{
 defaultType:'BLOCKED',direction:'REV',laneScope:'WHOLE_SEGMENT',laneType:null,
 editable:true,vehicleRules:{},timeFrames:[alpha41Frame]
}]},alpha41DaySchedule,{},[],alpha40NoMotor,alpha40Country);
assert.equal(alpha41Separate.conflictStatus,'SEPARATE');
assert.equal(alpha41Separate.conflictGate.blocked,false);
assert.ok(!alpha41Separate.blockers.includes('conversion_conflict_blocked'));
const alpha41OverlapSame=a.reviewSdkConversion(alpha40RedDraft,{...alpha41BaseSegment,restrictions:[{
 defaultType:'BLOCKED',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,
 editable:true,vehicleRules:{},timeFrames:[alpha41Frame]
}]},alpha41DaySchedule,{},[],alpha40NoMotor,alpha40Country);
assert.equal(alpha41OverlapSame.conflictStatus,'OVERLAP_REVIEW');
assert.equal(alpha41OverlapSame.conflictGate.blocked,true);
assert.equal(alpha41OverlapSame.conflictGate.reason,'conflict_gate_overlap');
assert.ok(alpha41OverlapSame.blockers.includes('conversion_conflict_blocked'));
assert.equal(alpha41OverlapSame.saveAllowed,false);
assert.equal(alpha41OverlapSame.sdkWritePayload,null);
const alpha41Potential=a.reviewSdkConversion(alpha40RedDraft,{...alpha41BaseSegment,restrictions:[{
 defaultType:'FREE',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,
 editable:true,vehicleRules:{BLOCKED:[{vehicleTypes:['TAXI']}]},timeFrames:[alpha41Frame]
}]},alpha41DaySchedule,{},[],alpha40NoMotor,alpha40Country);
assert.equal(alpha41Potential.conflictStatus,'POTENTIAL_CONFLICT');
assert.equal(alpha41Potential.conflictGate.blocked,true);
assert.equal(alpha41Potential.conflictGate.reason,'conflict_gate_potential');
assert.ok(alpha41Potential.blockers.includes('conversion_conflict_blocked'));
const alpha41Unknown=a.reviewSdkConversion(alpha40RedDraft,{...alpha41BaseSegment,restrictions:null},
 alpha41DaySchedule,{},[],alpha40NoMotor,alpha40Country);
assert.equal(alpha41Unknown.conflictStatus,'UNKNOWN');
assert.equal(alpha41Unknown.conflictGate.blocked,true);
assert.equal(alpha41Unknown.conflictGate.reason,'conflict_gate_unknown');
assert.ok(alpha41Unknown.blockers.includes('conversion_conflict_blocked'));
assert.ok(src.includes('const existingAlert=renderExistingAlert(context.segment);') &&
 src.includes('const existingAlert=renderExistingAlert(primaryEntry.segment);'),
 'Existing restrictions must trigger an immediate warning in both sidebar and wizard step 0');
assert.ok(src.includes('if(currentConflictGate().blocked)return;') &&
 src.includes('if(step===7&&currentConflictGate(isMultiTarget?fresh:freshActive[0].segment).blocked){') &&
 src.includes('(step===7&&currentConflictGate().blocked)'),
 'Conflicting, overlapping or unverifiable additional restrictions must be blocked at step 7');
assert.ok(src.includes('button(tr("edit_or_delete_native"),openNativeEditRestrictions)'),
 'Warning and conflict-block UI must route edit/delete directly to the native WME panel');
// Alpha 42: keep native edit shortcut available from script tab, isolate modal
// keyboard events from WME map panning, and never re-render inputs while typing.
{
 const match=/\bedit_native_switch_tab:\[([^\]]+)\]/.exec(src);
 assert.ok(match,'Missing label key: edit_native_switch_tab');
 const entries=JSON.parse('['+match[1]+']');
 assert.equal(entries.length,7,'edit_native_switch_tab must provide 7 language translations');
 assert.ok(entries.every(text=>typeof text==='string'&&text.trim().length>0));
}
assert.ok(src.includes('function findNativeAnchor(allowHidden=false)') &&
 src.includes('return search(true)||(allowHidden?search(false):null);') &&
 src.includes('const anchor=findNativeAnchor(true);') &&
 src.includes('const anchor = findNativeAnchor();'),
 'Hidden native Edit detection must be opt-in for edit actions while inline injection stays visible-only');
assert.ok(src.includes('const canEditNative=nativeEditActionAvailable();') &&
 src.includes('tr("edit_native_switch_tab")'),
 'Sidebar must track native edit availability and show switch-tab guidance if unmounted');
assert.ok(src.includes('for(const eventType of ["keydown","keyup","keypress"]){') &&
 src.includes('dialog.addEventListener(eventType,event=>event.stopPropagation());'),
 'Modal wizard must stop keyboard events from bubbling to WME map panning/shortcuts');
assert.ok(src.includes('const renderScheduleFeedback=()=>{') &&
 src.includes('const updateTime=()=>{') &&
 src.includes('targetSchedule.slots[index][prop]=input.value;') &&
 src.includes('renderScheduleFeedback();') &&
 !src.includes('targetSchedule.slots[index][prop]=input.value;render();') &&
 !src.includes('targetSchedule[field]=input.value;render();'),
 'Typing in schedule date/time inputs must update feedback in-place without destroying the focused input');
assert.ok(src.includes('if(step===7)next.disabled=!isScheduleValid()||currentConflictGate().blocked;'),
 'refreshNext must keep step 7 Next button state synced without full dialog re-render');
assert.ok(src.includes('threshold.addEventListener("input",updateThreshold);') &&
 src.includes('updateRowStatus();') && src.includes('refreshNext();'),
 'Step 5 numeric inputs and Step 4 occupancy controls must update validation and Next button without destroying focus');
// Alpha 43: complete 7-language i18n integrity, version alignment, and dead-code cleanup.
const headerVersionMatch=src.match(/^\/\/\s*@version\s+([^\s]+)$/m);
assert.ok(headerVersionMatch && headerVersionMatch[1]===a.VERSION,
 '@version header must match exported VERSION constant');
assert.deepEqual(a.LANGS,['it','en','fr','es','de','pt','pt-BR'],
 'Guided Alpha must preserve all seven supported UI languages');
for(const [tableName,table] of [['labels',a.labels],['vehicleLabels',a.vehicleLabels]]){
 const keys=Object.keys(table);
 assert.ok(keys.length>0,tableName+' must not be empty');
 for(const key of keys){
  const entry=table[key];
  assert.ok(Array.isArray(entry)&&entry.length===a.LANGS.length,
   `${tableName}.${key} must have exactly ${a.LANGS.length} translations`);
  for(let i=0;i<a.LANGS.length;i++){
   assert.ok(typeof entry[i]==='string'&&entry[i].trim().length>0,
    `${tableName}.${key}[${a.LANGS[i]}] must be a non-empty string`);
  }
 }
}
const labelsBlockMatch=src.match(/const labels = \{([\s\S]*?)\n    \};/);
const vehicleLabelsBlockMatch=src.match(/const vehicleLabels = \{([\s\S]*?)\n    \};/);
assert.ok(labelsBlockMatch&&vehicleLabelsBlockMatch,'Must locate labels and vehicleLabels source blocks');
for(const [blockName,blockBody] of [['labels',labelsBlockMatch[1]],['vehicleLabels',vehicleLabelsBlockMatch[1]]]){
 const seen=new Set();
 for(const match of blockBody.matchAll(/^\s*([A-Za-z0-9_]+)\s*:/gm)){
  const key=match[1];
  assert.ok(!seen.has(key),`Duplicate key ${key} in ${blockName}`);
  seen.add(key);
 }
}
for(const match of src.matchAll(/\btr\("([A-Za-z0-9_]+)"\)/g)){
 const key=match[1];
 assert.ok(Object.hasOwn(a.labels,key),`Missing translation key referenced by tr("${key}")`);
}
for(const removedKey of [
 'vehicle_step','allowed_preview','all_vehicle_types','vehicle_preview','no_exceptions',
 'occupancy','occupancy_help','occupancy_error',
 'motorcycle_engine','motorcycle_engine_hint','motorcycle_engine_error','motorcycle_unchecked'
]){
 assert.ok(!Object.hasOwn(a.labels,removedKey),`Dead label ${removedKey} must remain removed`);
}
assert.ok(!src.includes('const advanced={minPassengers:null,permitIds:[]};') &&
 !src.includes('else normalizeAdvanced(advanced,current.permits);') &&
 !src.includes('ID+"-permit-suggestion-"'),
 'Superseded unreachable Step 5 else UI branch must remain removed');
// Alpha 44 (Fase 1): pure read-only SDK serializer, lossless round-trip and structured Before/After plan.
const makeLiveSdkFrame=(overrides={})=>{
 const frame={
  startDate:null,endDate:null,fromTime:'08:00',toTime:'18:00',
  weekdays:['MONDAY','TUESDAY'],timeZone:'Europe/Rome',
  repeatYearly:null,dayAlternation:null,...overrides
 };
 Object.defineProperty(frame,'daysOfMonth',{enumerable:true,configurable:true,get(){return frame.dayAlternation;}});
 return frame;
};
const makeLiveSdkRule=(overrides={})=>{
 const rule={
  vehicleTypes:['PRIVATE'],subscriptions:[],minPassengers:0,licensePlateRule:null,...overrides
 };
 Object.defineProperty(rule,'numPassengers',{enumerable:true,configurable:true,get(){return rule.minPassengers;}});
 Object.defineProperty(rule,'licensePlateNumber',{enumerable:true,configurable:true,get(){return rule.licensePlateRule;}});
 return rule;
};
const makeLiveSdkRestriction=(overrides={})=>{
 const base={
  editable:true,isExpired:false,defaultType:'BLOCKED',description:null,direction:'FWD',
  laneScope:'WHOLE_SEGMENT',laneType:null,
  timeFrames:[makeLiveSdkFrame()],
  vehicleRules:{FREE:[makeLiveSdkRule({subscriptions:['sub-secret-1'],minPassengers:2})]},
  ...overrides
 };
 Object.defineProperty(base,'disposition',{enumerable:true,configurable:true,get(){return base.laneScope;}});
 Object.defineProperty(base,'driveProfiles',{enumerable:true,configurable:true,get(){return base.vehicleRules;}});
 return base;
};
const liveExisting=makeLiveSdkRestriction();
const rtOk=a.serializeExistingRestrictionForSdk(liveExisting);
assert.equal(rtOk.status,'CANDIDATE_READY');
assert.equal(rtOk.editable,true);
assert.equal(rtOk.saveAllowed,false);
assert.equal(rtOk.verified,false);
assert.equal(rtOk.hasSensitiveValues,true);
assert.deepEqual(rtOk.blockers,[]);
assert.deepEqual(rtOk.candidateData,{
 defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,
 timeFrames:[{
  dayAlternation:null,endDate:null,fromTime:'08:00',repeatYearly:null,
  startDate:null,timeZone:'Europe/Rome',toTime:'18:00',weekdays:['MONDAY','TUESDAY']
 }],
 vehicleRules:{FREE:[{licensePlateRule:null,minPassengers:2,subscriptions:['sub-secret-1'],vehicleTypes:['PRIVATE']}]}
});
assert.ok(!('editable' in rtOk.candidateData) && !('isExpired' in rtOk.candidateData) &&
 !('disposition' in rtOk.candidateData) && !('driveProfiles' in rtOk.candidateData),
 'Serialized SDK data must omit read-only flags and deprecated aliases');
// Mutating candidateData must not mutate the input SDK object.
rtOk.candidateData.timeFrames[0].weekdays.push('SUNDAY');
assert.deepEqual(liveExisting.timeFrames[0].weekdays,['MONDAY','TUESDAY']);
// Non-editable and unknown-editability existing restrictions must fail closed.
const rtLocked=a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({editable:false}));
assert.equal(rtLocked.status,'BLOCKED');
assert.equal(rtLocked.editable,false);
assert.equal(rtLocked.candidateData,null);
assert.ok(rtLocked.blockers.includes('preservation_field_permission'));
const rtEditUnknown=a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({editable:undefined}));
assert.equal(rtEditUnknown.status,'BLOCKED');
assert.equal(rtEditUnknown.candidateData,null);
// Motorcycle existing restriction requires opt-in verified 0 engine conditions to pass.
const motoExisting=makeLiveSdkRestriction({
 defaultType:'FREE',
 vehicleRules:{BLOCKED:[makeLiveSdkRule({vehicleTypes:['MOTORCYCLE']})]}
});
const rtMotoUnchecked=a.serializeExistingRestrictionForSdk(motoExisting);
assert.equal(rtMotoUnchecked.status,'BLOCKED');
assert.ok(rtMotoUnchecked.blockers.includes('native_engine_review'));
const rtMotoZero=a.serializeExistingRestrictionForSdk(motoExisting,{engineCheck:{status:'MATCH',count:0}});
assert.equal(rtMotoZero.status,'CANDIDATE_READY');
assert.deepEqual(rtMotoZero.candidateData.vehicleRules.BLOCKED[0].vehicleTypes,['MOTORCYCLE']);
const rtMotoGap=a.serializeExistingRestrictionForSdk(motoExisting,{engineCheck:{status:'MATCH',count:2}});
assert.equal(rtMotoGap.status,'BLOCKED');
assert.ok(rtMotoGap.blockers.includes('serializer_engine_gap'));
const rtMotoDiff=a.serializeExistingRestrictionForSdk(motoExisting,{engineCheck:{status:'DIFFERENT',count:0}});
assert.equal(rtMotoDiff.status,'BLOCKED');
assert.ok(rtMotoDiff.blockers.includes('native_engine_review'));
// Verified special lane types round-trip cleanly; unknown lane types, extra unknown fields, invalid occupancy, empty frames/types, bad dates/zones fail closed.
assert.equal(a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({laneType:'HOV'})).candidateData.laneType,'HOV');
assert.equal(a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({laneType:'UNKNOWN_LANE'})).status,'BLOCKED');
assert.equal(a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({unexpectedField:1})).status,'BLOCKED');
assert.equal(a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({
 vehicleRules:{FREE:[makeLiveSdkRule({minPassengers:5})]}
})).status,'BLOCKED');
assert.equal(a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({
 vehicleRules:{FREE:[makeLiveSdkRule({vehicleTypes:[]})]}
})).status,'BLOCKED');
assert.equal(a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({timeFrames:[]})).status,'BLOCKED');
assert.equal(a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({
 timeFrames:[makeLiveSdkFrame({startDate:'2026-06-10',endDate:'2026-06-01'})]
})).status,'BLOCKED');
assert.ok(a.serializeExistingRestrictionForSdk(makeLiveSdkRestriction({
 timeFrames:[makeLiveSdkFrame({timeZone:'Mars/Olympus'})]
})).blockers.includes('serializer_timezone_invalid'));
assert.equal(a.serializeExistingRestrictionForSdk(null).status,'BLOCKED');
// Draft serializer: red all-blocked, red selected vehicles, green per-vehicle rules, blockers.
const f1Segment={id:44,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,restrictions:[]};
const f1Permits=[{id:'ztl-a',name:'ZTL A'},{id:'ztl-b',name:'ZTL B'}];
const f1DaySchedule={startDate:'2026-05-01',endDate:'2026-05-31',weekdays:['MONDAY','WEDNESDAY'],allDay:false,slots:[{fromTime:'08:00',toTime:'12:00'},{fromTime:'14:00',toTime:'18:00'}]};
const f1RedAll=a.serializeDraftForSdk(
 {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 f1Segment,f1DaySchedule,{},f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1RedAll.status,'CANDIDATE_READY');
assert.equal(f1RedAll.saveAllowed,false);
assert.equal(f1RedAll.verified,false);
assert.equal(f1RedAll.timeZoneMode,'UNSET_NULL');
assert.ok(f1RedAll.warnings.includes('serializer_timezone_unset'));
assert.equal(f1RedAll.candidateRestrictions.length,2);
assert.deepEqual(f1RedAll.candidateRestrictions[0],{
 defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,
 timeFrames:[{dayAlternation:null,endDate:'2026-05-31',fromTime:'08:00',repeatYearly:null,startDate:'2026-05-01',timeZone:null,toTime:'12:00',weekdays:['MONDAY','WEDNESDAY']}],
 vehicleRules:{}
});
assert.equal(f1RedAll.candidateRestrictions[1].timeFrames[0].fromTime,'14:00');
const f1RedSelected=a.serializeDraftForSdk(
 {direction:'REV',scope:'right',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['PRIVATE','TAXI']},
 f1Segment,{startDate:'',endDate:'',weekdays:['FRIDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1RedSelected.status,'CANDIDATE_READY');
assert.equal(f1RedSelected.candidateRestrictions[0].defaultType,'FREE');
assert.equal(f1RedSelected.candidateRestrictions[0].laneScope,'RIGHT_LANE');
assert.deepEqual(f1RedSelected.candidateRestrictions[0].vehicleRules,{
 BLOCKED:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['PRIVATE','TAXI']}]
});
const f1RedMotorFiltered=a.serializeDraftForSdk(
 {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['MOTORCYCLE']},
 f1Segment,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,
 {enabled:true,conditions:[{engineType:'FUEL',operator:'LTE',capacityThreshold:125}]}
);
assert.equal(f1RedMotorFiltered.status,'BLOCKED');
assert.equal(f1RedMotorFiltered.candidateRestrictions,null);
assert.ok(f1RedMotorFiltered.blockers.includes('serializer_engine_gap'));
const f1Green=a.serializeDraftForSdk(
 {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'ALLOWED',vehicleTypes:['PRIVATE','EV','TAXI']},
 f1Segment,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},
 {
  PRIVATE:{requiresPass:true,requiresOccupancy:true,permitIds:['ztl-a'],minPassengers:3},
  EV:{requiresPass:false,requiresOccupancy:false,permitIds:[],minPassengers:null},
  TAXI:{requiresPass:false,requiresOccupancy:true,permitIds:[],minPassengers:2}
 },
 f1Permits,{enabled:false,conditions:[]},{timeZone:'Europe/Rome'}
);
assert.equal(f1Green.status,'CANDIDATE_READY');
assert.equal(f1Green.timeZoneMode,'EXPLICIT');
assert.equal(f1Green.summary.hasSensitiveValues,true);
assert.ok(!f1Green.warnings.includes('conversion_conditions'));
assert.deepEqual(f1Green.candidateRestrictions[0].vehicleRules,{
 FREE:[
  {licensePlateRule:null,minPassengers:3,subscriptions:['ztl-a'],vehicleTypes:['PRIVATE']},
  {licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['EV']},
  {licensePlateRule:null,minPassengers:2,subscriptions:[],vehicleTypes:['TAXI']}
 ]
});
assert.equal(f1Green.candidateRestrictions[0].timeFrames[0].timeZone,'Europe/Rome');
// Occupancy > 4 is outside SDK AddableVehicleRule.minPassengers (0|2|3|4) and must block.
const f1GreenOcc5=a.serializeDraftForSdk(
 {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'ALLOWED',vehicleTypes:['PRIVATE']},
 f1Segment,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},
 {PRIVATE:{requiresPass:false,requiresOccupancy:true,permitIds:[],minPassengers:5}},
 f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1GreenOcc5.status,'BLOCKED');
assert.ok(f1GreenOcc5.blockers.includes('serializer_occupancy_out_of_range'));
// Overnight, blue TOLL, and 5 verified special lanes are live-verified in Phases 4B/4C.
const f1Night=a.serializeDraftForSdk(
 {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 f1Segment,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'22:00',toTime:'06:00'}]},
 {},f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1Night.status,'CANDIDATE_READY');
assert.equal(f1Night.candidateRestrictions[0].timeFrames[0].fromTime,'22:00');
assert.equal(f1Night.candidateRestrictions[0].timeFrames[0].toTime,'06:00');
assert.ok(f1Night.warnings.includes('schedule_overnight'));
const f1Toll=a.serializeDraftForSdk(
 {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'TOLL',vehicleTypes:['EV']},
 f1Segment,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1Toll.status,'CANDIDATE_READY');
assert.equal(f1Toll.candidateRestrictions[0].defaultType,'TOLL');
assert.deepEqual(f1Toll.candidateRestrictions[0].vehicleRules,{
 FREE:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['EV']}]
});
const f1SpecialLane=a.serializeDraftForSdk(
 {direction:'FWD',scope:'left',lane:'hov',restrictionType:'BLOCKED',vehicleTypes:[]},
 f1Segment,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1SpecialLane.status,'CANDIDATE_READY');
assert.equal(f1SpecialLane.candidateRestrictions[0].laneType,'HOV');
// Structured Before/After plan combines existing round-trip, new draft, conflict gate, eligibility and SAFE12.
const f1TwoWaySeg={id:45,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,restrictions:[makeLiveSdkRestriction({direction:'FWD'})]};
const f1PlanSeparate=a.buildStructuredBeforeAfterPlan(
 {direction:'REV',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['TAXI']},
 f1TwoWaySeg,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]},
 {access:{hasPermissions:true,isRoadTypeDrivable:true}}
);
assert.equal(f1PlanSeparate.status,'CANDIDATE_COMPLETE');
assert.equal(f1PlanSeparate.existingStatus,'ALL_READY');
assert.equal(f1PlanSeparate.saveAllowed,false);
assert.equal(f1PlanSeparate.verified,false);
assert.equal(f1PlanSeparate.candidateRestrictions.length,2);
assert.deepEqual(f1PlanSeparate.safe12,{restrictions:2,timeFrames:2,overLimit:false});
const f1PlanConflict=a.buildStructuredBeforeAfterPlan(
 {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['TAXI']},
 f1TwoWaySeg,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]},
 {access:{hasPermissions:true,isRoadTypeDrivable:true}}
);
assert.equal(f1PlanConflict.status,'BLOCKED');
assert.equal(f1PlanConflict.candidateRestrictions,null);
assert.ok(f1PlanConflict.blockers.includes('conversion_conflict_blocked'));
const f1PlanLockedExisting=a.buildStructuredBeforeAfterPlan(
 {direction:'REV',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 {...f1TwoWaySeg,restrictions:[makeLiveSdkRestriction({direction:'FWD',editable:false})]},
 {startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1PlanLockedExisting.status,'BLOCKED');
assert.equal(f1PlanLockedExisting.existingStatus,'BLOCKED');
assert.ok(f1PlanLockedExisting.blockers.includes('preservation_field_permission'));
const f1MotoSeg={id:46,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,restrictions:[motoExisting]};
const f1MotoPlanDefault=a.buildStructuredBeforeAfterPlan(
 {direction:'REV',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 f1MotoSeg,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1MotoPlanDefault.status,'BLOCKED');
assert.ok(f1MotoPlanDefault.blockers.includes('native_engine_review'));
const f1MotoPlanZero=a.buildStructuredBeforeAfterPlan(
 {direction:'REV',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 f1MotoSeg,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]},
 {engineChecks:new Map([[1,{status:'MATCH',count:0}]])}
);
assert.equal(f1MotoPlanZero.status,'CANDIDATE_COMPLETE');
const f1MotoPlanTwo=a.buildStructuredBeforeAfterPlan(
 {direction:'REV',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 f1MotoSeg,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]},
 {engineChecks:new Map([[1,{status:'MATCH',count:2}]])}
);
assert.equal(f1MotoPlanTwo.status,'BLOCKED');
assert.ok(f1MotoPlanTwo.blockers.includes('serializer_engine_gap'));
const f1OverSafe12Seg={
 id:47,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,
 restrictions:Array.from({length:19},()=>makeLiveSdkRestriction({direction:'FWD'}))
};
const f1OverPlan=a.buildStructuredBeforeAfterPlan(
 {direction:'REV',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 f1OverSafe12Seg,f1DaySchedule,{},f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1OverPlan.status,'BLOCKED');
assert.equal(f1OverPlan.candidateRestrictions,null);
assert.ok(f1OverPlan.blockers.includes('conversion_overbudget'));
const f1NoPermPlan=a.buildStructuredBeforeAfterPlan(
 {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 f1Segment,{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]},
 {access:{hasPermissions:false,isRoadTypeDrivable:true}}
);
assert.equal(f1NoPermPlan.status,'BLOCKED');
assert.ok(f1NoPermPlan.blockers.includes('conversion_no_permission'));
const f1UnknownSegPlan=a.buildStructuredBeforeAfterPlan(
 {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
 {id:48,isAtoB:true,restrictions:null},{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]},{},f1Permits,{enabled:false,conditions:[]}
);
assert.equal(f1UnknownSegPlan.status,'BLOCKED');
assert.equal(f1UnknownSegPlan.existingStatus,'UNKNOWN');
assert.ok(f1UnknownSegPlan.blockers.includes('preservation_unknown'));
// UI integration & read-only invariants for Fase 1 + Fase 4A automatic motor checks.
assert.ok(src.includes('const initialEngineChecks=autoEngineChecksForSegment(primaryEntry.segment,singleTargetIndex);') &&
 src.includes('const renderPlanStatus=(engineChecks=initialEngineChecks)=>{') &&
 src.includes('planBox.dataset.guidedPlanStatus="true";'),
 'Before/After preview must render plan status with automatic internal motor preservation checks');
// Alpha 45 (Fase 2): read-only guided edit preload, delete eligibility and DELETE / REPLACE action plans.
assert.equal(a.canDeleteExistingRestrictionInWizard({editable:true}),true);
assert.equal(a.canDeleteExistingRestrictionInWizard({editable:false}),false);
assert.equal(a.canDeleteExistingRestrictionInWizard({}),false);
assert.equal(a.canDeleteExistingRestrictionInWizard(null),false);
const throwingEditable={};
Object.defineProperty(throwingEditable,'editable',{get(){throw Error('boom');}});
assert.equal(a.canDeleteExistingRestrictionInWizard(throwingEditable),false);
const f2SegTwoWay={id:50,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,restrictions:[]};
const f2SegOneWay={id:51,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,restrictions:[]};
const f2Permits=[{id:'sub-secret-1',name:'ZTL Residenti'},{id:'ztl-a',name:'ZTL A'}];
// Preload Red all-blocked all-day.
const f2RedAllRes=makeLiveSdkRestriction({
 defaultType:'BLOCKED',vehicleRules:{},
 timeFrames:[makeLiveSdkFrame({fromTime:null,toTime:null,weekdays:['MONDAY','FRIDAY']})]
});
const f2PreRedAll=a.preloadExistingRestrictionToWizard(f2RedAllRes,f2SegTwoWay,f2Permits);
assert.equal(f2PreRedAll.editableInWizard,true);
assert.equal(f2PreRedAll.saveAllowed,false);
assert.equal(f2PreRedAll.verified,false);
assert.deepEqual(f2PreRedAll.preloaded.draft,{
 direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[],description:''
});
assert.equal(f2PreRedAll.preloaded.redSchedule.allDay,true);
assert.deepEqual(f2PreRedAll.preloaded.redSchedule.weekdays,['MONDAY','FRIDAY']);
assert.equal(f2PreRedAll.preloaded.recordedTimeZone,'Europe/Rome');
// Preload Red selected vehicles with two daytime slots.
const f2RedSelRes=makeLiveSdkRestriction({
 defaultType:'FREE',direction:'REV',laneScope:'RIGHT_LANE',
 vehicleRules:{BLOCKED:[makeLiveSdkRule({vehicleTypes:['TAXI','PRIVATE']})]},
 timeFrames:[
  makeLiveSdkFrame({startDate:'2026-05-01',endDate:'2026-05-31',fromTime:'08:00',toTime:'12:00',weekdays:['MONDAY','WEDNESDAY']}),
  makeLiveSdkFrame({startDate:'2026-05-01',endDate:'2026-05-31',fromTime:'14:00',toTime:'18:00',weekdays:['WEDNESDAY','MONDAY']})
 ]
});
const f2PreRedSel=a.preloadExistingRestrictionToWizard(f2RedSelRes,f2SegTwoWay,f2Permits);
assert.equal(f2PreRedSel.editableInWizard,true);
assert.deepEqual(f2PreRedSel.preloaded.draft,{
 direction:'REV',scope:'right',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['PRIVATE','TAXI'],description:''
});
assert.equal(f2PreRedSel.preloaded.redSchedule.allDay,false);
assert.deepEqual(f2PreRedSel.preloaded.redSchedule.slots,[{fromTime:'08:00',toTime:'12:00'},{fromTime:'14:00',toTime:'18:00'}]);
// Preload Green allowed with independent per-vehicle pass/occupancy (PRIVATE pass does NOT leak to EV).
const f2GreenRes=makeLiveSdkRestriction({
 defaultType:'BLOCKED',
 vehicleRules:{
  FREE:[
   makeLiveSdkRule({vehicleTypes:['PRIVATE'],subscriptions:['sub-secret-1'],minPassengers:3}),
   makeLiveSdkRule({vehicleTypes:['EV'],subscriptions:[],minPassengers:0})
  ]
 }
});
const f2PreGreen=a.preloadExistingRestrictionToWizard(f2GreenRes,f2SegTwoWay,f2Permits);
assert.equal(f2PreGreen.editableInWizard,true);
assert.equal(f2PreGreen.preloaded.draft.restrictionType,'ALLOWED');
assert.deepEqual(f2PreGreen.preloaded.draft.vehicleTypes,['PRIVATE','EV']);
assert.deepEqual(f2PreGreen.preloaded.vehicleRules.PRIVATE,{
 requiresPass:true,requiresOccupancy:true,requiresPlate:false,permitIds:['sub-secret-1'],minPassengers:3,licensePlateRule:null
});
assert.deepEqual(f2PreGreen.preloaded.vehicleRules.EV,{
 requiresPass:false,requiresOccupancy:false,requiresPlate:false,permitIds:[],minPassengers:null,licensePlateRule:null
});
// Preload fail-closed checks: editable:false, motorcycle, description, PUBLIC_TRANSPORTATION, unknown pass, TOLL, special lane, advanced schedule, overnight, unavailable direction.
assert.equal(a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({editable:false}),f2SegTwoWay,f2Permits).editableInWizard,false);
assert.ok(a.preloadExistingRestrictionToWizard(motoExisting,f2SegTwoWay,f2Permits).blockers.includes('native_engine_review'));
assert.equal(a.preloadExistingRestrictionToWizard(motoExisting,f2SegTwoWay,f2Permits,{engineCheck:{status:'MATCH',count:0}}).editableInWizard,true);
assert.ok(a.preloadExistingRestrictionToWizard(motoExisting,f2SegTwoWay,f2Permits,{engineCheck:{status:'MATCH',count:2}}).blockers.includes('serializer_engine_gap'));
const f2PreDesc=a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({description:'Custom note'}),f2SegTwoWay,f2Permits);
assert.equal(f2PreDesc.editableInWizard,true,'Custom description is now editable in wizard');
assert.equal(f2PreDesc.preloaded.draft.description,'Custom note');
const f2PrePub=a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({
 vehicleRules:{FREE:[makeLiveSdkRule({vehicleTypes:['PUBLIC_TRANSPORTATION']})]}
}),f2SegTwoWay,f2Permits);
assert.equal(f2PrePub.editableInWizard,true);
assert.deepEqual(f2PrePub.preloaded.draft.vehicleTypes,['PUBLIC_TRANSPORTATION']);
assert.ok(a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({
 vehicleRules:{FREE:[makeLiveSdkRule({vehicleTypes:['TRUCK']})]}
}),f2SegTwoWay,f2Permits).blockers.includes('preservation_field_shape'));
assert.ok(a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({
 vehicleRules:{FREE:[makeLiveSdkRule({vehicleTypes:['PRIVATE'],subscriptions:['missing-pass']})]}
}),f2SegTwoWay,f2Permits).blockers.includes('edit_preload_unknown_permit'));
const f2PreToll=a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({
 defaultType:'TOLL',vehicleRules:{FREE:[makeLiveSdkRule({vehicleTypes:['EV','TAXI']})]}
}),f2SegTwoWay,f2Permits);
assert.equal(f2PreToll.editableInWizard,true);
assert.equal(f2PreToll.preloaded.draft.restrictionType,'TOLL');
assert.deepEqual(f2PreToll.preloaded.draft.vehicleTypes,['EV','TAXI']);
const f2PreTollCond=a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({
 defaultType:'TOLL',vehicleRules:{FREE:[makeLiveSdkRule({vehicleTypes:['EV'],minPassengers:2})]}
}),f2SegTwoWay,f2Permits);
assert.equal(f2PreTollCond.editableInWizard,true);
assert.equal(f2PreTollCond.preloaded.ruleRows[0].requiresOccupancy,true);
assert.equal(f2PreTollCond.preloaded.ruleRows[0].minPassengers,2);
assert.equal(a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({laneType:'HOV'}),f2SegTwoWay,f2Permits).preloaded.draft.lane,'hov');
assert.equal(a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({laneType:'UNKNOWN_LANE'}),f2SegTwoWay,f2Permits).editableInWizard,false);
assert.ok(a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({
 timeFrames:[makeLiveSdkFrame({repeatYearly:true})]
}),f2SegTwoWay,f2Permits).blockers.includes('edit_preload_schedule'));
assert.ok(a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({
 timeFrames:[makeLiveSdkFrame({dayAlternation:'EVEN_DAYS'})]
}),f2SegTwoWay,f2Permits).blockers.includes('edit_preload_schedule'));
const f2PreNight=a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({
 timeFrames:[makeLiveSdkFrame({fromTime:'22:00',toTime:'06:00'})]
}),f2SegTwoWay,f2Permits);
assert.equal(f2PreNight.editableInWizard,true);
assert.equal(f2PreNight.preloaded.redSchedule.allDay,false);
assert.deepEqual(f2PreNight.preloaded.redSchedule.slots,[{fromTime:'22:00',toTime:'06:00'}]);
assert.ok(a.preloadExistingRestrictionToWizard(makeLiveSdkRestriction({direction:'REV'}),f2SegOneWay,f2Permits).blockers.includes('edit_preload_direction'));
// buildExistingActionPlan — DELETE single restriction, DELETE keeping clean sibling, DELETE blocked by locked/moto sibling or locked target.
const f2DelOnly=a.buildExistingActionPlan('DELETE',1,{...f2SegTwoWay,restrictions:[f2RedAllRes]},null,{access:{hasPermissions:true,isRoadTypeDrivable:true}});
assert.equal(f2DelOnly.status,'CANDIDATE_COMPLETE');
assert.equal(f2DelOnly.saveAllowed,false);
assert.equal(f2DelOnly.verified,false);
assert.deepEqual(f2DelOnly.candidateRestrictions,[]);
assert.deepEqual(f2DelOnly.safe12,{restrictions:0,timeFrames:0,overLimit:false});
assert.deepEqual(f2DelOnly.removed,[{index:1,action:'REMOVE',editable:true}]);
const f2TwoSeg={...f2SegTwoWay,restrictions:[f2RedAllRes,f2RedSelRes]};
const f2DelFirst=a.buildExistingActionPlan('DELETE',1,f2TwoSeg,null,{access:{hasPermissions:true,isRoadTypeDrivable:true}});
assert.equal(f2DelFirst.status,'CANDIDATE_COMPLETE');
assert.equal(f2DelFirst.retained.length,1);
assert.equal(f2DelFirst.retained[0].index,2);
assert.equal(f2DelFirst.candidateRestrictions.length,1);
assert.equal(f2DelFirst.candidateRestrictions[0].direction,'REV');
const f2DelBlockedByLockedSibling=a.buildExistingActionPlan('DELETE',1,{
 ...f2SegTwoWay,restrictions:[f2RedAllRes,makeLiveSdkRestriction({editable:false,direction:'REV'})]
});
assert.equal(f2DelBlockedByLockedSibling.status,'BLOCKED');
assert.equal(f2DelBlockedByLockedSibling.candidateRestrictions,null);
assert.ok(f2DelBlockedByLockedSibling.blockers.includes('preservation_field_permission'));
const f2DelLockedTarget=a.buildExistingActionPlan('DELETE',1,{
 ...f2SegTwoWay,restrictions:[makeLiveSdkRestriction({editable:false})]
});
assert.equal(f2DelLockedTarget.status,'BLOCKED');
assert.ok(f2DelLockedTarget.blockers.includes('edit_target_not_editable'));
// buildExistingActionPlan — REPLACE (EDIT): modifying FWD row does NOT self-conflict, while colliding with REV sibling DOES block!
const f2EditDraftState={
 draft:{direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['PRIVATE']},
 schedule:{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'09:00',toTime:'17:00'}]},
 vehicleRules:{},permits:f2Permits,motorDraft:{enabled:false,conditions:[]}
};
const f2EditOk=a.buildExistingActionPlan('REPLACE',1,f2TwoSeg,f2EditDraftState,{mode:'EDIT',access:{hasPermissions:true,isRoadTypeDrivable:true}});
assert.equal(f2EditOk.status,'CANDIDATE_COMPLETE');
assert.equal(f2EditOk.mode,'EDIT');
assert.equal(f2EditOk.saveAllowed,false);
assert.equal(f2EditOk.verified,false);
assert.equal(f2EditOk.conflictGate.blocked,false);
assert.equal(f2EditOk.candidateRestrictions.length,2);
assert.equal(f2EditOk.candidateRestrictions[0].direction,'FWD');
assert.equal(f2EditOk.candidateRestrictions[1].direction,'REV');
const f2EditConflictsSibling=a.buildExistingActionPlan('REPLACE',1,f2TwoSeg,{
 ...f2EditDraftState,
 draft:{...f2EditDraftState.draft,direction:'REV'},
 schedule:{startDate:'2026-05-01',endDate:'2026-05-31',weekdays:['MONDAY'],allDay:true,slots:[]}
},{mode:'EDIT',access:{hasPermissions:true,isRoadTypeDrivable:true}});
assert.equal(f2EditConflictsSibling.status,'BLOCKED');
assert.equal(f2EditConflictsSibling.candidateRestrictions,null);
assert.ok(f2EditConflictsSibling.blockers.includes('conversion_conflict_blocked'));
// DELETE_AND_RECREATE can replace an editable restriction that cannot be preloaded in-place (e.g. TRUCK).
const f2ComplexEditable=makeLiveSdkRestriction({
 editable:true,vehicleRules:{FREE:[makeLiveSdkRule({vehicleTypes:['TRUCK']})]}
});
const f2RecreateOk=a.buildExistingActionPlan('REPLACE',1,{...f2SegTwoWay,restrictions:[f2ComplexEditable]},f2EditDraftState,{mode:'DELETE_AND_RECREATE'});
assert.equal(f2RecreateOk.status,'CANDIDATE_COMPLETE');
assert.equal(f2RecreateOk.mode,'DELETE_AND_RECREATE');
assert.equal(f2RecreateOk.candidateRestrictions.length,1);
// REPLACE targeting locked editable:false or exceeding SAFE12 must block.
assert.ok(a.buildExistingActionPlan('REPLACE',1,{
 ...f2SegTwoWay,restrictions:[makeLiveSdkRestriction({editable:false})]
},f2EditDraftState).blockers.includes('edit_target_not_editable'));
assert.ok(a.buildExistingActionPlan('REPLACE',1,{
 ...f2SegTwoWay,
 restrictions:[f2RedAllRes,...Array.from({length:19},()=>makeLiveSdkRestriction({direction:'REV'}))]
},{
 ...f2EditDraftState,
 schedule:{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'08:00',toTime:'10:00'},{fromTime:'12:00',toTime:'14:00'}]}
}).blockers.includes('conversion_overbudget'));
// UI wiring & read-only invariants for Fase 2.
assert.ok(src.includes('async function openDeletePreview(targetIndex, options = {})') &&
 src.includes('actionsBox.dataset.guidedExistingActions="true";') &&
 src.includes('banner.dataset.guidedActionBanner=actionMode;') &&
 src.includes('const remainingSegmentFor=seg=>{') &&
 src.includes('renderConflictPreflight(draft,remainingSegmentFor(primaryEntry.segment),redSchedule,conflictProposal)'),
 'Fase 2 UI must expose guided edit/delete/recreate preview controls and exclude only targetIndex from conflict screening');
// Alpha 46: dynamic launch button label (Create vs Edit) + runtime DOM regression checks.
assert.equal(a.launchButtonLabelKey(null),'launch');
assert.equal(a.launchButtonLabelKey({restrictions:[]}),'launch');
assert.equal(a.launchButtonLabelKey({restrictions:[f2RedAllRes]}),'launch_existing');
assert.equal(a.launchButtonLabelKey({restrictions:null}),'launch_existing');
assert.equal(a.labels.launch_existing[0],'Modifica restrizione guidata');
assert.equal(a.labels.launch_existing.length,7);
(async()=>{
 // Minimal fake-DOM VM harness executing the full UI path (no real timers/network/writes)
 // to catch runtime ReferenceErrors like the Alpha 45 renderExistingRestrictionList bug.
 const makeEl=(tag)=>{
  const el={
   tagName:tag.toUpperCase(),id:'',type:'',value:'',checked:false,disabled:false,open:false,
   hidden:false,style:{},dataset:{},attrs:Object.create(null),listeners:Object.create(null),
   children:[],parentElement:null,_text:'',
   get textContent(){return this.children.length?this._text+this.children.map(c=>c.textContent).join(''):this._text;},
   set textContent(v){this._text=String(v??'');this.children=[];},
   get innerText(){return this.textContent;},
   get isConnected(){let p=this;while(p){if(p===fakeDoc.body)return true;p=p.parentElement;}return false;},
   get previousElementSibling(){
    if(!this.parentElement)return null;
    const i=this.parentElement.children.indexOf(this);
    return i>0?this.parentElement.children[i-1]:null;
   },
   setAttribute(k,v){this.attrs[k]=String(v);},
   getAttribute(k){return this.attrs[k]??null;},
   removeAttribute(k){delete this.attrs[k];},
   addEventListener(ev,fn){(this.listeners[ev]??=[]).push(fn);},
   click(){for(const fn of (this.listeners.click||[]))fn({stopPropagation(){},preventDefault(){}});},
   getClientRects(){return this.isConnected?[{}]:[];},
   contains(other){if(other===this)return true;return this.children.some(c=>c.contains?.(other));},
   closest(sel){
    const parts=sel.split(',').map(s=>s.trim());
    let p=this;
    while(p){
     for(const s of parts){
      if(s.startsWith('#')&&p.id===s.slice(1))return p;
      if(s==='dialog'&&p.tagName==='DIALOG')return p;
      if(s==='[role="dialog"]'&&p.attrs.role==='dialog')return p;
     }
     p=p.parentElement;
    }
    return null;
   },
   append(...items){
    for(const item of items){
     if(!item)continue;
     if(item.parentElement)item.remove();
     item.parentElement=this;
     this.children.push(item);
    }
   },
   replaceChildren(...items){
    for(const c of this.children)c.parentElement=null;
    this.children=[];
    this._text='';
    this.append(...items);
   },
   remove(){
    if(!this.parentElement)return;
    const i=this.parentElement.children.indexOf(this);
    if(i>=0)this.parentElement.children.splice(i,1);
    this.parentElement=null;
   },
   insertAdjacentElement(pos,child){
    if(pos==='afterend'&&this.parentElement){
     if(child.parentElement)child.remove();
     const i=this.parentElement.children.indexOf(this);
     child.parentElement=this.parentElement;
     this.parentElement.children.splice(i+1,0,child);
    }
   },
   showModal(){this.open=true;},
   close(){this.open=false;},
   querySelectorAll(sel){
    const out=[];
    const selectors=sel.split(',').map(s=>s.trim());
    const matches=n=>selectors.some(s=>{
     if(s.startsWith('#'))return n.id===s.slice(1);
     if(s==='[role="button"]')return n.attrs?.role==='button';
     if(s==='[role="link"]')return n.attrs?.role==='link';
     if(s==='[data-guided-next="true"]')return n.dataset?.guidedNext==='true';
     if(s==='[data-guided-edit-step="6"]')return n.dataset?.guidedEditStep==='6';
     return n.tagName===s.toUpperCase();
    });
    const walk=n=>{for(const c of (n.children||[])){if(matches(c))out.push(c);walk(c);}};
    walk(this);
    return out;
   },
   querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  };
  return el;
 };
 const fakeBody=makeEl('body');
 const nativePanel=makeEl('div');
 const nativeAnchor=makeEl('button');
 nativeAnchor.textContent='Aggiungi restrizioni';
 nativePanel.append(nativeAnchor);
 const tabPane=makeEl('div');
 const tabLabel=makeEl('span');
 fakeBody.append(nativePanel,tabPane);
 const fakeDoc={
  hidden:false,body:fakeBody,
  createElement:tag=>makeEl(tag),
  createTextNode:text=>{const n=makeEl('#text');n._text=String(text??'');return n;},
  getElementById:id=>fakeBody.querySelector('#'+id),
  querySelectorAll:sel=>fakeBody.querySelectorAll(sel),
  querySelector:sel=>fakeBody.querySelector(sel)
 };
 let activeSeg={id:101,isAtoB:true,isBtoA:true,isTwoWay:true,roadType:3,restrictions:[]};
 let refreshCb=null;
 const warnings=[];
 const fakeSdk={
  Settings:{getLocale:async()=>({localeCode:'it'})},
  Sidebar:{registerScriptTab:async()=>({tabPane,tabLabel})},
  Editing:{getSelection:async()=>({objectType:'segment',ids:[activeSeg.id]})},
  DataModel:{
   Segments:{
    getById:async()=>activeSeg,
    getAddress:async()=>({country:{id:106,name:'Italy'}}),
    hasPermissions:async()=>true,
    isRoadTypeDrivable:async()=>true,
    isTollSegment:async()=>false
   },
   Countries:{getById:async()=>({restrictionSubscriptions:f2Permits})}
  }
 };
 const fakeWin={getWmeSdk:()=>fakeSdk};
 vm.runInNewContext(src,{
  document:fakeDoc,window:fakeWin,unsafeWindow:fakeWin,
  setInterval:fn=>{refreshCb=fn;return 1;},
  setTimeout,clearTimeout,
  console:{warn:(...args)=>warnings.push(args.join(' ')),log(){},error(){}}
 });
 await new Promise(r=>setTimeout(r,20));
 assert.equal(warnings.length,0,'UI startup/refresh must not warn: '+warnings.join('; '));
 const nativeBtnEmpty=fakeDoc.getElementById('rm-guided-alpha-native');
 assert.ok(nativeBtnEmpty,'Native panel button must appear on empty segment');
 assert.equal(nativeBtnEmpty.textContent,'Crea restrizione guidata');
 const rootEl=fakeDoc.getElementById('rm-guided-alpha-root');
 const sideButtonsEmpty=rootEl.querySelectorAll('button');
 assert.ok(sideButtonsEmpty.some(b=>b.textContent==='Crea restrizione guidata'),
  'Sidebar launch button must show Crea restrizione guidata when no restrictions exist');
 // Switch to a segment WITH existing restrictions (editable:true + editable:false).
 activeSeg={
  id:102,isAtoB:true,isBtoA:true,isTwoWay:true,roadType:3,
  restrictions:[f2RedAllRes,makeLiveSdkRestriction({editable:false,direction:'REV'})]
 };
 nativeAnchor.textContent='Modifica restrizioni';
 assert.equal(typeof refreshCb,'function');
 await refreshCb();
 assert.equal(warnings.length,0,'Refresh on segment with existing restrictions must not throw/warn: '+warnings.join('; '));
 const nativeBtnExisting=fakeDoc.getElementById('rm-guided-alpha-native');
 assert.ok(nativeBtnExisting,'Native panel button must stay visible on segment with existing restrictions');
 assert.equal(nativeBtnExisting.textContent,'Modifica restrizione guidata');
 const sideButtonsExisting=rootEl.querySelectorAll('button');
 assert.ok(sideButtonsExisting.some(b=>b.textContent==='Modifica restrizione guidata'),
  'Sidebar launch button must switch to Modifica restrizione guidata when existing restrictions are present');
 const editBtn=sideButtonsExisting.find(b=>b.textContent===a.labels.edit_guided_btn[0]);
 const recreateBtn=sideButtonsExisting.find(b=>b.textContent===a.labels.delete_recreate_btn[0]);
 const deleteBtn=sideButtonsExisting.find(b=>b.textContent===a.labels.delete_preview_btn[0]);
 assert.ok(editBtn&&recreateBtn&&deleteBtn,
  'Per-restriction Fase 2 buttons must render for editable:true rows');
 assert.ok(rootEl.textContent.includes(a.labels.edit_locked_note[0]),
  'Locked editable:false row must show non-editable note instead of edit buttons');
 // Exercise clicking "Modifica guidata (anteprima)" and "Elimina (anteprima)" live in fake DOM.
 editBtn.click();
 await new Promise(r=>setTimeout(r,20));
 const editDialog=fakeDoc.getElementById('rm-guided-alpha-dialog');
 assert.ok(editDialog&&editDialog.open,'Clicking Modifica guidata must open wizard dialog');
 assert.equal(editDialog.querySelector('h2').textContent,'Modifica restrizione guidata');
 assert.ok(editDialog.children.some(c=>c.dataset?.guidedActionBanner==='EDIT'),
  'Guided edit dialog must display EDIT action banner');
 deleteBtn.click();
 await new Promise(r=>setTimeout(r,20));
 const delDialog=fakeDoc.getElementById('rm-guided-alpha-dialog');
 assert.ok(delDialog&&delDialog.open,'Clicking Elimina (anteprima) must open delete preview dialog');
 assert.ok(delDialog.children.some(c=>c.dataset?.guidedDeletePlan==='true'),
  'Delete preview dialog must render structured Before/After plan');
 // Switching back to a segment without restrictions must restore "Crea restrizione guidata" in-place.
 activeSeg={id:103,isAtoB:true,isBtoA:true,isTwoWay:true,roadType:3,restrictions:[]};
 nativeAnchor.textContent='Aggiungi restrizioni';
 await refreshCb();
 assert.equal(fakeDoc.getElementById('rm-guided-alpha-native').textContent,'Crea restrizione guidata');
 // Phase 3 fake-DOM end-to-end check: on segment with single editable restriction,
 // open Delete modal, check explicit confirmation, click Apply, verify updateSegment + UI refresh.
 const vmUpdates=[];
 fakeSdk.DataModel.Segments.updateSegment=async({segmentId,restrictions})=>{
  vmUpdates.push({segmentId,restrictions});
  activeSeg={...activeSeg,restrictions:restrictions.map(r=>({...r,editable:true,isExpired:false}))};
  if(!restrictions.length)nativeAnchor.textContent='Aggiungi restrizioni';
 };
 fakeSdk.Editing.undo=async()=>{throw Error('Undo must not run on successful apply');};
 activeSeg={id:104,isAtoB:true,isBtoA:true,isTwoWay:true,roadType:3,restrictions:[f2RedAllRes]};
 nativeAnchor.textContent='Modifica restrizioni';
 await refreshCb();
 const delBtnSingle=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.delete_preview_btn[0]);
 assert.ok(delBtnSingle,'Delete button must appear on single editable restriction');
 delBtnSingle.click();
 await new Promise(r=>setTimeout(r,20));
 const delApplyDialog=fakeDoc.getElementById('rm-guided-alpha-dialog');
 const confirmBox=delApplyDialog.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
 const applyDeleteBtn=delApplyDialog.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
 assert.ok(confirmBox&&applyDeleteBtn,'Delete dialog must include explicit confirmation checkbox and apply button');
 assert.equal(applyDeleteBtn.disabled,true,'Apply button must stay disabled until editor checks confirmation');
 confirmBox.checked=true;
 for(const fn of (confirmBox.listeners.change||[]))fn({});
 assert.equal(applyDeleteBtn.disabled,false,'Apply button enables only after explicit confirmation');
 applyDeleteBtn.click();
 await new Promise(r=>setTimeout(r,30));
 assert.equal(vmUpdates.length,1,'Clicking Apply must invoke updateSegment exactly once');
 assert.deepEqual(JSON.parse(JSON.stringify(vmUpdates[0])),{segmentId:104,restrictions:[]});
 assert.ok(delApplyDialog.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'),
  'Delete dialog must report APPLIED_PENDING after post-write verification');
 assert.equal(fakeDoc.getElementById('rm-guided-alpha-native').textContent,'Crea restrizione guidata',
  'After deleting the last restriction, refresh must switch the launch button back to Crea restrizione guidata');
 // Alpha 48 fake-DOM end-to-end check: Guided Edit must NOT bury controls under the
 // amber existing-restrictions alert or expanded list, must expose direct quick-jump
 // buttons, and must allow changing a field and applying the pending edit in WME.
 vmUpdates.length=0;
 activeSeg={id:105,isAtoB:true,isBtoA:true,isTwoWay:true,roadType:3,restrictions:[f2RedAllRes]};
 nativeAnchor.textContent='Modifica restrizioni';
 await refreshCb();
 const editBtnSingle=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]);
 assert.ok(editBtnSingle,'Guided edit button must appear on editable restriction');
 editBtnSingle.click();
 await new Promise(r=>setTimeout(r,20));
 const geDialog=fakeDoc.getElementById('rm-guided-alpha-dialog');
 assert.ok(geDialog&&geDialog.open,'Guided edit must open dialog');
 assert.ok(!geDialog.textContent.includes(a.labels.existing_alert_title[0]),
  'Guided edit Step 0 must not show the redundant amber existing-restriction alert');
 const geOuterDetails=geDialog.children.filter(c=>c.tagName==='DETAILS');
 assert.ok(geOuterDetails.length===1&&!geOuterDetails[0].open,
  'Existing restriction list must stay collapsed on Guided Edit Step 0 so controls stay visible');
 const revRadio=geDialog.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='REV');
 assert.ok(revRadio,'Direction radio options must be immediately visible on Guided Edit Step 0');
 revRadio.checked=true;
 for(const fn of (revRadio.listeners.change||[]))fn({});
 const jumpSchedule=geDialog.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='7');
 assert.ok(jumpSchedule,'Guided Edit quick-nav must expose direct jump to Dates & times');
 jumpSchedule.click();
 await new Promise(r=>setTimeout(r,20));
 assert.ok(geDialog.querySelectorAll('h3').some(h=>h.textContent.includes(a.labels.red_schedule[0])),
  'Clicking Dates & times shortcut must jump directly to Step 7');
 const jumpSummary=geDialog.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6');
 assert.ok(jumpSummary&&!jumpSummary.disabled,'Summary & apply shortcut must be enabled when edit draft is valid');
 jumpSummary.click();
 await new Promise(r=>setTimeout(r,30));
 const editConfirm=geDialog.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
 const editApplyBtn=geDialog.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
 assert.ok(editConfirm&&editApplyBtn,'Guided Edit Step 6 must show controlled apply box');
 editConfirm.checked=true;
 for(const fn of (editConfirm.listeners.change||[]))fn({});
 editApplyBtn.click();
 await new Promise(r=>setTimeout(r,30));
 assert.equal(vmUpdates.length,1,'Guided Edit apply must invoke updateSegment exactly once');
 assert.equal(vmUpdates[0].segmentId,105);
 assert.equal(vmUpdates[0].restrictions.length,1,'Guided Edit must replace without duplicating');
 assert.equal(vmUpdates[0].restrictions[0].direction,'REV','Edited direction must be written');
 assert.ok(geDialog.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'),
  'Guided Edit must verify and report APPLIED_PENDING');
 assert.equal(warnings.length,0,'No warnings allowed during Phase 3 guided edit & delete apply flows');

 // Alpha 47 (Fase 3): evaluateControlledWriteGate, verifyAppliedSegmentRestrictions,
 // and executeControlledSegmentWrite (success, abort, surgical rollback, manual-undo fallback).
 const f3AccessOk={hasPermissions:true,isRoadTypeDrivable:true};
 const f3PlanCreate=a.buildStructuredBeforeAfterPlan(
  {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
  {...f2SegTwoWay,restrictions:[]},
  {startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'08:00',toTime:'18:00'}]},
  {},f2Permits,{enabled:false,conditions:[]},{access:f3AccessOk}
 );
 const f3GateOk=a.evaluateControlledWriteGate(f3PlanCreate,{...f2SegTwoWay,restrictions:[]},f3AccessOk);
 assert.equal(f3GateOk.allowed,true);
 assert.deepEqual(f3GateOk.blockers,[]);
 assert.equal(f3GateOk.restrictionCount,1);
 assert.equal(f3GateOk.frameCount,1);
 // Gate must fail closed if permissions or drivability are false OR unverified (null).
 assert.ok(a.evaluateControlledWriteGate(f3PlanCreate,{...f2SegTwoWay,restrictions:[]},{hasPermissions:false,isRoadTypeDrivable:true}).blockers.includes('conversion_no_permission'));
 assert.ok(a.evaluateControlledWriteGate(f3PlanCreate,{...f2SegTwoWay,restrictions:[]},{hasPermissions:null,isRoadTypeDrivable:true}).blockers.includes('write_permission_unverified'));
 assert.ok(a.evaluateControlledWriteGate(f3PlanCreate,{...f2SegTwoWay,isDrivable:false,restrictions:[]},{hasPermissions:true,isRoadTypeDrivable:false}).blockers.includes('conversion_non_drivable'));
 assert.ok(a.evaluateControlledWriteGate(f3PlanCreate,{...f2SegTwoWay,isDrivable:undefined,restrictions:[]},{hasPermissions:true,isRoadTypeDrivable:null}).blockers.includes('write_drivable_unverified'));
 assert.ok(a.evaluateControlledWriteGate(f3PlanCreate,{...f2SegTwoWay,isDrivable:true,restrictions:[]},{hasPermissions:true,isRoadTypeDrivable:false}).blockers.includes('write_drivable_unverified'));
 // Gate allows deleting the last restriction (0 remaining rows) and blocks special lanes/TOLL/overnight/conflicts.
 assert.equal(a.evaluateControlledWriteGate(f2DelOnly,{...f2SegTwoWay,restrictions:[f2RedAllRes]},f3AccessOk).allowed,true);
 assert.equal(a.evaluateControlledWriteGate(f2DelBlockedByLockedSibling,{...f2SegTwoWay,restrictions:[f2RedAllRes,makeLiveSdkRestriction({editable:false,direction:'REV'})]},f3AccessOk).allowed,false);
 assert.equal(a.evaluateControlledWriteGate(f2EditOk,f2TwoSeg,f3AccessOk).allowed,true);
 assert.equal(a.evaluateControlledWriteGate(f2EditConflictsSibling,f2TwoSeg,f3AccessOk).allowed,false);
 const f3VerifiedSpecialLane={...f3PlanCreate,candidateRestrictions:[{...f3PlanCreate.candidateRestrictions[0],laneType:'HOV'}]};
 assert.equal(a.evaluateControlledWriteGate(f3VerifiedSpecialLane,{...f2SegTwoWay,restrictions:[]},f3AccessOk).allowed,true);
 const f3TamperedSpecialLane={...f3PlanCreate,candidateRestrictions:[{...f3PlanCreate.candidateRestrictions[0],laneType:'UNKNOWN_LANE'}]};
 assert.ok(a.evaluateControlledWriteGate(f3TamperedSpecialLane,{...f2SegTwoWay,restrictions:[]},f3AccessOk).blockers.includes('serializer_special_lane'));
 const f3TamperedTollEmpty={...f3PlanCreate,candidateRestrictions:[{...f3PlanCreate.candidateRestrictions[0],defaultType:'TOLL',vehicleRules:{}}]};
 assert.ok(a.evaluateControlledWriteGate(f3TamperedTollEmpty,{...f2SegTwoWay,restrictions:[]},f3AccessOk).blockers.includes('preservation_field_shape'));
 const f3ValidNight={...f3PlanCreate,candidateRestrictions:[{...f3PlanCreate.candidateRestrictions[0],timeFrames:[{...f3PlanCreate.candidateRestrictions[0].timeFrames[0],fromTime:'22:00',toTime:'06:00'}]}]};
 assert.equal(a.evaluateControlledWriteGate(f3ValidNight,{...f2SegTwoWay,restrictions:[]},f3AccessOk).allowed,true);
 const f3BadSameTime={...f3PlanCreate,candidateRestrictions:[{...f3PlanCreate.candidateRestrictions[0],timeFrames:[{...f3PlanCreate.candidateRestrictions[0].timeFrames[0],fromTime:'22:00',toTime:'22:00'}]}]};
 assert.ok(a.evaluateControlledWriteGate(f3BadSameTime,{...f2SegTwoWay,restrictions:[]},f3AccessOk).blockers.includes('preservation_field_shape'));
 // verifyAppliedSegmentRestrictions: tolerates WME canonical normalizations (empty rule groups,
 // description '' vs null, repeatYearly false vs null, auto-populated timeZone, reordered arrays)
 // while catching any genuine mismatch.
 const f3ExpectedGreen=a.serializeDraftForSdk(
  {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'ALLOWED',vehicleTypes:['PRIVATE','EV']},
  f2SegTwoWay,
  {startDate:'2026-06-01',endDate:'2026-06-30',weekdays:['MONDAY','WEDNESDAY'],allDay:false,slots:[{fromTime:'08:00',toTime:'12:00'}]},
  {PRIVATE:{requiresPass:true,requiresOccupancy:true,permitIds:['sub-secret-1'],minPassengers:3},
   EV:{requiresPass:false,requiresOccupancy:false,permitIds:[],minPassengers:null}},
  f2Permits,{enabled:false,conditions:[]}
 ).candidateRestrictions;
 const f3WmeNormalizedActual={
  id:50,restrictions:[{
   defaultType:'BLOCKED',description:'',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,
   editable:true,isExpired:false,
   timeFrames:[{
    startDate:'2026-06-01',endDate:'2026-06-30',fromTime:'08:00',toTime:'12:00',
    weekdays:['WEDNESDAY','MONDAY'],repeatYearly:false,dayAlternation:null,timeZone:'Europe/Rome'
   }],
   vehicleRules:{
    BLOCKED:[],
    FREE:[
     {vehicleTypes:['EV'],subscriptions:[],minPassengers:0,licensePlateRule:''},
     {vehicleTypes:['PRIVATE'],subscriptions:['sub-secret-1'],minPassengers:3,licensePlateRule:null}
    ]
   }
  }]
 };
 assert.deepEqual(a.verifyAppliedSegmentRestrictions(f3ExpectedGreen,f3WmeNormalizedActual),{ok:true,mismatches:[]});
 assert.deepEqual(a.verifyAppliedSegmentRestrictions([],{id:50,restrictions:[]}),{ok:true,mismatches:[]});
 const f3MismatchTime=a.verifyAppliedSegmentRestrictions(f3ExpectedGreen,{
  ...f3WmeNormalizedActual,
  restrictions:[{...f3WmeNormalizedActual.restrictions[0],timeFrames:[{...f3WmeNormalizedActual.restrictions[0].timeFrames[0],toTime:'13:00'}]}]
 });
 assert.equal(f3MismatchTime.ok,false);
 assert.ok(f3MismatchTime.mismatches.some(m=>m.includes('toTime')));
 const f3MismatchRules=a.verifyAppliedSegmentRestrictions(f3ExpectedGreen,{
  ...f3WmeNormalizedActual,
  restrictions:[{...f3WmeNormalizedActual.restrictions[0],vehicleRules:{FREE:[{vehicleTypes:['EV'],subscriptions:[],minPassengers:0,licensePlateRule:null}]}}]
 });
 assert.equal(f3MismatchRules.ok,false);
 assert.ok(f3MismatchRules.mismatches.some(m=>m.includes('vehicleRules')));
 // executeControlledSegmentWrite: APPLIED_PENDING (never calls Editing.save).
 let f3SegState={id:901,isAtoB:true,isBtoA:true,isTwoWay:true,roadType:3,restrictions:[]};
 const f3BaseSnap=a.restrictionSnapshot(f3SegState,true);
 let saveCalled=false,undoCalled=0;
 const f3MockSdk={
  Editing:{undo:async()=>{undoCalled++;},save:async()=>{saveCalled=true;}},
  DataModel:{Segments:{
   getById:async()=>f3SegState,
   updateSegment:async({restrictions})=>{f3SegState={...f3SegState,restrictions};}
  }}
 };
 const f3OkRes=await a.executeControlledSegmentWrite(
  f3MockSdk,{},901,f3PlanCreate.candidateRestrictions,f3BaseSnap,
  {plan:f3PlanCreate,access:f3AccessOk}
 );
 assert.equal(f3OkRes.status,'APPLIED_PENDING');
 assert.equal(f3OkRes.verified,true);
 assert.equal(f3OkRes.undone,false);
 assert.equal(saveCalled,false,'WME Save must NEVER be invoked automatically');
 assert.equal(undoCalled,0);
 // executeControlledSegmentWrite: ABORTED when segment changes before write.
 const f3StaleRes=await a.executeControlledSegmentWrite(
  f3MockSdk,{},901,f3PlanCreate.candidateRestrictions,f3BaseSnap,
  {plan:f3PlanCreate,access:f3AccessOk}
 );
 assert.equal(f3StaleRes.status,'ABORTED');
 assert.equal(f3StaleRes.reason,'inspection_changed');
 // executeControlledSegmentWrite: ABORTED when updateSegment is missing.
 const f3NoSdk=await a.executeControlledSegmentWrite(
  {DataModel:{Segments:{getById:async()=>f3SegState}}},{},901,f3PlanCreate.candidateRestrictions,a.restrictionSnapshot(f3SegState,true)
 );
 assert.equal(f3NoSdk.status,'ABORTED');
 assert.equal(f3NoSdk.reason,'write_sdk_unavailable');
 // executeControlledSegmentWrite: ROLLED_BACK via surgical W.model.actionManager check on post-write mismatch.
 function UpdateSegmentsRestrictions(segId){this.subActions=[{object:{getID:()=>segId}}];}
 let f3CorruptSeg={id:902,isAtoB:true,isBtoA:true,isTwoWay:true,roadType:3,restrictions:[]};
 const f3CorruptBase=a.restrictionSnapshot(f3CorruptSeg,true);
 const f3Actions=[{constructor:{name:'OtherAction'}}];
 let f3UndoCount=0;
 const f3CorruptSdk={
  Editing:{undo:async()=>{f3UndoCount++;f3Actions.pop();f3CorruptSeg={...f3CorruptSeg,restrictions:[]};}},
  DataModel:{Segments:{
   getById:async()=>f3CorruptSeg,
   updateSegment:async({restrictions})=>{
    f3Actions.push(new UpdateSegmentsRestrictions(902));
    // Simulate WME writing a corrupted time frame so post-write verification fails.
    f3CorruptSeg={...f3CorruptSeg,restrictions:[{...restrictions[0],direction:'REV'}]};
   }
  }}
 };
 const f3RollbackRes=await a.executeControlledSegmentWrite(
  f3CorruptSdk,{W:{model:{actionManager:{getActions:()=>f3Actions}}}},
  902,f3PlanCreate.candidateRestrictions,f3CorruptBase,{plan:f3PlanCreate,access:f3AccessOk}
 );
 assert.equal(f3RollbackRes.status,'ROLLED_BACK');
 assert.equal(f3RollbackRes.undone,true);
 assert.equal(f3UndoCount,1);
 // Surgical rollback must NOT call undo if actionManager shows a foreign action (protect user's own history!).
 let f3ForeignUndo=0;
 let f3ForeignSeg={id:903,isAtoB:true,isBtoA:true,isTwoWay:true,roadType:3,restrictions:[]};
 const f3ForeignBase=a.restrictionSnapshot(f3ForeignSeg,true);
 const f3ForeignActions=[];
 const f3ForeignSdk={
  Editing:{undo:async()=>{f3ForeignUndo++;}},
  DataModel:{Segments:{
   getById:async()=>f3ForeignSeg,
   updateSegment:async({restrictions})=>{
    f3ForeignActions.push({constructor:{name:'UnrelatedAction'},subActions:[]});
    f3ForeignSeg={...f3ForeignSeg,restrictions:[{...restrictions[0],direction:'REV'}]};
   }
  }}
 };
 const f3ForeignRes=await a.executeControlledSegmentWrite(
  f3ForeignSdk,{W:{model:{actionManager:{getActions:()=>f3ForeignActions}}}},
  903,f3PlanCreate.candidateRestrictions,f3ForeignBase,{plan:f3PlanCreate,access:f3AccessOk}
 );
 assert.equal(f3ForeignRes.status,'MISMATCH_MANUAL_UNDO');
 assert.equal(f3ForeignRes.undone,false);
 assert.equal(f3ForeignUndo,0,'Rollback must never undo an unrelated action');
 // Pure SDK fallback rollback (when W.model.actionManager is unavailable) works when snapshot mutated.
 let f3PureSeg={id:904,isAtoB:true,isBtoA:true,isTwoWay:true,roadType:3,restrictions:[]};
 const f3PureBase=a.restrictionSnapshot(f3PureSeg,true);
 let f3PureUndo=0;
 const f3PureSdk={
  Editing:{undo:async()=>{f3PureUndo++;f3PureSeg={...f3PureSeg,restrictions:[]};}},
  DataModel:{Segments:{
   getById:async()=>f3PureSeg,
   updateSegment:async({restrictions})=>{f3PureSeg={...f3PureSeg,restrictions:[{...restrictions[0],direction:'REV'}]};}
  }}
 };
 const f3PureRes=await a.executeControlledSegmentWrite(
  f3PureSdk,{},904,f3PlanCreate.candidateRestrictions,f3PureBase,{plan:f3PlanCreate,access:f3AccessOk}
 );
 assert.equal(f3PureRes.status,'ROLLED_BACK');
 assert.equal(f3PureRes.undone,true);
 assert.equal(f3PureUndo,1);
 // Alpha 49 (Fase 4A): cleaned-up sidebar check + safe internal preservation of
 // existing motorcycle engine conditions via ActionManager + restriction.with().
 assert.equal(a.labels.inspection_title,undefined,'Removed obsolete label inspection_title must stay absent');
 assert.ok(!rootEl.textContent.includes('Verifica tecnica (lettura SDK)'),
  'Cleaned-up sidebar must not display the obsolete technical inspection box');
 assert.ok(!rootEl.textContent.includes(a.labels.anchor[0]),
  'Cleaned-up sidebar must not display the obsolete native-anchor technical row');
 const makeInternalMotoRow=(direction,engineCaps)=>{
  const rawJson={
   defaultType:'FREE',description:null,direction,laneScope:'WHOLE_SEGMENT',laneType:null,
   timeFrames:[{startDate:'2026-05-01',endDate:'2026-05-31',fromTime:'08:00',toTime:'18:00',
    weekdays:['MONDAY'],timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}],
   driveProfiles:{BLOCKED:[{vehicleTypes:['MOTORCYCLE'],subscriptions:[],minPassengers:0,
    licensePlateRule:null,engineCapacities:engineCaps.map(c=>({...c}))}]}
  };
  return {
   getDriveProfileList(group){
    if(group!=='BLOCKED')return {getDriveProfiles:()=>[]};
    return {getDriveProfiles:()=>[{getEngineCapacities:()=>engineCaps.map(c=>({attributes:{...c}}))}]};
   },
   toJSON(){return JSON.parse(JSON.stringify(rawJson));},
   with(patch){
    const nextCaps=(patch.driveProfiles?.BLOCKED?.[0]?.engineCapacities)||[];
    return makeInternalMotoRow(patch.direction??direction,nextCaps);
   }
  };
 };
 const f4MotoCaps=[
  {vehicleType:'MOTORCYCLE',engineType:'FUEL',operator:'LT',capacityThreshold:150},
  {vehicleType:'MOTORCYCLE',engineType:'ELECTRIC',operator:'LT',capacityThreshold:11}
 ];
 const f4MotoSdkRow=makeLiveSdkRestriction({
  defaultType:'FREE',direction:'FWD',
  timeFrames:[makeLiveSdkFrame({startDate:'2026-05-01',endDate:'2026-05-31',fromTime:'08:00',toTime:'18:00',weekdays:['MONDAY'],timeZone:'Europe/Rome'})],
  vehicleRules:{BLOCKED:[makeLiveSdkRule({vehicleTypes:['MOTORCYCLE']})]}
 });
 let f4RawRestrictions=[makeInternalMotoRow('FWD',f4MotoCaps)];
 let f4SdkSeg={id:950,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[f4MotoSdkRow]};
 const f4Actions=[];
 const f4ActionManager={
  getActions:()=>f4Actions,
  add(action){
   f4Actions.push(action);
   const target=action.subActions.find(s=>s.object.getID()===950);
   if(target)f4RawRestrictions=target.newAttributes.restrictions;
  }
 };
 const f4Page={
  W:{model:{
   actionManager:f4ActionManager,
   segments:{getObjectById:id=>id===950?{attributes:{restrictions:f4RawRestrictions}}:null}
  }}
 };
 const f4Captured=a.captureInternalMotorPreservation(f4Page,f4SdkSeg);
 assert.equal(f4Captured.get(1).status,'MATCH');
 assert.equal(f4Captured.get(1).count,2);
 assert.ok(f4Captured.get(1).rawJson&&f4Captured.get(1).motorStamp);
 const f4NewDraft={direction:'REV',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]};
 const f4NewSched={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'09:00',toTime:'12:00'}]};
 const f4BlockedWithoutOptIn=a.buildStructuredBeforeAfterPlan(
  f4NewDraft,f4SdkSeg,f4NewSched,{},f2Permits,{enabled:false,conditions:[]},
  {access:f3AccessOk,engineChecks:f4Captured}
 );
 assert.equal(f4BlockedWithoutOptIn.status,'BLOCKED');
 assert.ok(f4BlockedWithoutOptIn.blockers.includes('serializer_engine_gap'));
 const f4PlanWithMotors=a.buildStructuredBeforeAfterPlan(
  f4NewDraft,f4SdkSeg,f4NewSched,{},f2Permits,{enabled:false,conditions:[]},
  {access:f3AccessOk,engineChecks:f4Captured,preserveMotorsWithInternal:true}
 );
 assert.equal(f4PlanWithMotors.status,'CANDIDATE_COMPLETE');
 assert.equal(f4PlanWithMotors.usesInternalMotorPreservation,true);
 assert.equal(f4PlanWithMotors.internalMotorSpecs.length,2);
 assert.ok(f4PlanWithMotors.internalMotorSpecs[0]&&f4PlanWithMotors.internalMotorSpecs[1]===null);
 // Gate must pass with ActionManager and block without it.
 assert.equal(a.evaluateControlledWriteGate(f4PlanWithMotors,f4SdkSeg,f3AccessOk,{pageWindow:f4Page}).allowed,true);
 assert.ok(a.evaluateControlledWriteGate(f4PlanWithMotors,f4SdkSeg,f3AccessOk,{pageWindow:{}}).blockers.includes('motor_internal_unavailable'));
 // Execute controlled write with ActionManager interception preserving the 2 motorcycle engine conditions.
 const f4BaseSnap=a.restrictionSnapshot(f4SdkSeg,true);
 const f4OrigAdd=f4ActionManager.add;
 let f4SaveCalled=false;
 const f4Sdk={
  Editing:{undo:async()=>{throw Error('Undo must not run on successful Phase 4A write');},save:async()=>{f4SaveCalled=true;}},
  DataModel:{Segments:{
   getById:async()=>f4SdkSeg,
   updateSegment:async({restrictions})=>{
    // Simulate WME SDK creating stripped internal rows (0 engine capacities) and passing them to ActionManager.add
    const strippedInternal=restrictions.map(r=>makeInternalMotoRow(r.direction,[]));
    const action=new UpdateSegmentsRestrictions(950);
    action.subActions[0].newAttributes={restrictions:strippedInternal};
    f4ActionManager.add(action);
    f4SdkSeg={...f4SdkSeg,restrictions:restrictions.map(r=>({...r,editable:true,isExpired:false}))};
   }
  }}
 };
 const f4WriteRes=await a.executeControlledSegmentWrite(
  f4Sdk,f4Page,950,f4PlanWithMotors.candidateRestrictions,f4BaseSnap,
  {plan:f4PlanWithMotors,access:f3AccessOk,internalMotorSpecs:f4PlanWithMotors.internalMotorSpecs}
 );
 assert.equal(f4WriteRes.status,'APPLIED_PENDING');
 assert.equal(f4WriteRes.verified,true);
 assert.equal(f4WriteRes.preservedInternalMotors,true);
 assert.equal(f4SaveCalled,false,'Phase 4A must never auto-save');
 assert.equal(f4ActionManager.add,f4OrigAdd,'ActionManager.add must always be restored');
 assert.equal(f4RawRestrictions.length,2);
 assert.equal(a.extractNormalizedMotorStamp(f4RawRestrictions[0]),f4Captured.get(1).motorStamp,
  'Retained motorcycle restriction must keep both engine conditions intact after pending apply');
 // Failure case: if internal model drops motor conditions after apply, executeControlledSegmentWrite rolls back via undo.
 let f4UndoCount=0;
 let f4FailSeg={id:951,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[f4MotoSdkRow]};
 const f4FailBase=a.restrictionSnapshot(f4FailSeg,true);
 let f4FailRaw=[makeInternalMotoRow('FWD',f4MotoCaps)];
 const f4FailActions=[];
 const f4FailMgr={
  getActions:()=>f4FailActions,
  add(action){
   f4FailActions.push(action);
   // Simulate WME losing engine conditions even after interception
   f4FailRaw=action.subActions[0].newAttributes.restrictions.map(r=>makeInternalMotoRow('FWD',[]));
  }
 };
 const f4FailPage={W:{model:{actionManager:f4FailMgr,segments:{getObjectById:id=>id===951?{attributes:{restrictions:f4FailRaw}}:null}}}};
 const f4FailSdk={
  Editing:{undo:async()=>{f4UndoCount++;f4FailActions.pop();f4FailSeg={...f4FailSeg,restrictions:[f4MotoSdkRow]};f4FailRaw=[makeInternalMotoRow('FWD',f4MotoCaps)];}},
  DataModel:{Segments:{
   getById:async()=>f4FailSeg,
   updateSegment:async({restrictions})=>{
    const action=new UpdateSegmentsRestrictions(951);
    action.subActions[0].newAttributes={restrictions:restrictions.map(r=>makeInternalMotoRow(r.direction,[]))};
    f4FailMgr.add(action);
    f4FailSeg={...f4FailSeg,restrictions:restrictions.map(r=>({...r,editable:true,isExpired:false}))};
   }
  }}
 };
 const f4FailRes=await a.executeControlledSegmentWrite(
  f4FailSdk,f4FailPage,951,f4PlanWithMotors.candidateRestrictions,f4FailBase,
  {plan:f4PlanWithMotors,access:f3AccessOk,internalMotorSpecs:f4PlanWithMotors.internalMotorSpecs}
 );
 assert.equal(f4FailRes.status,'ROLLED_BACK');
 assert.equal(f4FailRes.undone,true);
 assert.equal(f4UndoCount,1);
 assert.ok(f4FailRes.mismatches.includes('motor_preservation_mismatch'));

 // Alpha 50: Guided Edit directly on existing editable motorcycle restrictions
 // with engine conditions + cleaned-up UI (amber alert, restriction cards, Step 7).
 const makeInternalMotoRowV2=(direction,laneScope,timeFrames,engineCaps)=>{
  const rawJson={
   defaultType:'FREE',description:null,direction,laneScope,laneType:null,
   timeFrames:JSON.parse(JSON.stringify(timeFrames)),
   driveProfiles:{BLOCKED:[{vehicleTypes:['MOTORCYCLE'],subscriptions:[],minPassengers:0,
    licensePlateRule:null,engineCapacities:engineCaps.map(c=>({...c}))}]}
  };
  return {
   getDriveProfileList(group){
    if(group!=='BLOCKED')return {getDriveProfiles:()=>[]};
    return {getDriveProfiles:()=>[{getEngineCapacities:()=>engineCaps.map(c=>({attributes:{...c}}))}]};
   },
   toJSON(){return JSON.parse(JSON.stringify(rawJson));},
   with(patch){
    const nextCaps=(patch.driveProfiles?.BLOCKED?.[0]?.engineCapacities)||[];
    return makeInternalMotoRowV2(
     patch.direction??direction,
     patch.laneScope??laneScope,
     patch.timeFrames??timeFrames,
     nextCaps
    );
   }
  };
 };
 const a50Caps=[{vehicleType:'MOTORCYCLE',engineType:'FUEL',operator:'LT',capacityThreshold:125}];
 const a50BaseFrames=[makeLiveSdkFrame({
  startDate:null,endDate:null,fromTime:'14:00',toTime:'19:00',
  weekdays:[...a.WEEKDAYS],timeZone:'Europe/Rome'
 })];
 const a50SdkRow=makeLiveSdkRestriction({
  defaultType:'FREE',direction:'FWD',laneScope:'WHOLE_SEGMENT',
  timeFrames:a50BaseFrames,
  vehicleRules:{BLOCKED:[makeLiveSdkRule({vehicleTypes:['MOTORCYCLE']})]}
 });
 let a50Raw=[makeInternalMotoRowV2('FWD','WHOLE_SEGMENT',a50BaseFrames,a50Caps)];
 let a50Seg={id:960,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[a50SdkRow]};
 const a50Actions=[];
 const a50Mgr={
  getActions:()=>a50Actions,
  add(action){
   a50Actions.push(action);
   const target=action.subActions.find(s=>s.object.getID()===960);
   if(target)a50Raw=target.newAttributes.restrictions;
  }
 };
 const a50Page={W:{model:{actionManager:a50Mgr,segments:{getObjectById:id=>id===960?{attributes:{restrictions:a50Raw}}:null}}}};
 const a50Captured=a.captureInternalMotorPreservation(a50Page,a50Seg);
 const a50Check1=a50Captured.get(1);
 assert.equal(a50Check1.status,'MATCH');
 assert.equal(a50Check1.count,1);
 // Preload without opt-in still fails closed; with preserveMotorsWithInternal:true unlocks Guided Edit!
 assert.equal(
  a.preloadExistingRestrictionToWizard(a50SdkRow,a50Seg,f2Permits,{engineCheck:a50Check1}).editableInWizard,
  false
 );
 const a50Pre=a.preloadExistingRestrictionToWizard(
  a50SdkRow,a50Seg,f2Permits,{engineCheck:a50Check1,preserveMotorsWithInternal:true}
 );
 assert.equal(a50Pre.editableInWizard,true);
 assert.deepEqual(a50Pre.preloaded.draft,{
  direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['MOTORCYCLE'],description:''
 });
 assert.equal(a50Pre.preloaded.preservedMotorSpec.count,1);
 assert.equal(a50Pre.preloaded.preservedMotorSpec.motorStamp,a50Check1.motorStamp);
 assert.deepEqual(a50Pre.preloaded.preservedVehicleTypes,['MOTORCYCLE']);
 // buildExistingActionPlan REPLACE editing direction + laneScope + hours preserves replacementMotorSpec.
 const a50EditDraft={
  draft:{direction:'REV',scope:'right',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['MOTORCYCLE']},
  schedule:{startDate:'',endDate:'',weekdays:[...a.WEEKDAYS],allDay:false,slots:[{fromTime:'08:00',toTime:'20:00'}]},
  vehicleRules:{},permits:f2Permits,motorDraft:{enabled:false,conditions:[]}
 };
 const a50EditPlan=a.buildExistingActionPlan('REPLACE',1,a50Seg,a50EditDraft,{
  mode:'EDIT',access:f3AccessOk,preserveMotorsWithInternal:true,
  replacementMotorSpec:a50Pre.preloaded.preservedMotorSpec
 });
 assert.equal(a50EditPlan.status,'CANDIDATE_COMPLETE');
 assert.equal(a50EditPlan.usesInternalMotorPreservation,true);
 assert.equal(a50EditPlan.internalMotorSpecs.length,1);
 assert.equal(a50EditPlan.internalMotorSpecs[0].motorStamp,a50Check1.motorStamp);
 assert.equal(a50EditPlan.candidateRestrictions[0].direction,'REV');
 assert.equal(a50EditPlan.candidateRestrictions[0].laneScope,'RIGHT_LANE');
 assert.equal(a50EditPlan.candidateRestrictions[0].timeFrames[0].fromTime,'08:00');
 // Defensive check: if user removed MOTORCYCLE from draft, replacementMotorSpec is ignored.
 const a50ChangedVehPlan=a.buildExistingActionPlan('REPLACE',1,a50Seg,{
  ...a50EditDraft,
  draft:{...a50EditDraft.draft,vehicleTypes:['TAXI']}
 },{
  mode:'EDIT',access:f3AccessOk,preserveMotorsWithInternal:true,
  replacementMotorSpec:a50Pre.preloaded.preservedMotorSpec
 });
 assert.equal(a50ChangedVehPlan.status,'CANDIDATE_COMPLETE');
 assert.equal(a50ChangedVehPlan.usesInternalMotorPreservation,false);
 assert.deepEqual(a50ChangedVehPlan.internalMotorSpecs,[null]);
 // Execute controlled write for Guided Edit changing direction, laneScope & hours while preserving 125cc rule!
 const a50BaseSnap=a.restrictionSnapshot(a50Seg,true);
 const a50OrigAdd=a50Mgr.add;
 const a50Sdk={
  Editing:{undo:async()=>{throw Error('Undo must not run on successful Alpha 50 Guided Edit');}},
  DataModel:{Segments:{
   getById:async()=>a50Seg,
   updateSegment:async({restrictions})=>{
    const stripped=restrictions.map(r=>makeInternalMotoRowV2(r.direction,r.laneScope,r.timeFrames,[]));
    const action=new UpdateSegmentsRestrictions(960);
    action.subActions[0].newAttributes={restrictions:stripped};
    a50Mgr.add(action);
    a50Seg={...a50Seg,restrictions:restrictions.map(r=>({...r,editable:true,isExpired:false}))};
   }
  }}
 };
 const a50WriteRes=await a.executeControlledSegmentWrite(
  a50Sdk,a50Page,960,a50EditPlan.candidateRestrictions,a50BaseSnap,
  {plan:a50EditPlan,access:f3AccessOk,internalMotorSpecs:a50EditPlan.internalMotorSpecs}
 );
 assert.equal(a50WriteRes.status,'APPLIED_PENDING');
 assert.equal(a50WriteRes.verified,true);
 assert.equal(a50WriteRes.preservedInternalMotors,true);
 assert.equal(a50Mgr.add,a50OrigAdd);
 assert.equal(a50Raw[0].toJSON().direction,'REV');
 assert.equal(a50Raw[0].toJSON().laneScope,'RIGHT_LANE');
 assert.equal(a50Raw[0].toJSON().timeFrames[0].fromTime,'08:00');
 assert.equal(a.extractNormalizedMotorStamp(a50Raw[0]),a50Check1.motorStamp,
  'Guided Edit on motorcycle restriction must preserve real engine condition alongside updated direction/lane/hours');
 // Fake-DOM end-to-end test reproducing the user screenshot: segment with 1 editable
 // motorcycle restriction + 1 engine condition in W.model.
 let vmMotoRaw=[makeInternalMotoRowV2('FWD','WHOLE_SEGMENT',a50BaseFrames,a50Caps)];
 const vmMotoActions=[];
 const vmMotoMgr={
  getActions:()=>vmMotoActions,
  add(action){
   vmMotoActions.push(action);
   const target=action.subActions.find(s=>String(s.object.getID())==='106');
   if(target)vmMotoRaw=target.newAttributes.restrictions;
  }
 };
 fakeWin.W={model:{
  actionManager:vmMotoMgr,
  segments:{getObjectById:id=>String(id)==='106'?{attributes:{restrictions:vmMotoRaw}}:null}
 }};
 vmUpdates.length=0;
 fakeSdk.DataModel.Segments.updateSegment=async({segmentId,restrictions})=>{
  vmUpdates.push({segmentId,restrictions});
  const stripped=restrictions.map(r=>makeInternalMotoRowV2(r.direction,r.laneScope,r.timeFrames,[]));
  const action=new UpdateSegmentsRestrictions(segmentId);
  action.subActions[0].newAttributes={restrictions:stripped};
  vmMotoMgr.add(action);
  activeSeg={...activeSeg,restrictions:restrictions.map(r=>({...r,editable:true,isExpired:false}))};
 };
 activeSeg={id:106,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[a50SdkRow]};
 nativeAnchor.textContent='Modifica restrizioni';
 await refreshCb();
 // Verify cleaned-up sidebar UI on motorcycle restriction segment.
 const alertBox=rootEl.querySelectorAll('div').find(d=>d.attrs?.role==='alert');
 assert.ok(alertBox,'Amber existing-restriction alert must still warn the editor');
 assert.equal(
  alertBox.querySelectorAll('button').filter(b=>b.textContent===a.labels.edit_or_delete_native[0]).length,
  0,
  'Amber alert must NOT duplicate the native WME panel button when restrictions are readable'
 );
 assert.ok(!rootEl.textContent.includes(a.labels.native_conditions_title[0]),
  'Cleaned-up restriction card must not render obsolete native diagnostic accordion');
 assert.equal(a.labels.native_engine_check,undefined,'Removed obsolete label native_engine_check must stay absent');
 assert.equal(a.labels.edit_native_hint,undefined,'Removed obsolete label edit_native_hint must stay absent');
 assert.ok(rootEl.querySelectorAll('p').some(p=>p.dataset?.guidedMotorSummary==='true'),
  'Motorcycle restriction card must show concise auto-preserved engine summary');
 const motoEditBtn=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]);
 assert.ok(motoEditBtn,'Guided edit button must appear directly on editable motorcycle restriction with engine conditions');
 motoEditBtn.click();
 await new Promise(r=>setTimeout(r,20));
 const motoDialog=fakeDoc.getElementById('rm-guided-alpha-dialog');
 assert.ok(motoDialog&&motoDialog.open,'Clicking Guided Edit on motorcycle restriction must open EDIT dialog');
 // Jump to Step 5 (Conditions) and verify blue preserved-motor notice replaces motor_ban_all.
 const jumpCond=motoDialog.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='5');
 assert.ok(jumpCond,'Quick-nav must include Conditions step for motorcycle restriction');
 jumpCond.click();
 await new Promise(r=>setTimeout(r,20));
 assert.ok(motoDialog.querySelectorAll('p').some(p=>p.dataset?.guidedMotorEditPreserve==='true'),
  'Step 5 must explain that existing motorcycle engine conditions will be preserved automatically');
 assert.ok(!motoDialog.textContent.includes(a.labels.motor_ban_all[0]),
  'Step 5 must not falsely tell editor that all motorcycles will be banned when preserving engine conditions');
 // Jump to Step 7 (Dates & times) and verify compact green conflict status without 4-line red disclaimer.
 const jumpSchedMoto=motoDialog.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='7');
 jumpSchedMoto.click();
 await new Promise(r=>setTimeout(r,20));
 assert.ok(motoDialog.textContent.includes(a.labels.conflict_absent[0]),
  'Step 7 must display compact green no-conflict confirmation');
 assert.ok(!motoDialog.textContent.includes(a.labels.conflict_uncertain[0]),
  'Step 7 must not display the verbose red read-only disclaimer when there are no conflicts');
 // Jump to Step 0, switch direction FWD -> REV, jump to Step 6, confirm and apply pending edit!
 motoDialog.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='0').click();
 await new Promise(r=>setTimeout(r,20));
 const motoRevRadio=motoDialog.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='REV');
 motoRevRadio.checked=true;
 for(const fn of (motoRevRadio.listeners.change||[]))fn({});
 motoDialog.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
 await new Promise(r=>setTimeout(r,30));
 assert.ok(motoDialog.querySelectorAll('p').some(p=>p.dataset?.guidedMotorEditPreserve==='true'),
  'Step 6 summary must confirm existing motorcycle engine conditions are preserved');
 assert.ok(motoDialog.querySelectorAll('p').some(p=>p.dataset?.guidedMotorPreserveNotice==='true'),
  'Controlled apply box must display internal motor preservation notice');
 const motoConfirm=motoDialog.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
 const motoApplyBtn=motoDialog.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
 motoConfirm.checked=true;
 for(const fn of (motoConfirm.listeners.change||[]))fn({});
 motoApplyBtn.click();
 await new Promise(r=>setTimeout(r,30));
 assert.equal(vmUpdates.length,1);
 assert.equal(vmUpdates[0].segmentId,106);
 assert.equal(vmUpdates[0].restrictions[0].direction,'REV');
 assert.ok(motoDialog.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'),
  'Guided Edit on motorcycle restriction must verify and report APPLIED_PENDING');
 assert.equal(a.extractNormalizedMotorStamp(vmMotoRaw[0]),a50Check1.motorStamp,
  'Live-simulated Guided Edit must keep the 125cc motorcycle engine condition intact in W.model');
 assert.equal(warnings.length,0,'No warnings allowed during Alpha 50 motorcycle guided edit flow');

 // Alpha 51 (Fase 4A-bis): creating & editing motorcycle engine rules from scratch
 // using live-verified WME internal enums (GAS/ELECTRIC, ANY/LESS_THAN/LESS_THAN_OR_EQUAL,
 // numeric vehicleTypes [1024]), plus clean non-redundant gate blockers.
 const a51Spec1=a.serializeMotorDraftForInternal({
  enabled:true,
  conditions:[
   {engineType:'FUEL',operator:'LT',capacityThreshold:125},
   {engineType:'ELECTRIC',operator:'LTE',capacityThreshold:11}
  ]
 },true);
 assert.deepEqual(a51Spec1.engineCapacities,[
  {engineType:'GAS',operator:'LESS_THAN',vehicleType:'MOTORCYCLE',capacityThreshold:125},
  {engineType:'ELECTRIC',operator:'LESS_THAN_OR_EQUAL',vehicleType:'MOTORCYCLE',capacityThreshold:11}
 ]);
 const a51SpecAny=a.serializeMotorDraftForInternal({
  enabled:true,
  conditions:[
   {engineType:'FUEL',operator:'ALL',capacityThreshold:null},
   {engineType:'ELECTRIC',operator:'ALL',capacityThreshold:null}
  ]
 },true);
 assert.deepEqual(a51SpecAny.engineCapacities,[
  {engineType:'GAS',operator:'ANY',vehicleType:'MOTORCYCLE'},
  {engineType:'ELECTRIC',operator:'ANY',vehicleType:'MOTORCYCLE'}
 ]);
 assert.equal('capacityThreshold' in a51SpecAny.engineCapacities[0],false,
  'ANY operator must omit capacityThreshold just like native WME');
 const a51SpecCustom=a.serializeMotorDraftForInternal({
  enabled:true,
  conditions:[
   {engineType:'FUEL',operator:'LTE',capacityThreshold:120},
   {engineType:'ELECTRIC',operator:'LTE',capacityThreshold:6}
  ]
 },true);
 assert.deepEqual(a51SpecCustom.engineCapacities,[
  {engineType:'GAS',operator:'LESS_THAN_OR_EQUAL',vehicleType:'MOTORCYCLE',capacityThreshold:120},
  {engineType:'ELECTRIC',operator:'LESS_THAN_OR_EQUAL',vehicleType:'MOTORCYCLE',capacityThreshold:6}
 ]);
 // Decode live-verified internal JSONs back into Step 5 motorDraft (and reject unknown enums safely).
 assert.deepEqual(
  a.decodeInternalEngineCapacitiesToMotorDraft({driveProfiles:{BLOCKED:[{vehicleTypes:[1024],engineCapacities:a51Spec1.engineCapacities}]}}),
  {decodable:true,motorDraft:{enabled:true,conditions:[
   {engineType:'FUEL',operator:'LT',capacityThreshold:125},
   {engineType:'ELECTRIC',operator:'LTE',capacityThreshold:11}
  ]}}
 );
 assert.deepEqual(
  a.decodeInternalEngineCapacitiesToMotorDraft({driveProfiles:{BLOCKED:[{vehicleTypes:[1024],engineCapacities:a51SpecAny.engineCapacities}]}}),
  {decodable:true,motorDraft:{enabled:true,conditions:[
   {engineType:'FUEL',operator:'ALL',capacityThreshold:null},
   {engineType:'ELECTRIC',operator:'ALL',capacityThreshold:null}
  ]}}
 );
 assert.equal(
  a.decodeInternalEngineCapacitiesToMotorDraft({driveProfiles:{BLOCKED:[{vehicleTypes:[1024],engineCapacities:[{engineType:'HYDROGEN',operator:'ANY',vehicleType:'MOTORCYCLE'}]}]}}).decodable,
  false
 );
 // Gate blocker clarity fix: blocked plan with specific reason must NOT add redundant preservation_unknown.
 const a51BlockedPurePlan=a.buildStructuredBeforeAfterPlan(
  {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['MOTORCYCLE']},
  {...f2SegTwoWay,restrictions:[]},
  {startDate:'',endDate:'',weekdays:[...a.WEEKDAYS],allDay:true,slots:[]},
  {},f2Permits,{enabled:true,conditions:[{engineType:'FUEL',operator:'LT',capacityThreshold:125}]},
  {access:f3AccessOk}
 );
 assert.equal(a51BlockedPurePlan.status,'BLOCKED');
 const a51BlockedGate=a.evaluateControlledWriteGate(a51BlockedPurePlan,{...f2SegTwoWay,restrictions:[]},f3AccessOk);
 assert.deepEqual(a51BlockedGate.blockers,['serializer_engine_gap'],
  'Blocked gate must report only the real blocker without redundant preservation_unknown');
 // Simulate realistic WME internal SegmentRestriction with numeric vehicleTypes ([1] PRIVATE, [1024] MOTORCYCLE).
 const sdkTypeToWmeBit={PRIVATE:1,EV:16,MOTORCYCLE:1024,TAXI:2};
 const makeRealWmeInternalRow=(direction,laneScope,timeFrames,profiles)=>{
  const rawJson={
   defaultType:'FREE',description:null,direction,laneScope,laneType:null,
   timeFrames:JSON.parse(JSON.stringify(timeFrames)),
   driveProfiles:{BLOCKED:profiles.map(p=>({
    vehicleTypes:[...p.vehicleTypes],subscriptions:[],numPassengers:0,licensePlateNumber:'',
    ...(Array.isArray(p.engineCapacities)&&p.engineCapacities.length?{engineCapacities:JSON.parse(JSON.stringify(p.engineCapacities))}:{})
   }))}
  };
  return {
   getDriveProfileList(group){
    if(group!=='BLOCKED')return {getDriveProfiles:()=>[]};
    return {getDriveProfiles:()=>rawJson.driveProfiles.BLOCKED.map(p=>({
     // Mirror Backbone attribute shape where ANY may carry capacityThreshold: null while toJSON() omits it.
     getEngineCapacities:()=>(p.engineCapacities||[]).map(c=>({attributes:{capacityThreshold:null,...c}}))
    }))};
   },
   toJSON(){return JSON.parse(JSON.stringify(rawJson));},
   with(patch){
    const nextProfiles=(patch.driveProfiles?.BLOCKED||[]).map(p=>({
     vehicleTypes:[...(p.vehicleTypes||[])],
     engineCapacities:p.engineCapacities?JSON.parse(JSON.stringify(p.engineCapacities)):[]
    }));
    return makeRealWmeInternalRow(
     patch.direction??direction,
     patch.laneScope??laneScope,
     patch.timeFrames??timeFrames,
     nextProfiles
    );
   }
  };
 };
 // Verify readEnginePreservation matches ANY when direct attributes have capacityThreshold:null and toJSON() omits it!
 const a51AnyRow=makeRealWmeInternalRow('FWD','WHOLE_SEGMENT',a50BaseFrames,[{vehicleTypes:[1024],engineCapacities:a51SpecAny.engineCapacities}]);
 const a51AnyPage={W:{model:{segments:{getObjectById:id=>id===969?{attributes:{restrictions:[a51AnyRow]}}:null}}}};
 const a51AnyReview=a.inspectInternalEnginePreservation(a51AnyPage,{id:969,restrictions:[a50SdkRow]});
 assert.equal(a51AnyReview.rows[0].status,'MATCH','ANY engine rules must match even when toJSON omits capacityThreshold');
 assert.equal(a51AnyReview.rows[0].count,2);
 // End-to-end async write creating a NEW mixed restriction (PRIVATE + MOTORCYCLE with GAS <= 120 & ELECTRIC <= 6).
 let a51Raw=[];
 let a51Seg={id:970,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
 const a51Actions=[];
 const a51Mgr={
  getActions:()=>a51Actions,
  add(action){
   a51Actions.push(action);
   const target=action.subActions.find(s=>s.object.getID()===970);
   if(target)a51Raw=target.newAttributes.restrictions;
  }
 };
 const a51Page={W:{model:{actionManager:a51Mgr,segments:{getObjectById:id=>id===970?{attributes:{restrictions:a51Raw}}:null}}}};
 const a51CreatePlan=a.buildStructuredBeforeAfterPlan(
  {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['PRIVATE','MOTORCYCLE']},
  a51Seg,
  {startDate:'',endDate:'',weekdays:[...a.WEEKDAYS],allDay:true,slots:[]},
  {},f2Permits,{enabled:true,conditions:[
   {engineType:'FUEL',operator:'LTE',capacityThreshold:120},
   {engineType:'ELECTRIC',operator:'LTE',capacityThreshold:6}
  ]},
  {access:f3AccessOk,preserveMotorsWithInternal:true,allowInternalMotorCreation:true}
 );
 assert.equal(a51CreatePlan.status,'CANDIDATE_COMPLETE');
 assert.equal(a51CreatePlan.usesInternalMotorPreservation,true);
 assert.equal(a51CreatePlan.candidateRestrictions[0].vehicleRules.BLOCKED.length,2,
  'Mixed PRIVATE + MOTORCYCLE with engine filter splits into separate BLOCKED profiles so engineCapacities targets MOTORCYCLE only');
 const a51BaseSnap=a.restrictionSnapshot(a51Seg,true);
 const a51Sdk={
  Editing:{undo:async()=>{throw Error('Undo must not run on successful Alpha 51 create');}},
  DataModel:{Segments:{
   getById:async()=>a51Seg,
   updateSegment:async({restrictions})=>{
    const stripped=restrictions.map(r=>makeRealWmeInternalRow(
     r.direction,r.laneScope,r.timeFrames,
     (r.vehicleRules?.BLOCKED||[]).map(rule=>({
      vehicleTypes:rule.vehicleTypes.map(t=>sdkTypeToWmeBit[t]||t),engineCapacities:[]
     }))
    ));
    const action=new UpdateSegmentsRestrictions(970);
    action.subActions[0].newAttributes={restrictions:stripped};
    a51Mgr.add(action);
    a51Seg={...a51Seg,restrictions:restrictions.map(r=>({...r,editable:true,isExpired:false}))};
   }
  }}
 };
 const a51WriteRes=await a.executeControlledSegmentWrite(
  a51Sdk,a51Page,970,a51CreatePlan.candidateRestrictions,a51BaseSnap,
  {plan:a51CreatePlan,access:f3AccessOk,internalMotorSpecs:a51CreatePlan.internalMotorSpecs}
 );
 assert.equal(a51WriteRes.status,'APPLIED_PENDING');
 assert.equal(a51WriteRes.verified,true);
 assert.equal(a51WriteRes.preservedInternalMotors,true);
 assert.equal(a51Raw.length,1);
 const a51JsonProfiles=a51Raw[0].toJSON().driveProfiles.BLOCKED;
 assert.equal(a51JsonProfiles[0].engineCapacities,undefined,'PRIVATE profile must NOT receive motorcycle engineCapacities');
 assert.deepEqual(a51JsonProfiles[1].engineCapacities,a51SpecCustom.engineCapacities,
  'MOTORCYCLE [1024] profile must receive exact live-verified GAS <= 120 & ELECTRIC <= 6 engineCapacities');
 assert.equal(a.extractNormalizedMotorStamp(a51Raw[0]),a51SpecCustom.motorStamp);
 // Fake-DOM end-to-end test: CREATE from scratch + GUIDED EDIT modifying threshold directly (125 -> 150) on real WME enums!
 let vmRealRaw=[];
 const vmRealActions=[];
 const vmRealMgr={
  getActions:()=>vmRealActions,
  add(action){
   vmRealActions.push(action);
   const target=action.subActions.find(s=>String(s.object.getID())===String(activeSeg.id));
   if(target)vmRealRaw=target.newAttributes.restrictions;
  }
 };
 fakeWin.W={model:{
  actionManager:vmRealMgr,
  segments:{getObjectById:id=>String(id)===String(activeSeg.id)?{attributes:{restrictions:vmRealRaw}}:null}
 }};
 vmUpdates.length=0;
 fakeSdk.DataModel.Segments.updateSegment=async({segmentId,restrictions})=>{
  vmUpdates.push({segmentId,restrictions});
  const stripped=restrictions.map(r=>makeRealWmeInternalRow(
   r.direction,r.laneScope,r.timeFrames,
   (r.vehicleRules?.BLOCKED||[]).map(rule=>({
    vehicleTypes:rule.vehicleTypes.map(t=>sdkTypeToWmeBit[t]||t),engineCapacities:[]
   }))
  ));
  const action=new UpdateSegmentsRestrictions(segmentId);
  action.subActions[0].newAttributes={restrictions:stripped};
  vmRealMgr.add(action);
  activeSeg={...activeSeg,restrictions:restrictions.map(r=>({...r,editable:true,isExpired:false}))};
 };
 // Flow 1: Create new motorcycle restriction with GAS < 125 from scratch on empty segment 107.
 activeSeg={id:107,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
 nativeAnchor.textContent='Aggiungi restrizioni';
 await refreshCb();
 rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
 await new Promise(r=>setTimeout(r,20));
 const cDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
 const clickNext=async()=>{cDlg.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true').click();await new Promise(r=>setTimeout(r,20));};
 // Step 0 (Direction + Whole segment + Regular lane preselected) -> Step 3 -> Step 4
 await clickNext();await clickNext();
 const motoChk=cDlg.querySelectorAll('input').find(i=>i.type==='checkbox'&&i.value==='MOTORCYCLE');
 motoChk.checked=true;for(const fn of (motoChk.listeners.change||[]))fn({});
 // Step 4 -> Step 5 (Motorcycle engine conditions)
 await clickNext();
 const enableMotor=cDlg.querySelectorAll('input').find(i=>i.type==='checkbox');
 enableMotor.checked=true;for(const fn of (enableMotor.listeners.change||[]))fn({});
 const fuelChk=cDlg.querySelectorAll('input').filter(i=>i.type==='checkbox')[1];
 fuelChk.checked=true;for(const fn of (fuelChk.listeners.change||[]))fn({});
 const fuelSel=cDlg.querySelectorAll('select')[0];
 fuelSel.value='LT';for(const fn of (fuelSel.listeners.change||[]))fn({});
 const fuelNum=cDlg.querySelectorAll('input').find(i=>i.type==='number');
 fuelNum.value='125';for(const fn of (fuelNum.listeners.input||[]))fn({});
 // Step 5 -> Step 7 -> Step 6
 await clickNext();await clickNext();
 const cConfirm=cDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
 const cApply=cDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
 assert.ok(cConfirm&&cApply,'Creating a new motorcycle engine restriction must reach the green controlled apply box');
 cConfirm.checked=true;for(const fn of (cConfirm.listeners.change||[]))fn({});
 cApply.click();await new Promise(r=>setTimeout(r,30));
 assert.ok(cDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'),
  'New motorcycle engine restriction must apply and verify cleanly');
 assert.deepEqual(vmRealRaw[0].toJSON().driveProfiles.BLOCKED[0].engineCapacities,[
  {engineType:'GAS',operator:'LESS_THAN',vehicleType:'MOTORCYCLE',capacityThreshold:125}
 ]);
 // Flow 2: Now click Guided Edit on that newly created real WME restriction and directly edit 125 -> <= 150!
 await refreshCb();
 rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]).click();
 await new Promise(r=>setTimeout(r,20));
 const eDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
 eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='5').click();
 await new Promise(r=>setTimeout(r,20));
 const eCheckboxes=eDlg.querySelectorAll('input').filter(i=>i.type==='checkbox');
 assert.equal(eCheckboxes[0].checked,true,'Guided Edit must pre-enable motorcycle engine checkbox for live-verified GAS rules');
 assert.equal(eCheckboxes[1].checked,true,'Guided Edit must pre-check Fuel for GAS rules');
 const eSel=eDlg.querySelectorAll('select')[0];
 assert.equal(eSel.children.find(o=>o.selected)?.value,'LT','Guided Edit must pre-select LT for LESS_THAN');
 const eNum=eDlg.querySelectorAll('input').find(i=>i.type==='number');
 assert.equal(eNum.value,'125','Guided Edit must pre-fill 125 threshold');
 // Change comparator to LTE and threshold to 150, then jump to Summary & apply!
 eSel.value='LTE';for(const fn of (eSel.listeners.change||[]))fn({});
 const eNum2=eDlg.querySelectorAll('input').find(i=>i.type==='number');
 eNum2.value='150';for(const fn of (eNum2.listeners.input||[]))fn({});
 eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
 await new Promise(r=>setTimeout(r,30));
 const eConfirm=eDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
 const eApply=eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
 eConfirm.checked=true;for(const fn of (eConfirm.listeners.change||[]))fn({});
 eApply.click();await new Promise(r=>setTimeout(r,30));
 assert.ok(eDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
 assert.deepEqual(vmRealRaw[0].toJSON().driveProfiles.BLOCKED[0].engineCapacities,[
  {engineType:'GAS',operator:'LESS_THAN_OR_EQUAL',vehicleType:'MOTORCYCLE',capacityThreshold:150}
 ]);
 assert.equal(warnings.length,0,'No warnings allowed during Alpha 51 create/edit motorcycle engine flows');

 // Alpha 52 (Fase 4B): live-verified special lane types (HOV=1, HOT=2, EXPRESS=3, BUS=4, FAST=5)
 // across creation, round-trip retention, Guided Edit preload & quick-nav, rollback on mismatch,
 // and combined special lane + motorcycle engine condition preservation.
 assert.deepEqual(a.LANE_TYPE_TO_SDK,{
  lane_none:null,express:'EXPRESS',fast:'FAST',
  hov:'HOV',public_transport:'BUS',carpool_toll_free:'HOT'
 });
 assert.deepEqual(a.LANE_TYPE_FROM_SDK,{
  EXPRESS:'express',FAST:'fast',HOV:'hov',
  BUS:'public_transport',HOT:'carpool_toll_free'
 });
 for(const [uiLane,sdkLane] of [
  ['hov','HOV'],['carpool_toll_free','HOT'],['express','EXPRESS'],
  ['public_transport','BUS'],['fast','FAST'],['lane_none',null]
 ]){
  for(const scope of ['segment','left','center','right']){
   const ser=a.serializeDraftForSdk(
    {direction:'FWD',scope,lane:uiLane,restrictionType:'BLOCKED',vehicleTypes:[]},
    f2SegTwoWay,{startDate:'',endDate:'',weekdays:[...a.WEEKDAYS],allDay:true,slots:[]},
    {},f2Permits,{enabled:false,conditions:[]}
   );
   assert.equal(ser.status,'CANDIDATE_READY',`Draft must serialize cleanly for ${scope}+${uiLane}`);
   assert.equal(ser.candidateRestrictions[0].laneType,sdkLane);
   assert.equal(ser.summary.laneType,sdkLane);
  }
  const existingRow=makeLiveSdkRestriction({direction:'FWD',laneScope:'RIGHT_LANE',laneType:sdkLane});
  const rt=a.serializeExistingRestrictionForSdk(existingRow);
  assert.equal(rt.status,'CANDIDATE_READY');
  assert.equal(rt.candidateData.laneType,sdkLane);
  const pre=a.preloadExistingRestrictionToWizard(existingRow,f2SegTwoWay,f2Permits);
  assert.equal(pre.editableInWizard,true);
  assert.equal(pre.preloaded.draft.lane,uiLane);
 }
 // Conflict check must NOT treat different laneType labels on the same physical lane as SEPARATE.
 const a52Conflict=a.previewRestrictionConflicts(
  {direction:'FWD',scope:'right',lane:'hov',restrictionType:'BLOCKED',vehicleTypes:[]},
  {...f2SegTwoWay,restrictions:[makeLiveSdkRestriction({direction:'FWD',laneScope:'RIGHT_LANE',laneType:'BUS'})]},
  {startDate:'',endDate:'',weekdays:[...a.WEEKDAYS],allDay:true,slots:[]}
 );
 assert.notEqual(a52Conflict.status,'SEPARATE','Different laneType on the same physical lane must still flag overlap/conflict');
 assert.equal(a.evaluateConflictGate(a52Conflict).blocked,true);
 // Async write test: public SDK write of laneType:'BUS' + rollback if WME drops laneType to null.
 let a52Seg={id:980,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
 const a52PlanBus=a.buildStructuredBeforeAfterPlan(
  {direction:'FWD',scope:'right',lane:'public_transport',restrictionType:'ALLOWED',vehicleTypes:['TAXI']},
  a52Seg,{startDate:'',endDate:'',weekdays:[...a.WEEKDAYS],allDay:true,slots:[]},
  {TAXI:{requiresPass:false,requiresOccupancy:false,permitIds:[],minPassengers:null}},
  f2Permits,{enabled:false,conditions:[]},{access:f3AccessOk}
 );
 assert.equal(a52PlanBus.status,'CANDIDATE_COMPLETE');
 assert.equal(a52PlanBus.candidateRestrictions[0].laneScope,'RIGHT_LANE');
 assert.equal(a52PlanBus.candidateRestrictions[0].laneType,'BUS');
 let a52SentPayload=null;
 const a52SdkOk={
  Editing:{undo:async()=>{throw Error('Undo must not run on successful Phase 4B write');}},
  DataModel:{Segments:{
   getById:async()=>a52Seg,
   updateSegment:async({restrictions})=>{
    a52SentPayload=JSON.parse(JSON.stringify(restrictions));
    a52Seg={...a52Seg,restrictions:restrictions.map(r=>({...r,editable:true,isExpired:false}))};
   }
  }}
 };
 const a52WriteOk=await a.executeControlledSegmentWrite(
  a52SdkOk,{},980,a52PlanBus.candidateRestrictions,a.restrictionSnapshot(a52Seg,true),
  {plan:a52PlanBus,access:f3AccessOk}
 );
 assert.equal(a52WriteOk.status,'APPLIED_PENDING');
 assert.equal(a52SentPayload[0].laneType,'BUS','cleanPayload must send verified SDK laneType to updateSegment');
 // Rollback check: if WME strips laneType back to null, executeControlledSegmentWrite rolls back via undo.
 let a52BadSeg={id:981,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
 const a52BadBase=a.restrictionSnapshot(a52BadSeg,true);
 let a52UndoCount=0;
 const a52SdkBad={
  Editing:{undo:async()=>{a52UndoCount++;a52BadSeg={...a52BadSeg,restrictions:[]};}},
  DataModel:{Segments:{
   getById:async()=>a52BadSeg,
   updateSegment:async({restrictions})=>{
    a52BadSeg={...a52BadSeg,restrictions:restrictions.map(r=>({...r,laneType:null,editable:true,isExpired:false}))};
   }
  }}
 };
 const a52Rollback=await a.executeControlledSegmentWrite(
  a52SdkBad,{},981,a52PlanBus.candidateRestrictions,a52BadBase,
  {plan:a52PlanBus,access:f3AccessOk}
 );
 assert.equal(a52Rollback.status,'ROLLED_BACK');
 assert.equal(a52UndoCount,1);
 assert.ok(a52Rollback.mismatches.includes('row[1]:laneType'));
 // Fake-DOM end-to-end test: Step 1 whole-segment warning, Step 2 HOT note, create RIGHT_LANE+BUS,
 // card displays localized "Mezzi pubblici (BUS)", then Guided Edit jumps via "Tipo corsia" to HOV!
 vmUpdates.length=0;
 fakeSdk.DataModel.Segments.updateSegment=async({segmentId,restrictions})=>{
  vmUpdates.push({segmentId,restrictions});
  activeSeg={...activeSeg,restrictions:restrictions.map(r=>({...r,editable:true,isExpired:false}))};
  if(restrictions.length)nativeAnchor.textContent='Modifica restrizioni';
 };
 activeSeg={id:109,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
 nativeAnchor.textContent='Aggiungi restrizioni';
 await refreshCb();
 rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
 await new Promise(r=>setTimeout(r,20));
 const lDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
 const lNext=async()=>{lDlg.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true').click();await new Promise(r=>setTimeout(r,20));};
 // Unified Step 0: whole-segment warning is immediately visible on default 'segment' and disappears on 'right'.
 assert.ok(lDlg.querySelectorAll('p').some(p=>p.dataset?.guidedWholeSegmentWarn==='true'),
  'Step 0 must display native-style whole-segment routing warning when Entire segment is selected');
 const lRightRadio=lDlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='right');
 lRightRadio.checked=true;for(const fn of (lRightRadio.listeners.change||[]))fn({});
 assert.ok(!lDlg.querySelectorAll('p').some(p=>p.dataset?.guidedWholeSegmentWarn==='true'));
 // Still on Step 0: check HOT note appears on carpool_toll_free, then pick public_transport (BUS).
 const lHotRadio=lDlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='carpool_toll_free');
 lHotRadio.checked=true;for(const fn of (lHotRadio.listeners.change||[]))fn({});
 assert.ok(lDlg.querySelectorAll('p').some(p=>p.dataset?.guidedHotTollNote==='true'),
  'Step 0 must show informational HOT toll note when carpool_toll_free is selected');
 const lBusRadio=lDlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='public_transport');
 lBusRadio.checked=true;for(const fn of (lBusRadio.listeners.change||[]))fn({});
 assert.ok(!lDlg.querySelectorAll('p').some(p=>p.dataset?.guidedHotTollNote==='true'));
 // Step 0 -> Step 3 (ALLOWED) -> Step 4 (TAXI) -> Step 7 -> Step 6 -> Apply!
 await lNext();
 const lAllowed=lDlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='ALLOWED');
 lAllowed.checked=true;for(const fn of (lAllowed.listeners.change||[]))fn({});
 await lNext();
 const lTaxi=lDlg.querySelectorAll('input').find(i=>i.type==='checkbox'&&i.value==='TAXI');
 lTaxi.checked=true;for(const fn of (lTaxi.listeners.change||[]))fn({});
 await lNext();await lNext();
 const lConfirm=lDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
 const lApply=lDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
 assert.ok(lConfirm&&lApply,'Special lane BUS draft must reach green apply box');
 lConfirm.checked=true;for(const fn of (lConfirm.listeners.change||[]))fn({});
 lApply.click();await new Promise(r=>setTimeout(r,30));
 assert.ok(lDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
 assert.equal(vmUpdates[0].restrictions[0].laneScope,'RIGHT_LANE');
 assert.equal(vmUpdates[0].restrictions[0].laneType,'BUS');
 // Refresh sidebar: verify card displays clean localized "Mezzi pubblici" (without raw SDK code) and click Guided Edit -> jump via Step 2 ("Tipo corsia") -> switch to HOV!
 await refreshCb();
 assert.ok(rootEl.textContent.includes('Mezzi pubblici') && !rootEl.textContent.includes('(BUS)'),
  'Existing restriction card must show clean localized lane type name without raw SDK code');
 rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]).click();
 await new Promise(r=>setTimeout(r,20));
 const leDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
 const jumpLaneType=leDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='0');
 assert.ok(jumpLaneType&&jumpLaneType.textContent===a.labels.edit_nav_where[0],
  'Guided Edit quick-nav must include unified Step 0 (Where) button');
 jumpLaneType.click();await new Promise(r=>setTimeout(r,20));
 const leHov=leDlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='hov');
 assert.ok(leDlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='public_transport').checked,
  'Guided Edit Step 0 must pre-select existing BUS lane type');
 leHov.checked=true;for(const fn of (leHov.listeners.change||[]))fn({});
 leDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
 await new Promise(r=>setTimeout(r,30));
 const leConfirm=leDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
 const leApply=leDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
 leConfirm.checked=true;for(const fn of (leConfirm.listeners.change||[]))fn({});
 leApply.click();await new Promise(r=>setTimeout(r,30));
 assert.ok(leDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
 assert.equal(vmUpdates[1].restrictions[0].laneType,'HOV','Guided Edit must update laneType BUS -> HOV cleanly');
 assert.equal(warnings.length,0,'No warnings allowed during Alpha 52 Phase 4B special lane flows');

 // === Alpha 53 (Phase 4C): Live-verified blue TOLL exemptions (pure public SDK, mutually exclusive with global Toll road) + overnight 22:00-06:00 timeFrames ===
 const p4cSegEmpty={id:953,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,restrictions:[]};
 const p4cAccess={hasPermissions:true,isRoadTypeDrivable:true};
 // 1. readNativeSegmentTollFlags & checkTollRoadCompatibility across all W_MODEL and SDK scenarios.
 assert.deepEqual(a.readNativeSegmentTollFlags({W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})}}}},953),{fwdToll:false,revToll:false});
 assert.deepEqual(a.readNativeSegmentTollFlags({W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:true,revToll:false}})}}}},953),{fwdToll:true,revToll:false});
 assert.equal(a.readNativeSegmentTollFlags(null,953),null);
 assert.equal(a.checkTollRoadCompatibility(p4cSegEmpty,false,{fwdToll:false,revToll:false}).compatible,true);
 assert.equal(a.checkTollRoadCompatibility(p4cSegEmpty,true,{fwdToll:false,revToll:false}).compatible,true);
 assert.equal(a.checkTollRoadCompatibility(p4cSegEmpty,false,{fwdToll:true,revToll:false}).blocker,'toll_road_all_vehicles_blocked');
 assert.equal(a.checkTollRoadCompatibility(p4cSegEmpty,false,{fwdToll:false,revToll:true}).blocker,'toll_road_all_vehicles_blocked');
 assert.equal(a.checkTollRoadCompatibility(p4cSegEmpty,false,null).compatible,true);
 assert.equal(a.checkTollRoadCompatibility(p4cSegEmpty,true,null).blocker,'toll_road_all_vehicles_blocked');
 assert.equal(a.checkTollRoadCompatibility(p4cSegEmpty,null,null).blocker,'conversion_toll_state_unknown');
 const p4cExistingToll=makeLiveSdkRestriction({
  defaultType:'TOLL',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,
  vehicleRules:{FREE:[makeLiveSdkRule({vehicleTypes:['EV']})]},
  timeFrames:[makeLiveSdkFrame({fromTime:'22:00',toTime:'06:00',weekdays:['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY']})]
 });
 const p4cSegWithToll={...p4cSegEmpty,restrictions:[p4cExistingToll]};
 assert.equal(a.checkTollRoadCompatibility(p4cSegWithToll,true,null,{editingExistingToll:true}).compatible,true);
 assert.equal(a.checkTollRoadCompatibility(p4cSegWithToll,true,null,{editingExistingToll:false}).blocker,'conversion_toll_state_unknown');
 assert.equal(a.checkTollRoadCompatibility(p4cSegWithToll,true,{fwdToll:false,revToll:false},{editingExistingToll:false}).compatible,true);
 // 2. Combined TOLL + overnight 22:00-06:00 plan, gate, and conflict screening.
 const p4cTollNightDraft={direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'TOLL',vehicleTypes:['EV']};
 const p4cNightSched={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'22:00',toTime:'06:00'}]};
 const p4cPlanOk=a.buildStructuredBeforeAfterPlan(
  p4cTollNightDraft,p4cSegEmpty,p4cNightSched,{},f2Permits,{enabled:false,conditions:[]},
  {access:p4cAccess,isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}
 );
 assert.equal(p4cPlanOk.status,'CANDIDATE_COMPLETE');
 assert.equal(p4cPlanOk.candidateRestrictions[0].defaultType,'TOLL');
 assert.deepEqual(p4cPlanOk.candidateRestrictions[0].vehicleRules,{FREE:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['EV']}]});
 assert.equal(p4cPlanOk.candidateRestrictions[0].timeFrames[0].fromTime,'22:00');
 assert.equal(p4cPlanOk.candidateRestrictions[0].timeFrames[0].toTime,'06:00');
 assert.equal(a.evaluateControlledWriteGate(p4cPlanOk,p4cSegEmpty,p4cAccess,{isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}).allowed,true);
 // Global "Strada a pedaggio" blocks adding TOLL rule.
 const p4cPlanGlobalTollBlocked=a.buildStructuredBeforeAfterPlan(
  p4cTollNightDraft,p4cSegEmpty,p4cNightSched,{},f2Permits,{enabled:false,conditions:[]},
  {access:p4cAccess,isTollSegment:true,roadTollFlags:{fwdToll:true,revToll:true}}
 );
 assert.equal(p4cPlanGlobalTollBlocked.status,'BLOCKED');
 assert.ok(p4cPlanGlobalTollBlocked.blockers.includes('toll_road_all_vehicles_blocked'));
 assert.ok(a.evaluateControlledWriteGate(p4cPlanOk,p4cSegEmpty,p4cAccess,{isTollSegment:true,roadTollFlags:{fwdToll:true,revToll:true}}).blockers.includes('toll_road_all_vehicles_blocked'));
 // Guided Edit & Delete of existing TOLL + overnight restriction.
 const p4cEditTollPlan=a.buildExistingActionPlan(
  'REPLACE',1,p4cSegWithToll,
  {draft:{direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'TOLL',vehicleTypes:['EV','TAXI']},schedule:p4cNightSched,vehicleRules:{},permits:f2Permits,motorDraft:{enabled:false,conditions:[]}},
  {mode:'EDIT',access:p4cAccess,isTollSegment:true,roadTollFlags:{fwdToll:false,revToll:false}}
 );
 assert.equal(p4cEditTollPlan.status,'CANDIDATE_COMPLETE');
 assert.equal(p4cEditTollPlan.targetWasToll,true);
 assert.equal(a.evaluateControlledWriteGate(p4cEditTollPlan,p4cSegWithToll,p4cAccess,{isTollSegment:true}).allowed,true);
 const p4cDelTollPlan=a.buildExistingActionPlan('DELETE',1,p4cSegWithToll,null,{access:p4cAccess});
 assert.equal(p4cDelTollPlan.status,'CANDIDATE_COMPLETE');
 assert.equal(a.evaluateControlledWriteGate(p4cDelTollPlan,p4cSegWithToll,p4cAccess,{isTollSegment:true}).allowed,true);
 // Overnight conflict screening: opposite direction allowed, same direction + same lane fails closed.
 const p4cNightOpposite=a.buildStructuredBeforeAfterPlan(
  {direction:'REV',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
  p4cSegWithToll,p4cNightSched,{},f2Permits,{enabled:false,conditions:[]},
  {access:p4cAccess,isTollSegment:true,roadTollFlags:{fwdToll:false,revToll:false}}
 );
 assert.equal(p4cNightOpposite.status,'CANDIDATE_COMPLETE');
 const p4cNightSameDirBlocked=a.buildStructuredBeforeAfterPlan(
  {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]},
  p4cSegWithToll,{startDate:'',endDate:'',weekdays:['TUESDAY'],allDay:false,slots:[{fromTime:'10:00',toTime:'12:00'}]},{},f2Permits,{enabled:false,conditions:[]},
  {access:p4cAccess}
 );
 assert.equal(p4cNightSameDirBlocked.status,'BLOCKED');
 assert.ok(p4cNightSameDirBlocked.blockers.includes('conversion_conflict_blocked'));
 // 3. Async executeControlledSegmentWrite for TOLL + overnight (verifies no hasToll mutation, pre-write toll-toggle abort, and undo rollback on overnight mismatch).
 {
  let segState=JSON.parse(JSON.stringify(p4cSegEmpty));
  let isTollState=false;
  let roadTollState={fwdToll:false,revToll:false};
  const updates=[];
  const history=[];
  const p4cPage={W:{model:{
   segments:{getObjectById:id=>id===953?{attributes:roadTollState}:null},
   actionManager:{getActions:()=>history}
  }}};
  const p4cSdk={
   DataModel:{Segments:{
    getById:async()=>JSON.parse(JSON.stringify(segState)),
    isTollSegment:async()=>isTollState,
    updateSegment:async payload=>{
     updates.push(JSON.parse(JSON.stringify(payload)));
     assert.equal('hasToll' in payload,false,'TOLL restriction write must NOT mutate global hasToll');
     history.push({constructor:{name:'UpdateSegmentsRestrictions'},subActions:[{object:{getID:()=>953}}]});
     segState={...segState,restrictions:payload.restrictions.map(r=>({...r,editable:true,isExpired:false}))};
    }
   }},
   Editing:{undo:async()=>{history.pop();segState=JSON.parse(JSON.stringify(p4cSegEmpty));}}
  };
  const baseSnap=a.restrictionSnapshot(segState,true);
  const resOk=await a.executeControlledSegmentWrite(p4cSdk,p4cPage,953,p4cPlanOk.candidateRestrictions,baseSnap,{
   plan:p4cPlanOk,access:p4cAccess,isTollSegment:false,roadTollFlags:roadTollState
  });
  assert.equal(resOk.status,'APPLIED_PENDING');
  assert.equal(resOk.verified,true);
  assert.equal(updates.length,1);
  assert.equal(updates[0].restrictions[0].defaultType,'TOLL');
  assert.equal(updates[0].restrictions[0].timeFrames[0].fromTime,'22:00');
  assert.equal(updates[0].restrictions[0].timeFrames[0].toTime,'06:00');
  // Abort if editor enabled global Strada a pedaggio right before clicking Apply.
  segState=JSON.parse(JSON.stringify(p4cSegEmpty));
  isTollState=true;
  roadTollState={fwdToll:true,revToll:true};
  const resAborted=await a.executeControlledSegmentWrite(p4cSdk,p4cPage,953,p4cPlanOk.candidateRestrictions,baseSnap,{
   plan:p4cPlanOk,access:p4cAccess,isTollSegment:false
  });
  assert.equal(resAborted.status,'ABORTED');
  assert.equal(resAborted.reason,'toll_road_all_vehicles_blocked');
  assert.equal(updates.length,1,'Aborted write must never call updateSegment');
  // Rollback via undo() if WME alters overnight toTime unexpectedly.
  isTollState=false;
  roadTollState={fwdToll:false,revToll:false};
  const p4cMismatchSdk={
   ...p4cSdk,
   DataModel:{Segments:{
    ...p4cSdk.DataModel.Segments,
    updateSegment:async payload=>{
     history.push({constructor:{name:'UpdateSegmentsRestrictions'},subActions:[{object:{getID:()=>953}}]});
     const corrupted=JSON.parse(JSON.stringify(payload.restrictions));
     corrupted[0].timeFrames[0].toTime='23:59';
     segState={...segState,restrictions:corrupted.map(r=>({...r,editable:true,isExpired:false}))};
    }
   }}
  };
  const resRolled=await a.executeControlledSegmentWrite(p4cMismatchSdk,p4cPage,953,p4cPlanOk.candidateRestrictions,baseSnap,{
   plan:p4cPlanOk,access:p4cAccess,isTollSegment:false,roadTollFlags:roadTollState
  });
  assert.equal(resRolled.status,'ROLLED_BACK');
  assert.equal(resRolled.undone,true);
  assert.ok(resRolled.mismatches.some(m=>m.includes(':toTime')));
 }
 // 4. Fake-DOM end-to-end: create TOLL + overnight 22:00-06:00, Guided Edit it, and verify global Toll road warning + block.
 {
  let vmIsToll=false;
  let vmRoadToll={fwdToll:false,revToll:false};
  const origIsToll=fakeSdk.DataModel.Segments.isTollSegment;
  vmUpdates.length=0;
  fakeWin.W={model:{
   segments:{getObjectById:id=>id===activeSeg.id?{attributes:vmRoadToll}:null},
   actionManager:{getActions:()=>[]}
  }};
  fakeSdk.DataModel.Segments.isTollSegment=async()=>vmIsToll;
  fakeSdk.DataModel.Segments.updateSegment=async payload=>{
   vmUpdates.push(JSON.parse(JSON.stringify(payload)));
   assert.equal('hasToll' in payload,false);
   activeSeg={...activeSeg,restrictions:payload.restrictions.map(r=>({...r,editable:true,isExpired:false}))};
   vmIsToll=activeSeg.restrictions.some(r=>r.defaultType==='TOLL');
   if(payload.restrictions.length)nativeAnchor.textContent='Modifica restrizioni';
  };
  activeSeg={id:9531,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
  nativeAnchor.textContent='Aggiungi restrizioni';
  await refreshCb();
  // Create blue TOLL + overnight 22:00-06:00.
  rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
  await new Promise(r=>setTimeout(r,20));
  const dlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  const nextBtn=()=>dlg.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
  // Step 0 (segment & regular lane preselected) -> Step 3 (TOLL) -> Step 4 (EV) -> Step 7 (22:00-06:00) -> Step 6.
  nextBtn().click();await new Promise(r=>setTimeout(r,20));
  const kindToll=dlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='TOLL');
  kindToll.checked=true;for(const fn of (kindToll.listeners.change||[]))fn({});
  assert.equal(dlg.querySelectorAll('p').some(p=>p.dataset?.guidedTollRoadWarn==='true'),false,'Non-toll segment must not warn on Step 3 TOLL');
  nextBtn().click();await new Promise(r=>setTimeout(r,20));
  assert.ok(dlg.querySelectorAll('p').some(p=>p.dataset?.guidedTollNativeNote==='true'),'Step 4 TOLL must show live-verified toll_rule_native_note');
  const evBox=dlg.querySelectorAll('input').find(i=>i.type==='checkbox'&&i.value==='EV');
  evBox.checked=true;for(const fn of (evBox.listeners.change||[]))fn({});
  nextBtn().click();await new Promise(r=>setTimeout(r,20));
  // Step 7: uncheck allDay (the last checkbox before time inputs) and set 22:00 - 06:00.
  const step7Checks=dlg.querySelectorAll('input').filter(i=>i.type==='checkbox');
  const allDayBox=step7Checks[step7Checks.length-1];
  allDayBox.checked=false;for(const fn of (allDayBox.listeners.change||[]))fn({});
  const timeInputs=dlg.querySelectorAll('input').filter(i=>i.type==='time');
  assert.equal(timeInputs.length,2);
  timeInputs[0].value='22:00';for(const fn of (timeInputs[0].listeners.input||[]))fn({});
  timeInputs[1].value='06:00';for(const fn of (timeInputs[1].listeners.input||[]))fn({});
  assert.ok(dlg.querySelectorAll('p').some(p=>p.textContent===a.labels.schedule_overnight[0]),'Step 7 must show overnight next-day notice');
  nextBtn().click();await new Promise(r=>setTimeout(r,30));
  assert.ok(dlg.querySelectorAll('p').some(p=>p.dataset?.guidedTollNativeNote==='true'),'Step 6 TOLL summary must show toll_rule_native_note');
  const c1=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  const b1=dlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
  assert.ok(c1&&b1,'Step 6 must enable controlled Apply for TOLL + overnight on non-toll segment');
  c1.checked=true;for(const fn of (c1.listeners.change||[]))fn({});
  b1.click();await new Promise(r=>setTimeout(r,30));
  assert.ok(dlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
  assert.equal(vmUpdates.length,1);
  assert.equal(vmUpdates[0].restrictions[0].defaultType,'TOLL');
  assert.equal(vmUpdates[0].restrictions[0].timeFrames[0].fromTime,'22:00');
  assert.equal(vmUpdates[0].restrictions[0].timeFrames[0].toTime,'06:00');
  dlg.close();await refreshCb();
  // Guided Edit on the created TOLL + overnight restriction: add TAXI and change end time to 05:30.
  rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]).click();
  await new Promise(r=>setTimeout(r,20));
  const edDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  edDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='4').click();
  await new Promise(r=>setTimeout(r,20));
  const taxiBox=edDlg.querySelectorAll('input').find(i=>i.type==='checkbox'&&i.value==='TAXI');
  taxiBox.checked=true;for(const fn of (taxiBox.listeners.change||[]))fn({});
  edDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='7').click();
  await new Promise(r=>setTimeout(r,20));
  const edTimes=edDlg.querySelectorAll('input').filter(i=>i.type==='time');
  assert.equal(edTimes[0].value,'22:00');
  assert.equal(edTimes[1].value,'06:00');
  edTimes[1].value='05:30';for(const fn of (edTimes[1].listeners.input||[]))fn({});
  edDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
  await new Promise(r=>setTimeout(r,30));
  const c2=edDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  const b2=edDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
  c2.checked=true;for(const fn of (c2.listeners.change||[]))fn({});
  b2.click();await new Promise(r=>setTimeout(r,30));
  assert.ok(edDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
  assert.equal(vmUpdates.length,2);
  assert.deepEqual(vmUpdates[1].restrictions[0].vehicleRules.FREE[0].vehicleTypes,['EV','TAXI']);
  assert.equal(vmUpdates[1].restrictions[0].timeFrames[0].toTime,'05:30');
  edDlg.close();
  // Simulate global Strada a pedaggio ON (fwdToll:true, revToll:true, 0 restrictions): wizard warns at Step 3 & Step 4 and blocks Apply at Step 6.
  activeSeg={id:9532,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
  vmIsToll=true;
  vmRoadToll={fwdToll:true,revToll:true};
  nativeAnchor.textContent='Aggiungi restrizioni';
  await refreshCb();
  rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
  await new Promise(r=>setTimeout(r,20));
  const blkDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  const blkNext=()=>blkDlg.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
  blkNext().click();await new Promise(r=>setTimeout(r,20)); // Step 0 -> 3
  const blkToll=blkDlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='TOLL');
  blkToll.checked=true;for(const fn of (blkToll.listeners.change||[]))fn({});
  assert.ok(blkDlg.querySelectorAll('p').some(p=>p.dataset?.guidedTollRoadWarn==='true'),'Global toll road must show warning at Step 3');
  blkNext().click();await new Promise(r=>setTimeout(r,20));
  assert.ok(blkDlg.querySelectorAll('p').some(p=>p.dataset?.guidedTollRoadWarn==='true'),'Global toll road must show warning at Step 4');
  const blkEv=blkDlg.querySelectorAll('input').find(i=>i.type==='checkbox'&&i.value==='EV');
  blkEv.checked=true;for(const fn of (blkEv.listeners.change||[]))fn({});
  blkNext().click();await new Promise(r=>setTimeout(r,20));
  blkNext().click();await new Promise(r=>setTimeout(r,30));
  assert.equal(blkDlg.querySelectorAll('button').some(b=>b.dataset?.guidedApplyBtn==='true'),false,'Global toll road must block Apply button for TOLL exemption');
  assert.ok(blkDlg.querySelectorAll('li').some(li=>li.textContent===a.labels.toll_road_all_vehicles_blocked[0]),'Step 6 must explain road-level toll incompatibility');
  blkDlg.close();
  fakeSdk.DataModel.Segments.isTollSegment=origIsToll;
  assert.equal(warnings.length,0,'No warnings allowed during Alpha 53 Phase 4C TOLL and overnight flows');
 }

 const mockPermits=[{id:'pass1',name:'Local Pass'},{id:'pass2',name:'Area Pass'}];
 let requestedCountryId=null;
 const countrySdk={DataModel:{Countries:{getById:async ({countryId})=>{
   requestedCountryId=countryId;
   return {restrictionSubscriptions:[...mockPermits,{id:'pass1',name:'Duplicate'},{name:'Invalid'}]};
 }}}};
 assert.deepEqual(await a.readPermits(countrySdk,{id:77,name:'Any Country'}),mockPermits);
 assert.equal(requestedCountryId,77);
 assert.equal(await a.readPermits(countrySdk,null),null);
 assert.equal(await a.readPermits({DataModel:{}},{id:77}),null);
 assert.deepEqual(await a.readPermits({DataModel:{Countries:{getById:async()=>({restrictionSubscriptions:[]})}}},{id:77}),[]);
 assert.equal(await a.readPermits({DataModel:{Countries:{getById:async()=>{throw Error('Unavailable')}}}},{id:77}),null);
 const segment={id:1,isAtoB:true,roadType:3,restrictions:[]};
 const sdk={Editing:{getSelection:async()=>({objectType:'segment',ids:[1]})},DataModel:{Segments:{getById:async()=>segment,getAddress:async()=>({country:{id:1,name:'Italy'}})}}};
 assert.equal((await a.readContext(sdk)).country.name,'Italy');
 assert.equal((await a.readContext(sdk)).permits,null);
 assert.deepEqual((await a.readContext(sdk)).access,{hasPermissions:null,isRoadTypeDrivable:null});
 assert.equal((await a.readContext(sdk)).isTollSegment,null);
 let permArgs=null,tollArgs=null,drivableArgs=null;
 sdk.DataModel.Segments.hasPermissions=async args=>{permArgs=args;return true;};
 sdk.DataModel.Segments.isTollSegment=async args=>{tollArgs=args;return false;};
 sdk.DataModel.Segments.isRoadTypeDrivable=async args=>{drivableArgs=args;return true;};
 const fullCtx=await a.readContext(sdk);
 assert.deepEqual(permArgs,{segmentId:1});
 assert.deepEqual(tollArgs,{segmentId:1});
 assert.deepEqual(drivableArgs,{roadType:3});
 assert.deepEqual(fullCtx.access,{hasPermissions:true,isRoadTypeDrivable:true});
 assert.equal(fullCtx.isTollSegment,false);
 sdk.DataModel.Segments.hasPermissions=async()=>{throw Error('denied');};
 sdk.DataModel.Segments.isTollSegment=async()=>'not-a-boolean';
 sdk.DataModel.Segments.isRoadTypeDrivable=async()=>{throw Error('unsupported');};
 const degradedCtx=await a.readContext(sdk);
 assert.deepEqual(degradedCtx.access,{hasPermissions:null,isRoadTypeDrivable:null});
 assert.equal(degradedCtx.isTollSegment,null);
 let drivableCalled=false;
 sdk.DataModel.Segments.getById=async()=>({id:1,isAtoB:true,restrictions:[]});
 sdk.DataModel.Segments.isRoadTypeDrivable=async()=>{drivableCalled=true;return true;};
 await a.readContext(sdk);
 assert.equal(drivableCalled,false,'isRoadTypeDrivable must not be called when segment.roadType is missing');
 sdk.DataModel.Segments.getById=async()=>segment;
 sdk.DataModel.Countries=countrySdk.DataModel.Countries;
 assert.deepEqual((await a.readContext(sdk)).permits,mockPermits);
 sdk.DataModel.Segments.getAddress=async()=>{throw Error('unknown')};
 assert.equal((await a.readContext(sdk)).country,null);
 sdk.Editing.getSelection=async()=>({objectType:'venue',ids:[1]});
 assert.equal(await a.readContext(sdk),null);
 // Phase 5A: 2..12 segments return multi-segment context; >12 returns overSafe12Selection fast-fail.
 const segA={id:101,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
 const segB={id:102,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
 const segMap=new Map([[101,segA],[102,segB]]);
 const multiSdk={
  Editing:{getSelection:async()=>({objectType:'segment',ids:[101,102]})},
  DataModel:{
   Segments:{
    getById:async({segmentId})=>segMap.get(segmentId)||null,
    getAddress:async()=>({country:{id:1,name:'Italy'}}),
    hasPermissions:async()=>true,
    isTollSegment:async()=>false,
    isRoadTypeDrivable:async()=>true
   },
   Countries:countrySdk.DataModel.Countries
  }
 };
 const multiCtx=await a.readContext(multiSdk);
 assert.equal(multiCtx.isMultiSegment,true);
 assert.equal(multiCtx.overSafe12Selection,false);
 assert.equal(multiCtx.selectedCount,2);
 assert.deepEqual(multiCtx.selectedIds,[101,102]);
 assert.equal(multiCtx.multiCountryMismatch,false);
 assert.equal(multiCtx.country.name,'Italy');
 assert.deepEqual(multiCtx.permits,mockPermits);
 assert.equal(multiCtx.segments.length,2);
 // Different countries in multi-selection -> multiCountryMismatch:true and permits:null.
 multiSdk.DataModel.Segments.getAddress=async({segmentId})=>({country:{id:segmentId===101?1:2,name:segmentId===101?'Italy':'France'}});
 const mixedCountryCtx=await a.readContext(multiSdk);
 assert.equal(mixedCountryCtx.multiCountryMismatch,true);
 assert.equal(mixedCountryCtx.country,null);
 assert.equal(mixedCountryCtx.permits,null);
 // >20 segments -> fast overSafe12Selection without calling getById.
 let getByIdCalls=0;
 multiSdk.DataModel.Segments.getById=async()=>{getByIdCalls++;return segA;};
 multiSdk.Editing.getSelection=async()=>({objectType:'segment',ids:Array.from({length:21},(_,i)=>i+1)});
 const overCtx=await a.readContext(multiSdk);
 assert.equal(overCtx.overSafe12Selection,true);
 assert.equal(overCtx.selectedCount,21);
 assert.equal(getByIdCalls,0,'Over-SAFE20 selection must fail fast without querying 21+ segments');

 // Phase 5A pure helpers: common directions, existing notice, conflicts, toll compatibility.
 assert.deepEqual(a.availableDirectionsForSegments([segA,segB]),['FWD']);
 assert.deepEqual(a.availableDirectionsForSegments([segB,{id:103,isAtoB:false,isBtoA:true,isTwoWay:false}]),[]);
 assert.deepEqual(a.availableDirectionsForSegments([segA,{id:104,isTwoWay:true}]),['FWD','REV','BOTH']);
 const existingRuleFwd={
  defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
  timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'12:00',weekdays:['MONDAY'],timeZone:null,repeatYearly:false,dayAlternation:null}],
  vehicleRules:{}
 };
 const segWithRule={...segA,id:201,restrictions:[existingRuleFwd]};
 const segClean={...segA,id:202,restrictions:[]};
 const segClean2={...segA,id:203,restrictions:[]};
 const mNotice=a.inspectMultiExistingRestrictionNotice([segWithRule,segClean]);
 assert.equal(mNotice.present,true);
 assert.equal(mNotice.unknown,false);
 assert.equal(mNotice.totalCount,1);
 assert.deepEqual(mNotice.affectedSegments,[{id:201,count:1,unknown:false}]);
 const p5Draft={direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]};
 const p5SchedConflict={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'09:00',toTime:'11:00'}]};
 const p5SchedSeparate={startDate:'',endDate:'',weekdays:['TUESDAY'],allDay:false,slots:[{fromTime:'14:00',toTime:'16:00'}]};
 const mConfBlocked=a.evaluateMultiConflictGate(a.previewMultiSegmentConflicts(p5Draft,[segWithRule,segClean],p5SchedConflict));
 assert.equal(mConfBlocked.blocked,true);
 assert.deepEqual(mConfBlocked.blockingSegmentIds,[201]);
 const mConfOk=a.evaluateMultiConflictGate(a.previewMultiSegmentConflicts(p5Draft,[segWithRule,segClean],p5SchedSeparate));
 assert.equal(mConfOk.blocked,false);
 assert.deepEqual(mConfOk.blockingSegmentIds,[]);
 const mTollBad=a.checkMultiTollRoadCompatibility([
  {segment:segClean,isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}},
  {segment:segClean2,isTollSegment:true,roadTollFlags:{fwdToll:true,revToll:false}}
 ]);
 assert.equal(mTollBad.compatible,false);
 assert.equal(mTollBad.blocker,'toll_road_all_vehicles_blocked');
 assert.deepEqual(mTollBad.incompatibleSegments,[{segmentId:203,blocker:'toll_road_all_vehicles_blocked'}]);

 // Phase 5A: buildMultiSegmentBeforeAfterPlan & evaluateControlledBatchWriteGate (within vs over SAFE12).
 const mkEntry=seg=>({segment:seg,access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}});
 const twoSlots={startDate:'',endDate:'',weekdays:['TUESDAY'],allDay:false,slots:[{fromTime:'08:00',toTime:'10:00'},{fromTime:'14:00',toTime:'16:00'}]};
 const batchOk=a.buildMultiSegmentBeforeAfterPlan(
  p5Draft,[mkEntry(segWithRule),mkEntry(segClean),mkEntry(segClean2)],
  twoSlots,{},[],{enabled:false,conditions:[]},
  {preserveMotorsWithInternal:true,allowInternalMotorCreation:true}
 );
 // 1 existing retained + (3 segments * 2 new slots) = 7 restrictions / 7 frames <= 12.
 assert.equal(batchOk.status,'CANDIDATE_COMPLETE');
 assert.deepEqual(batchOk.safe12,{restrictions:7,timeFrames:7,segmentCount:3,maxSegmentRestrictions:3,maxSegmentFrames:3,overLimit:false});
 const gateOk=a.evaluateControlledBatchWriteGate(batchOk,[mkEntry(segWithRule),mkEntry(segClean),mkEntry(segClean2)]);
 assert.equal(gateOk.allowed,true);
 assert.equal(gateOk.totalRestrictions,7);
 assert.equal(gateOk.totalFrames,7);
 // 4.0.9: 3 segments * 7 slots + 1 existing = 22 in total, but at most 8 per segment -> allowed (SAFE20 is per segment).
 const sevenSlots={startDate:'',endDate:'',weekdays:['TUESDAY'],allDay:false,slots:[
  {fromTime:'08:00',toTime:'09:00'},{fromTime:'09:30',toTime:'10:30'},
  {fromTime:'11:00',toTime:'12:00'},{fromTime:'12:30',toTime:'13:30'},
  {fromTime:'14:00',toTime:'15:00'},{fromTime:'15:30',toTime:'16:30'},
  {fromTime:'17:00',toTime:'18:00'}
 ]};
 const batchSpread=a.buildMultiSegmentBeforeAfterPlan(
  p5Draft,[mkEntry(segWithRule),mkEntry(segClean),mkEntry(segClean2)],
  sevenSlots,{},[],{enabled:false,conditions:[]},
  {preserveMotorsWithInternal:true,allowInternalMotorCreation:true}
 );
 assert.equal(batchSpread.status,'CANDIDATE_COMPLETE');
 assert.equal(batchSpread.safe12.restrictions,22);
 assert.equal(batchSpread.safe12.maxSegmentRestrictions,8);
 assert.equal(a.evaluateControlledBatchWriteGate(batchSpread,[mkEntry(segWithRule),mkEntry(segClean),mkEntry(segClean2)]).allowed,true);
 // A single segment above 20 (14 existing + 7 new = 21) still blocks the whole group.
 const segCrowded={...segClean,id:299,restrictions:Array.from({length:14},(_,i)=>({...existingRuleFwd,
  timeFrames:[{...existingRuleFwd.timeFrames[0],weekdays:['SUNDAY']}]}))};
 const batchOver=a.buildMultiSegmentBeforeAfterPlan(
  p5Draft,[mkEntry(segCrowded),mkEntry(segClean)],
  sevenSlots,{},[],{enabled:false,conditions:[]},
  {preserveMotorsWithInternal:true,allowInternalMotorCreation:true}
 );
 assert.equal(batchOver.status,'BLOCKED');
 assert.ok(batchOver.blockers.includes('conversion_overbudget'));
 assert.equal(batchOver.segmentPlans[0].plan.safe12.restrictions,21,'Crowded segment counted with its existing restrictions');
 assert.equal(a.evaluateControlledBatchWriteGate(batchOver,[mkEntry(segCrowded),mkEntry(segClean)]).allowed,false);
 // 1 segment missing permissions blocks the entire group (all-or-nothing).
 const noPermEntries=[mkEntry(segClean),{...mkEntry(segClean2),access:{hasPermissions:false,isRoadTypeDrivable:true}}];
 const batchNoPerm=a.buildMultiSegmentBeforeAfterPlan(
  p5Draft,noPermEntries,p5SchedSeparate,{},[],{enabled:false,conditions:[]},
  {preserveMotorsWithInternal:true,allowInternalMotorCreation:true}
 );
 assert.equal(batchNoPerm.status,'BLOCKED');
 assert.ok(batchNoPerm.blockers.includes('conversion_no_permission'));
 assert.equal(a.evaluateControlledBatchWriteGate(batchNoPerm,noPermEntries).allowed,false);

 // Phase 5A async executeControlledBatchWrite: APPLIED_PENDING, ABORTED, ROLLED_BACK_ALL (inverse undo), PARTIAL_MANUAL_UNDO.
 {
  const clone=v=>JSON.parse(JSON.stringify(v));
  const mkBatchHarness=(failOnId=null,corruptForeignUndo=false)=>{
   const store=new Map([
    [301,{id:301,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]}],
    [302,{id:302,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]}],
    [303,{id:303,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]}]
   ]);
   const actions=[];
   class UpdateSegmentsRestrictions {
    constructor(segId,prevRestrictions){
     this.subActions=[{object:{getID:()=>segId}}];
     this._segId=segId;
     this._prev=prevRestrictions;
    }
   }
   const pageWin={W:{model:{actionManager:{getActions:()=>actions,add:act=>{actions.push(act);}}}}};
   let undoCalls=0;
   const batchSdk={
    DataModel:{Segments:{
     getById:async({segmentId})=>store.has(segmentId)?clone(store.get(segmentId)):null,
     isTollSegment:async()=>false,
     updateSegment:async({segmentId,restrictions})=>{
      const cur=store.get(segmentId);
      const prev=clone(cur.restrictions);
      actions.push(new UpdateSegmentsRestrictions(segmentId,prev));
      if(segmentId===failOnId){
       // Simulate WME dropping restrictions so post-write verification fails & triggers rollback!
       cur.restrictions=[];
       if(corruptForeignUndo){
        actions.push({constructor:{name:'OtherUserEdit'},subActions:[]});
       }
      }else{
       cur.restrictions=clone(restrictions).map(r=>({...r,editable:true}));
      }
     }
    }},
    Editing:{undo:async()=>{
     undoCalls++;
     const last=actions.pop();
     if(last&&last._segId&&store.has(last._segId)){
      store.get(last._segId).restrictions=clone(last._prev);
     }
    }}
   };
   const entries=[301,302,303].map(id=>mkEntry(clone(store.get(id))));
   const plan=a.buildMultiSegmentBeforeAfterPlan(
    p5Draft,entries,p5SchedSeparate,{},[],{enabled:false,conditions:[]},
    {preserveMotorsWithInternal:true,allowInternalMotorCreation:true}
   );
   const tasks=entries.map((entry,idx)=>({
    segmentId:entry.segment.id,
    expectedRestrictions:plan.segmentPlans[idx].plan.candidateRestrictions,
    baselineSnapshot:a.restrictionSnapshot(entry.segment,true),
    plan:plan.segmentPlans[idx].plan,
    access:entry.access,
    isTollSegment:false,
    roadTollFlags:{fwdToll:false,revToll:false},
    internalMotorSpecs:plan.segmentPlans[idx].plan.internalMotorSpecs
   }));
   return {store,actions,pageWin,batchSdk,plan,tasks,getUndoCalls:()=>undoCalls};
  };
  // 1) Happy path: APPLIED_PENDING on all 3 segments.
  const hOk=mkBatchHarness();
  const rOk=await a.executeControlledBatchWrite(hOk.batchSdk,hOk.pageWin,hOk.tasks,{batchPlan:hOk.plan});
  assert.equal(rOk.status,'APPLIED_PENDING');
  assert.equal(rOk.verified,true);
  assert.equal(rOk.appliedCount,3);
  assert.deepEqual(rOk.appliedSegmentIds,[301,302,303]);
  assert.equal(rOk.totalRestrictions,3);
  assert.equal(hOk.store.get(301).restrictions.length,1);
  assert.equal(hOk.store.get(302).restrictions.length,1);
  assert.equal(hOk.store.get(303).restrictions.length,1);
  // 2) Stale segment before write -> ABORTED with 0 writes.
  const hStale=mkBatchHarness();
  hStale.store.get(302).restrictions=[existingRuleFwd];
  const rStale=await a.executeControlledBatchWrite(hStale.batchSdk,hStale.pageWin,hStale.tasks,{batchPlan:hStale.plan});
  assert.equal(rStale.status,'ABORTED');
  assert.equal(rStale.reason,'inspection_changed');
  assert.equal(rStale.failedSegmentId,302);
  assert.equal(hStale.actions.length,0);
  // 3) Failure on 3rd segment -> inverse surgical rollback of segment 303, 302, and 301!
  const hFail=mkBatchHarness(303,false);
  const rFail=await a.executeControlledBatchWrite(hFail.batchSdk,hFail.pageWin,hFail.tasks,{batchPlan:hFail.plan});
  assert.equal(rFail.status,'ROLLED_BACK_ALL');
  assert.equal(rFail.appliedCount,0);
  assert.equal(rFail.rolledBackCount,2);
  assert.equal(rFail.failedSegmentId,303);
  assert.equal(hFail.getUndoCalls(),3,'Undo must roll back failing segment 303 plus applied segments 302 and 301');
  assert.equal(hFail.store.get(301).restrictions.length,0);
  assert.equal(hFail.store.get(302).restrictions.length,0);
  assert.equal(hFail.store.get(303).restrictions.length,0);
  // 4) Foreign action on stack during failure -> PARTIAL_MANUAL_UNDO (never undo foreign action).
  const hForeign=mkBatchHarness(303,true);
  const rForeign=await a.executeControlledBatchWrite(hForeign.batchSdk,hForeign.pageWin,hForeign.tasks,{batchPlan:hForeign.plan});
  assert.equal(rForeign.status,'PARTIAL_MANUAL_UNDO');
  assert.equal(hForeign.getUndoCalls(),0,'Must never call undo when top action is foreign');
 }

 // Phase 5A fake-DOM end-to-end test: multi-segment selection (3 segments) -> wizard -> APPLIED_PENDING + >12 SAFE12 block.
 {
  const mkEl=(tag,doc)=>{
   const el={
    tagName:String(tag||'div').toUpperCase(),id:'',textContent:'',value:'',type:'',checked:false,disabled:false,hidden:false,
    open:false,style:{cssText:''},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===doc.body)return true;p=p.parentElement;}return false;},
    get innerText(){return this.textContent;},
    get previousElementSibling(){if(!this.parentElement)return null;const i=this.parentElement.children.indexOf(this);return i>0?this.parentElement.children[i-1]:null;},
    append(...items){for(const it of items){if(typeof it==='string')continue;it.parentElement=this;this.children.push(it);}},
    replaceChildren(...items){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...items);},
    remove(){if(!this.parentElement)return;const i=this.parentElement.children.indexOf(this);if(i>=0)this.parentElement.children.splice(i,1);this.parentElement=null;},
    insertAdjacentElement(pos,n){if(pos!=='afterend'||!this.parentElement)return;const i=this.parentElement.children.indexOf(this);n.parentElement=this.parentElement;this.parentElement.children.splice(i+1,0,n);},
    addEventListener(ev,fn){(this.listeners[ev]||=[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({stopPropagation(){},preventDefault(){}});},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},removeAttribute(k){delete this.attrs[k];},
    getClientRects(){return [{width:10,height:10}];},
    closest(){return null;},
    showModal(){this.open=true;},close(){this.open=false;},focus(){},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s.startsWith('[data-guided-next="true"]'))return c.dataset?.guidedNext==='true';
       if(s.startsWith('[data-guided-edit-step="6"]'))return c.dataset?.guidedEditStep==='6';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc={
   hidden:false,body:null,
   createElement(t){return mkEl(t,this);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   getElementById(id){return this.body.querySelector('#'+id);},
   querySelectorAll(s){return this.body.querySelectorAll(s);}
  };
  fakeDoc.body=mkEl('body',fakeDoc);
  const tabPane=mkEl('div',fakeDoc);const tabLabel=mkEl('span',fakeDoc);
  fakeDoc.body.append(tabPane,tabLabel);
  const segStore=new Map([
   [501,{id:501,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]}],
   [502,{id:502,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]}],
   [503,{id:503,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]}]
  ]);
  let selIds=[501,502,503];
  const vmUpdates=[];
  const fakeSdk={
   Sidebar:{registerScriptTab:async()=>({tabPane,tabLabel})},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Editing:{getSelection:async()=>({objectType:'segment',ids:selIds}),undo:async()=>{}},
   DataModel:{
    Segments:{
     getById:async({segmentId})=>segStore.has(segmentId)?JSON.parse(JSON.stringify(segStore.get(segmentId))):null,
     getAddress:async()=>({country:{id:1,name:'Italy'}}),
     hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
     updateSegment:async({segmentId,restrictions})=>{
      vmUpdates.push({segmentId,restrictions:JSON.parse(JSON.stringify(restrictions))});
      segStore.get(segmentId).restrictions=JSON.parse(JSON.stringify(restrictions)).map(r=>({...r,editable:true}));
     }
    },
    Countries:{getById:async()=>({restrictionSubscriptions:[]})}
   }
  };
  let refreshCb=null;
  const warnings=[];
  const sandbox={
   window:{},document:fakeDoc,
   unsafeWindow:{getWmeSdk:()=>fakeSdk,W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}},
   console:{warn:(...args)=>warnings.push(args.join(' '))},
   setTimeout,clearTimeout,
   setInterval:fn=>{refreshCb=fn;return 1;},
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sandbox.window=sandbox.unsafeWindow;
  vm.runInNewContext(src,sandbox,{filename:file});
  await new Promise(r=>setTimeout(r,30));
  const rootEl=fakeDoc.getElementById('rm-guided-alpha-root');
  const launchBtn=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedMultiLaunch==='true');
  assert.ok(launchBtn&&!launchBtn.disabled,'Multi-segment launch button must be enabled for 3 compatible segments');
  launchBtn.click();await new Promise(r=>setTimeout(r,30));
  const dlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.ok(dlg&&dlg.open,'Multi-segment wizard dialog must open');
  assert.ok(dlg.querySelectorAll('div').some(d=>d.dataset?.guidedMultiBanner==='true'),'Wizard must show multi-segment banner');
  const nextBtn=()=>dlg.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
  // Step 0 (Direction + Scope + Lane Type preselected) -> 3 -> 4 -> 7 -> 6
  nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 0 -> 3
  nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 3 -> 4
  nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 4 -> 7
  assert.ok(dlg.querySelectorAll('p').some(p=>p.dataset?.guidedMultiSafe12Live==='true'),'Step 7 must show live global SAFE12 estimate');
  nextBtn().click();await new Promise(r=>setTimeout(r,30));
  assert.ok(dlg.querySelectorAll('section').some(s=>s.dataset?.guidedBatchApplyBox==='true'),'Step 6 must render batch apply box');
  const confirmCb=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  const applyBtn=dlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
  assert.ok(confirmCb&&applyBtn,'Step 6 must expose confirmation checkbox and batch apply button');
  confirmCb.checked=true;for(const fn of (confirmCb.listeners.change||[]))fn({});
  applyBtn.click();await new Promise(r=>setTimeout(r,40));
  assert.ok(dlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
  assert.equal(vmUpdates.length,3,'Batch apply must update all 3 selected segments');
  assert.deepEqual(vmUpdates.map(u=>u.segmentId),[501,502,503]);
  dlg.close();
  // Select 21 segments -> sidebar shows overSafe12 alert without launching.
  selIds=Array.from({length:21},(_,i)=>i+1);
  await refreshCb();
  assert.ok(rootEl.querySelectorAll('div').some(d=>d.dataset?.guidedOverSafe12==='true'),'Sidebar must warn immediately when >20 segments are selected');
  assert.equal(warnings.length,0,'No warnings allowed during Phase 5A multi-segment flows');
 }

 // Phase 5B (4.0.0-beta.2, Issue #3): separate A->B (FWD) and B->A (REV) schedules.
 {
  const twoWaySeg={id:701,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
  const twoWaySeg2={id:702,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
  const bothDraft={direction:'BOTH',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]};
  const morningSched={startDate:'',endDate:'',weekdays:['MONDAY','TUESDAY'],allDay:false,slots:[{fromTime:'07:00',toTime:'10:00'}]};
  const eveningSched={startDate:'',endDate:'',weekdays:['MONDAY','TUESDAY'],allDay:false,slots:[{fromTime:'17:00',toTime:'20:00'}]};
  const splitSpec={enabled:true,fwd:morningSched,rev:eveningSched};

  // 1) normalizeDirectionalSchedules: valid split, non-BOTH fallback, and >20 SAFE20 overflow.
  const normSplit=a.normalizeDirectionalSchedules(bothDraft,morningSched,splitSpec);
  assert.equal(normSplit.length,2);
  assert.equal(normSplit[0].direction,'FWD');
  assert.equal(normSplit[0].schedule.timeFrames[0].fromTime,'07:00');
  assert.equal(normSplit[1].direction,'REV');
  assert.equal(normSplit[1].schedule.timeFrames[0].fromTime,'17:00');
  const normSingle=a.normalizeDirectionalSchedules({...bothDraft,direction:'FWD'},morningSched,splitSpec);
  assert.equal(normSingle.length,1);
  assert.equal(normSingle[0].direction,'FWD');
  const elevenSlots={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:Array.from({length:11},(_,i)=>({
   fromTime:String(8+i).padStart(2,'0')+':00',toTime:String(9+i).padStart(2,'0')+':00'
  }))};
  assert.throws(()=>a.normalizeDirectionalSchedules(bothDraft,morningSched,{enabled:true,fwd:elevenSlots,rev:elevenSlots}),/SAFE20|SAFE12/);

  // 2) serializeDraftForSdk emits FWD + REV rows with BOTH_SPLIT summary.
  const serSplit=a.serializeDraftForSdk(bothDraft,twoWaySeg,morningSched,{},[],{enabled:false,conditions:[]},{directionalSchedules:splitSpec});
  assert.equal(serSplit.status,'CANDIDATE_READY');
  assert.equal(serSplit.summary.direction,'BOTH_SPLIT');
  assert.equal(serSplit.summary.restrictionCount,2);
  assert.equal(serSplit.candidateRestrictions.length,2);
  assert.equal(serSplit.candidateRestrictions[0].direction,'FWD');
  assert.equal(serSplit.candidateRestrictions[0].timeFrames[0].fromTime,'07:00');
  assert.equal(serSplit.candidateRestrictions[1].direction,'REV');
  assert.equal(serSplit.candidateRestrictions[1].timeFrames[0].fromTime,'17:00');

  // 3) Per-direction conflict screening: no false conflict on opposite direction, strict block on same-direction overlap.
  const existingFwdEvening={
   defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
   timeFrames:[{startDate:null,endDate:null,fromTime:'17:00',toTime:'20:00',weekdays:['MONDAY'],timeZone:null,repeatYearly:false,dayAlternation:null}],
   vehicleRules:{}
  };
  const segWithFwdEvening={...twoWaySeg,restrictions:[existingFwdEvening]};
  // Proposed: FWD 07:00-10:00 (separate in time from FWD 17:00-20:00), REV 17:00-20:00 (separate in direction from FWD).
  const noFalseConflict=a.previewRestrictionConflicts(bothDraft,segWithFwdEvening,morningSched,{directionalSchedules:splitSpec});
  assert.equal(noFalseConflict.status,'SEPARATE');
  assert.equal(a.evaluateConflictGate(noFalseConflict).blocked,false);
  // Proposed with FWD overlapping 18:00-19:00 -> blocked!
  const fwdOverlap={enabled:true,fwd:{startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'18:00',toTime:'19:00'}]},rev:morningSched};
  const realConflict=a.previewRestrictionConflicts(bothDraft,segWithFwdEvening,morningSched,{directionalSchedules:fwdOverlap});
  assert.equal(a.evaluateConflictGate(realConflict).blocked,true);

  // 4) REPLACE (Guided Edit) from a single existing BOTH rule into separate FWD + REV rules.
  const existingBoth={
   defaultType:'BLOCKED',description:null,direction:'BOTH',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
   timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'18:00',weekdays:['MONDAY'],timeZone:null,repeatYearly:false,dayAlternation:null}],
   vehicleRules:{}
  };
  const segWithBoth={...twoWaySeg,restrictions:[existingBoth]};
  const editSplitPlan=a.buildExistingActionPlan(
   'REPLACE',1,segWithBoth,
   {draft:bothDraft,schedule:morningSched,vehicleRules:{},permits:[],motorDraft:{enabled:false,conditions:[]}},
   {mode:'EDIT',access:{hasPermissions:true,isRoadTypeDrivable:true},preserveMotorsWithInternal:true,allowInternalMotorCreation:true,directionalSchedules:splitSpec}
  );
  assert.equal(editSplitPlan.status,'CANDIDATE_COMPLETE');
  assert.equal(editSplitPlan.candidateRestrictions.length,2);
  assert.deepEqual(editSplitPlan.candidateRestrictions.map(r=>r.direction),['FWD','REV']);

  // 5) Multi-segment + split schedules: 2 segments * (1 FWD + 1 REV) = 4/20 OK; 2 segments * (6 FWD + 5 REV) = 22 > 20 blocked.
  const mkE=seg=>({segment:seg,access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}});
  const multiSplitOk=a.buildMultiSegmentBeforeAfterPlan(
   bothDraft,[mkE(twoWaySeg),mkE(twoWaySeg2)],morningSched,{},[],{enabled:false,conditions:[]},
   {preserveMotorsWithInternal:true,allowInternalMotorCreation:true,directionalSchedules:splitSpec}
  );
  assert.equal(multiSplitOk.status,'CANDIDATE_COMPLETE');
  assert.deepEqual(multiSplitOk.safe12,{restrictions:4,timeFrames:4,segmentCount:2,maxSegmentRestrictions:2,maxSegmentFrames:2,overLimit:false});
  const sixS={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[
   {fromTime:'06:00',toTime:'07:00'},{fromTime:'07:30',toTime:'08:30'},
   {fromTime:'09:00',toTime:'10:00'},{fromTime:'10:30',toTime:'11:30'},
   {fromTime:'12:00',toTime:'13:00'},{fromTime:'13:30',toTime:'14:30'}
  ]};
  const fiveS={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[
   {fromTime:'15:00',toTime:'16:00'},{fromTime:'16:30',toTime:'17:30'},
   {fromTime:'18:00',toTime:'19:00'},{fromTime:'19:30',toTime:'20:30'},
   {fromTime:'21:00',toTime:'22:00'}
  ]};
  const multiSplitOver=a.buildMultiSegmentBeforeAfterPlan(
   bothDraft,[mkE(twoWaySeg),mkE(twoWaySeg2)],morningSched,{},[],{enabled:false,conditions:[]},
   {preserveMotorsWithInternal:true,allowInternalMotorCreation:true,directionalSchedules:{enabled:true,fwd:sixS,rev:fiveS}}
  );
  // 4.0.9: 6+5 = 11 per segment (22 in total) fits SAFE20, which is counted per segment.
  assert.equal(multiSplitOver.status,'CANDIDATE_COMPLETE');
  assert.equal(multiSplitOver.safe12.restrictions,22);
  assert.equal(multiSplitOver.safe12.maxSegmentRestrictions,11);

  // 6) Fake-DOM end-to-end test: toggle split A->B / B->A on Step 7, set 07:00-10:00 and 17:00-20:00, apply pending.
  const mkEl=(tag,doc)=>{
   const el={
    tagName:String(tag||'div').toUpperCase(),id:'',textContent:'',value:'',type:'',checked:false,disabled:false,hidden:false,
    open:false,style:{cssText:''},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===doc.body)return true;p=p.parentElement;}return false;},
    get innerText(){return this.textContent;},
    get previousElementSibling(){if(!this.parentElement)return null;const i=this.parentElement.children.indexOf(this);return i>0?this.parentElement.children[i-1]:null;},
    append(...items){for(const it of items){if(typeof it==='string')continue;it.parentElement=this;this.children.push(it);}},
    replaceChildren(...items){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...items);},
    remove(){if(!this.parentElement)return;const i=this.parentElement.children.indexOf(this);if(i>=0)this.parentElement.children.splice(i,1);this.parentElement=null;},
    insertAdjacentElement(pos,n){if(pos!=='afterend'||!this.parentElement)return;const i=this.parentElement.children.indexOf(this);n.parentElement=this.parentElement;this.parentElement.children.splice(i+1,0,n);},
    addEventListener(ev,fn){(this.listeners[ev]||=[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({stopPropagation(){},preventDefault(){}});},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},removeAttribute(k){delete this.attrs[k];},
    getClientRects(){return [{width:10,height:10}];},
    closest(){return null;},
    showModal(){this.open=true;},close(){this.open=false;},focus(){},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s.startsWith('[data-guided-next="true"]'))return c.dataset?.guidedNext==='true';
       if(s.startsWith('[data-guided-edit-step="6"]'))return c.dataset?.guidedEditStep==='6';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc={
   hidden:false,body:null,
   createElement(t){return mkEl(t,this);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   getElementById(id){return this.body.querySelector('#'+id);},
   querySelectorAll(s){return this.body.querySelectorAll(s);}
  };
  fakeDoc.body=mkEl('body',fakeDoc);
  const tabPane=mkEl('div',fakeDoc);const tabLabel=mkEl('span',fakeDoc);
  fakeDoc.body.append(tabPane,tabLabel);
  let activeSeg={id:750,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
  const vmUpdates=[];
  const fakeSdk={
   Sidebar:{registerScriptTab:async()=>({tabPane,tabLabel})},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Editing:{getSelection:async()=>({objectType:'segment',ids:[750]}),undo:async()=>{}},
   DataModel:{
    Segments:{
     getById:async()=>JSON.parse(JSON.stringify(activeSeg)),
     getAddress:async()=>({country:{id:1,name:'Italy'}}),
     hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
     updateSegment:async({segmentId,restrictions})=>{
      vmUpdates.push({segmentId,restrictions:JSON.parse(JSON.stringify(restrictions))});
      activeSeg.restrictions=JSON.parse(JSON.stringify(restrictions)).map(r=>({...r,editable:true}));
     }
    },
    Countries:{getById:async()=>({restrictionSubscriptions:[]})}
   }
  };
  const warnings=[];
  const sandbox={
   window:{},document:fakeDoc,
   unsafeWindow:{getWmeSdk:()=>fakeSdk,W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}},
   console:{warn:(...args)=>warnings.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sandbox.window=sandbox.unsafeWindow;
  vm.runInNewContext(src,sandbox,{filename:file});
  await new Promise(r=>setTimeout(r,30));
  const rootEl=fakeDoc.getElementById('rm-guided-alpha-root');
  rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
  await new Promise(r=>setTimeout(r,30));
  const dlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  const nextBtn=()=>dlg.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
  // Step 0 (BOTH + segment + regular lane default) -> Step 3 -> Step 4 -> Step 7
  nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 0 -> 3
  nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 3 -> 4
  nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 4 -> 7
  // Step 7: enable split toggle, uncheck allDay on both FWD & REV, set 07:00-10:00 and 17:00-20:00.
  const splitCb=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedSplitToggle==='true');
  assert.ok(splitCb,'Step 7 must render split A->B / B->A checkbox when direction is BOTH');
  splitCb.checked=true;for(const fn of (splitCb.listeners.change||[]))fn({});
  const fwdAllDay=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedSplitAllDay==='FWD');
  fwdAllDay.checked=false;for(const fn of (fwdAllDay.listeners.change||[]))fn({});
  const revAllDay=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedSplitAllDay==='REV');
  revAllDay.checked=false;for(const fn of (revAllDay.listeners.change||[]))fn({});
  const fwdFrom=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedSplitDir==='FWD'&&i.dataset?.guidedSplitProp==='fromTime');
  const fwdTo=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedSplitDir==='FWD'&&i.dataset?.guidedSplitProp==='toTime');
  const revFrom=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedSplitDir==='REV'&&i.dataset?.guidedSplitProp==='fromTime');
  const revTo=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedSplitDir==='REV'&&i.dataset?.guidedSplitProp==='toTime');
  fwdFrom.value='07:00';for(const fn of (fwdFrom.listeners.input||[]))fn({});
  fwdTo.value='10:00';for(const fn of (fwdTo.listeners.input||[]))fn({});
  revFrom.value='17:00';for(const fn of (revFrom.listeners.input||[]))fn({});
  revTo.value='20:00';for(const fn of (revTo.listeners.input||[]))fn({});
  nextBtn().click();await new Promise(r=>setTimeout(r,30));
  assert.ok(dlg.querySelectorAll('p').some(p=>p.dataset?.guidedSplitSummary==='true'),'Step 6 must display split directional schedule summary');
  const confirmCb=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  const applyBtn=dlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
  confirmCb.checked=true;for(const fn of (confirmCb.listeners.change||[]))fn({});
  applyBtn.click();await new Promise(r=>setTimeout(r,40));
  assert.ok(dlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
  assert.equal(vmUpdates.length,1);
  assert.equal(vmUpdates[0].restrictions.length,2);
  assert.equal(vmUpdates[0].restrictions[0].direction,'FWD');
  assert.equal(vmUpdates[0].restrictions[0].timeFrames[0].fromTime,'07:00');
  assert.equal(vmUpdates[0].restrictions[0].timeFrames[0].toTime,'10:00');
  assert.equal(vmUpdates[0].restrictions[1].direction,'REV');
  assert.equal(vmUpdates[0].restrictions[1].timeFrames[0].fromTime,'17:00');
  assert.equal(vmUpdates[0].restrictions[1].timeFrames[0].toTime,'20:00');
  assert.equal(warnings.length,0,'No warnings allowed during Phase 5B split schedule flow');
 }

 // Phase 5C (4.0.0-beta.3): local rtmgr: presets 100% compatible with stable v3.2.0 (FORMAT=5).
 {
  assert.equal(a.PRESET_STORAGE_PREFIX,'rtmgr:');
  assert.equal(a.PRESET_FORMAT_VERSION,5);
  assert.equal(a.shouldInvertPresetDirection('A_TO_B','B_TO_A'),true);
  assert.equal(a.shouldInvertPresetDirection('B_TO_A','A_TO_B'),true);
  assert.equal(a.shouldInvertPresetDirection('TWO_WAY','A_TO_B'),false);
  assert.equal(a.invertRestrictionDirection('FWD'),'REV');
  assert.equal(a.invertRestrictionDirection('REV'),'FWD');
  assert.equal(a.invertRestrictionDirection('BOTH'),'BOTH');

  const mkMemStorage=()=>{
   const map=new Map();
   return {
    get length(){return map.size;},
    key:i=>[...map.keys()][i]??null,
    getItem:k=>map.has(k)?map.get(k):null,
    setItem:(k,v)=>map.set(k,String(v)),
    removeItem:k=>map.delete(k)
   };
  };
  const store=mkMemStorage();
  const sampleRule={
   defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
   timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'12:00',weekdays:['MONDAY','TUESDAY'],timeZone:null,repeatYearly:false,dayAlternation:null}],
   vehicleRules:{}
  };
  // 1) Normalize v3.2.0 FORMAT=5 preset (preserving calendarId) & legacy array preset.
  const v32Preset={
   formatVersion:5,legacy:false,sourceDirection:'A_TO_B',sourceDirectionLabel:'A→B',
   motorcycleDataCaptured:true,restrictions:[sampleRule],rawRestrictions:[{direction:'FWD'}],
   motorcycleConditions:[[]],calendarId:'cal-123'
  };
  const norm32=a.normalizeStoredPreset(v32Preset);
  assert.equal(norm32.formatVersion,5);
  assert.equal(norm32.sourceDirection,'A_TO_B');
  assert.equal(norm32.calendarId,'cal-123');
  assert.equal(norm32.restrictions.length,1);
  const normLegacy=a.normalizeStoredPreset([sampleRule]);
  assert.equal(normLegacy.legacy,true);
  assert.equal(normLegacy.sourceDirection,'UNKNOWN');
  assert.throws(()=>a.normalizeStoredPreset({restrictions:[]}),/preset_corrupt_error/);

  // 2) Storage CRUD with rtmgr: prefix.
  assert.equal(a.isValidPresetName(''),false);
  assert.equal(a.isValidPresetName('*Clipboard*'),false);
  assert.equal(a.isValidPresetName('ZTL Mattina'),true);
  a.writeLocalPreset(store,'ZTL Mattina',v32Preset);
  assert.deepEqual(a.listLocalPresets(store),['ZTL Mattina']);
  assert.equal(a.readLocalPreset(store,'ZTL Mattina').calendarId,'cal-123');
  a.renameLocalPreset(store,'ZTL Mattina','ZTL Centro');
  assert.deepEqual(a.listLocalPresets(store),['ZTL Centro']);
  a.deleteLocalPreset(store,'ZTL Centro');
  assert.deepEqual(a.listLocalPresets(store),[]);

  // 3) buildPresetFromSegment & buildPresetApplyPlan (auto-invert A_TO_B -> B_TO_A, conflict block, SAFE12 block).
  const oneWayA={id:801,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[sampleRule]};
  const oneWayB={id:802,isAtoB:false,isBtoA:true,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  const oneWayB2={id:803,isAtoB:false,isBtoA:true,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  const builtFromSeg=a.buildPresetFromSegment(oneWayA,null,{preserveCalendarId:'cal-keep'});
  assert.equal(builtFromSeg.formatVersion,5);
  assert.equal(builtFromSeg.sourceDirection,'A_TO_B');
  assert.equal(builtFromSeg.calendarId,'cal-keep');
  const mkE=seg=>({segment:seg,access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}});
  const invPlan=a.buildPresetApplyPlan(builtFromSeg,[mkE(oneWayB),mkE(oneWayB2)]);
  assert.equal(invPlan.status,'CANDIDATE_COMPLETE');
  assert.equal(invPlan.anyInverted,true);
  assert.equal(invPlan.segmentPlans[0].plan.candidateRestrictions[0].direction,'REV');
  assert.equal(invPlan.segmentPlans[1].plan.candidateRestrictions[0].direction,'REV');
  assert.deepEqual(invPlan.safe12,{restrictions:2,timeFrames:2,segmentCount:2,maxSegmentRestrictions:1,maxSegmentFrames:1,overLimit:false});
  // 4.0.9 (editor request): a preset with 20 time frames must apply to 20 selected segments.
  const twentyFrameRules=Array.from({length:20},(_,i)=>({...sampleRule,
   timeFrames:[{...sampleRule.timeFrames[0],fromTime:String(i+2).padStart(2,'0')+':00',toTime:String(i+2).padStart(2,'0')+':30',weekdays:['WEDNESDAY']}]}));
  const twentyFramePreset={...builtFromSeg,calendarId:null,restrictions:twentyFrameRules,
   rawRestrictions:twentyFrameRules.map(()=>({direction:'FWD'})),motorcycleConditions:twentyFrameRules.map(()=>[])};
  const twentySegs=Array.from({length:20},(_,i)=>mkE({...oneWayA,id:8100+i,restrictions:[]}));
  const plan20x20=a.buildPresetApplyPlan(twentyFramePreset,twentySegs);
  assert.equal(plan20x20.status,'CANDIDATE_COMPLETE','20-frame preset on 20 segments must be allowed');
  assert.equal(plan20x20.safe12.timeFrames,400);
  assert.equal(plan20x20.safe12.maxSegmentFrames,20);
  assert.equal(plan20x20.safe12.overLimit,false);
  assert.equal(a.evaluateControlledBatchWriteGate(plan20x20,twentySegs).allowed,true,'Batch gate must accept 20 x 20');
  // 21 frames on a single segment (1 existing + 20) is still blocked.
  const plan21onOne=a.buildPresetApplyPlan(twentyFramePreset,[mkE({...oneWayA,id:8200,restrictions:[{...sampleRule,timeFrames:[{...sampleRule.timeFrames[0],weekdays:['SUNDAY']}]}]})]);
  assert.equal(plan21onOne.status,'BLOCKED');
  assert.ok(plan21onOne.segmentPlans[0].plan.blockers.includes('conversion_overbudget'));
  // Conflict with existing rule on same direction & overlapping time -> blocked!
  const conflictPlan=a.buildPresetApplyPlan(builtFromSeg,[mkE(oneWayA)]);
  assert.equal(conflictPlan.status,'BLOCKED');
  assert.ok(conflictPlan.blockers.includes('preset_conflict_blocked'));
  // Non-overlapping existing rule on same segment -> preserved + added!
  const nonOverlapSeg={...oneWayA,id:804,restrictions:[{
   ...sampleRule,timeFrames:[{startDate:null,endDate:null,fromTime:'14:00',toTime:'18:00',weekdays:['MONDAY'],timeZone:null,repeatYearly:false,dayAlternation:null}]
  }]};
  const okMergePlan=a.buildPresetApplyPlan(builtFromSeg,[mkE(nonOverlapSeg)]);
  assert.equal(okMergePlan.status,'CANDIDATE_COMPLETE');
  assert.equal(okMergePlan.segmentPlans[0].plan.candidateRestrictions.length,2);

  // 4) Fake-DOM end-to-end test: save preset from segment -> select 2 segments -> open Preview & Apply -> APPLIED_PENDING -> rename & delete.
  const mkEl=(tag,doc)=>{
   const el={
    tagName:String(tag||'div').toUpperCase(),id:'',textContent:'',value:'',type:'',checked:false,disabled:false,hidden:false,
    open:false,style:{cssText:''},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===doc.body)return true;p=p.parentElement;}return false;},
    get innerText(){return this.textContent;},
    get previousElementSibling(){if(!this.parentElement)return null;const i=this.parentElement.children.indexOf(this);return i>0?this.parentElement.children[i-1]:null;},
    append(...items){for(const it of items){if(typeof it==='string')continue;it.parentElement=this;this.children.push(it);}},
    replaceChildren(...items){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...items);},
    remove(){if(!this.parentElement)return;const i=this.parentElement.children.indexOf(this);if(i>=0)this.parentElement.children.splice(i,1);this.parentElement=null;},
    insertAdjacentElement(pos,n){if(pos!=='afterend'||!this.parentElement)return;const i=this.parentElement.children.indexOf(this);n.parentElement=this.parentElement;this.parentElement.children.splice(i+1,0,n);},
    addEventListener(ev,fn){(this.listeners[ev]||=[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({stopPropagation(){},preventDefault(){}});},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},removeAttribute(k){delete this.attrs[k];},
    getClientRects(){return [{width:10,height:10}];},
    closest(){return null;},
    showModal(){this.open=true;},close(){this.open=false;},focus(){},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc={
   hidden:false,body:null,
   createElement(t){return mkEl(t,this);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   getElementById(id){return this.body.querySelector('#'+id);},
   querySelectorAll(s){return this.body.querySelectorAll(s);}
  };
  fakeDoc.body=mkEl('body',fakeDoc);
  const tabPane=mkEl('div',fakeDoc);const tabLabel=mkEl('span',fakeDoc);
  fakeDoc.body.append(tabPane,tabLabel);
  const segDb=new Map([
   [801,JSON.parse(JSON.stringify(oneWayA))],
   [802,JSON.parse(JSON.stringify(oneWayB))],
   [803,JSON.parse(JSON.stringify(oneWayB2))]
  ]);
  let selIds=[801];
  const vmUpdates=[];
  const vmStorage=mkMemStorage();
  const fakeSdk={
   Sidebar:{registerScriptTab:async()=>({tabPane,tabLabel})},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Editing:{getSelection:async()=>({objectType:'segment',ids:selIds}),undo:async()=>{}},
   DataModel:{
    Segments:{
     getById:async({segmentId})=>segDb.has(segmentId)?JSON.parse(JSON.stringify(segDb.get(segmentId))):null,
     getAddress:async()=>({country:{id:1,name:'Italy'}}),
     hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
     updateSegment:async({segmentId,restrictions})=>{
      vmUpdates.push({segmentId,restrictions:JSON.parse(JSON.stringify(restrictions))});
      segDb.get(segmentId).restrictions=JSON.parse(JSON.stringify(restrictions)).map(r=>({...r,editable:true}));
     }
    },
    Countries:{getById:async()=>({restrictionSubscriptions:[]})}
   }
  };
  let refreshCb=null;
  const warnings=[];
  const sandbox={
   window:{},document:fakeDoc,
   unsafeWindow:{
    getWmeSdk:()=>fakeSdk,
    localStorage:vmStorage,
    confirm:()=>true,
    prompt:()=>'Test_5C_Renamed',
    W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
   },
   console:{warn:(...args)=>warnings.push(args.join(' '))},
   setTimeout,clearTimeout,
   setInterval:fn=>{refreshCb=fn;return 1;},
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sandbox.window=sandbox.unsafeWindow;
  vm.runInNewContext(src,sandbox,{filename:file});
  await new Promise(r=>setTimeout(r,30));
  const rootEl=fakeDoc.getElementById('rm-guided-alpha-root');
  // Save preset from segment 801.
  const nameIn=rootEl.querySelectorAll('input').find(i=>i.dataset?.guidedPresetNameInput==='true');
  nameIn.value='Test_5C';
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetSaveBtn==='true').click();
  assert.deepEqual(a.listLocalPresets(vmStorage),['Test_5C']);
  // Switch selection to [802, 803] (opposite one-way B_TO_A) and open Preview & Apply.
  selIds=[802,803];
  await refreshCb();
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,30));
  const dlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.ok(dlg&&dlg.open&&dlg.dataset?.guidedPresetPreview==='true','Preset apply preview modal must open');
  assert.ok(dlg.querySelectorAll('p').some(p=>p.dataset?.guidedPresetInverted==='true'),'Modal must inform editor of automatic direction inversion');
  const cb=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  const ap=dlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
  cb.checked=true;for(const fn of (cb.listeners.change||[]))fn({});
  ap.click();await new Promise(r=>setTimeout(r,40));
  assert.ok(dlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
  assert.equal(vmUpdates.length,2);
  assert.equal(vmUpdates[0].restrictions[0].direction,'REV');
  assert.equal(vmUpdates[1].restrictions[0].direction,'REV');
  dlg.close();
  // 4.0.8 / 4.0.18: after applying Test_5C to [802, 803], multi launch button says "Modifica restrizione guidata (2 segmenti)"
  // and opens directly in preloaded EDIT mode; "+ Aggiungi nuova restrizione" opens CREATE mode with saved presets.
  const multiLaunch5C=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedMultiLaunch==='true');
  assert.equal(multiLaunch5C.textContent,a.labels.launch_existing[0]+' (2 '+a.labels.multi_launch_suffix[0]+')');
  multiLaunch5C.click();
  await new Promise(r=>setTimeout(r,30));
  let wdlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.ok(wdlg&&wdlg.open&&wdlg.querySelectorAll('div').some(d=>d.dataset?.guidedActionBanner==='EDIT'),
   'Clicking multi launch on 2 segments with 1 shared restriction must open preloaded EDIT mode');
  assert.equal(wdlg.querySelectorAll('div').some(d=>d.dataset?.guidedWizardPreset==='true'),false,
   'Preset box must stay hidden in EDIT mode');
  const addNew5C=wdlg.querySelectorAll('button').find(b=>b.dataset?.guidedAddNewBtn==='true');
  assert.ok(addNew5C,'EDIT banner must expose "+ Aggiungi nuova restrizione"');
  addNew5C.click();
  await new Promise(r=>setTimeout(r,30));
  wdlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  const wBox=wdlg.querySelectorAll('div').find(d=>d.dataset?.guidedWizardPreset==='true');
  assert.ok(wBox,'Wizard step 1 must offer saved presets in creation mode');
  const wSel=wBox.querySelectorAll('select').find(x=>x.dataset?.guidedWizardPresetSelect==='true');
  const wApply=wBox.querySelectorAll('button').find(b=>b.dataset?.guidedWizardPresetApply==='true');
  assert.equal(wApply.disabled,true,'Apply must stay disabled until a preset is chosen');
  wSel.value='Test_5C';for(const fn of (wSel.listeners.change||[]))fn({});
  assert.equal(wApply.disabled,false);
  wApply.click();await new Promise(r=>setTimeout(r,30));
  wdlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.ok(wdlg&&wdlg.open&&wdlg.dataset?.guidedPresetPreview==='true','Wizard preset must open the existing preset preview');
  assert.ok(wdlg.querySelectorAll('div').some(d=>d.dataset?.guidedPlanStatus==='true'),'Preview must show the apply plan');
  const backBtn=wdlg.querySelectorAll('button').find(b=>b.dataset?.guidedPresetBackToWizard==='true');
  assert.ok(backBtn,'Preview opened from the wizard must offer a way back');
  backBtn.click();await new Promise(r=>setTimeout(r,30));
  wdlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.ok(wdlg&&wdlg.open&&wdlg.dataset?.guidedPresetPreview!=='true','Back must reopen the guided wizard');
  assert.ok(wdlg.querySelectorAll('div').some(d=>d.dataset?.guidedWizardPreset==='true'),'Reopened wizard must be on step 1');
  wdlg.close();
  // Preview opened from the sidebar has no "back to wizard" button.
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,30));
  wdlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.equal(wdlg.querySelectorAll('button').some(b=>b.dataset?.guidedPresetBackToWizard==='true'),false);
  wdlg.close();
  // Rename and then delete preset.
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetRenameBtn==='true').click();
  assert.deepEqual(a.listLocalPresets(vmStorage),['Test_5C_Renamed']);
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetDeleteBtn==='true').click();
  assert.deepEqual(a.listLocalPresets(vmStorage),[]);
  // 4.0.8 / 4.0.18: no saved presets -> no empty preset box in wizard step 1 (CREATE mode).
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedMultiLaunch==='true').click();
  await new Promise(r=>setTimeout(r,30));
  fakeDoc.getElementById('rm-guided-alpha-dialog').querySelectorAll('button').find(b=>b.dataset?.guidedAddNewBtn==='true').click();
  await new Promise(r=>setTimeout(r,30));
  const emptyDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.equal(emptyDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWizardPreset==='true'),false,'No preset box without saved presets');
  emptyDlg.close();
  assert.equal(warnings.length,0,'No warnings allowed during Phase 5C preset flows');
 }

 // Phase 5D (4.0.0-beta.4): Advanced calendars (rmcal:), Nager.Holidays, expiry/renewal,
 // linked preset expansion, safe "Apply calendar only", and Step 7 saved-calendar flow.
 {
  // 1. Calendar math & Italian holidays (including Oct 4 from 2026)
  assert.equal(a.calGregorianEaster(2026),'2026-04-05');
  assert.ok(!a.calItalianHolidays(2025).includes('2025-10-04'),'Oct 4 San Francesco starts in 2026');
  assert.ok(a.calItalianHolidays(2026).includes('2026-10-04'),'Oct 4 San Francesco must be included from 2026');
  assert.equal(a.calNthWeekdayDate(2026,5,'SUNDAY',2),'2026-05-10');
  assert.equal(a.calMonthlyRuleDate({kind:'monthly_nth_weekday',ordinal:1,weekday:'MONDAY'},'2026-06'),'2026-06-01');
  assert.equal(a.calMonthlyRuleDate({kind:'monthly_day',dayOfMonth:31},'2026-02'),null,'Months without day 31 are skipped like v3.2.0');
  assert.equal(a.calMonthlyRuleDate({kind:'monthly_day',dayOfMonth:31},'2026-01'),'2026-01-31');

  // 2. normalizeStoredCalendar & expandCalendarFrames with exclusions, local holidays, and holidaySnapshot
  const rangedCal=a.normalizeStoredCalendar({
   name:'ZTL Feriale IT',
   timeZone:'Europe/Rome',
   startDate:'2026-05-01',
   endDate:'2026-05-31',
   repeatYearly:false,
   slots:[{weekdays:['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'],allDay:false,fromTime:'08:00',toTime:'18:00'}],
   holidaySelectionEnabled:true,
   holidayCountry:'IT',
   holidayRegion:'',
   holidaySnapshot:{
    country:'IT',region:'',firstYear:2026,lastYear:2026,
    dates:['2026-05-01'],fetchedAt:'2026-01-01T00:00:00Z',
    periodStart:'2026-05-01',periodEnd:'2026-05-31'
   },
   localAnnualHolidays:[{name:'Santo Patrono',month:5,day:15}],
   excludedRanges:[{startDate:'2026-05-20',endDate:'2026-05-21',label:'Lavori'}],
   specialRules:[]
  });
  const rangedFrames=a.expandCalendarFrames(rangedCal);
  assert.equal(rangedFrames.length,3,'May 1 (Fri), May 15 (Fri), and May 20-21 (Wed-Thu) must split May into 3 weekday frames');
  assert.equal(rangedFrames[0].startDate,'2026-05-02');
  assert.equal(rangedFrames[0].endDate,'2026-05-14');
  assert.equal(rangedFrames[1].startDate,'2026-05-16');
  assert.equal(rangedFrames[1].endDate,'2026-05-19');
  assert.equal(rangedFrames[2].startDate,'2026-05-22');
  assert.equal(rangedFrames[2].endDate,'2026-05-31');

  // 3. Legacy IT compatibility (v3.2.0 excludeNationalHolidays without holidaySnapshot)
  const legacyItCal=a.normalizeStoredCalendar({
   name:'Legacy IT',
   timeZone:'Europe/Rome',
   startDate:'2026-04-20',
   endDate:'2026-05-05',
   slots:[{weekdays:['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'],allDay:true}],
   holidayCountry:'IT',
   excludeNationalHolidays:true,
   specialRules:[]
  });
  assert.ok(legacyItCal.holidaySnapshot.dates.includes('2026-05-01'));
  assert.ok(a.expandCalendarFrames(legacyItCal).length>=2);

  // 4. Special recurrences (monthly_nth_weekday, monthly_day, nth_weekday, easter) + SAFE12 >12 guard
  const monthlyCal=a.normalizeStoredCalendar({
   name:'Pulizia Mensile',
   timeZone:'Europe/Rome',
   slots:[],
   specialRules:[{kind:'monthly_nth_weekday',ordinal:1,weekday:'MONDAY',allDay:false,fromTime:'06:00',toTime:'09:00'}],
   monthlyWindowStart:'2026-01',
   monthlyWindowMonths:4
  });
  const monthlyFrames=a.expandCalendarFrames(monthlyCal);
  assert.equal(monthlyFrames.length,4);
  assert.equal(monthlyFrames[0].startDate,'2026-01-05');
  assert.equal(monthlyFrames[3].startDate,'2026-04-06');

  const easterCal=a.normalizeStoredCalendar({
   name:'Pasquetta',
   timeZone:'Europe/Rome',
   slots:[],
   specialRules:[{kind:'easter',offsetDays:1,allDay:true}],
   specialStartYear:2026,
   specialEndYear:2027
  });
  const easterFrames=a.expandCalendarFrames(easterCal);
  assert.equal(easterFrames.length,2);
  assert.equal(easterFrames[0].startDate,'2026-04-06');

  assert.throws(()=>a.expandCalendarFrames({
   name:'Too Many Frames',
   timeZone:'Europe/Rome',
   slots:[],
   specialRules:[
    {kind:'monthly_day',dayOfMonth:1,allDay:true},
    {kind:'monthly_day',dayOfMonth:15,allDay:true}
   ],
   monthlyWindowStart:'2026-01',
   monthlyWindowMonths:11
  }),/conversion_overbudget/,'22 generated frames must be rejected by SAFE20');

  // 5. Expiry alerts & assisted monthly renewal
  const alerts=a.collectCalendarExpiryAlerts([monthlyCal],'2026-03-25');
  assert.equal(alerts.length,1,'Calendar expiring 2026-04-06 must alert on 2026-03-25');
  assert.equal(alerts[0].expired,false);
  assert.equal(alerts[0].monthly,true);
  assert.equal(alerts[0].date,'2026-04-06');
  const renewed=a.buildRenewedMonthlyCalendar(monthlyCal,'2026-03-25');
  assert.equal(renewed.monthlyWindowStart,'2026-05');
  assert.equal(renewed.monthlyWindowMonths,4);

  // 6. Nager.Holidays API mock (fetchPublicHolidays + buildHolidaySnapshotFromApi)
  await assert.rejects(()=>a.fetchPublicHolidays('IT',2026,null),/cal_network_denied/);
  const requestedUrls=[];
  const mockGm=opts=>{
   requestedUrls.push(opts.url);
   opts.onload({
    status:200,
    responseText:JSON.stringify([
     {date:'2026-01-01',global:true,counties:null},
     {date:'2026-05-01',global:true,counties:null},
     {date:'2026-06-24',global:false,counties:['IT-52']}
    ])
   });
  };
  const snapIT=await a.buildHolidaySnapshotFromApi('it','','2026-01-01','2026-12-31',(cc,y)=>a.fetchPublicHolidays(cc,y,mockGm));
  assert.deepEqual(requestedUrls,['https://nagerholidays.com/api/v4/Holidays/IT/2026']);
  assert.ok(snapIT.dates.includes('2026-01-01'));
  assert.ok(snapIT.dates.includes('2026-10-04'),'IT national snapshot must supplement Oct 4 from 2026');
  assert.ok(!snapIT.dates.includes('2026-06-24'),'Regional holiday excluded when no region is set');
  await assert.rejects(
   ()=>a.fetchPublicHolidays('IT',2026,opts=>opts.onload({status:500,responseText:'err'})),
   /cal_network_error/
  );

  // 7. Storage CRUD (rmcal:) + automatic unlinking of presets referencing deleted calendar
  const calMap=new Map();
  const calStorage={
   get length(){return calMap.size;},
   key:i=>Array.from(calMap.keys())[i]??null,
   getItem:k=>calMap.has(k)?calMap.get(k):null,
   setItem:(k,v)=>calMap.set(k,String(v)),
   removeItem:k=>calMap.delete(k)
  };
  const savedCal=a.writeLocalCalendar(calStorage,rangedCal);
  assert.ok(/^cal-/.test(savedCal.id));
  assert.equal(a.listLocalCalendars(calStorage).length,1);
  assert.equal(a.readLocalCalendar(calStorage,savedCal.id).name,'ZTL Feriale IT');

  const mkRule=(dir,fromTime,toTime,editable=true,weekdays=['MONDAY'])=>({
   defaultType:'FREE',description:null,direction:dir,laneScope:'WHOLE_SEGMENT',laneType:null,editable,
   vehicleRules:{BLOCKED:[{vehicleTypes:['TAXI'],minPassengers:0,licensePlateRule:null,subscriptions:[]}]},
   timeFrames:[{weekdays,fromTime,toTime,startDate:null,endDate:null,repeatYearly:false,dayAlternation:null,timeZone:null}]
  });
  const mkLockedRule=(dir)=>({
   defaultType:'BLOCKED',description:'Locked',direction:dir,laneScope:'WHOLE_SEGMENT',laneType:null,editable:false,
   vehicleRules:{},
   timeFrames:[{weekdays:['SUNDAY'],fromTime:null,toTime:null,startDate:null,endDate:null,repeatYearly:false,dayAlternation:null,timeZone:null}]
  });
  const srcSeg={
   id:901,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   restrictions:[mkRule('FWD','08:00','10:00',true,['MONDAY'])]
  };
  const linkedPreset=a.buildPresetFromSegment(srcSeg,null,{preserveCalendarId:savedCal.id});
  a.writeLocalPreset(calStorage,'PresetConCal',linkedPreset);
  assert.equal(a.readLocalPreset(calStorage,'PresetConCal').calendarId,savedCal.id);

  // 8. buildPresetApplyPlan with linked calendar expands calendar frames onto preset template
  const dstSeg={id:902,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  const presetCalPlan=a.buildPresetApplyPlan(
   linkedPreset,
   [{segment:dstSeg,access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}],
   {calendar:savedCal}
  );
  assert.equal(presetCalPlan.status,'CANDIDATE_COMPLETE');
  assert.equal(presetCalPlan.segmentPlans[0].plan.addition.candidateRestrictions.length,3,
   'Linked calendar must expand its 3 frames into 3 restrictions matching v3.2.0');

  // 9. buildCalendarOnlyApplyPlan (fail-closed on editable:false, 2 editable segments, empty segment block, SAFE20 global block)
  const segEditableAndLocked={
   id:910,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,
   restrictions:[mkRule('FWD','08:00','10:00',true,['MONDAY']),mkLockedRule('REV')]
  };
  const lockedCalOnly=a.buildCalendarOnlyApplyPlan(savedCal,[
   {segment:segEditableAndLocked,access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}
  ]);
  assert.equal(lockedCalOnly.status,'BLOCKED','Segment with editable:false must be blocked fail-closed');
  assert.ok(lockedCalOnly.blockers.includes('preservation_field_permission'));

  const segEditable1={
   id:910,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,
   restrictions:[mkRule('FWD','08:00','10:00',true,['MONDAY'])]
  };
  const segEditable2={
   id:911,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   restrictions:[mkRule('FWD','09:00','12:00',true,['TUESDAY'])]
  };
  const calOnlyPlan=a.buildCalendarOnlyApplyPlan(savedCal,[
   {segment:segEditable1,access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}},
   {segment:segEditable2,access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}
  ]);
  assert.equal(calOnlyPlan.status,'CANDIDATE_COMPLETE');
  assert.equal(calOnlyPlan.segmentPlans[0].plan.addition.candidateRestrictions.length,3,'editable:true restriction expands to 3 calendar frames');
  assert.equal(calOnlyPlan.segmentPlans[1].plan.addition.candidateRestrictions.length,3);
  assert.equal(calOnlyPlan.safe12.timeFrames,6,'3 + 3 = 6 total frames');

  const emptyCalOnly=a.buildCalendarOnlyApplyPlan(savedCal,[
   {segment:dstSeg,access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}
  ]);
  assert.equal(emptyCalOnly.status,'BLOCKED');
  assert.ok(emptyCalOnly.blockers.includes('cal_empty_segment_error'));

  // 4.0.9: SAFE20 is per segment: 4 frames x 6 segments = 24 in total is allowed (4 per segment).
  const sixSegEntries=[1,2,3,4,5,6].map(n=>({
   segment:{...segEditable2,id:920+n},
   access:{hasPermissions:true,isRoadTypeDrivable:true},
   isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}
  }));
  const spreadCalOnly=a.buildCalendarOnlyApplyPlan(monthlyCal,sixSegEntries);
  assert.equal(spreadCalOnly.status,'CANDIDATE_COMPLETE');
  assert.equal(spreadCalOnly.safe12.overLimit,false,'24 frames spread over 6 segments must fit SAFE20');
  assert.equal(spreadCalOnly.safe12.timeFrames,24);
  assert.equal(spreadCalOnly.safe12.maxSegmentFrames,4);
  // More than 20 segments is still blocked.
  const twentyOneEntries=Array.from({length:21},(_,n)=>({...sixSegEntries[0],segment:{...segEditable2,id:950+n}}));
  const overSafe20CalOnly=a.buildCalendarOnlyApplyPlan(monthlyCal,twentyOneEntries);
  assert.equal(overSafe20CalOnly.status,'BLOCKED');
  assert.ok(overSafe20CalOnly.safe12.overLimit,'21 segments must exceed SAFE20');

  // 10. serializeDraftForSdk & previewRestrictionConflicts with savedCalendarFrames
  const draftWithCal=a.serializeDraftForSdk(
   {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['TAXI']},
   dstSeg,
   {startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[{fromTime:'08:00',toTime:'18:00'}]},
   {},{},{enabled:false,conditions:[]},
   {savedCalendarFrames:rangedFrames}
  );
  assert.equal(draftWithCal.status,'CANDIDATE_READY');
  assert.equal(draftWithCal.candidateRestrictions.length,3);
  const conflictWithCal=a.previewRestrictionConflicts(
   {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['TAXI']},
   dstSeg,
   {startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[{fromTime:'08:00',toTime:'18:00'}]},
   {savedCalendarFrames:rangedFrames}
  );
  assert.equal(conflictWithCal.status,'NONE');

  // Deleting calendar unlinks referencing presets
  a.deleteLocalCalendar(calStorage,savedCal.id);
  assert.equal(a.listLocalCalendars(calStorage).length,0);
  assert.equal(a.readLocalPreset(calStorage,'PresetConCal').calendarId,null,'Deleting calendar must unlink preset calendarId');

  // 11. Fake-DOM end-to-end test: create calendar -> link to preset -> apply preset -> apply calendar only -> Step 7 saved calendar -> delete calendar
  const vmStoreMap=new Map();
  const vmStorage={
   get length(){return vmStoreMap.size;},
   key:i=>Array.from(vmStoreMap.keys())[i]??null,
   getItem:k=>vmStoreMap.has(k)?vmStoreMap.get(k):null,
   setItem:(k,v)=>vmStoreMap.set(k,String(v)),
   removeItem:k=>vmStoreMap.delete(k)
  };
  const mkEl=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
    textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===fakeDoc.body)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},
    getAttribute(k){return this.attrs[k]??null;},
    closest(){return null;},
    getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
    showModal(){this.open=true;},
    close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc={
   hidden:false,body:null,
   createElement(t){return mkEl(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   getElementById(id){return this.body.querySelector('#'+id);},
   querySelectorAll(s){return this.body.querySelectorAll(s);}
  };
  fakeDoc.body=mkEl('body');
  const paneEl=fakeDoc.createElement('div');
  fakeDoc.body.append(paneEl);
  const seg1={
   id:951,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   restrictions:[mkRule('FWD','08:00','10:00',true,['MONDAY'])]
  };
  const seg2={
   id:952,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   restrictions:[]
  };
  const seg3={
   id:953,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,
   restrictions:[mkRule('FWD','07:00','09:00',true,['WEDNESDAY'])]
  };
  const segsById=new Map([[951,seg1],[952,seg2],[953,seg3]]);
  let selIds=[951];
  const vmUpdates=[];
  const fakeSdk={
   Sidebar:{registerScriptTab:async()=>({tabLabel:fakeDoc.createElement('span'),tabPane:paneEl})},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Editing:{
    getSelection:async()=>({objectType:'segment',ids:[...selIds]}),
    undo:async()=>{}
   },
   DataModel:{
    Segments:{
     getById:async({segmentId})=>segsById.get(segmentId)||null,
     getAddress:async()=>({country:{id:1,name:'Italy',abbr:'IT'}}),
     hasPermissions:async()=>true,
     isTollSegment:async()=>false,
     isRoadTypeDrivable:async()=>true,
     updateSegment:async({segmentId,restrictions})=>{
      vmUpdates.push({segmentId,restrictions});
      const target=segsById.get(segmentId);
      if(target)target.restrictions=restrictions.map(r=>({
       ...r,editable:r.editable===false?false:true
      }));
     }
    },
    Countries:{getById:async()=>({restrictionSubscriptions:[]})}
   }
  };
  let refreshCb=null;
  const warnings=[];
  const sandbox={
   window:{},document:fakeDoc,
   unsafeWindow:{
    getWmeSdk:()=>fakeSdk,
    localStorage:vmStorage,
    confirm:()=>true,
    W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
   },
   console:{warn:(...args)=>warnings.push(args.join(' '))},
   setTimeout,clearTimeout,
   setInterval:fn=>{refreshCb=fn;return 1;},
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sandbox.window=sandbox.unsafeWindow;
  vm.runInNewContext(src,sandbox,{filename:file});
  await new Promise(r=>setTimeout(r,30));
  const rootEl=fakeDoc.getElementById('rm-guided-alpha-root');

  // Create calendar via editor modal
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarNewBtn==='true').click();
  const edDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.ok(edDlg&&edDlg.open&&edDlg.dataset?.guidedCalendarEditor==='true','Calendar editor dialog must open');
  assert.equal(edDlg.dataset.guidedCalStep,'type','New calendar wizard must start from the type question');
  assert.equal(calWiz.find(edDlg,'button',b=>b.dataset?.guidedCalSaveBtn==='true'),undefined,'New calendars save only at the summary');
  calWiz.next(edDlg);
  assert.equal(edDlg.dataset.guidedCalStep,'period');
  const nxt5D=calWiz.find(edDlg,'button',b=>b.dataset?.guidedCalNext==='true');
  assert.equal(nxt5D.disabled,true,'Next must stay disabled until the calendar has a name');
  assert.equal(calWiz.err(edDlg),a.labels.cal_wiz_err_name[0]);
  calWiz.set(edDlg,'guidedCalName','true','Cal_5D_Test');
  assert.equal(nxt5D.disabled,false,'Typing the name must enable Next in place');
  calWiz.to(edDlg,'summary');
  assert.ok(calWiz.find(edDlg,'div',d=>d.dataset?.guidedCalSummary==='true'),'Summary card must be shown');
  calWiz.save(edDlg);
  const calsAfterSave=a.listLocalCalendars(vmStorage);
  assert.equal(calsAfterSave.length,1);
  assert.equal(calsAfterSave[0].name,'Cal_5D_Test');

  // Save preset from seg1 and link calendar to it
  const pNameIn=rootEl.querySelectorAll('input').find(i=>i.dataset?.guidedPresetNameInput==='true');
  pNameIn.value='Preset_5D';
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetSaveBtn==='true').click();
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarLinkBtn==='true').click();
  assert.equal(a.readLocalPreset(vmStorage,'Preset_5D').calendarId,calsAfterSave[0].id);

  // Switch to seg2 (empty) and apply preset with linked calendar
  selIds=[952];
  await refreshCb();
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,30));
  const pDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.ok(pDlg.querySelectorAll('p').some(p=>p.dataset?.guidedPresetCalendarNote==='true'),'Preset preview must show linked calendar notice');
  const pCb=pDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  pCb.checked=true;for(const fn of (pCb.listeners.change||[]))fn({});
  pDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  assert.ok(pDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
  assert.equal(vmUpdates.length,1);
  assert.equal(vmUpdates[0].restrictions[0].timeFrames[0].fromTime,'08:00');
  assert.equal(vmUpdates[0].restrictions[0].timeFrames[0].toTime,'18:00');
  pDlg.close();

  // Switch to [951, 953] and run "Apply calendar only"
  selIds=[951,953];
  await refreshCb();
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,30));
  const cDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  assert.ok(cDlg&&cDlg.open&&cDlg.dataset?.guidedCalendarApplyPreview==='true','Calendar-only preview must open');
  const cCb=cDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  cCb.checked=true;for(const fn of (cCb.listeners.change||[]))fn({});
  cDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  assert.ok(cDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
  assert.equal(vmUpdates.length,3,'Calendar-only batch must update both seg 951 and seg 953');
  assert.equal(vmUpdates[2].restrictions.length,1,'Seg 953 must have its editable restriction updated');
  assert.equal(vmUpdates[2].restrictions[0].timeFrames[0].toTime,'18:00');
  cDlg.close();

  // Wizard Step 7 saved calendar flow on fresh empty seg 954
  const seg4={id:954,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  segsById.set(954,seg4);
  selIds=[954];
  await refreshCb();
  rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
  await new Promise(r=>setTimeout(r,20));
  const wDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  const wNext=()=>wDlg.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
  wNext().click();await new Promise(r=>setTimeout(r,20)); // step 0 -> 3
  wNext().click();await new Promise(r=>setTimeout(r,20)); // step 3 -> 4 (BLOCKED)
  wNext().click();await new Promise(r=>setTimeout(r,20)); // step 4 -> 7
  const step7Sel=wDlg.querySelectorAll('select').find(s=>s.dataset?.guidedStep7Calendar==='true');
  assert.ok(step7Sel,'Step 7 must show saved calendar selector');
  step7Sel.value=calsAfterSave[0].id;
  for(const fn of (step7Sel.listeners.change||[]))fn({});
  wNext().click();await new Promise(r=>setTimeout(r,30)); // step 7 -> 6
  assert.ok(wDlg.querySelectorAll('p').some(p=>p.dataset?.guidedSavedCalSummary==='true'),'Step 6 must display saved calendar summary');
  const wCb=wDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  wCb.checked=true;for(const fn of (wCb.listeners.change||[]))fn({});
  wDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  assert.ok(wDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'));
  assert.equal(vmUpdates.length,4);
  assert.equal(vmUpdates[3].restrictions[0].timeFrames[0].toTime,'18:00');
  wDlg.close();

  // Delete calendar from sidebar and verify preset is unlinked
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarDeleteBtn==='true').click();
  assert.equal(a.listLocalCalendars(vmStorage).length,0);
  assert.equal(a.readLocalPreset(vmStorage,'Preset_5D').calendarId,null);
  assert.equal(warnings.length,0,'No warnings allowed during Phase 5D calendar flows');
 }

 // Phase 5E (4.0.0-beta.5): 100% v3.2.0-compatible JSON backup export/import
 {
  assert.equal(a.BACKUP_VERSION,1);
  assert.equal(a.BACKUP_FILENAME,'wme-restrictions-calendars.json');

  const mkStorage=()=>{
   const m=new Map();
   return {
    map:m,
    get length(){return m.size;},
    key:i=>Array.from(m.keys())[i]??null,
    getItem:k=>m.has(k)?m.get(k):null,
    setItem:(k,v)=>m.set(k,String(v)),
    removeItem:k=>m.delete(k)
   };
  };
  const srcStore=mkStorage();
  const cal=a.writeLocalCalendar(srcStore,{
   id:'cal-5e-test01',
   name:'Calendario 5E',
   timeZone:'Europe/Rome',
   startDate:null,endDate:null,repeatYearly:false,
   slots:[{weekdays:['MONDAY','TUESDAY'],allDay:false,fromTime:'08:00',toTime:'18:00'}],
   holidaySelectionEnabled:false,excludedRanges:[],holidayCountry:'',holidayRegion:'',holidayLocality:'',
   holidaySnapshot:null,localAnnualHolidays:[],specialRules:[]
  });
  const sampleRule={
   defaultType:'FREE',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
   vehicleRules:{BLOCKED:[{vehicleTypes:['TAXI'],minPassengers:0,licensePlateRule:null,subscriptions:[]}]},
   timeFrames:[{weekdays:['MONDAY'],fromTime:'08:00',toTime:'10:00',startDate:null,endDate:null,repeatYearly:false,dayAlternation:null,timeZone:null}]
  };
  const presetPayload=a.buildPresetFromSegment(
   {id:990,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[sampleRule]},
   null,{preserveCalendarId:cal.id}
  );
  a.writeLocalPreset(srcStore,'Preset_5E',presetPayload);

  // 1. Export bundle matches v3.2.0 schema (rmBackupVersion=1, presets, calendars)
  const exported=a.buildBackupPayload(srcStore);
  assert.equal(exported.rmBackupVersion,1);
  assert.deepEqual(Object.keys(exported.presets),['Preset_5E']);
  assert.equal(exported.presets.Preset_5E.calendarId,'cal-5e-test01');
  assert.equal(exported.calendars.length,1);
  assert.equal(exported.calendars[0].id,'cal-5e-test01');

  // 2. Round-trip parse & apply onto destination storage (preserves unrelated local items)
  const dstStore=mkStorage();
  a.writeLocalPreset(dstStore,'LocalOnly',presetPayload);
  const parsedBundle=a.parseBackupPayload(JSON.stringify(exported));
  assert.equal(parsedBundle.format,'bundle');
  assert.equal(parsedBundle.presets.length,1);
  assert.equal(parsedBundle.calendars.length,1);
  const conflictsBefore=a.inspectBackupConflicts(dstStore,parsedBundle);
  assert.deepEqual(conflictsBefore,{presetOverwrites:0,calendarOverwrites:0,totalPresets:1,totalCalendars:1});
  const applied=a.applyParsedBackup(dstStore,parsedBundle);
  assert.deepEqual(applied,{presets:1,calendars:1});
  assert.deepEqual(a.listLocalPresets(dstStore),['LocalOnly','Preset_5E']);
  assert.equal(a.readLocalPreset(dstStore,'Preset_5E').calendarId,'cal-5e-test01');
  assert.equal(a.readLocalCalendar(dstStore,'cal-5e-test01').name,'Calendario 5E');
  const conflictsAfter=a.inspectBackupConflicts(dstStore,parsedBundle);
  assert.deepEqual(conflictsAfter,{presetOverwrites:1,calendarOverwrites:1,totalPresets:1,totalCalendars:1});

  // 3. Legacy flat preset map import (pre-3.2 backup format)
  const legacyParsed=a.parseBackupPayload(JSON.stringify({LegacyRule:[sampleRule]}));
  assert.equal(legacyParsed.format,'legacy');
  assert.equal(legacyParsed.presets.length,1);
  assert.equal(legacyParsed.calendars.length,0);
  a.applyParsedBackup(dstStore,legacyParsed);
  assert.ok(a.listLocalPresets(dstStore).includes('LegacyRule'));

  // 4. Atomic rejection tests (invalid JSON, empty, *Clipboard*, missing/duplicate cal id, SAFE20 overflow)
  assert.throws(()=>a.parseBackupPayload('{bad json'),/backup_invalid_json/);
  assert.throws(()=>a.parseBackupPayload('[]'),/backup_invalid_json/);
  assert.throws(()=>a.parseBackupPayload(JSON.stringify({rmBackupVersion:1,presets:{},calendars:[]})),/backup_empty_error/);
  assert.throws(()=>a.parseBackupPayload(JSON.stringify({rmBackupVersion:1,presets:{'*Clipboard*':presetPayload},calendars:[]})),/backup_invalid_preset/);
  assert.throws(()=>a.parseBackupPayload(JSON.stringify({
   rmBackupVersion:1,presets:{},calendars:[{...cal,id:null}]
  })),/backup_invalid_calendar/);
  assert.throws(()=>a.parseBackupPayload(JSON.stringify({
   rmBackupVersion:1,presets:{},calendars:[cal,cal]
  })),/backup_duplicate_calendar_id/);
  assert.throws(()=>a.parseBackupPayload(JSON.stringify({
   rmBackupVersion:1,presets:{},calendars:[{
    id:'cal-over20',name:'Over20',timeZone:'Europe/Rome',slots:[],
    specialRules:[{kind:'monthly_day',dayOfMonth:1,allDay:true},{kind:'monthly_day',dayOfMonth:15,allDay:true}],
    monthlyWindowStart:'2026-01',monthlyWindowMonths:11
   }]
  })),/backup_invalid_calendar/);

  // 5. Fake-DOM end-to-end export -> clear -> import flow
  const vmStore=mkStorage();
  a.writeLocalCalendar(vmStore,cal);
  a.writeLocalPreset(vmStore,'Preset_5E',presetPayload);
  const downloads=[];
  const createdBlobs=[];
  const mkEl=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',type:'',value:'',href:'',download:'',accept:'',checked:false,disabled:false,open:false,hidden:false,
    files:null,textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===fakeDoc.body)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},
    getAttribute(k){return this.attrs[k]??null;},
    closest(){return null;},
    getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){
     if(this.disabled)return;
     if(this.tagName==='A'&&this.download)downloads.push({download:this.download,href:this.href});
     for(const fn of (this.listeners.click||[]))fn({target:this});
    },
    showModal(){this.open=true;},
    close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc={
   hidden:false,body:null,
   createElement(t){return mkEl(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   getElementById(id){return this.body.querySelector('#'+id);},
   querySelectorAll(s){return this.body.querySelectorAll(s);}
  };
  fakeDoc.body=mkEl('body');
  const paneEl=fakeDoc.createElement('div');
  fakeDoc.body.append(paneEl);
  const fakeSdk={
   Sidebar:{registerScriptTab:async()=>({tabLabel:fakeDoc.createElement('span'),tabPane:paneEl})},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Editing:{getSelection:async()=>({objectType:'segment',ids:[]}),undo:async()=>{}},
   DataModel:{Segments:{},Countries:{}}
  };
  const warnings=[];
  const confirmCalls=[];
  const sandbox={
   window:{},document:fakeDoc,
   unsafeWindow:{
    getWmeSdk:()=>fakeSdk,
    localStorage:vmStore,
    confirm:msg=>{confirmCalls.push(msg);return true;},
    Blob:function(parts,opts){this.parts=parts;this.opts=opts;},
    URL:{
     createObjectURL:blob=>{createdBlobs.push(blob);return 'blob:fake-backup';},
     revokeObjectURL:()=>{}
    }
   },
   console:{warn:(...args)=>warnings.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sandbox.window=sandbox.unsafeWindow;
  vm.runInNewContext(src,sandbox,{filename:file});
  await new Promise(r=>setTimeout(r,30));
  const rootEl=fakeDoc.getElementById('rm-guided-alpha-root');

  // Export JSON
  rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedBackupExportBtn==='true').click();
  assert.equal(downloads.length,1);
  assert.equal(downloads[0].download,'wme-restrictions-calendars.json');
  assert.equal(createdBlobs.length,1);
  const exportedText=createdBlobs[0].parts.join('');
  assert.equal(JSON.parse(exportedText).rmBackupVersion,1);

  // Clear storage and import back via file input
  vmStore.map.clear();
  assert.equal(a.listLocalPresets(vmStore).length,0);
  assert.equal(a.listLocalCalendars(vmStore).length,0);
  const fileIn=rootEl.querySelectorAll('input').find(i=>i.dataset?.guidedBackupFile==='true');
  fileIn.files=[{text:async()=>exportedText}];
  for(const fn of (fileIn.listeners.change||[]))await fn({});
  assert.equal(confirmCalls.length,1,'Import must ask explicit confirmation');
  assert.deepEqual(a.listLocalPresets(vmStore),['Preset_5E']);
  assert.equal(a.listLocalCalendars(vmStore).length,1);
  assert.equal(a.readLocalPreset(vmStore,'Preset_5E').calendarId,'cal-5e-test01');
  assert.equal(warnings.length,0,'No warnings allowed during Phase 5E backup flows');
 }

 // Phase 6A / 6A-bis: UI cleanup, viewport-safe floating tooltips, localized cards,
 // collapsible sidebar panels, optional "Informazioni aggiuntive" (description), and SAFE20 (cap = 20).
 {
  assert.equal(a.MAX_DRAFT_TIME_FRAMES,20);

  // 1. Optional description ("Informazioni aggiuntive") pure logic
  const seg6A={id:1001,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  const baseDraft={direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[]};
  assert.equal(a.normalizeDraft({...baseDraft,description:'   '},seg6A).description,null);
  assert.equal(a.normalizeDraft({...baseDraft,description:'  ZTL Centro  '},seg6A).description,'ZTL Centro');
  const longDesc='A'.repeat(250);
  assert.equal(a.normalizeDraft({...baseDraft,description:longDesc},seg6A).description.length,200);

  const sched6A={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'08:00',toTime:'12:00'}]};
  const serWithDesc=a.serializeDraftForSdk({...baseDraft,description:'ZTL Centro'},seg6A,sched6A,{},[],{enabled:false,conditions:[]});
  assert.equal(serWithDesc.status,'CANDIDATE_READY');
  assert.equal(serWithDesc.candidateRestrictions[0].description,'ZTL Centro');

  // Preload lossless description in Guided Edit
  const pre6A=a.preloadExistingRestrictionToWizard(
   {...serWithDesc.candidateRestrictions[0],editable:true},
   seg6A,[]
  );
  assert.equal(pre6A.editableInWizard,true);
  assert.equal(pre6A.preloaded.draft.description,'ZTL Centro');

  // Description is purely descriptive and must not alter conflict classification
  const existingSameWindow={...serWithDesc.candidateRestrictions[0],editable:true,description:'Vecchia nota'};
  const segWithExisting={...seg6A,restrictions:[existingSameWindow]};
  const cWithDesc=a.previewRestrictionConflicts({...baseDraft,description:'Nuova nota'},segWithExisting,sched6A);
  const cWithoutDesc=a.previewRestrictionConflicts({...baseDraft,description:''},segWithExisting,sched6A);
  assert.equal(cWithDesc.status,cWithoutDesc.status,'Description must never change conflict classification');

  // Post-write verification must detect description mismatch
  const verOk=a.verifyAppliedSegmentRestrictions(
   serWithDesc.candidateRestrictions,
   {restrictions:[{...serWithDesc.candidateRestrictions[0],editable:true}]}
  );
  assert.equal(verOk.ok,true);
  const verDiff=a.verifyAppliedSegmentRestrictions(
   serWithDesc.candidateRestrictions,
   {restrictions:[{...serWithDesc.candidateRestrictions[0],description:'Altra nota',editable:true}]}
  );
  assert.equal(verDiff.ok,false,'Post-write verification must detect altered description');

  // 2. SAFE20 allows 15 and 20 segments/frames, blocks 21
  const mkEntry6A=id=>({
   segment:{id,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]},
   access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}
  });
  const plan15=a.buildMultiSegmentBeforeAfterPlan(
   baseDraft,Array.from({length:15},(_,i)=>mkEntry6A(2000+i)),sched6A,{},[],{enabled:false,conditions:[]},
   {preserveMotorsWithInternal:true,allowInternalMotorCreation:true}
  );
  assert.equal(plan15.status,'CANDIDATE_COMPLETE','15 segments must succeed under SAFE20');
  assert.equal(plan15.safe12.overLimit,false);
  const plan20=a.buildMultiSegmentBeforeAfterPlan(
   baseDraft,Array.from({length:20},(_,i)=>mkEntry6A(2100+i)),sched6A,{},[],{enabled:false,conditions:[]},
   {preserveMotorsWithInternal:true,allowInternalMotorCreation:true}
  );
  assert.equal(plan20.status,'CANDIDATE_COMPLETE','20 segments must succeed under SAFE20');
  const plan21=a.buildMultiSegmentBeforeAfterPlan(
   baseDraft,Array.from({length:21},(_,i)=>mkEntry6A(2200+i)),sched6A,{},[],{enabled:false,conditions:[]},
   {preserveMotorsWithInternal:true,allowInternalMotorCreation:true}
  );
  assert.equal(plan21.status,'BLOCKED','21 segments must be blocked by SAFE20');
  assert.ok(plan21.blockers.includes('conversion_overbudget'));

  // 3. UI cleanliness static check: no raw (SDK ...) jargon in Step 6 summary
  assert.ok(!src.includes('(SDK BLOCKED)') && !src.includes('(SDK FREE)') && !src.includes('(SDK TOLL)'),
   'Step 6 summary must not expose raw (SDK ...) internal jargon');

  // 4. Fake-DOM end-to-end test: styles, 3 collapsible accordions, hover tooltips,
  // create with "Informazioni aggiuntive" -> Guided Edit -> update description -> apply pending.
  const vmStoreMap=new Map();
  const vmStorage={
   get length(){return vmStoreMap.size;},
   key:i=>Array.from(vmStoreMap.keys())[i]??null,
   getItem:k=>vmStoreMap.has(k)?vmStoreMap.get(k):null,
   setItem:(k,v)=>vmStoreMap.set(k,String(v)),
   removeItem:k=>vmStoreMap.delete(k)
  };
  const mkEl=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
    textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===fakeDoc.body||p===fakeDoc.head)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},
    getAttribute(k){return this.attrs[k]??null;},
    closest(){return null;},
    getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
    showModal(){this.open=true;},
    close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
       if(s==='[data-guided-edit-step="6"]')return c.dataset?.guidedEditStep==='6';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc={
   hidden:false,head:null,body:null,
   createElement(t){return mkEl(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
  };
  fakeDoc.head=mkEl('head');
  fakeDoc.body=mkEl('body');
  const paneEl=fakeDoc.createElement('div');
  fakeDoc.body.append(paneEl);
  let activeSeg6A={id:1050,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  const vmUpdates6A=[];
  const fakeSdk={
   Sidebar:{registerScriptTab:async()=>({tabLabel:fakeDoc.createElement('span'),tabPane:paneEl})},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Editing:{
    getSelection:async()=>({objectType:'segment',ids:[1050]}),
    undo:async()=>{}
   },
   DataModel:{
    Segments:{
     getById:async()=>activeSeg6A,
     getAddress:async()=>({country:{id:1,name:'Italy',abbr:'IT'}}),
     hasPermissions:async()=>true,
     isTollSegment:async()=>false,
     isRoadTypeDrivable:async()=>true,
     updateSegment:async({segmentId,restrictions})=>{
      vmUpdates6A.push({segmentId,restrictions});
      activeSeg6A={...activeSeg6A,restrictions:restrictions.map(r=>({...r,editable:true}))};
     }
    },
    Countries:{getById:async()=>({restrictionSubscriptions:[]})}
   }
  };
  let refreshCb=null;
  const warnings=[];
  const sandbox={
   window:{},document:fakeDoc,
   unsafeWindow:{
    getWmeSdk:()=>fakeSdk,
    localStorage:vmStorage,
    confirm:()=>true,
    W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
   },
   console:{warn:(...args)=>warnings.push(args.join(' '))},
   setTimeout,clearTimeout,
   setInterval:fn=>{refreshCb=fn;return 1;},
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sandbox.window=sandbox.unsafeWindow;
  vm.runInNewContext(src,sandbox,{filename:file});
  await new Promise(r=>setTimeout(r,30));

  // Styles injected + 4 collapsible sidebar accordions + hover tooltips present
  assert.ok(fakeDoc.getElementById('rm-guided-alpha-styles'),'Tooltip & accordion <style> must be injected');
  const rootEl=fakeDoc.getElementById('rm-guided-alpha-root');
  const accordions=rootEl.querySelectorAll('details').filter(d=>d.className==='rmg-accordion');
  assert.equal(accordions.length,5,'Sidebar must render 5 collapsible accordions (Copia/Incolla, Preset, Calendari, Backup, Scadenze)');
  assert.ok(rootEl.querySelectorAll('button,span').some(el=>el.getAttribute('data-rm-tip')),
   'Sidebar controls must expose data-rm-tip hover tooltips');

  // Create restriction with "Informazioni aggiuntive" = 'ZTL Centro'
  rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
  await new Promise(r=>setTimeout(r,20));
  const dlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  const nextBtn=()=>dlg.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
  nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 0 -> 3
  nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 3 -> 4
  nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 4 -> 7
  const descArea=dlg.querySelectorAll('textarea').find(t=>t.dataset?.guidedDescription==='true');
  assert.ok(descArea,'Step 7 must render optional Informazioni aggiuntive textarea');
  descArea.value='ZTL Centro';
  for(const fn of (descArea.listeners.input||[]))fn({});
  nextBtn().click();await new Promise(r=>setTimeout(r,30)); // 7 -> 6
  const sumDesc=dlg.querySelectorAll('p').find(p=>p.dataset?.guidedSummaryDescription==='true');
  assert.ok(sumDesc&&sumDesc.textContent.includes('ZTL Centro'),'Step 6 must display Informazioni aggiuntive');
  const cb1=dlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  cb1.checked=true;for(const fn of (cb1.listeners.change||[]))fn({});
  dlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  assert.equal(vmUpdates6A.length,1);
  assert.equal(vmUpdates6A[0].restrictions[0].description,'ZTL Centro');
  dlg.close();

  // Refresh sidebar, open Guided Edit, verify preloaded 'ZTL Centro', update to 'ZTL Sera', apply
  await refreshCb();
  rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]).click();
  await new Promise(r=>setTimeout(r,20));
  const eDlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
  eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='7').click();
  await new Promise(r=>setTimeout(r,20));
  const editDescArea=eDlg.querySelectorAll('textarea').find(t=>t.dataset?.guidedDescription==='true');
  assert.equal(editDescArea.value,'ZTL Centro','Guided Edit must preload existing Informazioni aggiuntive');
  editDescArea.value='ZTL Sera';
  for(const fn of (editDescArea.listeners.input||[]))fn({});
  eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
  await new Promise(r=>setTimeout(r,30));
  const cb2=eDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  cb2.checked=true;for(const fn of (cb2.listeners.change||[]))fn({});
  eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  assert.equal(vmUpdates6A.length,2);
  assert.equal(vmUpdates6A[1].restrictions[0].description,'ZTL Sera');

  // 5. Phase 6A-bis checks: zero SDK/read-only/draft jargon in active UI labels across all 6 languages
  const activeUiKeys=[
   'conflict_title','conflict_uncertain','conflict_reason_unknown','vehicle_conflict_title',
   'vehicle_compare_caution','existing_weekdays','before_after_title','before_after_retained',
   'summary','advanced','permits_missing','permits_empty','inspection_toll_state',
   'toll_state_not_toll','existing_alert_unknown','inspection_changed','motor_ban_conditional',
   'native_conditions_title','preset_save_draft_title'
  ];
  for(const k of activeUiKeys){
   for(const text of a.labels[k]){
    assert.ok(!/\bSDK\b|isTollSegment|hasToll|sola lettura|read-only|di prova/i.test(text),
     `Active label ${k} must not contain technical jargon: ${text}`);
   }
  }
  assert.ok(!src.includes('· SDK "+conversion.defaultType'),'Before/After preview must not print raw SDK defaultType');

  // 6. Phase 6A-bis fake-DOM check: existing restriction card fully localized in Italian (zero raw English/SDK enums)
  //    + floating tooltip clamped inside viewport at both left edge (sidebar) and right edge (dialog).
  let tabLabelEl=null;
  const cssVars={};
  const mkElTip=(tag)=>{
   const el=mkEl(tag);
   el.style={
    cssText:'',
    setProperty(k,v){cssVars[k]=String(v);}
   };
   el._rect={left:10,top:40,right:26,bottom:56,width:16,height:16};
   el.getBoundingClientRect=()=>el.id==='rm-guided-alpha-tooltip'?{left:0,top:0,right:220,bottom:52,width:220,height:52}:el._rect;
   el.closest=sel=>{
    if(sel==='dialog'){let p=el.parentElement;while(p){if(p.tagName==='DIALOG')return p;p=p.parentElement;}}
    return null;
   };
   return el;
  };
  const docTip={
   hidden:false,head:null,body:null,listeners:{},
   createElement(t){return mkElTip(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
  };
  docTip.head=mkElTip('head');
  docTip.body=mkElTip('body');
  const paneTip=docTip.createElement('div');
  docTip.body.append(paneTip);
  const segLocalized={
   id:1080,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   restrictions:[{
    defaultType:'BLOCKED',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:'BUS',editable:true,
    description:'Corsia preferenziale',
    vehicleRules:{FREE:[{vehicleTypes:['TAXI'],minPassengers:0,licensePlateRule:null,subscriptions:[]}]},
    timeFrames:[{weekdays:['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'],
     startDate:null,endDate:null,fromTime:null,toTime:null,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]
   }]
  };
  const sdkTip={
   Sidebar:{registerScriptTab:async()=>{tabLabelEl=docTip.createElement('span');return {tabLabel:tabLabelEl,tabPane:paneTip};}},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Editing:{getSelection:async()=>({objectType:'segment',ids:[1080]}),undo:async()=>{}},
   DataModel:{
    Segments:{
     getById:async()=>segLocalized,
     getAddress:async()=>({country:{id:1,name:'Italy',abbr:'IT'}}),
     hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
     updateSegment:async()=>{}
    },
    Countries:{getById:async()=>({restrictionSubscriptions:[]})}
   }
  };
  const tipWarnings=[];
  const sbTip={
   window:{},document:docTip,
   unsafeWindow:{
    innerWidth:1024,innerHeight:768,
    getWmeSdk:()=>sdkTip,
    localStorage:vmStorage,
    confirm:()=>true,
    W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
   },
   console:{warn:(...args)=>tipWarnings.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sbTip.window=sbTip.unsafeWindow;
  vm.runInNewContext(src,sbTip,{filename:file});
  await new Promise(r=>setTimeout(r,30));
  assert.equal(tabLabelEl.textContent,'RM 4.0 RC','Tab label must be clean RM 4.0 RC');
  const rootTip=docTip.getElementById('rm-guided-alpha-root');
  const cardTexts=rootTip.querySelectorAll('summary,p').map(n=>n.textContent).join('\n');
  assert.ok(cardTexts.includes('Transito vietato'),'Existing card must localize BLOCKED');
  assert.ok(cardTexts.includes('Da A verso B'),'Existing card must localize FWD');
  assert.ok(cardTexts.includes('Intero Segmento'),'Existing card must localize WHOLE_SEGMENT');
  assert.ok(cardTexts.includes('Mezzi pubblici'),'Existing card must localize BUS');
  assert.ok(cardTexts.includes('Consentiti: Taxi'),'Existing card must localize FREE: Taxi');
  assert.ok(cardTexts.includes('Tutte le date'),'Existing card must localize open date range');
  assert.ok(cardTexts.includes('Tutto il giorno'),'Existing card must localize all-day time range');
  assert.ok(cardTexts.includes('Tutti i giorni'),'Existing card must localize all 7 weekdays');
  assert.ok(cardTexts.includes('Informazioni aggiuntive: Corsia preferenziale'),'Existing card must show Informazioni aggiuntive');
  for(const raw of ['BLOCKED','FWD','WHOLE_SEGMENT','FREE:','Giorni SDK','MONDAY','SUNDAY','(BUS)']){
   assert.ok(!cardTexts.includes(raw),`Existing card must not contain raw technical token "${raw}"`);
  }

  // Test viewport clamping on left edge (sidebar) and right edge (dialog)
  const helpBadge=rootTip.querySelectorAll('span').find(s=>s.className.includes('rmg-help'));
  assert.ok(helpBadge,'Sidebar must render ? help badge');
  helpBadge._rect={left:10,top:40,right:26,bottom:56,width:16,height:16};
  for(const fn of (helpBadge.listeners.mouseenter||[]))fn({});
  const tipNode=docTip.getElementById('rm-guided-alpha-tooltip');
  assert.ok(tipNode&&tipNode.dataset.visible==='true','Floating tooltip must appear on mouseenter');
  assert.ok(parseInt(tipNode.style.left,10)>=8,'Tooltip must clamp >= 8px on left edge');
  assert.ok(cssVars['--rmg-arrow-x'],'Tooltip arrow X custom property must be set');
  helpBadge._rect={left:990,top:40,right:1006,bottom:56,width:16,height:16};
  for(const fn of (helpBadge.listeners.mouseenter||[]))fn({});
  assert.ok(parseInt(tipNode.style.left,10)<=1024-220-8,'Tooltip must clamp inside right viewport edge');
  for(const fn of (helpBadge.listeners.mouseleave||[]))fn({});
  assert.equal(tipNode.dataset.visible,'false','Floating tooltip must hide on mouseleave');
  assert.equal(tipWarnings.length,0,'No warnings allowed during Phase 6A-bis checks');
  assert.equal(warnings.length,0,'No warnings allowed during Phase 6A flows');
 }

 // Phase 6B (4.0.0-beta.8): License plate rules (Green path only, 8 Waze-enabled countries only)
 {
  assert.equal(a.LICENSE_PLATE_RULES.length,12);
  assert.deepEqual([...a.LICENSE_PLATE_COUNTRIES],['BR','CO','CR','EC','PH','ID','MX','PE']);

  // 1. Country identity & strict 8-country gating
  assert.deepEqual(a.countryIdentity({country:{id:30,name:'Brazil',abbr:'BR'}}),{id:30,name:'Brazil',code:'BR'});
  for(const code of ['BR','CO','CR','EC','PH','ID','MX','PE']){
   assert.equal(a.isLicensePlateCountry({id:1,name:'Any',code}),true,`Country code ${code} must be enabled`);
  }
  for(const name of ['Brazil','Brasil','Colombia','Costa Rica','Ecuador','Philippines','Indonesia','México','Perú']){
   assert.equal(a.isLicensePlateCountry({id:1,name,code:null}),true,`Country name ${name} must be enabled when code absent`);
  }
  for(const code of ['IT','US','FR','DE','ES','PT','GB']){
   assert.equal(a.isLicensePlateCountry({id:1,name:'Other',code}),false,`Country code ${code} must stay disabled`);
  }
  assert.equal(a.isLicensePlateCountry(null),false);
  assert.equal(a.isLicensePlateAllowedForEntries([{country:{code:'BR'}},{country:{code:'MX'}}]),true);
  assert.equal(a.isLicensePlateAllowedForEntries([{country:{code:'BR'}},{country:{code:'IT'}}]),false,'Mixed BR+IT selection must disable plates fail-closed');

  // 2. normalizeVehicleRules plate validation
  const vrPlate=a.normalizeVehicleRules(['PRIVATE','EV'],{
   PRIVATE:{requiresPass:false,requiresOccupancy:false,requiresPlate:true,permitIds:[],minPassengers:null,licensePlateRule:'ENDS_WITH_EVEN'},
   EV:{requiresPass:false,requiresOccupancy:false,requiresPlate:false,permitIds:[],minPassengers:null,licensePlateRule:null}
  },[]);
  assert.equal(vrPlate.vehicles[0].access,'CONDITIONAL');
  assert.equal(vrPlate.vehicles[0].licensePlateRule,'ENDS_WITH_EVEN');
  assert.equal(vrPlate.vehicles[1].access,'DIRECT');
  assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{
   PRIVATE:{requiresPass:false,requiresOccupancy:false,requiresPlate:true,permitIds:[],minPassengers:null,licensePlateRule:null}
  },[]),/Invalid vehicle license plate/);
  assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{
   PRIVATE:{requiresPass:false,requiresOccupancy:false,requiresPlate:true,permitIds:[],minPassengers:null,licensePlateRule:'LAST_2_99'}
  },[]),/Invalid vehicle license plate/);
  assert.throws(()=>a.normalizeVehicleRules(['PRIVATE'],{
   PRIVATE:{requiresPass:false,requiresOccupancy:false,requiresPlate:false,permitIds:[],minPassengers:null,licensePlateRule:'ENDS_WITH_0'}
  },[]),/Inactive license plate has value/);

  // 3. serializeDraftForSdk + multi-segment country gate + Guided Edit preload + post-write verification
  const segBR={id:3001,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  const segIT={id:3002,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  const greenDraft={direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'ALLOWED',vehicleTypes:['PRIVATE']};
  const sched6B={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:false,slots:[{fromTime:'07:00',toTime:'10:00'}]};
  const plateVR={PRIVATE:{requiresPass:false,requiresOccupancy:false,requiresPlate:true,permitIds:[],minPassengers:null,licensePlateRule:'ENDS_WITH_EVEN'}};

  const serBR=a.serializeDraftForSdk(greenDraft,segBR,sched6B,plateVR,[],{enabled:false,conditions:[]},{country:{id:30,name:'Brazil',code:'BR'}});
  assert.equal(serBR.status,'CANDIDATE_READY');
  assert.equal(serBR.summary.hasSensitiveValues,true);
  assert.equal(serBR.candidateRestrictions[0].vehicleRules.FREE[0].licensePlateRule,'ENDS_WITH_EVEN');

  const serIT=a.serializeDraftForSdk(greenDraft,segIT,sched6B,plateVR,[],{enabled:false,conditions:[]},{country:{id:1,name:'Italy',code:'IT'}});
  assert.equal(serIT.status,'BLOCKED');
  assert.ok(serIT.blockers.includes('serializer_plate_country_blocked'));

  const mixedMulti=a.buildMultiSegmentBeforeAfterPlan(
   greenDraft,
   [
    {segment:segBR,country:{id:30,name:'Brazil',code:'BR'},access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}},
    {segment:segIT,country:{id:1,name:'Italy',code:'IT'},access:{hasPermissions:true,isRoadTypeDrivable:true},isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}
   ],
   sched6B,plateVR,[],{enabled:false,conditions:[]}
  );
  assert.equal(mixedMulti.status,'BLOCKED');
  assert.ok(mixedMulti.blockers.includes('serializer_plate_country_blocked'));

  const existingPlateRow={...serBR.candidateRestrictions[0],editable:true};
  const preMX=a.preloadExistingRestrictionToWizard(existingPlateRow,segBR,[],{country:{id:145,name:'Mexico',code:'MX'}});
  assert.equal(preMX.editableInWizard,true);
  assert.equal(preMX.preloaded.vehicleRules.PRIVATE.requiresPlate,true);
  assert.equal(preMX.preloaded.vehicleRules.PRIVATE.licensePlateRule,'ENDS_WITH_EVEN');
  const preIT=a.preloadExistingRestrictionToWizard(existingPlateRow,segIT,[],{country:{id:1,name:'Italy',code:'IT'}});
  assert.equal(preIT.editableInWizard,false);
  assert.ok(preIT.blockers.includes('edit_preload_vehicle_rules'));

  assert.equal(a.verifyAppliedSegmentRestrictions(serBR.candidateRestrictions,{restrictions:[existingPlateRow]}).ok,true);
  assert.equal(a.verifyAppliedSegmentRestrictions(serBR.candidateRestrictions,{
   restrictions:[{...existingPlateRow,vehicleRules:{FREE:[{...existingPlateRow.vehicleRules.FREE[0],licensePlateRule:'ENDS_WITH_ODD'}]}}]
  }).ok,false,'Post-write verification must detect altered licensePlateRule');

  // 4. Fake-DOM end-to-end test: hidden in Italy (IT), active & editable in Brazil (BR)
  const runPlateDomTest=async(countryObj)=>{
   const storeMap=new Map();
   const storage={
    get length(){return storeMap.size;},key:i=>Array.from(storeMap.keys())[i]??null,
    getItem:k=>storeMap.has(k)?storeMap.get(k):null,setItem:(k,v)=>storeMap.set(k,String(v)),removeItem:k=>storeMap.delete(k)
   };
   const mkEl=(tag)=>{
    const el={
     tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
     textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
     get isConnected(){let p=this;while(p){if(p===fakeDoc.body||p===fakeDoc.head)return true;p=p.parentElement;}return false;},
     append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
     replaceChildren(...nodes){this.children=[];this.append(...nodes);},
     remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
     setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},
     closest(){return null;},getClientRects(){return [];},
     addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
     click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
     showModal(){this.open=true;},close(){this.open=false;},
     querySelectorAll(sel){
      const out=[];
      const walk=n=>{for(const c of n.children){
       if(c.tagName==='TEXT')continue;
       const m=sel.split(',').some(p=>{
        const s=p.trim();
        if(s.startsWith('#'))return c.id===s.slice(1);
        if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
        if(s==='[data-guided-edit-step="6"]')return c.dataset?.guidedEditStep==='6';
        return c.tagName===s.toUpperCase();
       });
       if(m)out.push(c);walk(c);
      }};
      walk(this);return out;
     },
     querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    };
    return el;
   };
   const fakeDoc={
    hidden:false,head:null,body:null,
    createElement(t){return mkEl(t);},
    createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
    getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
    querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
   };
   fakeDoc.head=mkEl('head');fakeDoc.body=mkEl('body');
   const paneEl=fakeDoc.createElement('div');fakeDoc.body.append(paneEl);
   let activeSeg={id:3050,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
   const updates=[];
   const fakeSdk={
    Sidebar:{registerScriptTab:async()=>({tabLabel:fakeDoc.createElement('span'),tabPane:paneEl})},
    Settings:{getLocale:async()=>({localeCode:'it'})},
    Editing:{getSelection:async()=>({objectType:'segment',ids:[3050]}),undo:async()=>{}},
    DataModel:{
     Segments:{
      getById:async()=>activeSeg,
      getAddress:async()=>({country:countryObj}),
      hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
      updateSegment:async({segmentId,restrictions})=>{
       updates.push({segmentId,restrictions});
       activeSeg={...activeSeg,restrictions:restrictions.map(r=>({...r,editable:true}))};
      }
     },
     Countries:{getById:async()=>({restrictionSubscriptions:[]})}
    }
   };
   let refreshCb=null;
   const warns=[];
   const sb={
    window:{},document:fakeDoc,
    unsafeWindow:{
     getWmeSdk:()=>fakeSdk,localStorage:storage,confirm:()=>true,
     W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
    },
    console:{warn:(...args)=>warns.push(args.join(' '))},
    setTimeout,clearTimeout,setInterval:fn=>{refreshCb=fn;return 1;},
    Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
   };
   sb.window=sb.unsafeWindow;
   vm.runInNewContext(src,sb,{filename:file});
   await new Promise(r=>setTimeout(r,30));
   const rootEl=fakeDoc.getElementById('rm-guided-alpha-root');
   rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
   await new Promise(r=>setTimeout(r,20));
   const dlg=fakeDoc.getElementById('rm-guided-alpha-dialog');
   const nextBtn=()=>dlg.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
   nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 0 -> 3
   const greenR=dlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='ALLOWED');
   greenR.checked=true;for(const fn of (greenR.listeners.change||[]))fn({});
   nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 3 -> 4
   const privCb=dlg.querySelectorAll('input').find(i=>i.type==='checkbox'&&i.value==='PRIVATE');
   privCb.checked=true;for(const fn of (privCb.listeners.change||[]))fn({});
   return {fakeDoc,rootEl,dlg,nextBtn,updates,warns,refreshCb};
  };

  // Italy: plate controls MUST NOT appear
  const itRun=await runPlateDomTest({id:1,name:'Italy',abbr:'IT'});
  assert.equal(itRun.dlg.querySelectorAll('input').some(i=>i.dataset?.guidedPlateToggle==='PRIVATE'),false,
   'License plate checkbox must NEVER appear in Italy');
  assert.equal(itRun.warns.length,0);
  itRun.dlg.close();

  // Brazil: plate controls appear -> create with ENDS_WITH_ODD -> Guided Edit to ENDS_WITH_0
  const brRun=await runPlateDomTest({id:30,name:'Brazil',abbr:'BR'});
  const plateCb=brRun.dlg.querySelectorAll('input').find(i=>i.dataset?.guidedPlateToggle==='PRIVATE');
  assert.ok(plateCb,'License plate checkbox must appear in Brazil on Green path');
  plateCb.checked=true;for(const fn of (plateCb.listeners.change||[]))fn({});
  assert.equal(brRun.nextBtn().disabled,true,'Next must stay disabled until plate rule is chosen');
  const plateSel=brRun.dlg.querySelectorAll('select').find(s=>s.dataset?.guidedPlateRule==='PRIVATE');
  assert.ok(plateSel,'Plate rule selector must appear when checkbox is checked');
  plateSel.value='ENDS_WITH_ODD';
  for(const fn of (plateSel.listeners.change||[]))fn({});
  assert.equal(brRun.nextBtn().disabled,false,'Selecting ENDS_WITH_ODD must enable Next');
  brRun.nextBtn().click();await new Promise(r=>setTimeout(r,20)); // 4 -> 7
  brRun.nextBtn().click();await new Promise(r=>setTimeout(r,30)); // 7 -> 6
  const sumPlate=brRun.dlg.querySelectorAll('p').find(p=>p.dataset?.guidedSummaryPlate==='true');
  assert.ok(sumPlate&&sumPlate.textContent.includes('Cifra finale dispari'),'Step 6 must display localized plate rule');
  const c1=brRun.dlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  c1.checked=true;for(const fn of (c1.listeners.change||[]))fn({});
  brRun.dlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  assert.equal(brRun.updates.length,1);
  assert.equal(brRun.updates[0].restrictions[0].vehicleRules.FREE[0].licensePlateRule,'ENDS_WITH_ODD');
  brRun.dlg.close();

  // Refresh sidebar in BR -> Guided Edit -> Step 4 preloaded ENDS_WITH_ODD -> change to ENDS_WITH_0 -> apply
  await brRun.refreshCb();
  const editBrBtn=brRun.rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]);
  assert.ok(editBrBtn,'Guided Edit button must be available for plate rule in Brazil');
  editBrBtn.click();await new Promise(r=>setTimeout(r,20));
  const eDlg=brRun.fakeDoc.getElementById('rm-guided-alpha-dialog');
  eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='4').click();
  await new Promise(r=>setTimeout(r,20));
  const editPlateSel=eDlg.querySelectorAll('select').find(s=>s.dataset?.guidedPlateRule==='PRIVATE');
  assert.equal(editPlateSel.value,'ENDS_WITH_ODD','Guided Edit must preload existing licensePlateRule');
  editPlateSel.value='ENDS_WITH_0';
  for(const fn of (editPlateSel.listeners.change||[]))fn({});
  eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
  await new Promise(r=>setTimeout(r,30));
  const c2=eDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  c2.checked=true;for(const fn of (c2.listeners.change||[]))fn({});
  eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  assert.equal(brRun.updates.length,2);
  assert.equal(brRun.updates[1].restrictions[0].vehicleRules.FREE[0].licensePlateRule,'ENDS_WITH_0');
  assert.equal(brRun.warns.length,0,'No warnings allowed during Phase 6B flows');
 }

 // Phase 6C (4.0.0-beta.9): Restriction expiration tracker, WME tab badge & opt-in personal Google Sheet sync
 {
  assert.deepEqual([...a.EXPIRY_SHEET_COLUMNS],[
   'entryId','segmentId','permalink','streetCity','country','summary',
   'calendarName','expirationDate','status','updatedAt','note'
  ]);
  for(const col of a.EXPIRY_SHEET_COLUMNS){
   assert.ok(!/permit|subscription|plate|engine|capacity|threshold/i.test(col),
    `Google Sheet schema must never expose sensitive column "${col}"`);
  }

  // 1. URL & permalink validation
  const validSheetUrl='https://script.google.com/macros/s/AKfycbx1234567890abcdef/exec';
  const validWorkspaceUrl='https://script.google.com/a/macros/example.org/macros/s/AKfycbx1234567890abcdef/exec';
  assert.equal(a.isValidExpirySheetUrl(validSheetUrl),true);
  assert.equal(a.isValidExpirySheetUrl(validWorkspaceUrl),true);
  for(const badUrl of [
   '',
   'http://script.google.com/macros/s/AKfycbx1234567890abcdef/exec',
   'https://evil.example.com/macros/s/AKfycbx1234567890abcdef/exec',
   'https://script.google.com/macros/s/short/exec',
   'https://script.google.com/macros/s/AKfycbx1234567890abcdef/dev',
   'https://script.google.com/macros/s/AKfycbx1234567890abcdef/exec?foo=bar'
  ]){
   assert.equal(a.isValidExpirySheetUrl(badUrl),false,`Must reject invalid Apps Script URL: ${badUrl}`);
  }
  assert.equal(a.isValidWmePermalink('https://www.waze.com/editor?env=row&lon=9.19000&lat=45.46420&zoomLevel=18&segments=12345'),true);
  assert.equal(a.isValidWmePermalink('https://beta.waze.com/it/editor?segments=12345'),true);
  assert.equal(a.isValidWmePermalink('javascript:alert(1)'),false);
  assert.equal(a.isValidWmePermalink('https://evil.example.com/editor?segments=12345'),false);

  // 2. Config & Entry normalization + safe summary + permalink builder
  const tok=a.generateExpiryToken();
  assert.ok(/^rm-[A-Za-z0-9]{20}$/.test(tok),'Generated token must match rm-<20 alnum>');
  const cfgOk=a.normalizeExpiryConfig({sheetUrl:validSheetUrl,syncToken:tok,warnDays:45});
  assert.equal(cfgOk.sheetUrl,validSheetUrl);
  assert.equal(cfgOk.warnDays,45);
  assert.equal(a.normalizeExpiryConfig({sheetUrl:'https://evil.com/x',warnDays:999}).sheetUrl,'');
  assert.equal(a.normalizeExpiryConfig({warnDays:999}).warnDays,180);
  assert.equal(a.normalizeExpiryConfig({warnDays:0}).warnDays,1);

  assert.equal(a.normalizeExpiryEntry({segmentId:'123',expirationDate:'bad-date'}),null);
  assert.equal(a.normalizeExpiryEntry({segmentId:'',expirationDate:'2026-12-31'}),null);
  const normEntry=a.normalizeExpiryEntry({
   segmentId:777,
   expirationDate:'2026-12-20',
   permalink:'https://www.waze.com/editor?segments=777',
   streetCity:'Via Roma, Milano',
   country:'Italy',
   summary:'BLOCKED · FWD',
   status:'PENDING_SAVE',
   permitIds:['SECRET-PASS'],
   licensePlateRule:'ENDS_WITH_0'
  });
  assert.equal(normEntry.entryId,'exp-777-2026-12-20');
  assert.equal(normEntry.status,'PENDING_SAVE');
  assert.equal(normEntry.permitIds,undefined,'Extra sensitive fields must be stripped');
  assert.equal(normEntry.licensePlateRule,undefined,'Extra sensitive fields must be stripped');

  // 3. Expiration date extraction ignores repeatYearly and picks latest endDate
  assert.equal(a.extractExpirationDateFromRestrictions([
   {timeFrames:[{startDate:'2026-01-01',endDate:'2026-06-30',repeatYearly:true}]}
  ]),null,'Yearly repeating frames must not be treated as expiring');
  assert.equal(a.extractExpirationDateFromRestrictions([
   {timeFrames:[
    {startDate:'2026-12-01',endDate:'2026-12-15',repeatYearly:false},
    {startDate:'2026-12-16',endDate:'2027-01-10',repeatYearly:false}
   ]}
  ]),'2027-01-10');

  const segGeo={id:4040,geometry:{coordinates:[[9.189,45.463],[9.191,45.465]]}};
  const plStd=a.buildSegmentPermalink(segGeo,'https://www.waze.com/it/editor?env=row');
  assert.ok(plStd.startsWith('https://www.waze.com/editor?env=row&lon=9.19100&lat=45.46500&zoomLevel=18&segments=4040'));
  const plBeta=a.buildSegmentPermalink(segGeo,'https://beta.waze.com/editor?env=usa');
  assert.ok(plBeta.startsWith('https://beta.waze.com/editor?env=usa&'));
  const safeSum=a.buildSafeRestrictionSummary([
   {defaultType:'BLOCKED',direction:'FWD',laneType:'BUS',description:'ZTL',
    vehicleRules:{FREE:[{vehicleTypes:['PRIVATE'],subscriptions:['SECRET-99'],licensePlateRule:'ENDS_WITH_2'}]}}
  ]);
  assert.ok(safeSum.includes('BLOCKED')&&safeSum.includes('ZTL'));
  assert.ok(!safeSum.includes('SECRET-99')&&!safeSum.includes('ENDS_WITH_2'),'Summary must never leak permits or plates');

  // 4. Storage CRUD, promotePendingExpiryEntries, mergeRemoteExpiryEntries, collectRestrictionExpiryAlerts
  const mem=new Map();
  const st={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
  a.upsertExpiryEntry(st,{entryId:'e1',segmentId:'10',expirationDate:'2026-12-10',status:'PENDING_SAVE',updatedAt:'2026-12-02T10:00:00Z'});
  a.upsertExpiryEntry(st,{entryId:'e2',segmentId:'20',expirationDate:'2026-12-01',status:'ACTIVE',updatedAt:'2026-12-01T10:00:00Z'});
  a.upsertExpiryEntry(st,{entryId:'e3',segmentId:'30',expirationDate:'2027-06-01',status:'ACTIVE',updatedAt:'2026-12-01T10:00:00Z'});
  a.upsertExpiryEntry(st,{entryId:'e4',segmentId:'40',expirationDate:'2026-12-05',status:'DONE',updatedAt:'2026-12-01T10:00:00Z'});

  const alertsBefore=a.collectRestrictionExpiryAlerts(a.readExpiryEntries(st),30,'2026-12-02');
  assert.equal(alertsBefore.length,1,'Only ACTIVE within warnDays (e2) triggers alert; PENDING_SAVE/DONE/far ignored');
  assert.equal(alertsBefore[0].entry.entryId,'e2');
  assert.equal(alertsBefore[0].expired,true);

  const prom=a.promotePendingExpiryEntries(st,'2026-12-02T11:00:00Z');
  assert.equal(prom.promoted,1);
  const alertsAfter=a.collectRestrictionExpiryAlerts(a.readExpiryEntries(st),30,'2026-12-02');
  assert.equal(alertsAfter.length,2,'Promoted e1 now triggers upcoming alert');
  assert.equal(alertsAfter[1].entry.entryId,'e1');
  assert.equal(alertsAfter[1].daysLeft,8);
  assert.equal(alertsAfter[1].expired,false);

  a.markExpiryEntryDone(st,'e2','2026-12-02T12:00:00Z');
  const merged=a.mergeRemoteExpiryEntries(
   [
    {entryId:'e1',segmentId:'10',expirationDate:'2026-12-10',status:'PENDING_SAVE',updatedAt:'2026-12-02T09:00:00Z'},
    {entryId:'e2',segmentId:'20',expirationDate:'2026-12-01',status:'DONE',updatedAt:'2026-12-02T12:00:00Z'}
   ],
   [
    {entryId:'e1',segmentId:'10',expirationDate:'2026-12-10',status:'ACTIVE',updatedAt:'2026-12-02T13:00:00Z'},
    {entryId:'e2',segmentId:'20',expirationDate:'2026-12-01',status:'ACTIVE',updatedAt:'2026-12-02T08:00:00Z'},
    {entryId:'e5',segmentId:'50',expirationDate:'2026-12-12',status:'ACTIVE',updatedAt:'2026-12-02T12:00:00Z'}
   ]
  );
  assert.equal(merged.find(x=>x.entryId==='e1').status,'PENDING_SAVE','Local PENDING_SAVE must not be overwritten by remote');
  assert.equal(merged.find(x=>x.entryId==='e2').status,'DONE','Newer local DONE must win over older remote ACTIVE');
  assert.ok(merged.find(x=>x.entryId==='e5'),'Remote-only entry e5 must be merged locally');

  // 5. Apps Script template & callExpirySheetApi mock tests
  const tpl=a.generateAppsScriptTemplate(tok);
  assert.ok(tpl.includes(tok)&&tpl.includes('function doPost(e)')&&tpl.includes('RM_Scadenze'));
  await assert.rejects(()=>a.callExpirySheetApi('https://evil.com/x','ping',[],'',()=>{}),/exp_invalid_sheet_url/);
  await assert.rejects(()=>a.callExpirySheetApi(validSheetUrl,'ping',[],'',null),/exp_network_denied/);

  const sentPayloads=[];
  const mockGmOk=opts=>{
   sentPayloads.push(JSON.parse(opts.data));
   opts.onload({status:200,responseText:JSON.stringify({ok:true,entries:JSON.parse(opts.data).entries})});
  };
  const syncRes=await a.callExpirySheetApi(validSheetUrl,'sync',[
   {entryId:'p1',segmentId:'1',expirationDate:'2026-12-20',status:'PENDING_SAVE',updatedAt:'2026-12-02T10:00:00Z'},
   {entryId:'a1',segmentId:'2',expirationDate:'2026-12-21',status:'ACTIVE',updatedAt:'2026-12-02T10:00:00Z'}
  ],tok,mockGmOk);
  assert.equal(sentPayloads[0].token,tok);
  assert.equal(sentPayloads[0].entries.length,1,'callExpirySheetApi must filter out PENDING_SAVE before uploading');
  assert.equal(sentPayloads[0].entries[0].entryId,'a1');
  assert.equal(syncRes.entries.length,1);

  await assert.rejects(()=>a.callExpirySheetApi(validSheetUrl,'ping',[],'wrong',opts=>{
   opts.onload({status:200,responseText:JSON.stringify({ok:false,error:'unauthorized'})});
  }),/exp_sheet_auth_error/);
  await assert.rejects(()=>a.callExpirySheetApi(validSheetUrl,'ping',[],tok,opts=>{
   opts.onload({status:500,responseText:'error'});
  }),/exp_network_error/);

  // 6. Fake-DOM end-to-end test: apply pending restriction with endDate -> PENDING_SAVE ->
  //    wme-save-finished -> promoted ACTIVE + auto-synced to Google Sheet -> tab badge (1) ->
  //    click Goto -> click Done -> badge cleared back to RM 4.0 RC
  const futureObj=new Date(Date.now()+5*86400000);
  const futureDate=a.calYmdUTC(futureObj.getFullYear(),futureObj.getMonth()+1,futureObj.getDate());
  const store6C=new Map();
  const vmStorage6C={
   get length(){return store6C.size;},
   key(i){return Array.from(store6C.keys())[i]??null;},
   getItem(k){return store6C.has(k)?store6C.get(k):null;},
   setItem(k,v){store6C.set(k,String(v));},
   removeItem(k){store6C.delete(k);}
  };
  a.writeExpiryConfig(vmStorage6C,{sheetUrl:validSheetUrl,syncToken:tok,warnDays:30});

  const mkEl6C=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
    textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===fakeDoc6C.body||p===fakeDoc6C.head)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},
    closest(){return null;},getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
    showModal(){this.open=true;},close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
       if(s==='[data-guided-edit-step="6"]')return c.dataset?.guidedEditStep==='6';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc6C={
   hidden:false,head:null,body:null,listeners:{},
   createElement(t){return mkEl6C(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
  };
  fakeDoc6C.head=mkEl6C('head');fakeDoc6C.body=mkEl6C('body');
  const pane6C=fakeDoc6C.createElement('div');
  fakeDoc6C.body.append(pane6C);
  let tabLabel6C=null;
  let saveFinishedHandler=null;
  const setSelectionCalls=[];
  const setCenterCalls=[];
  const sheetRequests=[];
  let activeSeg6C={
   id:6060,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   geometry:{coordinates:[[9.19,45.46],[9.20,45.47]]},
   restrictions:[]
  };
  const fakeSdk6C={
   Sidebar:{registerScriptTab:async()=>{tabLabel6C=fakeDoc6C.createElement('span');return {tabLabel:tabLabel6C,tabPane:pane6C};}},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Events:{on:({eventName,eventHandler})=>{if(eventName==='wme-save-finished')saveFinishedHandler=eventHandler;}},
   Map:{setMapCenter:async(c)=>{setCenterCalls.push(c);}},
   Editing:{
    getSelection:async()=>({objectType:'segment',ids:[6060]}),
    setSelection:async(s)=>{setSelectionCalls.push(s);},
    undo:async()=>{}
   },
   DataModel:{
    Segments:{
     getById:async()=>activeSeg6C,
     getAddress:async()=>({street:{name:'Via Dante'},city:{name:'Milano'},country:{id:1,name:'Italy',abbr:'IT'}}),
     hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
     updateSegment:async({restrictions})=>{
      activeSeg6C={...activeSeg6C,restrictions:restrictions.map(r=>({...r,editable:true}))};
     }
    },
    Countries:{getById:async()=>({restrictionSubscriptions:[]})}
   }
  };
  const warns6C=[];
  const sandbox6C={
   window:{},document:fakeDoc6C,
   GM_xmlhttpRequest(opts){
    const req=JSON.parse(opts.data||'{}');
    sheetRequests.push(req);
    opts.onload({status:200,responseText:JSON.stringify({ok:true,entries:req.entries||[]})});
   },
   unsafeWindow:{
    location:{href:'https://www.waze.com/it/editor?env=row'},
    getWmeSdk:()=>fakeSdk6C,
    localStorage:vmStorage6C,
    confirm:()=>true,
    W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
   },
   console:{warn:(...args)=>warns6C.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sandbox6C.window=sandbox6C.unsafeWindow;
  vm.runInNewContext(src,sandbox6C,{filename:file});
  await new Promise(r=>setTimeout(r,40));

  assert.equal(tabLabel6C.textContent,'RM 4.0 RC','Initially 0 alerts -> clean tab label');
  assert.equal(sheetRequests.length,1,'Startup pull should list remote sheet when configured');
  assert.equal(sheetRequests[0].action,'list');
  assert.equal(typeof saveFinishedHandler,'function','wme-save-finished listener must be registered');

  // Create a red restriction expiring in 5 days with note "Lavori ponte"
  const root6C=fakeDoc6C.getElementById('rm-guided-alpha-root');
  root6C.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
  await new Promise(r=>setTimeout(r,20));
  const dlg6C=fakeDoc6C.getElementById('rm-guided-alpha-dialog');
  const next6C=()=>dlg6C.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
  next6C().click();await new Promise(r=>setTimeout(r,15)); // 0 -> 3
  next6C().click();await new Promise(r=>setTimeout(r,15)); // 3 -> 4
  next6C().click();await new Promise(r=>setTimeout(r,15)); // 4 -> 7
  const dateInputs=dlg6C.querySelectorAll('input').filter(i=>i.type==='date');
  const endInput=dateInputs[1];
  assert.ok(endInput,'Step 7 must have endDate input');
  endInput.value=futureDate;
  for(const fn of (endInput.listeners.input||[]))fn({});
  const desc6C=dlg6C.querySelectorAll('textarea').find(t=>t.dataset?.guidedDescription==='true');
  desc6C.value='Lavori ponte';
  for(const fn of (desc6C.listeners.input||[]))fn({});
  next6C().click();await new Promise(r=>setTimeout(r,25)); // 7 -> 6
  const cb6C=dlg6C.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  cb6C.checked=true;for(const fn of (cb6C.listeners.change||[]))fn({});
  dlg6C.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  dlg6C.close();

  // Before WME Save: entry is PENDING_SAVE locally, NOT uploaded yet, badge still clean
  const storedPending=a.readExpiryEntries(vmStorage6C);
  assert.equal(storedPending.length,1);
  assert.equal(storedPending[0].status,'PENDING_SAVE');
  assert.equal(storedPending[0].expirationDate,futureDate);
  assert.equal(storedPending[0].streetCity,'Via Dante, Milano');
  assert.equal(storedPending[0].note,'Lavori ponte');
  assert.equal(sheetRequests.length,1,'PENDING_SAVE must NOT upload to Google Sheet before WME Save');
  assert.ok(root6C.querySelectorAll('div').some(d=>d.dataset?.guidedExpiryPending==='true'),
   'Sidebar must display pending WME Save expiry notice');

  // Trigger WME Save -> promotes to ACTIVE, syncs to Google Sheet, updates tab badge to (1)
  saveFinishedHandler();
  await new Promise(r=>setTimeout(r,50));
  const storedActive=a.readExpiryEntries(vmStorage6C);
  assert.equal(storedActive[0].status,'ACTIVE','wme-save-finished must promote PENDING_SAVE to ACTIVE');
  assert.equal(sheetRequests.length,2,'wme-save-finished must sync promoted entry to Google Sheet');
  assert.equal(sheetRequests[1].action,'sync');
  assert.equal(sheetRequests[1].entries.length,1);
  assert.equal(sheetRequests[1].entries[0].segmentId,'6060');
  assert.equal(tabLabel6C.textContent,'RM 4.0 RC (1)','Tab badge must show (1) urgent expiration');

  // Click Goto button -> calls sdk.Map.setMapCenter and sdk.Editing.setSelection
  const gotoBtn=root6C.querySelectorAll('button').find(b=>b.dataset?.guidedExpGotoBtn);
  assert.ok(gotoBtn,'Alert row must render Goto segment button');
  gotoBtn.click();
  await new Promise(r=>setTimeout(r,20));
  assert.equal(setCenterCalls.length,1,'Goto must center map on segment coordinates');
  assert.equal(setSelectionCalls.length,1,'Goto must select segment in WME');

  // Click Done button -> marks DONE, syncs to sheet, clears tab badge back to RM 4.0 RC
  const doneBtn=root6C.querySelectorAll('button').find(b=>b.dataset?.guidedExpDoneBtn);
  assert.ok(doneBtn,'Alert row must render Done button');
  doneBtn.click();
  await new Promise(r=>setTimeout(r,40));
  assert.equal(a.readExpiryEntries(vmStorage6C)[0].status,'DONE');
  assert.equal(sheetRequests.length,3,'Marking DONE must sync status update to Google Sheet');
  assert.equal(tabLabel6C.textContent,'RM 4.0 RC','Tab badge must clear once all alerts are DONE');
  assert.equal(warns6C.length,0,'No warnings allowed during Phase 6C flows');
 }

 // Phase 6D (4.0.0-beta.10): In-WME floating notification card, wme-map-data-loaded wait,
 // auto-selection, direct Step 7 Guided Edit, zone-by-zone batch renewal & auto-resolution on WME Save
 {
  const notifKeys=Object.keys(a.labels).filter(k=>k.startsWith('notif_')||k.startsWith('tip_notif_'));
  assert.equal(notifKeys.length,18,'Phase 6D must provide all 18 localized notif_* / tip_notif_* keys');
  for(const k of notifKeys){
   for(const txt of a.labels[k]){
    assert.ok(!/\bSDK\b|isTollSegment|hasToll|sola lettura|read-only|di prova/i.test(txt),
     `Phase 6D label ${k} must not contain technical jargon: ${txt}`);
   }
  }

  // 1. parsePermalinkCoords, haversineMeters, computeSegmentsViewport
  assert.deepEqual(a.parsePermalinkCoords('https://www.waze.com/editor?env=row&lon=9.19000&lat=45.46420&zoomLevel=18&segments=1'),{lon:9.19,lat:45.4642});
  assert.equal(a.parsePermalinkCoords('https://www.waze.com/editor?segments=1'),null);
  assert.equal(a.parsePermalinkCoords('https://www.waze.com/editor?lon=999&lat=45'),null);
  const distMiRo=a.haversineMeters({lon:9.19,lat:45.4642},{lon:12.4964,lat:41.9028});
  assert.ok(distMiRo>450000&&distMiRo<520000,'Milan-Rome distance must be ~480km');

  const vp1=a.computeSegmentsViewport([{permalink:'https://www.waze.com/editor?lon=9.19000&lat=45.46420&segments=1'}]);
  assert.equal(vp1.zoomLevel,18);
  assert.equal(vp1.singleViewport,true);
  const vpFar=a.computeSegmentsViewport([
   {permalink:'https://www.waze.com/editor?lon=9.19000&lat=45.46420&segments=1'},
   {permalink:'https://www.waze.com/editor?lon=12.49640&lat=41.90280&segments=2'}
  ]);
  assert.equal(vpFar.singleViewport,false,'Segments in Milan & Rome must not fit in a single viewport');

  // 2. clusterEntriesByProximity & buildNotificationItems (de-duplication + zone grouping)
  const expEntries6D=[
   {entryId:'exp-7010-2026-12-10',segmentId:'7010',permalink:'https://www.waze.com/editor?lon=9.19000&lat=45.46420&segments=7010',streetCity:'Via A, Milano',country:'Italy',summary:'BLOCKED',calendarName:'ZTL Mercato',expirationDate:'2026-12-10',status:'ACTIVE',updatedAt:'2026-12-02T08:00:00Z',note:'Mercato'},
   {entryId:'exp-7011-2026-12-10',segmentId:'7011',permalink:'https://www.waze.com/editor?lon=9.19100&lat=45.46460&segments=7011',streetCity:'Via B, Milano',country:'Italy',summary:'BLOCKED',calendarName:'ZTL Mercato',expirationDate:'2026-12-10',status:'ACTIVE',updatedAt:'2026-12-02T08:00:00Z',note:'Mercato'},
   {entryId:'exp-7020-2026-12-10',segmentId:'7020',permalink:'https://www.waze.com/editor?lon=12.49640&lat=41.90280&segments=7020',streetCity:'Via C, Roma',country:'Italy',summary:'BLOCKED',calendarName:'ZTL Mercato',expirationDate:'2026-12-10',status:'ACTIVE',updatedAt:'2026-12-02T08:00:00Z',note:'Mercato'},
   {entryId:'exp-7001-2026-12-05',segmentId:'7001',permalink:'https://www.waze.com/editor?lon=9.18000&lat=45.46000&segments=7001',streetCity:'Corso X, Milano',country:'Italy',summary:'BLOCKED',calendarName:'',expirationDate:'2026-12-05',status:'ACTIVE',updatedAt:'2026-12-02T08:00:00Z',note:'Lavori ponte'}
  ];
  const clusters6D=a.clusterEntriesByProximity(expEntries6D.slice(0,3));
  assert.equal(clusters6D.length,2,'Milan (2 segs) and Rome (1 seg) must split into 2 zones');
  assert.deepEqual(clusters6D[0].segmentIds,['7010','7011']);
  assert.deepEqual(clusters6D[1].segmentIds,['7020']);

  const calExpiring=a.normalizeStoredCalendar({
   id:'cal-ztl-mkt',name:'ZTL Mercato',timeZone:'Europe/Rome',
   startDate:'2026-11-01',endDate:'2026-12-10',repeatYearly:false,
   slots:[{weekdays:['MONDAY'],allDay:false,fromTime:'07:00',toTime:'14:00'}]
  });
  const notifItems=a.buildNotificationItems(expEntries6D,[calExpiring],30,'2026-12-02');
  assert.equal(notifItems.length,2,'Calendar notification must cover its 3 linked entries without duplicating them');
  assert.equal(notifItems[0].kind,'RESTRICTION','Earlier expiration (Dec 5) must sort first');
  assert.equal(notifItems[0].daysLeft,3);
  assert.equal(notifItems[1].kind,'CALENDAR');
  assert.equal(notifItems[1].totalZones,2);
  assert.equal(notifItems[1].totalSegments,3);

  // 3. findMatchingRestrictionIndexForExpiry & resolveSupersededExpiryEntries
  const segMultiRules={
   id:7001,
   restrictions:[
    {editable:false,timeFrames:[{endDate:'2026-12-05',repeatYearly:false}]},
    {editable:true,timeFrames:[{endDate:'2027-08-01',repeatYearly:false}]},
    {editable:true,timeFrames:[{endDate:'2026-12-05',repeatYearly:false}]}
   ]
  };
  assert.equal(a.findMatchingRestrictionIndexForExpiry(segMultiRules,'2026-12-05'),3,
   'Must pick exact editable restriction matching target endDate (ignoring editable:false)');
  const mem6D=new Map();
  const st6D={getItem:k=>mem6D.has(k)?mem6D.get(k):null,setItem:(k,v)=>mem6D.set(k,String(v)),removeItem:k=>mem6D.delete(k)};
  a.upsertExpiryEntry(st6D,{entryId:'exp-7001-2026-12-05',segmentId:'7001',expirationDate:'2026-12-05',status:'ACTIVE',updatedAt:'2026-12-01T10:00:00Z'});
  a.upsertExpiryEntry(st6D,{entryId:'exp-7001-2027-03-01',segmentId:'7001',expirationDate:'2027-03-01',status:'PENDING_SAVE',updatedAt:'2026-12-02T10:00:00Z'});
  const prom6D=a.promotePendingExpiryEntries(st6D,'2026-12-02T11:00:00Z');
  assert.equal(prom6D.promotedEntries.length,1);
  const resCount=a.resolveSupersededExpiryEntries(st6D,['7001'],['exp-7001-2027-03-01'],'2026-12-02T11:00:00Z');
  assert.equal(resCount,1);
  const afterRes=a.readExpiryEntries(st6D);
  assert.equal(afterRes.find(e=>e.entryId==='exp-7001-2026-12-05').status,'DONE');
  assert.equal(afterRes.find(e=>e.entryId==='exp-7001-2027-03-01').status,'ACTIVE');

  // 4. Fake-DOM end-to-end test:
  //    a) Startup displays compact openable floating card #rm-guided-alpha-notifier (2 items)
  //    b) Click Open -> Click Update on restriction #7001 (initially unloaded until wme-map-data-loaded!)
  //       -> setMapCenter -> wme-map-data-loaded -> setSelection([7001]) -> opens Step 7 directly!
  //       -> extend endDate to +90d -> Apply -> wme-save-finished -> old entry auto-marked DONE, badge (1)
  //    c) Click Update on calendar (2 zones: Milan [7010,7011], Rome [7020])
  //       -> setMapCenter Zone 1 -> setSelection([7010,7011]) -> opens Calendar Editor
  //       -> click Save calendar -> opens Calendar-Only Apply Preview on Zone 1 -> Apply
  //       -> click Next Zone button -> setMapCenter Zone 2 -> setSelection([7020]) -> opens Zone 2 apply preview!
  const mkDateOffset=days=>{
   const d=new Date(Date.now()+days*86400000);
   return a.calYmdUTC(d.getFullYear(),d.getMonth()+1,d.getDate());
  };
  const d3=mkDateOffset(3);
  const d7=mkDateOffset(7);
  const d90=mkDateOffset(90);
  const d120=mkDateOffset(120);

  const store6D=new Map();
  const vmStorage6D={
   get length(){return store6D.size;},
   key(i){return Array.from(store6D.keys())[i]??null;},
   getItem(k){return store6D.has(k)?store6D.get(k):null;},
   setItem(k,v){store6D.set(k,String(v));},
   removeItem(k){store6D.delete(k);}
  };
  a.writeLocalCalendar(vmStorage6D,{
   id:'cal-6d-ztl',name:'ZTL Mercato',timeZone:'Europe/Rome',
   startDate:mkDateOffset(-20),endDate:d7,repeatYearly:false,
   slots:[{weekdays:['MONDAY'],allDay:false,fromTime:'07:00',toTime:'14:00'}]
  });
  a.writeExpiryEntries(vmStorage6D,[
   {entryId:'exp-7001-'+d3,segmentId:'7001',permalink:'https://www.waze.com/editor?env=row&lon=9.18000&lat=45.46000&zoomLevel=18&segments=7001',streetCity:'Corso X, Milano',country:'Italy',summary:'BLOCKED · FWD',calendarName:'',expirationDate:d3,status:'ACTIVE',updatedAt:'2026-12-01T10:00:00Z',note:'Lavori ponte'},
   {entryId:'exp-7010-'+d7,segmentId:'7010',permalink:'https://www.waze.com/editor?env=row&lon=9.19000&lat=45.46420&zoomLevel=18&segments=7010',streetCity:'Via A, Milano',country:'Italy',summary:'BLOCKED · FWD',calendarName:'ZTL Mercato',expirationDate:d7,status:'ACTIVE',updatedAt:'2026-12-01T10:00:00Z',note:''},
   {entryId:'exp-7011-'+d7,segmentId:'7011',permalink:'https://www.waze.com/editor?env=row&lon=9.19100&lat=45.46460&zoomLevel=18&segments=7011',streetCity:'Via B, Milano',country:'Italy',summary:'BLOCKED · FWD',calendarName:'ZTL Mercato',expirationDate:d7,status:'ACTIVE',updatedAt:'2026-12-01T10:00:00Z',note:''},
   {entryId:'exp-7020-'+d7,segmentId:'7020',permalink:'https://www.waze.com/editor?env=row&lon=12.49640&lat=41.90280&zoomLevel=18&segments=7020',streetCity:'Via C, Roma',country:'Italy',summary:'BLOCKED · FWD',calendarName:'ZTL Mercato',expirationDate:d7,status:'ACTIVE',updatedAt:'2026-12-01T10:00:00Z',note:''}
  ]);

  const mkEl6D=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
    textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===fakeDoc6D.body||p===fakeDoc6D.head)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},
    closest(){return null;},getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
    showModal(){this.open=true;},close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
       if(s==='[data-guided-edit-step="6"]')return c.dataset?.guidedEditStep==='6';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc6D={
   hidden:false,head:null,body:null,listeners:{},
   createElement(t){return mkEl6D(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
  };
  fakeDoc6D.head=mkEl6D('head');fakeDoc6D.body=mkEl6D('body');
  const pane6D=fakeDoc6D.createElement('div');
  fakeDoc6D.body.append(pane6D);

  const mkSeg6D=(id,endDate,desc='')=>({
   id,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   geometry:{coordinates:id===7020?[[12.496,41.902],[12.497,41.903]]:[[9.19,45.464],[9.191,45.465]]},
   restrictions:[{
    defaultType:'BLOCKED',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
    description:desc,vehicleRules:{},
    timeFrames:[{weekdays:[...a.WEEKDAYS],startDate:null,endDate,fromTime:null,toTime:null,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]
   }]
  });
  const segStore6D=new Map([
   [7001,mkSeg6D(7001,d3,'Lavori ponte')],
   [7010,mkSeg6D(7010,d7)],
   [7011,mkSeg6D(7011,d7)],
   [7020,mkSeg6D(7020,d7)]
  ]);
  const loadedIds6D=new Set(); // initially empty -> simulates far map until setMapCenter + wme-map-data-loaded!
  let selectedIds6D=[];
  let tabLabel6D=null;
  const eventHandlers6D={};
  const centerCalls6D=[];
  const selectionCalls6D=[];
  const fakeSdk6D={
   Sidebar:{registerScriptTab:async()=>{tabLabel6D=fakeDoc6D.createElement('span');return {tabLabel:tabLabel6D,tabPane:pane6D};}},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Events:{
    on:({eventName,eventHandler})=>{
     (eventHandlers6D[eventName]=eventHandlers6D[eventName]||[]).push(eventHandler);
     return ()=>{eventHandlers6D[eventName]=(eventHandlers6D[eventName]||[]).filter(h=>h!==eventHandler);};
    }
   },
   Map:{
    setMapCenter:async(opts)=>{
     centerCalls6D.push(opts);
     // Simulate async WME map tile load for the target region
     setTimeout(()=>{
      if(opts.lonLat.lon<10){loadedIds6D.add(7001);loadedIds6D.add(7010);loadedIds6D.add(7011);}
      else{loadedIds6D.add(7020);}
      for(const fn of [...(eventHandlers6D['wme-map-data-loaded']||[])])fn();
     },15);
    }
   },
   Editing:{
    getSelection:async()=>selectedIds6D.length?{objectType:'segment',ids:[...selectedIds6D]}:null,
    setSelection:async({selection})=>{
     selectedIds6D=[...(selection?.ids||[])];
     selectionCalls6D.push([...selectedIds6D]);
    },
    undo:async()=>{}
   },
   DataModel:{
    Segments:{
     getById:async({segmentId})=>loadedIds6D.has(segmentId)?segStore6D.get(segmentId):null,
     getAddress:async({segmentId})=>({
      street:{name:segmentId===7020?'Via C':'Via A'},
      city:{name:segmentId===7020?'Roma':'Milano'},
      country:{id:1,name:'Italy',abbr:'IT'}
     }),
     hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
     updateSegment:async({segmentId,restrictions})=>{
      const prev=segStore6D.get(segmentId);
      segStore6D.set(segmentId,{...prev,restrictions:restrictions.map(r=>({...r,editable:true}))});
     }
    },
    Countries:{getById:async()=>({restrictionSubscriptions:[]})}
   }
  };
  const warns6D=[];
  const sandbox6D={
   window:{},document:fakeDoc6D,
   unsafeWindow:{
    location:{href:'https://www.waze.com/it/editor?env=row'},
    getWmeSdk:()=>fakeSdk6D,
    localStorage:vmStorage6D,
    confirm:()=>true,
    W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
   },
   console:{warn:(...args)=>warns6D.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sandbox6D.window=sandbox6D.unsafeWindow;
  vm.runInNewContext(src,sandbox6D,{filename:file});
  await new Promise(r=>setTimeout(r,45));

  // a) Compact openable floating card appears immediately on startup with 2 items
  assert.equal(tabLabel6D.textContent,'RM 4.0 RC (2)');
  const notifier6D=fakeDoc6D.getElementById('rm-guided-alpha-notifier');
  assert.ok(notifier6D,'Floating in-WME notification center must mount automatically');
  assert.ok(notifier6D.querySelectorAll('div').some(d=>d.dataset?.guidedNotifCard==='card'),
   'Initial notifier state must be compact openable card');
  // Open full notification card
  notifier6D.querySelectorAll('button').find(b=>b.dataset?.guidedNotifOpen==='true').click();
  assert.ok(notifier6D.querySelectorAll('div').some(d=>d.dataset?.guidedNotifCard==='expanded'),
   'Clicking Open must expand the notification card');

  // b) Click Update on restriction #7001 -> moves map -> waits wme-map-data-loaded -> selects [7001] -> opens Step 7!
  const updResBtn=notifier6D.querySelectorAll('button').find(b=>b.dataset?.guidedNotifUpdate==='res:exp-7001-'+d3);
  assert.ok(updResBtn,'Expanded card must have Update button for restriction #7001');
  updResBtn.click();
  await new Promise(r=>setTimeout(r,70));
  assert.equal(centerCalls6D.length,1,'Update must call setMapCenter');
  assert.deepEqual(selectionCalls6D[0],[7001],'Update must auto-select #7001 after wme-map-data-loaded');
  const dlgRes=fakeDoc6D.getElementById('rm-guided-alpha-dialog');
  assert.ok(dlgRes&&dlgRes.open,'Guided Edit dialog must open automatically');
  const dateIns6D=dlgRes.querySelectorAll('input').filter(i=>i.type==='date');
  assert.equal(dateIns6D.length,2,'Guided Edit must jump directly to Step 7 with startDate & endDate inputs');
  assert.equal(dateIns6D[1].value,d3,'Step 7 must preload existing expiring endDate');
  dateIns6D[1].value=d90;
  for(const fn of (dateIns6D[1].listeners.input||[]))fn({});
  dlgRes.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true').click();
  await new Promise(r=>setTimeout(r,25));
  const cbRes=dlgRes.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  cbRes.checked=true;for(const fn of (cbRes.listeners.change||[]))fn({});
  dlgRes.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  dlgRes.close();
  // Fire WME Save -> old #7001 entry auto-resolved to DONE, new +90d entry ACTIVE, badge drops to (1)!
  for(const fn of [...(eventHandlers6D['wme-save-finished']||[])])fn();
  await new Promise(r=>setTimeout(r,40));
  const entriesAfterSave=a.readExpiryEntries(vmStorage6D);
  assert.equal(entriesAfterSave.find(e=>e.entryId==='exp-7001-'+d3).status,'DONE','Old expiring entry must auto-resolve on WME Save');
  assert.equal(entriesAfterSave.find(e=>e.entryId==='exp-7001-'+d90).status,'ACTIVE','New renewed entry must become ACTIVE');
  assert.equal(tabLabel6D.textContent,'RM 4.0 RC (1)','Badge must drop to (1) after resolving restriction');

  // c) Click Update on calendar "ZTL Mercato" (2 zones: Milan [7010,7011] -> Rome [7020])
  const updCalBtn=notifier6D.querySelectorAll('button').find(b=>b.dataset?.guidedNotifUpdate==='cal:cal-6d-ztl');
  assert.ok(updCalBtn,'Notifier must show Update button for expiring calendar');
  updCalBtn.click();
  await new Promise(r=>setTimeout(r,70));
  assert.deepEqual(selectionCalls6D[1],[7010,7011],'Calendar Update must select Zone 1 segments [7010, 7011]');
  const calDlg=fakeDoc6D.getElementById('rm-guided-alpha-dialog');
  assert.ok(calDlg&&calDlg.dataset?.guidedCalendarEditor==='true','Calendar editor must open automatically');
  const calDates=calDlg.querySelectorAll('input').filter(i=>i.type==='date');
  calDates[1].value=d120;
  for(const fn of (calDates[1].listeners.change||[]))fn({});
  calDlg.querySelectorAll('button').find(b=>b.dataset?.guidedCalSaveBtn==='true').click();
  await new Promise(r=>setTimeout(r,45));

  // Saving calendar must auto-open Calendar-Only Apply Preview on Zone 1!
  const applyZ1Dlg=fakeDoc6D.getElementById('rm-guided-alpha-dialog');
  assert.ok(applyZ1Dlg&&applyZ1Dlg.dataset?.guidedCalendarApplyPreview==='true',
   'Saving renewed calendar must automatically open Apply Calendar Only preview on selected Zone 1 segments');
  const cbZ1=applyZ1Dlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  cbZ1.checked=true;for(const fn of (cbZ1.listeners.change||[]))fn({});
  applyZ1Dlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,45));
  const nextZoneBtn=applyZ1Dlg.querySelectorAll('button').find(b=>b.dataset?.guidedNextZoneBtn==='true');
  assert.ok(nextZoneBtn,'After applying Zone 1, Next Zone (2/2) continuation button must appear');

  // Click Next Zone -> centers Rome -> waits wme-map-data-loaded -> selects [7020] -> opens Zone 2 preview!
  nextZoneBtn.click();
  await new Promise(r=>setTimeout(r,70));
  assert.deepEqual(selectionCalls6D[2],[7020],'Next Zone button must auto-select Zone 2 segment [7020]');
  const applyZ2Dlg=fakeDoc6D.getElementById('rm-guided-alpha-dialog');
  assert.ok(applyZ2Dlg&&applyZ2Dlg.dataset?.guidedCalendarApplyPreview==='true',
   'Zone 2 must automatically open Calendar-Only Apply Preview for Rome segment');
  assert.equal(warns6D.length,0,'No warnings allowed during Phase 6D flows');
 }

 // Phase 6E (4.0.0-beta.11): Native WME bell & snackbar integration via WME Alert System with automatic fallback
 {
  assert.equal(a.WAS_MAX_NOTIFICATIONS,15);
  assert.equal(a.WAS_UPDATE_ACTION,'rm-expiry-update');
  assert.ok(/\/\/\s*@require\s+https:\/\/update\.greasyfork\.org\/scripts\/602363\/1986340\/WME%20Alert%20System\.js$/m.test(src),
   'Phase 6E must declare pinned GreasyFork @require for WME Alert System');
  assert.ok(/\/\/\s*@grant\s+GM_getValue$/m.test(src),'Phase 6E must declare @grant GM_getValue');
  assert.ok(/\/\/\s*@grant\s+GM_setValue$/m.test(src),'Phase 6E must declare @grant GM_setValue');
  assert.ok(/\/\/\s*@grant\s+GM_addValueChangeListener$/m.test(src),'Phase 6E must declare @grant GM_addValueChangeListener');
  assert.ok(/\/\/\s*@license\s+GPL-3\.0-or-later$/m.test(src),'Beta userscript license must be GPLv3-compatible');

  // 1. Pure payload formatting & idempotent bell sync (cap 15, add/update/remove, no sensitive data)
  const trIt=k=>a.labels[k]?.[0]||k;
  const sampleCalItem={
   id:'cal:cal-1',kind:'CALENDAR',title:'ZTL Mercato',subtitle:'Via Roma, Milano',
   date:'2026-12-10',daysLeft:8,expired:false,totalSegments:3,totalZones:2
  };
  const payload=a.buildBellNotificationPayload(sampleCalItem,{tr:trIt});
  assert.equal(payload.id,'cal:cal-1');
  assert.equal(payload.title,'Calendario · ZTL Mercato');
  assert.ok(payload.message.includes('2026-12-10')&&payload.message.includes('3 segmenti')&&payload.message.includes('2 zona'));
  assert.equal(payload.buttonText,'Aggiorna');
  assert.equal(payload.action,'rm-expiry-update');
  assert.deepEqual(payload.data,{itemId:'cal:cal-1'});

  const bellMap=new Map([['stale:old',{id:'stale:old',title:'Old',message:'Old',action:'rm-expiry-update'}]]);
  const addCalls=[],rmCalls=[];
  const mockClient={
   notification:{
    list:()=>Array.from(bellMap.values()),
    add:p=>{addCalls.push(p);bellMap.set(p.id,p);},
    remove:id=>{rmCalls.push(id);bellMap.delete(id);}
   }
  };
  const fp=new Map();
  const manyItems=Array.from({length:18},(_,i)=>({
   id:'res:e'+i,kind:'RESTRICTION',title:'Via '+i,subtitle:'',date:'2026-12-10',daysLeft:i,expired:false,totalSegments:1,totalZones:1
  }));
  const r1=a.syncBellNotifications(mockClient,manyItems,{tr:trIt},fp);
  assert.equal(r1.synced,15,'Bell notifications must be capped at WAS_MAX_NOTIFICATIONS (15)');
  assert.equal(r1.added,15);
  assert.equal(r1.removed,1,'Stale orphan notification must be removed');
  assert.deepEqual(rmCalls,['stale:old']);
  // Second sync with identical items must NOT re-add (respects user dismissal & avoids flicker)
  const r2=a.syncBellNotifications(mockClient,manyItems,{tr:trIt},fp);
  assert.equal(r2.added,0,'Identical items must not be re-added on subsequent sync');
  assert.equal(r2.removed,0);
  // Resolving 14 items removes them from bell automatically
  const r3=a.syncBellNotifications(mockClient,manyItems.slice(0,1),{tr:trIt},fp);
  assert.equal(r3.removed,14);
  assert.equal(bellMap.size,1);

  // 2. Fake-DOM end-to-end with mocked WmeAlertSystem:
  //    - registers client, removes orphan bell notice, adds expiring restriction #8001 to native bell
  //    - does NOT mount fallback floating card #rm-guided-alpha-notifier
  //    - clicking "Aggiorna" in native bell -> snackbar.show -> setMapCenter -> wme-map-data-loaded ->
  //      setSelection([8001]) -> opens Step 7 directly -> extend & WME Save -> removes old bell notice!
  const mkDateOffset6E=days=>{
   const d=new Date(Date.now()+days*86400000);
   return a.calYmdUTC(d.getFullYear(),d.getMonth()+1,d.getDate());
  };
  const d4=mkDateOffset6E(4);
  const d95=mkDateOffset6E(95);
  const store6E=new Map();
  const vmStorage6E={
   get length(){return store6E.size;},
   key(i){return Array.from(store6E.keys())[i]??null;},
   getItem(k){return store6E.has(k)?store6E.get(k):null;},
   setItem(k,v){store6E.set(k,String(v));},
   removeItem(k){store6E.delete(k);}
  };
  a.writeExpiryEntries(vmStorage6E,[
   {entryId:'exp-8001-'+d4,segmentId:'8001',permalink:'https://www.waze.com/editor?env=row&lon=9.19000&lat=45.46420&zoomLevel=18&segments=8001',streetCity:'Via Manzoni, Milano',country:'Italy',summary:'BLOCKED · FWD',calendarName:'',expirationDate:d4,status:'ACTIVE',updatedAt:'2026-12-01T10:00:00Z',note:'Cantiere'}
  ]);

  const mkEl6E=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
    textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===fakeDoc6E.body||p===fakeDoc6E.head)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},
    closest(){return null;},getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
    showModal(){this.open=true;},close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc6E={
   hidden:false,head:null,body:null,listeners:{},
   createElement(t){return mkEl6E(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
  };
  fakeDoc6E.head=mkEl6E('head');fakeDoc6E.body=mkEl6E('body');
  const pane6E=fakeDoc6E.createElement('div');
  fakeDoc6E.body.append(pane6E);

  let seg8001={
   id:8001,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   geometry:{coordinates:[[9.19,45.464],[9.191,45.465]]},
   restrictions:[{
    defaultType:'BLOCKED',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
    description:'Cantiere',vehicleRules:{},
    timeFrames:[{weekdays:[...a.WEEKDAYS],startDate:null,endDate:d4,fromTime:null,toTime:null,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]
   }]
  };
  let seg8001Loaded=false;
  let sel6E=[];
  const ev6E={};
  const wasBellStore=new Map([['res:orphan-old',{id:'res:orphan-old',title:'Old',message:'Old',action:'rm-expiry-update'}],['rm-release-4.0.0-rc.1',{id:'rm-release-4.0.0-rc.1',title:'Old release',message:'Old',action:'rm-release-notes'}]]);
  const wasActions={};
  const wasSnackbars=[];
  let wasRegistered=null;
  const mockWmeAlertSystem={
   ready:async()=>({
    register:opts=>{
     wasRegistered=opts;
     return {
      notification:{
       list:()=>Array.from(wasBellStore.values()),
       add:p=>{wasBellStore.set(p.id,p);},
       remove:id=>{wasBellStore.delete(id);},
       onAction:(act,fn)=>{wasActions[act]=fn;}
      },
      snackbar:{show:msg=>{wasSnackbars.push(msg);}}
     };
    }
   })
  };
  const fakeSdk6E={
   Sidebar:{registerScriptTab:async()=>({tabLabel:fakeDoc6E.createElement('span'),tabPane:pane6E})},
   Settings:{getLocale:async()=>({localeCode:'it'})},
   Events:{
    on:({eventName,eventHandler})=>{
     (ev6E[eventName]=ev6E[eventName]||[]).push(eventHandler);
     return ()=>{ev6E[eventName]=(ev6E[eventName]||[]).filter(h=>h!==eventHandler);};
    }
   },
   Map:{
    setMapCenter:async()=>{
     setTimeout(()=>{
      seg8001Loaded=true;
      for(const fn of [...(ev6E['wme-map-data-loaded']||[])])fn();
     },15);
    }
   },
   Editing:{
    getSelection:async()=>sel6E.length?{objectType:'segment',ids:[...sel6E]}:null,
    setSelection:async({selection})=>{sel6E=[...(selection?.ids||[])];},
    undo:async()=>{}
   },
   DataModel:{
    Segments:{
     getById:async({segmentId})=>segmentId===8001&&seg8001Loaded?seg8001:null,
     getAddress:async()=>({street:{name:'Via Manzoni'},city:{name:'Milano'},country:{id:1,name:'Italy',abbr:'IT'}}),
     hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
     updateSegment:async({restrictions})=>{seg8001={...seg8001,restrictions:restrictions.map(r=>({...r,editable:true}))};}
    },
    Countries:{getById:async()=>({restrictionSubscriptions:[]})}
   }
  };
  const warns6E=[];
  const sandbox6E={
   window:{},document:fakeDoc6E,
   WmeAlertSystem:mockWmeAlertSystem,
   unsafeWindow:{
    location:{href:'https://www.waze.com/it/editor?env=row'},
    getWmeSdk:()=>fakeSdk6E,
    localStorage:vmStorage6E,
    confirm:()=>true,
    W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
   },
   console:{warn:(...args)=>warns6E.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sandbox6E.window=sandbox6E.unsafeWindow;
  vm.runInNewContext(src,sandbox6E,{filename:file});
  await new Promise(r=>setTimeout(r,50));

  assert.equal(wasRegistered?.scriptId,'rm-guided-alpha','Must register with WME Alert System');
  assert.equal(wasBellStore.has('res:orphan-old'),false,'Orphan bell notification must be cleaned up on init');
  const bellRec=wasBellStore.get('res:exp-8001-'+d4);
  assert.ok(bellRec,'Expiring restriction must appear in native WME bell');
  assert.equal(bellRec.buttonText,'Aggiorna');
  assert.equal(fakeDoc6E.getElementById('rm-guided-alpha-notifier'),null,
   'Fallback floating card must stay hidden when native WME bell is active');

  // Simulate clicking "Aggiorna" inside native WME bell
  wasActions['rm-expiry-update']({id:bellRec.id,data:bellRec.data});
  await new Promise(r=>setTimeout(r,70));
  assert.ok(wasSnackbars.some(m=>m.includes('Spostamento mappa')),'Must show native WME snackbar while focusing map');
  assert.deepEqual(sel6E,[8001],'Native bell Update must select segment #8001 after wme-map-data-loaded');
  const dlg6E=fakeDoc6E.getElementById('rm-guided-alpha-dialog');
  assert.ok(dlg6E&&dlg6E.open,'Native bell Update must open Guided Edit directly');
  const dIns6E=dlg6E.querySelectorAll('input').filter(i=>i.type==='date');
  assert.equal(dIns6E.length,2,'Must jump directly to Step 7');
  dIns6E[1].value=d95;
  for(const fn of (dIns6E[1].listeners.input||[]))fn({});
  dlg6E.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true').click();
  await new Promise(r=>setTimeout(r,25));
  const cb6E=dlg6E.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  cb6E.checked=true;for(const fn of (cb6E.listeners.change||[]))fn({});
  dlg6E.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,40));
  dlg6E.close();
  // Fire WME Save -> removes old bell notification automatically!
  for(const fn of [...(ev6E['wme-save-finished']||[])])fn();
  await new Promise(r=>setTimeout(r,40));
  assert.deepEqual([...wasBellStore.keys()].filter(k=>!k.startsWith('rm-release-')),[],'Resolved notification must be removed automatically from native WME bell on WME Save');
  // 4.0.1: existing data + no remembered version (= update from 4.0.0) => one-time release notice kept by expiry reconciliation
  assert.ok(wasBellStore.has('rm-release-'+a.VERSION),'Update notice must stay in the bell while expiry notifications are reconciled');
  assert.equal(wasBellStore.has('rm-release-4.0.0-rc.1'),false,'Release notices of other versions must be pruned');
  const relRec=wasBellStore.get('rm-release-'+a.VERSION);
  assert.equal(relRec.action,'rm-release-notes');
  assert.equal(relRec.buttonText,'Novità');
  assert.ok(wasSnackbars.some(m=>m.includes('Restriction Manager aggiornato alla versione '+a.VERSION)),'Update notice must also show the native WME snackbar');
  assert.equal(typeof wasActions['rm-release-notes'],'function','Release notice action must be registered');
  wasActions['rm-release-notes']({id:relRec.id,data:relRec.data});
  assert.equal(wasBellStore.has('rm-release-'+a.VERSION),false,'Clicking "Novità" in the bell must remove the notice');
  assert.equal(warns6E.length,0,'No warnings allowed during Phase 6E flows');

  // 3. Fallback verification when WmeAlertSystem.ready() rejects -> floating card automatically appears
  const fakeDocFb=mkEl6E('div');
  const fbDoc={
   hidden:false,head:mkEl6E('head'),body:fakeDocFb,listeners:{},
   createElement(t){return mkEl6E(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
  };
  const paneFb=fbDoc.createElement('div');
  fbDoc.body.append(paneFb);
  const storeFb=new Map();
  const vmStorageFb={
   get length(){return storeFb.size;},
   key(i){return Array.from(storeFb.keys())[i]??null;},
   getItem(k){return storeFb.has(k)?storeFb.get(k):null;},
   setItem(k,v){storeFb.set(k,String(v));},
   removeItem(k){storeFb.delete(k);}
  };
  a.writeExpiryEntries(vmStorageFb,[
   {entryId:'exp-8002-'+d4,segmentId:'8002',permalink:'https://www.waze.com/editor?env=row&lon=9.19000&lat=45.46420&zoomLevel=18&segments=8002',streetCity:'Via Test',country:'Italy',summary:'BLOCKED',calendarName:'',expirationDate:d4,status:'ACTIVE',updatedAt:'2026-12-01T10:00:00Z',note:'Fallback'}
  ]);
  const sbFb={
   window:{},document:fbDoc,
   WmeAlertSystem:{ready:async()=>{throw Error('unavailable');}},
   unsafeWindow:{
    location:{href:'https://www.waze.com/it/editor?env=row'},
    getWmeSdk:()=>({
     Sidebar:{registerScriptTab:async()=>({tabLabel:fbDoc.createElement('span'),tabPane:paneFb})},
     Settings:{getLocale:async()=>({localeCode:'it'})},
     Editing:{getSelection:async()=>null,undo:async()=>{}},
     DataModel:{Segments:{},Countries:{getById:async()=>({restrictionSubscriptions:[]})}}
    }),
    localStorage:vmStorageFb,
    confirm:()=>true
   },
   console:{warn:()=>{}},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sbFb.window=sbFb.unsafeWindow;
  vm.runInNewContext(src,sbFb,{filename:file});
  await new Promise(r=>setTimeout(r,50));
  assert.ok(fbDoc.getElementById('rm-guided-alpha-notifier'),
   'When WmeAlertSystem.ready() fails, built-in floating notification card must mount automatically as fallback');
 }

 // Phase 6F (4.0.0-beta.12): Advanced Calendar parity with 3.2.0 (ISO country/region autocomplete, visible exclusions & monthly recurrences, Step 7 quick-create)
 {
  const phase6FKeys=[
   'cal_ord_1','cal_ord_2','cal_ord_3','cal_ord_4','cal_ord_5','cal_ord_last',
   'cal_month_1','cal_month_2','cal_month_3','cal_month_4','cal_month_5','cal_month_6',
   'cal_month_7','cal_month_8','cal_month_9','cal_month_10','cal_month_11','cal_month_12',
   'cal_holiday_locality','cal_holiday_regions_count','cal_holiday_select_country_first',
   'cal_excluded_ranges_title',
   'cal_exclusion_reason_ph','cal_local_name_ph','cal_month_label','cal_day_label',
   'cal_special_intro','cal_special_only_btn','cal_slots_optional_hint',
   'cal_create_from_step7_btn','cal_renew_inline_btn','cal_offset_days_label'
  ];
  for(const k of phase6FKeys){
   assert.ok(Array.isArray(a.labels[k])&&a.labels[k].length===7,'Missing 7-language label: '+k);
   for(const txt of a.labels[k]){
    assert.ok(typeof txt==='string'&&txt.trim().length>0,'Empty translation for '+k);
    assert.ok(!/\b(SDK|API|localStorage|JSON|payload|enum)\b/i.test(txt),'No technical jargon in Phase 6F label '+k+': '+txt);
   }
  }

  // 1. ISO 3166-1 & ISO 3166-2 catalog & pure helpers
  assert.ok(a.ISO_COUNTRIES&&typeof a.ISO_COUNTRIES==='object'&&Object.keys(a.ISO_COUNTRIES).length>=240,'ISO_COUNTRIES must contain full ISO 3166-1 catalog');
  for(const code of ['IT','DE','PT','BR','US','FR','ES']){
   assert.ok(Boolean(a.ISO_COUNTRIES[code]),'ISO_COUNTRIES must include '+code);
  }
  assert.equal(a.ISO_SUBDIVISIONS.IT.length,20,'Italy must have 20 ISO 3166-2 regions');
  assert.ok(a.ISO_SUBDIVISIONS.IT.some(([c,n])=>c==='25'&&n==='Lombardia'));
  assert.equal(a.ISO_SUBDIVISIONS.DE.length,16,'Germany must have 16 ISO 3166-2 Länder');
  assert.ok(a.ISO_SUBDIVISIONS.DE.some(([c,n])=>c==='BY'&&n==='Bayern'));

  const countryOpts=a.holidayCountryOptions('it');
  assert.ok(countryOpts.length>=240,'holidayCountryOptions must list all ISO countries');
  const itOpt=countryOpts.find(o=>o.code==='IT');
  assert.ok(itOpt&&itOpt.name==='Italia','Country option must localize IT name for Italian locale');

  const itRegs=a.holidayRegionOptions('IT');
  assert.equal(itRegs.length,20);
  assert.ok(itRegs.some(r=>r.code==='IT-25'&&r.name==='Lombardia'));
  const deRegs=a.holidayRegionOptions('de');
  assert.equal(deRegs.length,16);
  assert.ok(deRegs.some(r=>r.code==='DE-BY'&&r.name==='Bayern'));
  assert.deepEqual(a.holidayRegionOptions(''),[]);
  assert.equal(a.sanitizeHolidayRegionForCountry('DE','IT-25'),'','Switching country IT->DE must reset stale IT region');
  assert.equal(a.sanitizeHolidayRegionForCountry('IT','IT-25'),'IT-25','Valid region for current country must be preserved');
  assert.equal(a.sanitizeHolidayRegionForCountry('','IT-25'),'','Empty country must clear region');
  assert.equal(a.sanitizeHolidayRegionForCountry('IT','FR-IDF'),'','Cross-country region prefix must be cleared');

  // 2. Fake-DOM end-to-end:
  //    A) ISO Country/Region datalists & dynamic region reset on country change
  //    B) Directly visible custom excluded periods (school holidays) without closed <details>
  //    C) Step 7 quick-create stacked dialog -> monthly-only "2nd Monday" calendar -> auto-selected in Step 7 -> Step 6 apply!
  const store6F=new Map();
  const vmStorage6F={
   get length(){return store6F.size;},
   key(i){return Array.from(store6F.keys())[i]??null;},
   getItem(k){return store6F.has(k)?store6F.get(k):null;},
   setItem(k,v){store6F.set(k,String(v));},
   removeItem(k){store6F.delete(k);}
  };
  const mkEl6F=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
    textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===fakeDoc6F.body||p===fakeDoc6F.head)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},
    closest(){return null;},getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
    showModal(){this.open=true;},close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc6F={
   hidden:false,head:null,body:null,listeners:{},
   createElement(t){return mkEl6F(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
  };
  fakeDoc6F.head=mkEl6F('head');fakeDoc6F.body=mkEl6F('body');
  const pane6F=fakeDoc6F.createElement('div');
  fakeDoc6F.body.append(pane6F);

  let seg9001={
   id:9001,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   geometry:{coordinates:[[9.19,45.464],[9.191,45.465]]},
   restrictions:[]
  };
  let written6F=null;
  const warns6F=[];
  const holidayReqs6F=[];
  const sb6F={
   window:{},document:fakeDoc6F,
   unsafeWindow:{
    location:{href:'https://www.waze.com/it/editor?env=row'},
    getWmeSdk:()=>({
     Sidebar:{registerScriptTab:async()=>({tabLabel:fakeDoc6F.createElement('span'),tabPane:pane6F})},
     Settings:{getLocale:async()=>({localeCode:'it'})},
     Editing:{
      getSelection:async()=>({objectType:'segment',ids:[9001]}),
      undo:async()=>{}
     },
     DataModel:{
      Segments:{
       getById:async({segmentId})=>segmentId===9001?JSON.parse(JSON.stringify(seg9001)):null,
       getAddress:async()=>({street:{name:'Via Mercato'},city:{name:'Milano'},country:{id:106,name:'Italy',abbr:'IT'}}),
       hasPermissions:async()=>true,
       isRoadTypeDrivable:async()=>true,
       isTollSegment:async()=>false,
       updateSegment:async({segmentId,restrictions})=>{
        if(segmentId===9001){
         written6F=JSON.parse(JSON.stringify(restrictions));
         seg9001.restrictions=restrictions.map(r=>({...r,editable:true}));
        }
       }
      },
      Countries:{getById:async()=>({id:106,name:'Italy',abbr:'IT',restrictionSubscriptions:[]})}
     }
    }),
    localStorage:vmStorage6F,
    confirm:()=>true
   },
   GM_xmlhttpRequest(opts){holidayReqs6F.push(opts.url);opts.onload({status:200,responseText:'[]'});},
   console:{warn:(...args)=>warns6F.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sb6F.window=sb6F.unsafeWindow;
  vm.runInNewContext(src,sb6F,{filename:file});
  await new Promise(r=>setTimeout(r,50));

  // A & B: Calendar wizard from sidebar -> type, period, slots, holidays (ISO datalists), exclusions, summary
  const newCalBtn6F=pane6F.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarNewBtn==='true');
  assert.ok(newCalBtn6F,'Sidebar must expose New Calendar button');
  newCalBtn6F.click();
  const calDlgA=fakeDoc6F.getElementById('rm-guided-alpha-dialog');
  assert.ok(calDlgA&&calDlgA.open&&calDlgA.dataset?.guidedCalendarEditor==='true','Calendar editor dialog must open');
  // Step 1: type question with 3 options, weekly preselected
  assert.equal(calDlgA.dataset.guidedCalStep,'type');
  const typeOpts=calDlgA.querySelectorAll('input').filter(i=>i.dataset?.guidedCalTypeOption);
  assert.deepEqual(typeOpts.map(r=>r.dataset.guidedCalTypeOption),['weekly','holidays','special']);
  assert.equal(typeOpts[0].checked,true,'Weekly must be the default type');
  assert.ok(typeOpts.every(r=>r.name===typeOpts[0].name),'Type options must share one radio group');
  const pillsA=calDlgA.querySelectorAll('button').filter(b=>b.dataset?.guidedCalProgressStep);
  assert.deepEqual(pillsA.map(b=>b.dataset.guidedCalProgressStep),['type','period','slots','holidays','extras','summary']);
  assert.ok(pillsA.slice(1).every(b=>b.disabled),'Future steps must not be clickable before visiting them');
  calWiz.next(calDlgA);
  // Step 2: name + period
  const rangedChk=calWiz.inp(calDlgA,'guidedCalRanged','true');
  rangedChk.checked=true;calWiz.fire(rangedChk,'change');
  calWiz.set(calDlgA,'guidedCalDate','startDate','2027-01-31','change');
  calWiz.set(calDlgA,'guidedCalDate','endDate','2026-12-01','change');
  calWiz.set(calDlgA,'guidedCalName','true','Scuola inverno');
  assert.equal(calWiz.err(calDlgA),a.labels.cal_wiz_err_dates[0],'Inverted dates must block Next with a clear message');
  calWiz.set(calDlgA,'guidedCalDate','startDate','2026-12-01','change');
  calWiz.set(calDlgA,'guidedCalDate','endDate','2027-01-31','change');
  calWiz.next(calDlgA);
  // Step 3: weekly slots (default Mon–Fri 08–18)
  assert.equal(calDlgA.dataset.guidedCalStep,'slots');
  assert.ok(calDlgA.querySelectorAll('p').some(p=>p.dataset?.guidedCalendarPreviewCount),'Compact live preview must be visible from the slots step');
  calWiz.next(calDlgA);
  // Step 4: holidays (optional exclusion) -> ISO country & region datalists appear when enabled
  assert.equal(calDlgA.dataset.guidedCalStep,'holidays');
  const holChk=calWiz.inp(calDlgA,'guidedCalHolidaysToggle','true');
  assert.ok(holChk,'Holidays toggle must be visible on the holidays step');
  holChk.checked=true;calWiz.fire(holChk,'change');
  const cList=calDlgA.querySelectorAll('datalist').find(d=>d.dataset?.guidedCalCountriesList==='true');
  const rList=calDlgA.querySelectorAll('datalist').find(d=>d.dataset?.guidedCalRegionsList==='true');
  assert.ok(cList&&cList.children.length>=240,'Country datalist must list all ISO countries');
  assert.ok(cList.children.some(o=>o.value==='IT')&&cList.children.some(o=>o.value==='DE')&&cList.children.some(o=>o.value==='PT'),
   'Country datalist must contain IT, DE, PT');
  assert.ok(rList&&rList.children.length===20&&rList.children.some(o=>o.value==='IT-25'),
   'Region datalist must populate 20 Italian regions including IT-25 for default IT country');
  const ccInp=calWiz.inp(calDlgA,'guidedCalHolidayCountry','true');
  const regInp=calWiz.inp(calDlgA,'guidedCalHolidayRegion','true');
  regInp.value='IT-25';calWiz.fire(regInp,'input');
  ccInp.value='DE';calWiz.fire(ccInp,'input');
  assert.equal(regInp.value,'','Changing country IT->DE must automatically clear incompatible IT-25 region');
  assert.equal(rList.children.length,16,'Region datalist must dynamically update to 16 German regions');
  assert.ok(rList.children.some(o=>o.value==='DE-BY'),'German region datalist must include DE-BY');
  assert.equal(calWiz.err(calDlgA),a.labels.cal_wiz_err_holidays[0],'Enabled holidays without a loaded list must block Next');
  // Disable holidays again so we can save purely with custom school-holiday exclusion (no network fetch needed)
  holChk.checked=false;calWiz.fire(holChk,'change');
  calWiz.next(calDlgA);
  // Step 5: exclusions
  assert.equal(calDlgA.dataset.guidedCalStep,'extras');
  const addExclBtn=calDlgA.querySelectorAll('button').find(b=>b.dataset?.guidedCalAddExclusion==='true');
  assert.ok(addExclBtn,'Add custom excluded period button must be directly visible');
  addExclBtn.click();
  calWiz.set(calDlgA,'guidedCalExclStart','0','2026-12-23','change');
  calWiz.set(calDlgA,'guidedCalExclEnd','0','2027-01-06','change');
  calWiz.set(calDlgA,'guidedCalExclLabel','0','Vacanze scolastiche');
  calWiz.next(calDlgA);
  // Step 6: summary + save
  assert.equal(calDlgA.dataset.guidedCalStep,'summary');
  const sumRows=calDlgA.querySelectorAll('div').filter(d=>d.dataset?.guidedCalSummaryRow).map(d=>d.dataset.guidedCalSummaryRow);
  assert.deepEqual(sumRows,['type','period','slots','holidays','extras']);
  // Back via a visited progress pill and forward again keeps the data
  calDlgA.querySelectorAll('button').find(b=>b.dataset?.guidedCalProgressStep==='period').click();
  assert.equal(calDlgA.dataset.guidedCalStep,'period');
  assert.equal(calWiz.inp(calDlgA,'guidedCalName','true').value,'Scuola inverno');
  calDlgA.querySelectorAll('button').find(b=>b.dataset?.guidedCalProgressStep==='summary').click();
  calWiz.save(calDlgA);
  assert.equal(calDlgA.open,false,'Calendar editor must close after saving');
  const savedCalsA=a.listLocalCalendars(vmStorage6F);
  assert.equal(savedCalsA.length,1);
  assert.equal(savedCalsA[0].excludedRanges.length,1);
  assert.equal(savedCalsA[0].excludedRanges[0].startDate,'2026-12-23');
  assert.equal(savedCalsA[0].excludedRanges[0].endDate,'2027-01-06');
  assert.equal(savedCalsA[0].excludedRanges[0].label,'Vacanze scolastiche');
  const expandedSchool=a.expandCalendarFrames(savedCalsA[0]);
  assert.equal(expandedSchool.length,2,'2026-12-01..2027-01-31 excluding 2026-12-23..2027-01-06 must split into 2 intervals');
  // Editing an existing calendar opens on the summary with every step reachable and Save on each step
  pane6F.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarEditBtn==='true')?.click();
  const calDlgE=fakeDoc6F.getElementById('rm-guided-alpha-dialog');
  assert.ok(calDlgE&&calDlgE.open&&calDlgE.dataset?.guidedCalendarEditor==='true','Edit must open the calendar wizard');
  {
   assert.equal(calDlgE.dataset.guidedCalStep,'summary','Existing calendars open on the summary');
   assert.ok(calDlgE.querySelectorAll('button').filter(b=>b.dataset?.guidedCalProgressStep).every(b=>!b.disabled),'All steps reachable when editing');
   calDlgE.querySelectorAll('button').find(b=>b.dataset?.guidedCalProgressStep==='slots').click();
   assert.ok(calWiz.find(calDlgE,'button',b=>b.dataset?.guidedCalSaveBtn==='true'),'Save must be available on every step when editing');
   calDlgE.close();
  }

  // 4.0.1/4.0.2: "Solo nei giorni festivi" calendar type (Jan–Dec 2027, IT)
  newCalBtn6F.click();
  const calDlgH=fakeDoc6F.getElementById('rm-guided-alpha-dialog');
  assert.ok(calDlgH&&calDlgH.open,'Calendar editor must reopen');
  calWiz.type(calDlgH,'holidays');
  assert.deepEqual(calDlgH.querySelectorAll('button').filter(b=>b.dataset?.guidedCalProgressStep).map(b=>b.dataset.guidedCalProgressStep),
   ['type','period','holidays','slots','extras','summary'],'Holidays type loads holidays before days and times');
  calWiz.next(calDlgH);
  assert.equal(calWiz.inp(calDlgH,'guidedCalRanged','true'),undefined,'Holidays calendars always need a fixed period (no toggle)');
  calWiz.set(calDlgH,'guidedCalDate','startDate','2027-01-01','change');
  calWiz.set(calDlgH,'guidedCalDate','endDate','2027-12-31','change');
  calWiz.set(calDlgH,'guidedCalName','true','Solo festivi 2027');
  calWiz.next(calDlgH);
  assert.equal(calDlgH.dataset.guidedCalStep,'holidays');
  assert.equal(calWiz.inp(calDlgH,'guidedCalHolidaysToggle','true'),undefined,'No exclusion toggle in holidays-only calendars');
  assert.equal(calWiz.err(calDlgH),a.labels.cal_wiz_err_holidays[0],'Holidays must be loaded before going on');
  calWiz.set(calDlgH,'guidedCalHolidayCountry','true','IT');
  calDlgH.querySelectorAll('button').find(b=>b.dataset?.guidedCalLoadHolidays==='true').click();
  await new Promise(r=>setTimeout(r,30));
  assert.ok(holidayReqs6F.some(u=>/\/IT\/2027$/.test(u)),'Load holidays must query Nager.Holidays IT/2027');
  calWiz.next(calDlgH);
  assert.equal(calDlgH.dataset.guidedCalStep,'slots');
  assert.ok(calDlgH.querySelectorAll('p').some(p=>p.dataset?.guidedCalHolidayOnlyHint==='true'),'Holidays-only hint must be shown on days and times');
  calDlgH.querySelectorAll('button').find(b=>b.dataset?.guidedCalHolidayOnlyAllDays==='true').click();
  calWiz.to(calDlgH,'summary');
  const countH=calDlgH.querySelectorAll('p').find(p=>p.dataset?.guidedCalendarPreviewCount);
  assert.ok(countH,'Preview must render frames: '+calDlgH.querySelectorAll('p').filter(p=>p.dataset?.guidedCalendarPreviewError).map(p=>p.textContent).join('|'));
  const expectedH=a.expandCalendarFrames({name:'x',timeZone:'Europe/Rome',startDate:'2027-01-01',endDate:'2027-12-31',
   slots:[{weekdays:[...a.WEEKDAYS],allDay:true}],holidaySelectionEnabled:true,holidayMode:'only',holidayCountry:'IT',holidayRegion:'',
   holidaySnapshot:{country:'IT',region:'',firstYear:2027,lastYear:2027,dates:a.calItalianHolidays(2027),periodStart:'2027-01-01',periodEnd:'2027-12-31'}}).length;
  assert.equal(countH.dataset.guidedCalendarPreviewCount,String(expectedH));
  const deepTxt=n=>(n.textContent||'')+(n.children||[]).map(deepTxt).join('');
  assert.ok(deepTxt(calDlgH.querySelectorAll('div').find(d=>d.dataset?.guidedCalSummaryRow==='holidays')).includes(a.labels.cal_sum_holidays_only[0].split(' (')[0]+' (IT, '),'Summary must describe holidays-only with the country');
  calWiz.save(calDlgH);
  assert.equal(calDlgH.open,false,'Holidays-only calendar must save');
  const savedH=a.listLocalCalendars(vmStorage6F).find(c=>c.name==='Solo festivi 2027');
  assert.ok(savedH&&savedH.holidayMode==='only'&&savedH.holidayCountry==='IT');
  assert.ok(a.expandCalendarFrames(savedH).every(f=>savedH.holidaySnapshot.dates.includes(f.startDate)),'Every frame must start on a holiday');
  a.deleteLocalCalendar(vmStorage6F,savedH.id);
  assert.equal(a.listLocalCalendars(vmStorage6F).length,1);

  // C: Open Wizard -> navigate to Step 7 -> click "Crea calendario avanzato" -> stacked dialog opens!
  const openWiz6F=pane6F.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]);
  assert.ok(openWiz6F,'Sidebar must have Create Guided Restriction button');
  openWiz6F.click();
  await new Promise(r=>setTimeout(r,30));
  const wizDlg6F=fakeDoc6F.getElementById('rm-guided-alpha-dialog');
  assert.ok(wizDlg6F&&wizDlg6F.open,'Wizard dialog must open');
  const wNext6F=()=>wizDlg6F.querySelector('[data-guided-next="true"]');
  wNext6F().click();await new Promise(r=>setTimeout(r,15)); // Step 0 -> 3
  wNext6F().click();await new Promise(r=>setTimeout(r,15)); // Step 3 -> 4 (BLOCKED)
  wNext6F().click();await new Promise(r=>setTimeout(r,15)); // Step 4 -> 7 (schedule)

  const step7CreateBtn=wizDlg6F.querySelectorAll('button').find(b=>b.dataset?.guidedStep7CreateCal==='true');
  assert.ok(step7CreateBtn,'Wizard Step 7 must expose quick-create Advanced Calendar button');
  step7CreateBtn.click();

  const stackedCalDlg=fakeDoc6F.getElementById('rm-guided-alpha-cal-dialog');
  assert.ok(stackedCalDlg&&stackedCalDlg.open,'Stacked calendar dialog must open with dedicated id');
  assert.equal(wizDlg6F.open,true,'Underlying Wizard dialog must remain open while stacked calendar editor is active');

  // Calendar type "special recurring dates" -> default monthly rule (2nd Monday), window Jan 2027 x 3 months
  assert.equal(stackedCalDlg.dataset.guidedCalStep,'type');
  calWiz.type(stackedCalDlg,'special');
  calWiz.next(stackedCalDlg);
  calWiz.set(stackedCalDlg,'guidedCalName','true','Mercato 2° Lunedì');
  calWiz.next(stackedCalDlg);
  assert.equal(stackedCalDlg.dataset.guidedCalStep,'rules','Special type must ask for the recurrences right after the period');
  const ordSel=stackedCalDlg.querySelectorAll('select').find(s=>s.dataset?.guidedCalSpecialOrdinal==='0');
  assert.ok(ordSel&&ordSel.children.some(o=>o.textContent===a.labels.cal_ord_2[0]&&o.selected),'Default recurrence must be the localized 2nd weekday');
  assert.equal(stackedCalDlg.querySelectorAll('button').find(b=>b.dataset?.guidedCalOnlySpecial==='true'),undefined,'No weekly slots to remove in the special type');
  const mwInp=calWiz.inp(stackedCalDlg,'guidedCalMonthlyStart','true');
  const mmInp=calWiz.inp(stackedCalDlg,'guidedCalMonthlyMonths','true');
  assert.ok(mwInp&&mwInp.type==='month'&&mmInp,'Monthly window month picker and months count must appear');
  mwInp.value='2027-01';calWiz.fire(mwInp,'change');
  mmInp.value='3';calWiz.fire(mmInp,'input');
  calWiz.to(stackedCalDlg,'summary');
  calWiz.save(stackedCalDlg);

  assert.equal(fakeDoc6F.getElementById('rm-guided-alpha-cal-dialog'),null,'Stacked calendar dialog must be removed after save');
  assert.equal(wizDlg6F.open,true,'Wizard must stay open on Step 7 after stacked calendar save');
  const step7CalSel=wizDlg6F.querySelectorAll('select').find(s=>s.dataset?.guidedStep7Calendar==='true');
  assert.ok(step7CalSel&&step7CalSel.children.some(o=>o.selected&&o.textContent==='Mercato 2° Lunedì'),
   'Newly created monthly calendar must be auto-selected in Wizard Step 7');

  // Advance to Step 6 and apply the 3 generated monthly occurrences (2nd Monday of Jan, Feb, Mar 2027)
  wizDlg6F.querySelector('[data-guided-next="true"]').click(); // Step 7 -> 6
  await new Promise(r=>setTimeout(r,35));
  const cb6F=wizDlg6F.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  assert.ok(cb6F,'Step 6 confirmation checkbox must be available for monthly calendar restriction');
  cb6F.checked=true;for(const fn of (cb6F.listeners.change||[]))fn({});
  wizDlg6F.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,45));
  assert.ok(Array.isArray(written6F)&&written6F.length===3,'3-month window for 2nd Monday must write 3 monthly restrictions to segment 9001');
  assert.deepEqual(
   written6F.map(r=>r.timeFrames[0].startDate),
   ['2027-01-11','2027-02-08','2027-03-08'],
   '2nd Monday of Jan, Feb, Mar 2027 must be 2027-01-11, 2027-02-08, 2027-03-08'
  );
  assert.equal(warns6F.length,0,'No warnings allowed during Phase 6F flows');
 }

 // Phase 6G (4.0.0-beta.13–14): Pre-RC UX refinements, Dark Mode, Bulk Delete, Single-Restriction Preset Save & Manual Notification Refresh
 {
  const phase6GKeys=[
   'step_where','step_progress','step_of','edit_nav_where',
   'days_all','days_weekdays','days_weekend',
   'multi_delete_btn','multi_delete_title','multi_delete_intro',
   'multi_delete_summary_removed','multi_delete_summary_kept',
   'multi_delete_seg_line','multi_delete_apply_btn','multi_delete_none_editable',
   'save_single_preset_btn','save_single_preset_saved',
   'expiry_refresh_notif_btn','expiry_refresh_notif_done'
  ];
  for(const k of phase6GKeys){
   assert.ok(Array.isArray(a.labels[k])&&a.labels[k].length===7,'Missing 7-language label: '+k);
   for(const txt of a.labels[k]){
    assert.ok(typeof txt==='string'&&txt.trim().length>0,'Empty translation for '+k);
    assert.ok(!/\b(SDK|API|localStorage|JSON|payload|enum|SAFE12|SAFE20)\b/i.test(txt),'No technical jargon in Phase 6G label '+k+': '+txt);
   }
  }
  // Dead legacy Alpha labels must be removed
  for(const deadKey of ['inspection_scope','preservation_title','native_engine_sdk_gap','lane_special_pending','toll_activation_pending','serializer_toll_pending']){
   assert.equal(a.labels[deadKey],undefined,'Removed legacy dead label must not remain: '+deadKey);
  }

  // 1. Pure helpers: wizardStepSequence, detectWmeDarkMode, buildPresetFromSingleRestriction, buildMultiSegmentDeletePlan
  assert.deepEqual(a.wizardStepSequence('BLOCKED',[]),[0,3,4,7,6]);
  assert.deepEqual(a.wizardStepSequence('BLOCKED',['MOTORCYCLE']),[0,3,4,5,7,6]);
  assert.deepEqual(a.wizardStepSequence('ALLOWED',['PRIVATE']),[0,3,4,7,6]);
  assert.deepEqual(a.wizardStepSequence('TOLL',['EV']),[0,3,4,7,6]);
  assert.equal(a.nextWizardStep(0,'BLOCKED',[]),3);
  assert.equal(a.previousWizardStep(3,'BLOCKED',[]),0);

  assert.equal(a.detectWmeDarkMode({documentElement:{getAttribute:k=>k==='theme'?'dark':null,className:''}},{}),true);
  assert.equal(a.detectWmeDarkMode({documentElement:{getAttribute:()=>null,className:'wz-dark'}},{}),true);
  // 4.0.1-alpha.1 regression: vanilla WME is always light, OS prefers-color-scheme:dark must NOT darken the UI.
  assert.equal(a.detectWmeDarkMode({documentElement:{getAttribute:()=>null,className:''}},{matchMedia:()=>({matches:true})}),false);
  assert.equal(a.detectWmeDarkMode({documentElement:{getAttribute:k=>k==='theme'?'light':null,className:''}},{matchMedia:()=>({matches:true})}),false);
  assert.equal(a.detectWmeDarkMode({documentElement:{getAttribute:()=>null,className:''}},{matchMedia:()=>({matches:false})}),false);

  const mkRow6G=(dir,from,to,editable,desc='')=>({
   defaultType:'BLOCKED',direction:dir,laneScope:'WHOLE_SEGMENT',laneType:null,editable,description:desc,
   timeFrames:[{startDate:null,endDate:null,fromTime:from,toTime:to,weekdays:['MONDAY'],repeatYearly:null,dayAlternation:null,timeZone:null}],
   vehicleRules:{}
  });
  const segA={id:9101,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[mkRow6G('FWD','08:00','10:00',true,'Mercato'),mkRow6G('FWD','14:00','16:00',false,'Protetta')]};
  const segB={id:9102,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[mkRow6G('FWD','07:00','09:00',true,'Scuola'),mkRow6G('FWD','18:00','20:00',true,'Sera')]};
  const segC={id:9103,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[mkRow6G('FWD','09:00','12:00',true,'ZTL')]};
  const singlePreset=a.buildPresetFromSingleRestriction(segA,1);
  assert.equal(singlePreset.formatVersion,5);
  assert.equal(singlePreset.restrictions.length,1);
  assert.equal(singlePreset.restrictions[0].timeFrames[0].fromTime,'08:00');
  const singleLockedPreset=a.buildPresetFromSingleRestriction(segA,2);
  assert.equal(singleLockedPreset.formatVersion,5);
  assert.equal(singleLockedPreset.restrictions.length,1);
  assert.equal(singleLockedPreset.restrictions[0].timeFrames[0].fromTime,'14:00');
  assert.equal(singleLockedPreset.restrictions[0].description,'Protetta');
  const fullSegPresetWithLocked=a.buildPresetFromSegment(segA);
  assert.equal(fullSegPresetWithLocked.restrictions.length,2);
  assert.equal(fullSegPresetWithLocked.restrictions[1].timeFrames[0].fromTime,'14:00');
  // Unknown/corrupt editability must STILL fail closed even for preset saving
  assert.throws(()=>a.buildPresetFromSingleRestriction({...segA,restrictions:[{...segA.restrictions[1],editable:null}]},1),
   /preservation_field_permission/,'Unknown editable:null must fail closed in buildPresetFromSingleRestriction');
  // Default serializer and Guided Edit preload MUST still block editable:false (even with allowReadOnlyTemplate:true)
  assert.equal(a.serializeExistingRestrictionForSdk(segA.restrictions[1]).status,'BLOCKED');
  assert.ok(a.serializeExistingRestrictionForSdk(segA.restrictions[1]).blockers.includes('preservation_field_permission'));
  const lockedPreload=a.preloadExistingRestrictionToWizard(segA.restrictions[1],segA,[],{allowReadOnlyTemplate:true});
  assert.equal(lockedPreload.editableInWizard,false);
  assert.ok(lockedPreload.blockers.includes('preservation_field_permission'));
  // Preset saved from editable:false applies ONLY on editable targets without conflicting locked rows
  const emptyTarget6G={id:9199,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  const applyLockedOk=a.buildPresetApplyPlan(singleLockedPreset,[{segment:emptyTarget6G,access:{hasPermissions:true,isDrivable:true}}]);
  assert.equal(applyLockedOk.status,'CANDIDATE_COMPLETE');
  const applyLockedNoPerm=a.buildPresetApplyPlan(singleLockedPreset,[{segment:emptyTarget6G,access:{hasPermissions:false,isDrivable:true}}]);
  assert.equal(applyLockedNoPerm.status,'BLOCKED');
  assert.ok(applyLockedNoPerm.blockers.includes('conversion_no_permission'));
  const applyOntoLockedExisting=a.buildPresetApplyPlan(singleLockedPreset,[{segment:{...emptyTarget6G,restrictions:[mkRow6G('FWD','18:00','20:00',false,'Altra')]},access:{hasPermissions:true,isDrivable:true}}]);
  assert.equal(applyOntoLockedExisting.status,'BLOCKED');
  assert.ok(applyOntoLockedExisting.blockers.includes('preservation_field_permission'));

  // Fail-closed protection when a segment contains an editable:false row
  const protPlan=a.buildMultiSegmentDeletePlan([
   {segment:segA,access:{hasPermissions:true,isDrivable:true}},
   {segment:segB,access:{hasPermissions:true,isDrivable:true}}
  ]);
  assert.equal(protPlan.status,'BLOCKED','Segments containing editable:false rows must block fail-closed to guarantee zero alteration');
  assert.ok(protPlan.blockers.includes('preservation_field_permission'));
  assert.equal(protPlan.totalKept,1);

  // Ready bulk delete plan on segments with editable:true rows
  const delPlan=a.buildMultiSegmentDeletePlan([
   {segment:segB,access:{hasPermissions:true,isDrivable:true}},
   {segment:segC,access:{hasPermissions:true,isDrivable:true}}
  ]);
  assert.equal(delPlan.status,'CANDIDATE_COMPLETE');
  assert.equal(delPlan.totalRemoved,3);
  assert.equal(delPlan.totalKept,0);
  assert.equal(delPlan.segmentPlans[0].plan.candidateRestrictions.length,0);
  assert.equal(delPlan.segmentPlans[1].plan.candidateRestrictions.length,0);

  const noEditPlan=a.buildMultiSegmentDeletePlan([
   {segment:{...segA,restrictions:[mkRow6G('FWD','14:00','16:00',false)]},access:{hasPermissions:true,isDrivable:true}}
  ]);
  assert.equal(noEditPlan.status,'BLOCKED');
  assert.ok(noEditPlan.blockers.includes('multi_delete_none_editable'));

  // 2. Fake-DOM end-to-end: Dark Mode + Unified Step 0 + Progress Bar + Weekday Quick Buttons + Schedule Preservation on Type Switch + Single-Restriction Preset Save + Multi-Segment Bulk Delete + Refresh Notifications Now
  const store6G=new Map();
  const vmStorage6G={
   get length(){return store6G.size;},
   key(i){return Array.from(store6G.keys())[i]??null;},
   getItem(k){return store6G.has(k)?store6G.get(k):null;},
   setItem(k,v){store6G.set(k,String(v));},
   removeItem(k){store6G.delete(k);}
  };
  const mkEl6G=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
    textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===fakeDoc6G.body||p===fakeDoc6G.head)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},
    closest(){return null;},getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
    showModal(){this.open=true;},close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const fakeDoc6G={
   hidden:false,documentElement:mkEl6G('html'),head:null,body:null,listeners:{},
   createElement(t){return mkEl6G(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
  };
  fakeDoc6G.documentElement.setAttribute('theme','dark');
  fakeDoc6G.head=mkEl6G('head');fakeDoc6G.body=mkEl6G('body');
  const pane6G=fakeDoc6G.createElement('div');
  fakeDoc6G.body.append(pane6G);

  const segMap6G=new Map([
   [9100,{id:9100,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]}],
   [9101,JSON.parse(JSON.stringify(segA))],
   [9102,JSON.parse(JSON.stringify(segB))],
   [9103,JSON.parse(JSON.stringify(segC))]
  ]);
  let selIds6G=[9100];
  let refreshCb6G=null;
  const snackbars6G=[];
  let bellAddCount6G=0;
  const warns6G=[];
  const sb6G={
   window:{},document:fakeDoc6G,
   WmeAlertSystem:{
    ready:async()=>({
     register:()=>({
      notification:{
       list:()=>[],
       add:()=>{bellAddCount6G++;},
       remove:()=>{},
       onAction:()=>{}
      },
      snackbar:{show:msg=>snackbars6G.push(msg)}
     })
    })
   },
   unsafeWindow:{
    location:{href:'https://www.waze.com/it/editor?env=row'},
    getWmeSdk:()=>({
     Sidebar:{registerScriptTab:async()=>({tabLabel:fakeDoc6G.createElement('span'),tabPane:pane6G})},
     Settings:{getLocale:async()=>({localeCode:'it'})},
     Editing:{
      getSelection:async()=>({objectType:'segment',ids:[...selIds6G]}),
      undo:async()=>{}
     },
     DataModel:{
      Segments:{
       getById:async({segmentId})=>segMap6G.has(segmentId)?JSON.parse(JSON.stringify(segMap6G.get(segmentId))):null,
       getAddress:async()=>({street:{name:'Via Test'},city:{name:'Milano'},country:{id:106,name:'Italy',abbr:'IT'}}),
       hasPermissions:async()=>true,
       isRoadTypeDrivable:async()=>true,
       isTollSegment:async()=>false,
       updateSegment:async({segmentId,restrictions})=>{
        const cur=segMap6G.get(segmentId);
        if(cur)cur.restrictions=restrictions.map(r=>({...r,editable:true}));
       }
      },
      Countries:{getById:async()=>({id:106,name:'Italy',abbr:'IT',restrictionSubscriptions:[]})}
     }
    }),
    localStorage:vmStorage6G,
    confirm:()=>true
   },
   console:{warn:(...args)=>warns6G.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:fn=>{refreshCb6G=fn;return 1;},
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sb6G.window=sb6G.unsafeWindow;
  vm.runInNewContext(src,sb6G,{filename:file});
  await new Promise(r=>setTimeout(r,50));

  // Verify Dark Mode synced on sidebar root
  const root6G=fakeDoc6G.getElementById('rm-guided-alpha-root');
  assert.equal(root6G.getAttribute('data-rmg-theme'),'dark','Sidebar root must auto-detect WME Dark Mode');

  // A) Unified Step 0 + Progress Bar + Weekday Quick Buttons + Schedule Preservation on Type Switch
  root6G.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
  await new Promise(r=>setTimeout(r,20));
  const wiz6G=fakeDoc6G.getElementById('rm-guided-alpha-dialog');
  assert.equal(wiz6G.getAttribute('data-rmg-theme'),'dark','Wizard dialog must auto-detect WME Dark Mode');
  assert.ok(wiz6G.querySelectorAll('div').some(d=>d.dataset?.guidedProgressBar==='true'),'Wizard must display visual progress bar');
  assert.ok(wiz6G.querySelectorAll('span').some(s=>s.dataset?.guidedProgressText==='true'&&s.textContent.includes('1')&&s.textContent.includes('5')),
   'Progress bar on Step 0 RED must show Step 1 of 5');
  const dirRadio6G=wiz6G.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='FWD');
  const scopeRadio6G=wiz6G.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='segment');
  const laneRadio6G=wiz6G.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='lane_none');
  assert.ok(dirRadio6G?.checked,'Direction must be preselected on Step 0');
  assert.ok(scopeRadio6G?.checked,'Whole segment must be preselected on Step 0');
  assert.ok(laneRadio6G?.checked,'Regular lane must be preselected on Step 0');
  assert.equal(new Set([dirRadio6G.name,scopeRadio6G.name,laneRadio6G.name]).size,3,
   'Direction, Scope, and Lane Type radio groups on Step 0 must each have a distinct input.name');
  const next6G=()=>wiz6G.querySelector('[data-guided-next="true"]');
  assert.ok(next6G().className.includes('rmg-btn-primary'),'Next button must use primary visual variant');
  next6G().click();await new Promise(r=>setTimeout(r,20)); // 0 -> 3
  next6G().click();await new Promise(r=>setTimeout(r,20)); // 3 -> 4
  next6G().click();await new Promise(r=>setTimeout(r,20)); // 4 -> 7
  // Click "Lun-Ven" quick button and set endDate = '2027-06-30'
  const wkBtn=wiz6G.querySelectorAll('button').find(b=>b.dataset?.guidedDaysQuick==='weekdays');
  assert.ok(wkBtn,'Step 7 must display Mon-Fri weekday quick-select button');
  wkBtn.click();
  const checkedDays=wiz6G.querySelectorAll('input').filter(i=>i.type==='checkbox'&&i.checked);
  // 5 weekdays + 1 allDay checkbox = 6 checked checkboxes
  assert.equal(checkedDays.length,6,'Mon-Fri quick button must select exactly 5 weekdays (+ allDay)');
  const endInp6G=wiz6G.querySelectorAll('input').filter(i=>i.type==='date')[1];
  endInp6G.value='2027-06-30';for(const fn of (endInp6G.listeners.change||[]))fn({});
  // Jump back to Step 3 via clickable progress bar pill and switch RED -> GREEN!
  const step3Pill=wiz6G.querySelectorAll('button').find(b=>b.dataset?.guidedProgressStep==='3');
  assert.ok(step3Pill&&!step3Pill.disabled,'Visited Step 3 pill in progress bar must be clickable');
  step3Pill.click();
  const allowR=wiz6G.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='ALLOWED');
  allowR.checked=true;for(const fn of (allowR.listeners.change||[]))fn({});
  next6G().click();await new Promise(r=>setTimeout(r,20)); // 3 -> 4
  const privC=wiz6G.querySelectorAll('input').find(i=>i.type==='checkbox'&&i.value==='PRIVATE');
  privC.checked=true;for(const fn of (privC.listeners.change||[]))fn({});
  next6G().click();await new Promise(r=>setTimeout(r,20)); // 4 -> 7
  assert.equal(wiz6G.querySelectorAll('input').filter(i=>i.type==='date')[1].value,'2027-06-30',
   'Switching restriction type RED->GREEN must preserve previously entered endDate');
  assert.equal(wiz6G.querySelectorAll('input').filter(i=>i.type==='checkbox'&&i.checked).length,6,
   'Switching restriction type RED->GREEN must preserve previously selected Mon-Fri weekdays');
  wiz6G.close();

  // B) Single-restriction "Save as preset" from sidebar existing card on seg 9101 (both editable #1 and protected #2 expose Save as preset; #2 still blocks edit/delete)
  selIds6G=[9101];
  await refreshCb6G();
  const spToggle=root6G.querySelectorAll('button').find(b=>b.dataset?.guidedSaveSinglePreset==='1');
  assert.ok(spToggle,'Editable restriction card #1 must expose Save as preset button');
  const spToggleLocked=root6G.querySelectorAll('button').find(b=>b.dataset?.guidedSaveSinglePreset==='2');
  assert.ok(spToggleLocked,'Protected editable:false card #2 must also expose read-only Save as preset button');
  assert.ok(root6G.querySelectorAll('p').some(p=>p.textContent===a.labels.edit_locked_note[0]),'Protected editable:false card #2 must still show locked note');
  spToggleLocked.click();
  const spInpLocked=root6G.querySelectorAll('input').find(i=>i.dataset?.guidedSinglePresetName==='2');
  spInpLocked.value='Protetta_6G';
  const spConfirmLocked=root6G.querySelectorAll('button').find(b=>b.dataset?.guidedSinglePresetConfirm==='2');
  spConfirmLocked.click();
  const savedSingleLocked=a.readLocalPreset(vmStorage6G,'Protetta_6G');
  assert.ok(savedSingleLocked&&savedSingleLocked.restrictions.length===1&&savedSingleLocked.restrictions[0].timeFrames[0].fromTime==='14:00',
   'Single-restriction Save as preset must save protected restriction #2 cleanly');
  const spToggleAfter=root6G.querySelectorAll('button').find(b=>b.dataset?.guidedSaveSinglePreset==='1');
  spToggleAfter.click();
  const spInp=root6G.querySelectorAll('input').find(i=>i.dataset?.guidedSinglePresetName==='1');
  spInp.value='Singola_6G';
  const spConfirm=root6G.querySelectorAll('button').find(b=>b.dataset?.guidedSinglePresetConfirm==='1');
  spConfirm.click();
  const savedSingle=a.readLocalPreset(vmStorage6G,'Singola_6G');
  assert.ok(savedSingle&&savedSingle.restrictions.length===1&&savedSingle.restrictions[0].timeFrames[0].fromTime==='08:00',
   'Single-restriction Save as preset must save only restriction #1');

  // C) Multi-segment guided bulk delete (seg 9102 + seg 9103 -> removes all 3 editable restrictions safely!)
  selIds6G=[9102,9103];
  await refreshCb6G();
  const bulkDelBtn=root6G.querySelectorAll('button').find(b=>b.dataset?.guidedMultiDeleteBtn==='true');
  assert.ok(bulkDelBtn&&bulkDelBtn.textContent.includes('(3)'),'Multi-segment sidebar must show bulk delete button with editable count (3)');
  bulkDelBtn.click();
  await new Promise(r=>setTimeout(r,30));
  const delDlg=fakeDoc6G.getElementById('rm-guided-alpha-dialog');
  assert.ok(delDlg&&delDlg.open&&delDlg.dataset?.guidedMultiDeleteDialog==='true','Bulk delete preview dialog must open');
  const delCb=delDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
  delCb.checked=true;for(const fn of (delCb.listeners.change||[]))fn({});
  delDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
  await new Promise(r=>setTimeout(r,50));
  assert.ok(delDlg.querySelectorAll('div').some(d=>d.dataset?.guidedWriteOutcome==='APPLIED_PENDING'),'Bulk delete must complete with APPLIED_PENDING');
  assert.equal(segMap6G.get(9102).restrictions.length,0,'All editable restrictions on 9102 must be removed');
  assert.equal(segMap6G.get(9103).restrictions.length,0,'All editable restrictions on 9103 must be removed');
  delDlg.close();

  // D) "Refresh notifications now" button in Expiry section triggers bell sync + snackbar
  const refBtn=root6G.querySelectorAll('button').find(b=>b.dataset?.guidedRefreshNotifs==='true');
  assert.ok(refBtn,'Expiry section must expose Refresh notifications now button');
  refBtn.click();
  assert.ok(snackbars6G.some(m=>m.includes(a.labels.expiry_refresh_notif_done[0])),
   'Clicking Refresh notifications now must show native snackbar confirmation');
  assert.equal(warns6G.length,0,'No warnings allowed during Phase 6G flows');
 }

 // Release Candidate 4.0.0-rc.1: Clean Human-Readable Step 6 Summary, GPL-3.0-or-later License & RC Identity
 {
  assert.ok(/^4\.0\./.test(a.VERSION),'RC identity retained across 4.0.x alpha iterations');
  assert.ok(/\/\/\s*@name\s+Restriction Manager 4\.0 RC$/m.test(src),'RC userscript must use clean RC @name');
  assert.ok(/\/\/\s*@license\s+GPL-3\.0-or-later$/m.test(src),'RC userscript must declare @license GPL-3.0-or-later');
  const licenseTxt=fs.readFileSync(path.join(__dirname,'..','LICENSE'),'utf8');
  assert.ok(licenseTxt.includes('GNU GENERAL PUBLIC LICENSE')&&licenseTxt.includes('Version 3, 29 June 2007'),
   'Repository LICENSE file must be updated to official GNU GPL v3.0');

  const rcKeys=[
   'date_always_active','date_from_open','date_until','date_single_day','date_range',
   'days_every_day','summary_where_label','summary_rule_label','summary_period_label'
  ];
  for(const k of rcKeys){
   assert.ok(Array.isArray(a.labels[k])&&a.labels[k].length===7,'Missing 7-language RC label: '+k);
   for(const txt of a.labels[k]){
    assert.ok(typeof txt==='string'&&txt.trim().length>0,'Empty RC translation for '+k);
    assert.ok(!/\b(SDK|API|localStorage|JSON|payload|enum|SAFE12|SAFE20)\b/i.test(txt),'No technical jargon in RC label '+k+': '+txt);
   }
  }

  // 1. Pure formatters: formatReadableDateSpan, formatReadableWeekdays, formatWhereLine
  const trIt=k=>a.labels[k]?.[0]||k;
  assert.equal(a.formatReadableDateSpan(null,null,trIt),'Sempre attiva (senza scadenza)');
  assert.equal(a.formatReadableDateSpan('','',trIt),'Sempre attiva (senza scadenza)');
  assert.equal(a.formatReadableDateSpan('2026-12-01',null,trIt),'Dal 2026-12-01 (senza scadenza)');
  assert.equal(a.formatReadableDateSpan(null,'2026-12-31',trIt),'Fino al 2026-12-31');
  assert.equal(a.formatReadableDateSpan('2027-01-11','2027-01-11',trIt),'Solo il 2027-01-11');
  assert.equal(a.formatReadableDateSpan('2026-12-01','2026-12-31',trIt),'Dal 2026-12-01 al 2026-12-31');

  assert.equal(a.formatReadableWeekdays(a.WEEKDAYS,trIt),'Tutti i giorni');
  assert.equal(a.formatReadableWeekdays(['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'],trIt),'Lun–Ven');
  assert.equal(a.formatReadableWeekdays(['SATURDAY','SUNDAY'],trIt),'Weekend');
  assert.equal(a.formatReadableWeekdays(['MONDAY','WEDNESDAY'],trIt),'Lun, Mer');

  assert.equal(a.formatWhereLine('FWD','left','lane_none',trIt),'Da A verso B · Corsia sinistra');
  assert.ok(!a.formatWhereLine('FWD','left','lane_none',trIt).includes('Nessuno'),'Regular lane must not append trailing "Nessuno"');
  assert.equal(a.formatWhereLine('FWD','right','public_transport',trIt),'Da A verso B · Corsia destra · Mezzi pubblici');

  // 2. Fake-DOM Step 6 Summary verification: zero "Nessuna -> Nessuna", zero "· Nessuno", zero misplaced Step 7 instruction text
  const mkElRc=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
    textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===docRc.body||p===docRc.head)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},
    closest(){return null;},getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
    showModal(){this.open=true;},close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const collectTextRc=el=>{
   let out=el.textContent||'';
   for(const c of (el.children||[]))out+=' '+collectTextRc(c);
   return out;
  };
  const docRc={
   hidden:false,documentElement:mkElRc('html'),head:mkElRc('head'),body:mkElRc('body'),listeners:{},
   createElement(t){return mkElRc(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
  };
  const paneRc=docRc.createElement('div');
  const tabLblRc=docRc.createElement('span');
  docRc.body.append(paneRc);
  const segRc={id:9200,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
  const warnsRc=[];
  const sbRc={
   window:{},document:docRc,
   unsafeWindow:{
    location:{href:'https://www.waze.com/it/editor?env=row'},
    getWmeSdk:()=>({
     Sidebar:{registerScriptTab:async()=>({tabLabel:tabLblRc,tabPane:paneRc})},
     Settings:{getLocale:async()=>({localeCode:'it'})},
     Editing:{getSelection:async()=>({objectType:'segment',ids:[9200]}),undo:async()=>{}},
     DataModel:{
      Segments:{
       getById:async()=>JSON.parse(JSON.stringify(segRc)),
       getAddress:async()=>({street:{name:'Via Roma'},city:{name:'Milano'},country:{id:106,name:'Italy',abbr:'IT'}}),
       hasPermissions:async()=>true,isRoadTypeDrivable:async()=>true,isTollSegment:async()=>false
      },
      Countries:{getById:async()=>({id:106,name:'Italy',abbr:'IT',restrictionSubscriptions:[]})}
     }
    }),
    localStorage:{length:0,key:()=>null,getItem:()=>null,setItem:()=>{},removeItem:()=>{}},
    confirm:()=>true
   },
   console:{warn:(...args)=>warnsRc.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sbRc.window=sbRc.unsafeWindow;
  vm.runInNewContext(src,sbRc,{filename:file});
  await new Promise(r=>setTimeout(r,45));
  assert.equal(tabLblRc.textContent,'RM 4.0 RC','Tab label must be RM 4.0 RC');
  const rootRc=docRc.getElementById('rm-guided-alpha-root');
  rootRc.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
  await new Promise(r=>setTimeout(r,20));
  const wizRc=docRc.getElementById('rm-guided-alpha-dialog');
  const leftScope=wizRc.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='left');
  leftScope.checked=true;for(const fn of (leftScope.listeners.change||[]))fn({});
  const nextRc=()=>wizRc.querySelector('[data-guided-next="true"]');
  nextRc().click();await new Promise(r=>setTimeout(r,15)); // 0 -> 3
  nextRc().click();await new Promise(r=>setTimeout(r,15)); // 3 -> 4
  nextRc().click();await new Promise(r=>setTimeout(r,15)); // 4 -> 7
  nextRc().click();await new Promise(r=>setTimeout(r,30)); // 7 -> 6
  const cardRc=wizRc.querySelectorAll('div').find(d=>d.dataset?.guidedSummaryCard==='true');
  assert.ok(cardRc,'Step 6 must render structured summary card');
  const fullStep6Text=collectTextRc(wizRc);
  assert.ok(fullStep6Text.includes('Sempre attiva (senza scadenza)'),'Step 6 must show clear human-readable permanent date label');
  assert.ok(fullStep6Text.includes('Tutti i giorni'),'Step 6 must compact 7 weekdays into "Tutti i giorni"');
  assert.ok(fullStep6Text.includes('Da A verso B · Corsia sinistra'),'Step 6 must display clean Where line');
  assert.equal(fullStep6Text.includes('Nessuna → Nessuna'),false,'Step 6 must NEVER show "Nessuna → Nessuna"');
  assert.equal(fullStep6Text.includes('· Nessuno'),false,'Step 6 must NEVER show trailing "· Nessuno" for regular lane');
  assert.equal(fullStep6Text.includes(a.labels.red_schedule_intro[0]),false,'Step 6 must NOT display misplaced Step 7 instruction text');
  assert.equal(warnsRc.length,0,'No warnings allowed during 4.0.0-rc.1 summary test');
 }

 // 4.0.1-alpha.1: Dark Mode fix on vanilla WME + official WME Studio integration
 {
  assert.equal(a.VERSION,'4.0.19-alpha.1');
  assert.ok(new RegExp('//\\s*@version\\s+'+a.VERSION.replace(/\./g,'\\.')+'$','m').test(src),'@version must equal VERSION');
  assert.ok(/^data:image\/svg\+xml,/.test(a.STUDIO_ICON_URL),'Studio icon must be a data:image URL');
  assert.ok(/\/\/\s*@icon\s+data:image\/svg\+xml,/m.test(src),'Userscript must declare an @icon');
  assert.ok(src.includes('dataset.scriptName')&&src.includes('dataset.iconUrl'),'Tab label must expose Studio script-bar metadata');
  // Every Studio variable used in CSS must carry a fallback (var(--wme-studio-x) without fallback cancels the declaration).
  const studioVarUses=src.match(/var\(--(?:wme-studio-[a-z-]+|ws-font)\s*\)/g)||[];
  assert.equal(studioVarUses.length,0,'Every WME Studio CSS variable must have a fallback: '+studioVarUses.join(', '));
  for(const v of ['--wme-studio-accent','--wme-studio-on-accent','--wme-studio-surface','--wme-studio-bg','--wme-studio-input',
   '--wme-studio-hover','--wme-studio-text','--wme-studio-text-secondary','--wme-studio-text-muted','--wme-studio-border',
   '--wme-studio-border-strong','--wme-studio-button-radius','--wme-studio-panel-radius','--wme-studio-radius','--ws-font']){
   assert.ok(src.includes('var('+v+','),'Studio variable must be mapped once with fallback: '+v);
  }
  // No prefers-color-scheme fallback anywhere in the theme resolver.
  const resolverSrc=src.slice(src.indexOf('function resolveWmeThemeMode'),src.indexOf('function detectWmeDarkMode'));
  assert.ok(resolverSrc.length>0&&!resolverSrc.includes('prefers-color-scheme'),'Theme resolver must not use prefers-color-scheme');

  // 1. detectWmeStudioState
  const mkRoot=(attrs={},cls='')=>({getAttribute:k=>Object.prototype.hasOwnProperty.call(attrs,k)?attrs[k]:null,className:cls,dataset:{}});
  const docOf=(attrs,cls,extra={})=>({documentElement:mkRoot(attrs,cls),...extra});
  assert.deepEqual(a.detectWmeStudioState({}),{on:false,theme:null,floating:false,corners:null,motion:null,addons:false});
  assert.equal(a.detectWmeStudioState(docOf({})).on,false,'No Studio attributes => Studio absent');
  // Paused: data-wme-studio removed while a stale theme attribute lingers
  const paused=docOf({'data-wme-studio-theme':'dark','data-wme-studio-compact':'on'});
  assert.equal(a.detectWmeStudioState(paused).on,false,'Paused Studio (data-wme-studio missing) must be treated as absent');
  assert.equal(a.detectWmeStudioState(paused).floating,false);
  assert.equal(a.detectWmeDarkMode(paused,{matchMedia:()=>({matches:true})}),false,'Paused Studio + OS dark => light');
  const full=a.detectWmeStudioState(docOf({'data-wme-studio':'on','data-wme-studio-theme':'black','data-wme-studio-compact':'on',
   'data-wme-studio-corners':'flat','data-wme-studio-motion':'reduced','data-wme-studio-addons':'on'}));
  assert.deepEqual(full,{on:true,theme:'black',floating:true,corners:'flat',motion:'reduced',addons:true});
  const std=a.detectWmeStudioState(docOf({'data-wme-studio':'on','data-wme-studio-theme':'light','data-wme-studio-addons':'off'}));
  assert.deepEqual(std,{on:true,theme:'light',floating:false,corners:null,motion:null,addons:false});
  assert.equal(a.detectWmeStudioState(docOf({'data-wme-studio':'on','data-wme-studio-theme':'neon'})).theme,null,'Unknown Studio theme => null');

  // 2. resolveWmeThemeMode / parseCssRgbLuminance
  assert.ok(Math.abs(a.parseCssRgbLuminance('rgb(255, 255, 255)')-1)<1e-9);
  assert.equal(a.parseCssRgbLuminance('rgba(0, 0, 0, 0)'),null,'Transparent backgrounds are ignored');
  assert.equal(a.parseCssRgbLuminance('transparent'),null);
  assert.ok(a.parseCssRgbLuminance('rgb(24, 26, 27)')<0.35);
  const winOS={matchMedia:()=>({matches:true})};
  assert.equal(a.resolveWmeThemeMode(docOf({}),winOS),'light','Vanilla WME + OS dark mode => light (image-4 regression)');
  assert.equal(a.resolveWmeThemeMode(docOf({'color-scheme':'light dark'}),winOS),'light');
  assert.equal(a.resolveWmeThemeMode(docOf({},'map-dark-overlay something'),winOS),'light','Hyphenated class must not match dark');
  assert.equal(a.resolveWmeThemeMode(docOf({'wz-theme':'dark'}),{}),'dark','WME Dark Mode script (wz-theme) => dark');
  assert.equal(a.resolveWmeThemeMode(docOf({'wz-theme':'light'}),winOS),'light');
  for(const t of ['light','dark','black']){
   assert.equal(a.resolveWmeThemeMode(docOf({'data-wme-studio':'on','data-wme-studio-theme':t,'wz-theme':'light'}),{}),t,'Studio theme wins: '+t);
  }
  const sidebar={id:'sidebar'};
  const mkCs=bg=>({getComputedStyle:el=>({backgroundColor:el===sidebar?bg:'rgba(0, 0, 0, 0)'})});
  const docSb=docOf({},'',{querySelector:s=>s.includes('#sidebar')?sidebar:null});
  assert.equal(a.resolveWmeThemeMode(docSb,mkCs('rgb(24, 26, 27)')),'dark','Opaque dark sidebar => dark');
  assert.equal(a.resolveWmeThemeMode(docSb,mkCs('rgb(5, 5, 5)')),'black','Opaque near-black sidebar => black');
  assert.equal(a.resolveWmeThemeMode(docSb,mkCs('rgb(255, 255, 255)')),'light');
  assert.equal(a.resolveWmeThemeMode(docSb,mkCs('rgba(0, 0, 0, 0)')),'light','Transparent probes => default light');
  assert.equal(a.detectWmeDarkMode(docOf({'data-wme-studio':'on','data-wme-studio-theme':'black'}),{}),true);

  // 3. computeNotifierTop (Floating mode guidance)
  assert.equal(a.computeNotifierTop(null,false,900),64,'Standard layout without header => default 64px');
  assert.equal(a.computeNotifierTop(null,true,900),null,'Floating mode without header => keep old position');
  assert.equal(a.computeNotifierTop({bottom:50,width:0},true,900),null,'Zero-width header is treated as missing');
  assert.equal(a.computeNotifierTop({bottom:56,width:800},false,900),62);
  assert.equal(a.computeNotifierTop({bottom:120,width:600},true,900),128,'Floating header island => 8px below it');
  assert.equal(a.computeNotifierTop({bottom:880,width:600},true,900),16,'Header near bottom => clamp to 16px');

  // 4. Fake-DOM end-to-end: tab metadata, vanilla WME + OS dark stays light, live Studio switching
  const storeS=new Map();
  const storageS={get length(){return storeS.size;},key(i){return Array.from(storeS.keys())[i]??null;},
   getItem(k){return storeS.has(k)?storeS.get(k):null;},setItem(k,v){storeS.set(k,String(v));},removeItem(k){storeS.delete(k);}};
  const mkElS=(tag)=>{
   const el={
    tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
    textContent:'',title:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
    get isConnected(){let p=this;while(p){if(p===docS.body||p===docS.head)return true;p=p.parentElement;}return false;},
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
    replaceChildren(...nodes){this.children=[];this.append(...nodes);},
    remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},removeAttribute(k){delete this.attrs[k];},
    closest(){return null;},getClientRects(){return [];},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
    showModal(){this.open=true;},close(){this.open=false;},
    querySelectorAll(sel){
     const out=[];
     const walk=n=>{for(const c of n.children){
      if(c.tagName==='TEXT')continue;
      const m=sel.split(',').some(p=>{
       const s=p.trim();
       if(s.startsWith('#'))return c.id===s.slice(1);
       if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
       return c.tagName===s.toUpperCase();
      });
      if(m)out.push(c);walk(c);
     }};
     walk(this);return out;
    },
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
   };
   return el;
  };
  const appHead={getBoundingClientRect:()=>({top:12,bottom:70,left:300,width:900,height:58})};
  const docS={
   hidden:false,head:null,body:null,documentElement:null,listeners:{},
   createElement(t){return mkElS(t);},
   createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
   addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
   getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
   querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];},
   querySelector(s){if(s==='#app-head')return appHead;return this.querySelectorAll(s)[0]||null;}
  };
  docS.head=mkElS('head');docS.body=mkElS('body');docS.documentElement=mkElS('html');
  const paneS=docS.createElement('div');
  const tabLblS=docS.createElement('span');
  docS.body.append(paneS);
  const rafQueueS=[];const flushRafS=()=>{const q=rafQueueS.splice(0);q.forEach(f=>f());return q.length;};
  const observersS=[];
  const segS={id:9300,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
   geometry:{coordinates:[[9.19,45.464],[9.191,45.465]]},restrictions:[]};
  const warnsS=[];
  const sbS={
   window:{},document:docS,
   MutationObserver:class{constructor(cb){this.cb=cb;observersS.push(this);this.targets=[];}observe(t,o){this.targets.push({t,o});}disconnect(){}},
   unsafeWindow:{
    location:{href:'https://www.waze.com/it/editor?env=row'},
    innerHeight:900,
    requestAnimationFrame:fn=>{rafQueueS.push(fn);return rafQueueS.length;},
    matchMedia:()=>({matches:true}), // OS dark mode ON: must NOT darken vanilla WME
    getComputedStyle:el=>({backgroundColor:el===docS.body?'rgb(255, 255, 255)':'rgba(0, 0, 0, 0)'}),
    addEventListener:()=>{},
    getWmeSdk:()=>({
     Sidebar:{registerScriptTab:async()=>({tabLabel:tabLblS,tabPane:paneS})},
     Settings:{getLocale:async()=>({localeCode:'it'})},
     Editing:{getSelection:async()=>({objectType:'segment',ids:[9300]}),undo:async()=>{}},
     DataModel:{
      Segments:{
       getById:async()=>JSON.parse(JSON.stringify(segS)),
       getAddress:async()=>({street:{name:'Via Roma'},city:{name:'Milano'},country:{id:106,name:'Italy',abbr:'IT'}}),
       hasPermissions:async()=>true,isRoadTypeDrivable:async()=>true,isTollSegment:async()=>false
      },
      Countries:{getById:async()=>({id:106,name:'Italy',abbr:'IT',restrictionSubscriptions:[]})}
     }
    }),
    localStorage:storageS,
    confirm:()=>true
   },
   console:{warn:(...args)=>warnsS.push(args.join(' '))},
   setTimeout,clearTimeout,setInterval:()=>1,
   Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
  };
  sbS.window=sbS.unsafeWindow;
  vm.runInNewContext(src,sbS,{filename:file});
  await new Promise(r=>setTimeout(r,50));

  // A) WME Studio script-bar metadata on the tab label
  assert.equal(tabLblS.textContent,'RM 4.0 RC','Short tab text preserved');
  assert.equal(tabLblS.dataset.scriptName,'Restriction Manager','Without GM_info, Studio name falls back to Restriction Manager');
  assert.equal(tabLblS.attrs['data-script-name'],'Restriction Manager');
  assert.equal(tabLblS.dataset.iconUrl,a.STUDIO_ICON_URL);
  assert.equal(tabLblS.attrs['data-icon-url'],a.STUDIO_ICON_URL);

  // B) Vanilla WME + OS dark => root stays light, Studio off
  const rootS=docS.getElementById('rm-guided-alpha-root');
  assert.ok(rootS,'Root must render');
  assert.equal(rootS.attrs['data-rmg-theme'],'light','Vanilla WME with OS dark mode must keep light theme');
  assert.equal(rootS.attrs['data-rmg-mode'],'light');
  assert.equal(rootS.attrs['data-rmg-studio'],'off');
  const styleS=docS.getElementById('rm-guided-alpha-styles');
  assert.ok(styleS&&styleS.textContent.includes('html[data-wme-studio="on"]'),'Stylesheet must map Studio variables under html[data-wme-studio="on"]');
  assert.ok(styleS.textContent.includes('[data-rmg-mode="black"]'),'Stylesheet must define Full Black tokens');
  assert.ok(styleS.textContent.includes('data-wme-studio-motion="reduced"'),'Stylesheet must honour reduced motion');
  const obsS=observersS.find(o=>o.targets.some(x=>x.t===docS.documentElement));
  assert.ok(obsS,'A MutationObserver must watch <html> attributes');
  const watched=obsS.targets.find(x=>x.t===docS.documentElement).o.attributeFilter;
  for(const k of ['data-wme-studio','data-wme-studio-theme','data-wme-studio-compact','data-wme-studio-motion'])
   assert.ok(watched.includes(k),'Observer must watch '+k);

  // C) Open the Calendar Editor in light mode, then switch Studio to Full Black + Floating + reduced motion live
  const newCalS=paneS.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarNewBtn==='true');
  assert.ok(newCalS,'Sidebar must expose New Calendar button');
  newCalS.click();
  const calDlgS=docS.getElementById('rm-guided-alpha-dialog');
  assert.ok(calDlgS&&calDlgS.open&&calDlgS.dataset?.guidedCalendarEditor==='true','Calendar editor must open');
  assert.equal(calDlgS.attrs['data-rmg-theme'],'light');
  const html=docS.documentElement;
  html.setAttribute('data-wme-studio','on');
  html.setAttribute('data-wme-studio-theme','black');
  html.setAttribute('data-wme-studio-compact','on');
  html.setAttribute('data-wme-studio-motion','reduced');
  obsS.cb([]);obsS.cb([]);obsS.cb([]);
  assert.equal(rafQueueS.length,1,'Observer must coalesce mutation bursts into a single sync per frame');
  assert.equal(calDlgS.attrs['data-rmg-theme'],'light','Theme sync is deferred to the next frame');
  assert.equal(flushRafS(),1);
  for(const el of [rootS,calDlgS]){
   assert.equal(el.attrs['data-rmg-theme'],'dark','Studio black must switch to dark tokens live');
   assert.equal(el.attrs['data-rmg-mode'],'black','Studio black must activate Full Black mode');
   assert.equal(el.attrs['data-rmg-studio'],'on');
   assert.equal(el.attrs['data-rmg-motion'],'reduced');
  }
  // Calendar editor (image-3 regression): no raw light-only backgrounds/text without a theme token
  const rawLight=[];
  const walkS=n=>{for(const c of (n.children||[])){
   if(c.tagName==='TEXT')continue;
   const css=Object.values(c.style||{}).filter(v=>typeof v==='string').join(';');
   const stripped=css.replace(/var\(--rmg-[a-z0-9-]+,[^)]*\)/g,'');
   if(/(^|[;\s])(background|color)\s*:\s*#(?!16a34a|fff\b)/i.test(stripped))rawLight.push((c.tagName)+': '+css);
   walkS(c);
  }};
  walkS(calDlgS);
  assert.deepEqual(rawLight,[],'Calendar editor must only use themed colours');
  // Studio paused: data-wme-studio removed (theme attribute lingers) => back to light
  html.removeAttribute('data-wme-studio');
  obsS.cb([]);flushRafS();
  assert.equal(rootS.attrs['data-rmg-theme'],'light','Paused Studio must fall back to the script own (light) look');
  assert.equal(rootS.attrs['data-rmg-studio'],'off');
  assert.equal(rootS.attrs['data-rmg-motion'],'normal');
  // WME Dark Mode script (wz-theme) without Studio
  html.setAttribute('wz-theme','dark');
  obsS.cb([]);flushRafS();
  assert.equal(rootS.attrs['data-rmg-theme'],'dark','wz-theme="dark" without Studio => dark');
  assert.equal(rootS.attrs['data-rmg-mode'],'dark');
  calDlgS.close();
  assert.equal(warnsS.length,0,'No warnings allowed during 4.0.1 theme test: '+warnsS.join(' | '));

  // 4.0.1: one-time "Restriction Manager updated" notice, sidebar fallback (no WME Alert System here).
  const runRm=async(entries,gm)=>{
   docS.head=mkElS('head');docS.body=mkElS('body');docS.documentElement=mkElS('html');
   const pane=docS.createElement('div');docS.body.append(pane);
   const store=new Map(entries);
   const opened=[];const warns=[];
   const sb={
    window:{},document:docS,
    MutationObserver:sbS.MutationObserver,
    GM_getValue:(k,d)=>gm.has(k)?gm.get(k):d,GM_setValue:(k,v)=>gm.set(k,v),
    unsafeWindow:Object.assign({},sbS.unsafeWindow,{
     localStorage:{get length(){return store.size;},key(i){return Array.from(store.keys())[i]??null;},
      getItem(k){return store.has(k)?store.get(k):null;},setItem(k,v){store.set(k,String(v));},removeItem(k){store.delete(k);}},
     open:(url,target,features)=>{opened.push([url,target,features]);return null;},
     getWmeSdk:()=>Object.assign({},sbS.unsafeWindow.getWmeSdk(),{Sidebar:{registerScriptTab:async()=>({tabLabel:docS.createElement('span'),tabPane:pane})}})
    }),
    console:{warn:(...args)=>warns.push(args.join(' '))},
    setTimeout,clearTimeout,setInterval:()=>1,
    Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
   };
   sb.window=sb.unsafeWindow;
   vm.runInNewContext(src,sb,{filename:file});
   await new Promise(r=>setTimeout(r,50));
   const root=docS.getElementById('rm-guided-alpha-root');
   const banner=()=>root.querySelectorAll('div').find(d=>d.dataset?.guidedUpdateNotice);
   return {root,banner,opened,store,warns};
  };
  const textOf=n=>(n.textContent||'')+(n.children||[]).map(textOf).join('');
  // a) Fresh install: silent, version remembered.
  const gmFresh=new Map();
  const fresh=await runRm([],gmFresh);
  assert.equal(fresh.banner(),undefined,'Fresh install must not show the update notice');
  assert.equal(gmFresh.get('rmver:lastSeen'),a.VERSION,'Fresh install must remember the current version');
  // b) Update from 4.0.0 (data present, no remembered version) => banner once.
  const gmUp=new Map();
  const up=await runRm([['rtmgr:Scuola','{}']],gmUp);
  const b=up.banner();
  assert.ok(b,'Update from 4.0.0 with existing data must show the notice');
  assert.equal(b.dataset.guidedUpdateNotice,'rm-release-'+a.VERSION);
  assert.equal(b.attrs.role,'status');
  assert.ok(textOf(b).includes('Restriction Manager aggiornato alla versione '+a.VERSION),'Italian title with version');
  assert.ok(/var\(--rmg-info-bg/.test(b.style.cssText||''),'Banner must use theme tokens');
  assert.equal(gmUp.get('rmver:lastSeen'),a.VERSION);
  assert.equal(up.store.get('rmver:lastSeen:rm-guided-alpha'),a.VERSION,'localStorage fallback key must be namespaced by script ID');
  b.querySelectorAll('button').find(x=>x.dataset?.guidedUpdateNotes==='true').click();
  assert.equal(up.opened.length,1,'"Novità" must open the release notes');
  assert.equal(up.opened[0][0],a.releaseNotesUrl(a.VERSION));
  assert.equal(up.opened[0][1],'_blank');
  assert.equal(up.banner(),undefined,'Banner must disappear after "Novità"');
  assert.equal(up.warns.length,0,'No warnings during update notice: '+up.warns.join(' | '));
  // c) Reload with the same remembered version => nothing.
  const again=await runRm([['rtmgr:Scuola','{}']],gmUp);
  assert.equal(again.banner(),undefined,'Notice must appear only once per version');
  // d) Update from an older remembered version => "(da X)" and Close works without opening anything.
  const gmOld=new Map([['rmver:lastSeen','4.0.0-rc.1']]);
  const old=await runRm([],gmOld);
  const ob=old.banner();
  assert.ok(ob&&textOf(ob).includes('(da 4.0.0-rc.1)'),'Notice must name the previous version');
  ob.querySelectorAll('button').find(x=>x.dataset?.guidedUpdateDismiss==='true').click();
  assert.equal(old.banner(),undefined,'Close must hide the notice');
  assert.equal(old.opened.length,0);
  // e) Downgrade => silent, but remembered.
  const gmDown=new Map([['rmver:lastSeen','9.9.9']]);
  const down=await runRm([['rtmgr:x','{}']],gmDown);
  assert.equal(down.banner(),undefined,'Downgrade must not show the notice');
  assert.equal(gmDown.get('rmver:lastSeen'),a.VERSION);
 }
 // 4.0.2: Advanced Calendar step-by-step wizard (pure helpers + labels)
 {
  assert.deepEqual(a.CAL_WIZARD_TYPES,['weekly','holidays','special']);
  assert.deepEqual(a.calendarWizardSteps('weekly'),['type','period','slots','holidays','extras','summary']);
  assert.deepEqual(a.calendarWizardSteps('holidays'),['type','period','holidays','slots','extras','summary']);
  assert.deepEqual(a.calendarWizardSteps('special'),['type','period','rules','holidays','extras','summary']);
  assert.deepEqual(a.calendarWizardSteps('unknown'),a.calendarWizardSteps('weekly'));
  assert.equal(a.deriveCalendarWizardType({holidayMode:'only',slots:[{}]}),'holidays');
  assert.equal(a.deriveCalendarWizardType({slots:[],specialRules:[{kind:'easter'}]}),'special');
  assert.equal(a.deriveCalendarWizardType({slots:[{}],specialRules:[{kind:'easter'}]}),'weekly','Weekly + extra special dates stays weekly');
  assert.equal(a.deriveCalendarWizardType(null),'weekly');
  const E=a.calendarWizardStepError;
  const base={name:'ZTL',timeZone:'Europe/Rome',startDate:null,endDate:null,slots:[{weekdays:['MONDAY'],allDay:true}],specialRules:[],
   holidayCountry:'',holidayRegion:'',holidaySnapshot:null,excludedRanges:[],localAnnualHolidays:[]};
  const w=o=>Object.assign({},base,o);
  assert.equal(E('type','weekly',base),'');
  assert.equal(E('period','weekly',w({name:'  '})),'cal_wiz_err_name');
  assert.equal(E('period','weekly',base),'','Open-ended weekly calendar is fine');
  assert.equal(E('period','holidays',base),'cal_wiz_period_required','Holidays type needs a fixed period');
  assert.equal(E('period','weekly',w({startDate:'2027-02-01',endDate:'2027-01-01'})),'cal_wiz_err_dates');
  assert.equal(E('period','weekly',w({startDate:'2027-01-01',endDate:'2027-12-31'})),'');
  assert.equal(E('slots','weekly',w({slots:[]})),'cal_wiz_err_slots_empty');
  assert.equal(E('slots','weekly',w({slots:[{weekdays:[],allDay:true}]})),'cal_wiz_err_slot_days');
  assert.equal(E('slots','weekly',w({slots:[{weekdays:['MONDAY'],allDay:false,fromTime:'08:00',toTime:'08:00'}]})),'cal_wiz_err_slot_time');
  assert.equal(E('rules','special',w({specialRules:[]})),'cal_wiz_err_rules_empty');
  assert.equal(E('holidays','weekly',base),'','Holidays are optional for weekly calendars');
  assert.equal(E('holidays','holidays',base),'cal_wiz_err_holidays');
  const per={startDate:'2027-01-01',endDate:'2027-12-31'};
  const snap={country:'IT',region:'',firstYear:2027,lastYear:2027,dates:['2027-01-01'],periodStart:'2027-01-01',periodEnd:'2027-12-31'};
  assert.equal(E('holidays','weekly',w(Object.assign({holidayCountry:'IT'},per))),'cal_wiz_err_holidays','Enabled but not loaded');
  assert.equal(E('holidays','weekly',w(Object.assign({holidayCountry:'IT',holidaySnapshot:snap},per))),'');
  assert.equal(E('holidays','weekly',w(Object.assign({holidayCountry:'DE',holidaySnapshot:snap},per))),'cal_wiz_err_holidays','Country changed after loading');
  assert.equal(E('holidays','weekly',w({holidayCountry:'IT',holidaySnapshot:snap,startDate:'2027-03-01',endDate:'2027-12-31'})),'cal_wiz_err_holidays','Period changed after loading');
  assert.equal(E('summary','weekly',base),'');
  assert.equal(E('summary','weekly',w({slots:[]})),'cal_invalid_error');
  for(const k of Object.keys(a.labels).filter(k=>/^cal_(wiz|type|sum)_/.test(k)||k==='cal_save_next_hint')){
   for(const txt of a.labels[k])assert.ok(!/\b(SDK|API|localStorage|JSON|payload|enum)\b/i.test(txt),'No technical jargon in '+k+': '+txt);
  }
  assert.ok(!/(cal_holiday_mode_label|cal_excluded_section_title)/.test(src),'Labels replaced by the wizard must be removed');
 }
 // 4.0.3: optional automatic preset backup on the personal Google Sheet ("Preset" sheet).
 {
  const vm=require('node:vm');
  const mem=()=>{const m=new Map();return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),_m:m};};
  const rule=(from)=>({defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
   timeFrames:[{startDate:null,endDate:null,fromTime:from,toTime:'12:00',weekdays:['MONDAY'],timeZone:null,repeatYearly:false,dayAlternation:null}],vehicleRules:{}});
  const preset=(from)=>({formatVersion:5,legacy:false,sourceDirection:'A_TO_B',sourceDirectionLabel:'A→B',motorcycleDataCaptured:false,restrictions:[rule(from)],motorcycleConditions:[[]],calendarId:null});
  // Config: opt-in flag, default off, kept by normalization.
  assert.equal(a.normalizeExpiryConfig({}).presetSync,false);
  assert.equal(a.normalizeExpiryConfig({presetSync:true,presetLastSyncAt:'2027-01-01T00:00:00.000Z'}).presetSync,true);
  assert.equal(a.normalizeExpiryConfig({presetSync:'yes'}).presetSync,false,'Only an explicit true enables preset sync');
  assert.equal(a.PRESET_SYNC_META_KEY.startsWith(a.PRESET_STORAGE_PREFIX),false,'Sync metadata must never look like a preset');
  assert.equal(a.presetContentHash('abc'),a.presetContentHash('abc'));
  assert.notEqual(a.presetContentHash('abc'),a.presetContentHash('abd'));

  // Emulated Apps Script Web App built from the template the editor copies (fake SpreadsheetApp).
  const makeServer=(token)=>{
   const sheets=new Map();
   const mkSheet=()=>{const rows=[];return {rows,appendRow:r=>rows.push(r.map(String)),setFrozenRows:()=>{},getLastRow:()=>{let n=rows.length;while(n>0&&rows[n-1].every(v=>v===''))n--;return n;},
    getRange:(r,c,nr,nc)=>({getValues:()=>{const out=[];for(let i=0;i<nr;i++){const row=rows[r-1+i]||[];out.push(Array.from({length:nc},(_,j)=>row[c-1+j]??''));}return out;},
     clearContent:()=>{for(let i=0;i<nr;i++){const row=rows[r-1+i];if(row)for(let j=0;j<nc;j++)row[c-1+j]='';}},
     setNumberFormat:()=>{},
     setValues:vals=>{vals.forEach((v,i)=>{rows[r-1+i]=rows[r-1+i]||[];v.forEach((x,j)=>{rows[r-1+i][c-1+j]=typeof x==='string'&&x.startsWith("'")?x.slice(1):x;});});}})};};
   const ctx={SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets.get(n)||null,insertSheet:n=>{const sh=mkSheet();sheets.set(n,sh);return sh;}})},
    ContentService:{createTextOutput:t=>({text:t,setMimeType(){return this;}}),MimeType:{JSON:'json'}}};
   vm.createContext(ctx);
   vm.runInContext(a.generateAppsScriptTemplate(token),ctx);
   const gm=opts=>{const out=ctx.doPost({postData:{contents:opts.data}});opts.onload({status:200,responseText:out.text});};
   return {gm,sheets,ctx};
  };
  const tpl=a.generateAppsScriptTemplate('tok');
  assert.ok(tpl.includes('const PRESET_SHEET_NAME = "Preset";')&&tpl.includes('presets_sync')&&tpl.includes('RM_Scadenze'),'Template keeps expiries and adds the "Preset" sheet');
  const srv=makeServer('tok');
  const url='https://script.google.com/macros/s/AKfycbTEST/exec';
  // Expiry sync with the new template still works and announces preset support.
  const ping=await a.callExpirySheetApi(url,'ping',[],'tok',srv.gm);
  assert.ok(ping.ok);
  await assert.rejects(()=>a.callPresetSheetApi(url,[],'wrong',srv.gm),/exp_sheet_auth_error/);
  await assert.rejects(()=>a.callPresetSheetApi('https://evil.com/x',[],'tok',srv.gm),/exp_invalid_sheet_url/);
  // An Apps Script deployed with an older version answers without preset support => explicit "update the code" error.
  await assert.rejects(()=>a.callPresetSheetApi(url,[],'tok',o=>o.onload({status:200,responseText:JSON.stringify({ok:true,entries:[]})})),/preset_sync_script_outdated/);

  const sync=async(storage,now)=>{
   const c=a.collectPresetSyncRows(storage,now);
   const res=await a.callPresetSheetApi(url,c.rows,'tok',srv.gm);
   const ap=a.applyRemotePresetRows(storage,res.presets,c.meta);
   a.writePresetSyncMeta(storage,ap.meta);
   return {c,ap};
  };
  // Browser A: two presets, first sync uploads both to the "Preset" sheet.
  const A=mem();
  a.writeLocalPreset(A,'ZTL Centro',preset('08:00'));
  a.writeLocalPreset(A,'Mercato',preset('07:00'));
  const r1=await sync(A,'2027-01-01T10:00:00.000Z');
  assert.equal(r1.c.rows.length,2);
  assert.ok(r1.c.rows.every(r=>r.updatedAt===''),'Never-synced presets carry no timestamp (the Sheet copy wins on first activation)');
  const presetSheet=srv.sheets.get('Preset');
  assert.ok(presetSheet,'A separate sheet named "Preset" is created');
  assert.equal(JSON.stringify(presetSheet.rows[0]),JSON.stringify(['name','updatedAt','deleted','presetJson']));
  assert.equal(presetSheet.getLastRow(),3);
  assert.ok(srv.sheets.get('RM_Scadenze'),'Expiry sheet untouched/present');
  // Browser B (fresh): pulls both presets, byte-identical, valid.
  const B=mem();
  const r2=await sync(B,'2027-01-02T10:00:00.000Z');
  assert.equal(r2.ap.imported,2);
  assert.equal(B.getItem('rtmgr:ZTL Centro'),A.getItem('rtmgr:ZTL Centro'),'Preset JSON restored unchanged (rtmgr: format kept)');
  assert.deepEqual(a.listLocalPresets(B),['Mercato','ZTL Centro']);
  // Nothing changed => nothing re-imported, timestamps stable.
  const r3=await sync(B,'2027-01-02T11:00:00.000Z');
  assert.equal(r3.ap.imported+r3.ap.removed,0);
  // B edits a preset and deletes another; A receives both changes.
  a.writeLocalPreset(B,'ZTL Centro',preset('09:00'));
  a.deleteLocalPreset(B,'Mercato');
  const r4=await sync(B,'2027-01-03T10:00:00.000Z');
  assert.ok(r4.c.rows.find(r=>r.name==='Mercato'&&r.deleted&&r.updatedAt==='2027-01-03T10:00:00.000Z'),'Deletion travels as a tombstone');
  assert.ok(r4.c.rows.find(r=>r.name==='ZTL Centro'&&!r.deleted&&r.updatedAt==='2027-01-03T10:00:00.000Z'));
  const r5=await sync(A,'2027-01-04T10:00:00.000Z');
  assert.equal(r5.ap.imported,1);
  assert.equal(r5.ap.removed,1);
  assert.equal(a.readLocalPreset(A,'Mercato'),null);
  assert.equal(a.readLocalPreset(A,'ZTL Centro').restrictions[0].timeFrames[0].fromTime,'09:00');
  // A newer local edit wins over the older Sheet copy.
  a.writeLocalPreset(A,'ZTL Centro',preset('10:00'));
  await sync(A,'2027-01-05T10:00:00.000Z');
  await sync(B,'2027-01-06T10:00:00.000Z');
  assert.equal(a.readLocalPreset(B,'ZTL Centro').restrictions[0].timeFrames[0].fromTime,'10:00');
  // A preset created later in a synced browser gets a real timestamp and is not overwritten by older Sheet rows.
  a.writeLocalPreset(B,'Mercato',preset('06:00'));
  const r6=await sync(B,'2027-01-07T10:00:00.000Z');
  assert.ok(r6.c.rows.find(r=>r.name==='Mercato'&&!r.deleted&&r.updatedAt==='2027-01-07T10:00:00.000Z'),'Re-created preset beats its old tombstone');
  assert.equal(a.readLocalPreset(B,'Mercato').restrictions[0].timeFrames[0].fromTime,'06:00');
  // Invalid rows on the Sheet (hand-edited) are ignored and never written locally.
  const C=mem();
  const bad=a.applyRemotePresetRows(C,[{name:'Rotto',updatedAt:'2027-02-01',deleted:false,presetJson:'{"restrictions":[]}'},{name:'*Clipboard*',updatedAt:'x',presetJson:'{}'}],a.normalizePresetSyncMeta({}));
  assert.equal(bad.invalid,2);
  assert.equal(C.getItem('rtmgr:Rotto'),null);
  // Too-large presets stay local and are reported (single Sheet cell limit).
  const D=mem();
  const big=preset('08:00');big.sourceDirectionLabel='x'.repeat(a.PRESET_SHEET_CELL_LIMIT);
  D.setItem('rtmgr:Enorme',JSON.stringify(big));
  const cBig=a.collectPresetSyncRows(D,'2027-03-01T00:00:00.000Z');
  assert.equal(cBig.tooLarge,1);
  assert.equal(cBig.rows.length,0);
  // Formula-looking names are stored as text on the Sheet.
  const E=mem();
  a.writeLocalPreset(E,'=SUM(A1)',preset('08:00'));
  await sync(E,'2027-03-02T00:00:00.000Z');
  assert.ok(presetSheet.rows.some(r=>r[0]==='=SUM(A1)'),'Name kept verbatim (apostrophe prefix only protects the cell)');
  // The preset format and backup format are unchanged: sync metadata is not part of the backup.
  const backup=a.buildBackupPayload(A);
  assert.ok(!JSON.stringify(backup).includes('rmpreset:sync'));
  // UI wiring and notes.
  for(const k of ['preset_sync_label','preset_sync_hint','preset_sync_active','preset_sync_last','preset_sync_ok','preset_sync_now_btn','preset_sync_script_outdated','preset_sync_too_large','preset_sync_invalid','preset_local_warning','backup_local_warning']){
   assert.equal(a.labels[k].length,7,k+' must exist in 7 languages');
  }
  assert.ok(/persi/.test(a.labels.preset_local_warning[0])&&/persi/.test(a.labels.backup_local_warning[0]),'Data-loss note present (IT)');
  assert.ok(src.includes('"guidedPresetSyncNote"')&&src.includes('"guidedCalendarSyncNote"')&&src.includes('dataset.guidedBackupLocalNote')&&src.includes('dataset.guidedExpPresetSync')&&src.includes('dataset.guidedExpCalendarSync'),'Preset/calendar/backup notes and setup checkboxes rendered');
  assert.ok(src.includes('body.append(renderSheetSyncBox("presets", storage));')&&src.includes('body.append(renderSheetSyncBox("calendars", storage));'),'Status box in both sections');
  assert.ok(!/Editing\.save|\.save\(\)/.test(src.slice(src.indexOf('async function syncKindToSheet'),src.indexOf('function renderSheetSyncBox'))),'Sheet sync never saves WME');

  {
   const fn=src.slice(src.indexOf('async function syncKindToSheet'),src.indexOf('function syncPresetsToSheet'));
   const fin=fn.slice(fn.indexOf('} finally {'));
   assert.ok(fin.indexOf('ui.syncing = false')>=0&&fin.indexOf('ui.syncing = false')<fin.indexOf('renderPanel()'),'The sync flag is cleared before re-rendering, so "Save now" is enabled again');
  }
  // 4.0.7: WME hides the native disclosure triangle; every expandable box shows a rotating chevron.
  assert.ok(src.includes('details:not(.rmg-accordion)>summary::after,.rmg-dialog details:not(.rmg-accordion)>summary::after{content:"▾";'),'Expandable boxes show a visible chevron');
  assert.ok(src.includes('details[open]:not(.rmg-accordion)>summary::after')&&src.includes('.rmg-accordion[open]>summary>span:last-child{transform:rotate(180deg);}'),'Chevron turns when the box is open, sidebar sections included');
  // 4.0.6: data-loss notes only for what is not saved to the linked Sheet; leaner summary.
  {
   const k=src.slice(src.indexOf('function backupLocalWarningKey'),src.indexOf('function renderSheetSyncBox'));
   const sb={};new Function('sb',k+';sb.f=backupLocalWarningKey;')(sb);
   const url='https://script.google.com/macros/s/x/exec';
   assert.equal(sb.f({}),'backup_local_warning','No Sheet: full warning');
   assert.equal(sb.f({sheetUrl:'',presetSync:true,calendarSync:true}),'backup_local_warning','Flags without a linked Sheet do not hide the warning');
   assert.equal(sb.f({sheetUrl:url,presetSync:false,calendarSync:false}),'backup_local_warning');
   assert.equal(sb.f({sheetUrl:url,presetSync:true,calendarSync:false}),'backup_local_warning_calendars');
   assert.equal(sb.f({sheetUrl:url,presetSync:false,calendarSync:true}),'backup_local_warning_presets');
   assert.equal(sb.f({sheetUrl:url,presetSync:true,calendarSync:true}),null,'Everything on the Sheet: no backup warning');
   for(const key of ['backup_local_warning_presets','backup_local_warning_calendars'])
    assert.ok(Array.isArray(a.labels[key])&&a.labels[key].length===7&&a.labels[key].every(x=>typeof x==='string'&&x.trim()),'7 languages for '+key);
   assert.ok(src.includes('localNote.dataset.guidedBackupLocalNote = backupWarnKey;'));
   assert.equal(a.labels.calendar_zone_unset,undefined,'The duplicated time-zone line was removed with its labels');
   assert.ok(!src.includes('tr("calendar_draft_zone")'));
   assert.ok(src.includes('details.open=false; // 4.0.6: collapsed by default\n')||src.includes('details.open=false; // 4.0.6: collapsed by default'),'Before/After starts collapsed');
   assert.ok(!/details\.open=true;\s*details\.dataset\.guidedMultiBeforeAfter/.test(src),'Multi-segment Before/After starts collapsed too');
  }
  // 4.0.5: modernised wizard layout (presentation only, no change to drafts or SDK writes).
  for(const k of ['kind_desc_BLOCKED','kind_desc_ALLOWED','kind_desc_TOLL']){
   assert.ok(Array.isArray(a.labels[k])&&a.labels[k].length===7&&a.labels[k].every(x=>typeof x==='string'&&x.trim()),'7 languages for '+k);
  }
  assert.ok(src.includes('label.className="rmg-choice"')&&src.includes('box.className="rmg-choice-group"')&&src.includes('box.setAttribute("role","radiogroup")'),'Direction/scope/lane radios are rendered as an accessible pill group');
  assert.ok(src.includes('tr("kind_desc_"+k)'),'Restriction type cards show a description');
  assert.ok((src.match(/className *= *"rmg-dialog-footer"|className="rmg-dialog-footer"/g)||[]).length>=2&&src.includes('.rmg-dialog-footer{position:sticky;'),'Wizard and calendar wizard keep their action buttons visible (sticky footer)');
  assert.ok(src.includes('if(!existingData.available||existingData.entries.length)'),'Step 1 hides the empty existing-restrictions box but keeps unknown data visible');
  assert.ok(src.includes('dataset.guidedContextLine="true"')&&src.includes('overscroll-behavior:contain'),'Wizard shows street/city context and contains scroll chaining');
  {
   const calFooter=src.slice(src.indexOf('footer.dataset.rmgPad = "18";'),src.indexOf('editorDlg.append(footer);'));
   assert.ok(calFooter.indexOf('tr("close")')>=0&&calFooter.indexOf('tr("close")')<calFooter.indexOf('tr("back")'),'Calendar wizard buttons follow the restriction wizard order: Close, Back, Next/Save');
  }
  // 4.0.4: advanced calendars on the "Calendari" sheet (same engine, separate opt-in flag and metadata).
  assert.equal(a.normalizeExpiryConfig({}).calendarSync,false);
  assert.equal(a.normalizeExpiryConfig({calendarSync:true}).calendarSync,true);
  assert.ok(!a.CALENDAR_SYNC_META_KEY.startsWith(a.CAL_STORAGE_PREFIX),'Calendar sync metadata must never look like a calendar');
  assert.notEqual(a.CALENDAR_SYNC_META_KEY,a.PRESET_SYNC_META_KEY);
  assert.ok(tpl.includes('const CALENDAR_SHEET_NAME = "Calendari";')&&tpl.includes('calendars_sync'));
  await assert.rejects(()=>a.callCalendarSheetApi(url,[],'tok',o=>o.onload({status:200,responseText:JSON.stringify({ok:true,presetsSupported:true,presets:[]})})),/preset_sync_script_outdated/,'A 4.0.3 script (presets only) is detected as outdated for calendars');
  await assert.rejects(()=>a.callCalendarSheetApi(url,[],'wrong',srv.gm),/exp_sheet_auth_error/);
  const cal=(id,name,from)=>a.normalizeStoredCalendar({id,name,timeZone:'Europe/Rome',startDate:'2027-01-01',endDate:'2027-12-31',repeatYearly:false,
   slots:[{weekdays:['MONDAY','TUESDAY'],allDay:false,fromTime:from,toTime:'18:00'}],holidaySelectionEnabled:false});
  const csync=async(storage,now)=>{
   const c=a.collectCalendarSyncRows(storage,now);
   const res=await a.callCalendarSheetApi(url,c.rows,'tok',srv.gm);
   const ap=a.applyRemoteCalendarRows(storage,res.calendars,c.meta);
   a.writeSheetSyncMeta(storage,ap.meta,'calendars');
   return {c,ap};
  };
  const CA=mem();
  a.writeLocalCalendar(CA,cal('cal-000001','ZTL Centro','08:00'));
  a.writeLocalCalendar(CA,cal('cal-000002','Mercato','07:00'));
  a.writeLocalPreset(CA,'Solo preset',preset('08:00'));
  const k1=await csync(CA,'2027-01-01T10:00:00.000Z');
  assert.equal(k1.c.rows.length,2,'Only calendars travel on the calendar sync');
  assert.ok(k1.c.rows.every(r=>/^cal-/.test(r.id)&&r.name&&r.calendarJson));
  const calSheet=srv.sheets.get('Calendari');
  assert.ok(calSheet,'A separate sheet named "Calendari" is created');
  assert.equal(JSON.stringify(calSheet.rows[0]),JSON.stringify(['id','name','updatedAt','deleted','calendarJson']));
  assert.ok(calSheet.rows.some(r=>r[0]==='cal-000001'&&r[1]==='ZTL Centro'),'Readable calendar name column');
  assert.ok(srv.sheets.get('Preset').rows.every(r=>r[0]!=='cal-000001'),'Preset sheet untouched by calendar sync');
  const CB=mem();
  const k2=await csync(CB,'2027-01-02T10:00:00.000Z');
  assert.equal(k2.ap.imported,2);
  assert.equal(CB.getItem('rmcal:cal-000001'),CA.getItem('rmcal:cal-000001'),'Calendar JSON restored unchanged (rmcal: format kept)');
  assert.deepEqual(a.listLocalCalendars(CB).map(c=>c.name),['Mercato','ZTL Centro']);
  a.writeLocalCalendar(CB,cal('cal-000001','ZTL Centro','09:00'));
  a.deleteLocalCalendar(CB,'cal-000002');
  await csync(CB,'2027-01-03T10:00:00.000Z');
  const k3=await csync(CA,'2027-01-04T10:00:00.000Z');
  assert.equal(k3.ap.imported,1);
  assert.equal(k3.ap.removed,1);
  assert.equal(a.readLocalCalendar(CA,'cal-000002'),null);
  assert.equal(a.readLocalCalendar(CA,'cal-000001').slots[0].fromTime,'09:00');
  assert.ok(a.readLocalPreset(CA,'Solo preset'),'Calendar sync never touches presets');
  // A calendar row whose JSON id does not match its key (hand-edited) is ignored.
  const badCal=a.applyRemoteCalendarRows(mem(),[{id:'cal-xxxxxx',name:'X',updatedAt:'2027-02-01',deleted:false,calendarJson:CA.getItem('rmcal:cal-000001')}],a.normalizeSheetSyncMeta({},'calendars'));
  assert.equal(badCal.invalid,1);
  for(const k of ['cal_sync_label','cal_sync_active','cal_sync_ok','cal_sync_too_large','cal_sync_invalid','cal_local_warning']){
   assert.equal(a.labels[k].length,7,k+' must exist in 7 languages');
  }
  assert.ok(/persi/.test(a.labels.cal_local_warning[0])&&/calendari/.test(a.labels.backup_local_warning[0]));
  const backup2=a.buildBackupPayload(CA);
  assert.ok(!JSON.stringify(backup2).includes('rmcalsync'),'Calendar sync metadata is not part of the JSON backup');
 }
 // 4.0.10: Apps Script hardening (plain-text expirations, no double-apostrophe on @ cells, LockService) & promote-alpha script
 {
  const fs=require('node:fs');
  const path=require('node:path');
  const vm=require('node:vm');
  const makeRealisticServer=(token,opts={})=>{
   const sheets=new Map();
   const formatCalls=[];
   const lockEvents=[];
   let lockBusy=Boolean(opts.lockBusy);
   const mkSheet=(name)=>{
    const rows=[];
    const formats=[];
    return {
     rows,formats,
     appendRow:r=>{rows.push(r.map(String));formats.push(r.map(()=>'auto'));},
     setFrozenRows:()=>{},
     getLastRow:()=>{let n=rows.length;while(n>0&&rows[n-1].every(v=>v===''))n--;return n;},
     getRange:(r,c,nr,nc)=>{
      let pendingFormat=null;
      return {
       getValues:()=>{
        const out=[];
        for(let i=0;i<nr;i++){
         const row=rows[r-1+i]||[];
         out.push(Array.from({length:nc},(_,j)=>row[c-1+j]??''));
        }
        return out;
       },
       clearContent:()=>{
        for(let i=0;i<nr;i++){
         const row=rows[r-1+i];
         if(row)for(let j=0;j<nc;j++)row[c-1+j]='';
        }
       },
       setNumberFormat:fmt=>{
        pendingFormat=fmt;
        formatCalls.push({sheet:name,r,c,nr,nc,fmt});
        for(let i=0;i<nr;i++){
         formats[r-1+i]=formats[r-1+i]||[];
         for(let j=0;j<nc;j++)formats[r-1+i][c-1+j]=fmt;
        }
       },
       setValues:vals=>{
        vals.forEach((v,i)=>{
         rows[r-1+i]=rows[r-1+i]||[];
         formats[r-1+i]=formats[r-1+i]||[];
         v.forEach((x,j)=>{
          const activeFmt=pendingFormat||formats[r-1+i][c-1+j]||'auto';
          if(activeFmt==='@'){
           // Google Sheets plain-text cells keep any literal leading apostrophe verbatim.
           rows[r-1+i][c-1+j]=x==null?'':String(x);
          }else{
           // Auto-formatted cells strip leading apostrophe and coerce YYYY-MM-DD into Date objects.
           if(typeof x==='string'&&x.startsWith("'"))rows[r-1+i][c-1+j]=x.slice(1);
           else if(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x))rows[r-1+i][c-1+j]=new Date(x+'T00:00:00.000Z');
           else rows[r-1+i][c-1+j]=x;
          }
         });
        });
       }
      };
     }
    };
   };
   const ctx={
    SpreadsheetApp:{getActiveSpreadsheet:()=>({
     getSheetByName:n=>sheets.get(n)||null,
     insertSheet:n=>{const sh=mkSheet(n);sheets.set(n,sh);return sh;}
    })},
    LockService:{getScriptLock:()=>({
     tryLock:ms=>{lockEvents.push(['tryLock',ms]);return !lockBusy;},
     releaseLock:()=>{lockEvents.push(['releaseLock']);}
    })},
    ContentService:{createTextOutput:t=>({text:t,setMimeType(){return this;}}),MimeType:{JSON:'json'}}
   };
   vm.createContext(ctx);
   vm.runInContext(a.generateAppsScriptTemplate(token),ctx);
   const gm=optsReq=>{
    const out=ctx.doPost({postData:{contents:optsReq.data}});
    optsReq.onload({status:200,responseText:out.text});
   };
   return {gm,sheets,ctx,formatCalls,lockEvents,setLockBusy:v=>{lockBusy=v;}};
  };

  const srv=makeRealisticServer('tok10');
  const url='https://script.google.com/macros/s/AKfycbHARDEN/exec';

  // 1. RM_Scadenze: plain-text formatting preserves YYYY-MM-DD and protects formulas without corrupting notes.
  const entry={
   entryId:'exp-42-2027-06-15',segmentId:'42',
   permalink:'https://www.waze.com/editor?lon=12.50000&lat=41.90000&zoomLevel=18&segments=42',
   streetCity:'Via Test, Roma',country:'Italy',summary:'BLOCKED · FWD',
   calendarName:'=CalTest',expirationDate:'2027-06-15',status:'ACTIVE',
   updatedAt:'2027-01-01T10:00:00.000Z',note:'=SUM(A1)'
  };
  const syncRes=await a.callExpirySheetApi(url,'sync',[entry],'tok10',srv.gm);
  assert.equal(syncRes.entries.length,1);
  assert.equal(syncRes.entries[0].expirationDate,'2027-06-15');
  assert.equal(syncRes.entries[0].note,'=SUM(A1)');
  assert.equal(syncRes.entries[0].calendarName,'=CalTest');
  assert.ok(srv.formatCalls.some(fc=>fc.sheet==='RM_Scadenze'&&fc.fmt==='@'),'writeRows_ must format RM_Scadenze cells as plain text');
  const expSheet=srv.sheets.get('RM_Scadenze');
  assert.equal(expSheet.rows[1][7],'2027-06-15','expirationDate stored as plain string, not Date');
  assert.equal(expSheet.rows[1][10],"'=SUM(A1)",'Formula note protected with leading apostrophe in raw sheet cell');
  const listRes=await a.callExpirySheetApi(url,'list',[],'tok10',srv.gm);
  assert.equal(listRes.entries[0].expirationDate,'2027-06-15');
  assert.equal(listRes.entries[0].note,'=SUM(A1)');
  assert.equal(listRes.entries[0].calendarName,'=CalTest');

  // Legacy Date object already present in RM_Scadenze is recovered as YYYY-MM-DD and accepted by normalizeExpiryEntry.
  expSheet.rows.push([
   'exp-99-2027-06-15','99','https://www.waze.com/editor?segments=99',
   'Via Legacy','Italy','FREE · FWD','',new Date(Date.UTC(2027,5,15)),
   'ACTIVE',new Date('2027-01-02T12:00:00.000Z'),'legacy'
  ]);
  const legacyList=await a.callExpirySheetApi(url,'list',[],'tok10',srv.gm);
  const legacyRow=legacyList.entries.find(e=>e.entryId==='exp-99-2027-06-15');
  assert.ok(legacyRow&&legacyRow.expirationDate==='2027-06-15','Legacy Date cell recovered as YYYY-MM-DD');
  assert.ok(a.normalizeExpiryEntry(legacyRow),'Recovered legacy entry accepted by normalizeExpiryEntry');

  // 2. Preset & Calendari on realistic @-formatted sheet: no duplicate leading apostrophe on round-trip.
  const mem=()=>{const m=new Map();return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
  const rule={defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
   timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'12:00',weekdays:['MONDAY'],timeZone:null,repeatYearly:false,dayAlternation:null}],vehicleRules:{}};
  const mkPreset=()=>({formatVersion:5,legacy:false,sourceDirection:'A_TO_B',sourceDirectionLabel:'A→B',motorcycleDataCaptured:false,restrictions:[rule],motorcycleConditions:[[]],calendarId:null});
  const PA=mem(),PB=mem();
  const specialNames=['-ZTL','@Centro','+Test','=SUM(A1)'];
  for(const n of specialNames)a.writeLocalPreset(PA,n,mkPreset());
  const pSync=async(st,now)=>{
   const c=a.collectPresetSyncRows(st,now);
   const r=await a.callPresetSheetApi(url,c.rows,'tok10',srv.gm);
   const ap=a.applyRemotePresetRows(st,r.presets,c.meta);
   a.writePresetSyncMeta(st,ap.meta);
   return ap;
  };
  await pSync(PA,'2027-02-01T10:00:00.000Z');
  const pSheet=srv.sheets.get('Preset');
  assert.ok(specialNames.every(n=>pSheet.rows.some(r=>r[0]==="'"+n)),'Raw Preset sheet cells keep protective apostrophe');
  const pb1=await pSync(PB,'2027-02-02T10:00:00.000Z');
  assert.equal(pb1.imported,4);
  assert.deepEqual(a.listLocalPresets(PB),specialNames.slice().sort((x,y)=>x.localeCompare(y)),'Special preset names round-trip without extra apostrophe');
  const pb2=await pSync(PB,'2027-02-03T10:00:00.000Z');
  assert.equal(pb2.imported+pb2.removed,0,'Re-sync creates no duplicates');

  const CA=mem(),CB=mem();
  const specialCal=a.normalizeStoredCalendar({id:'cal-999001',name:'@Mercato -ZTL',timeZone:'Europe/Rome',startDate:'2027-01-01',endDate:'2027-12-31',repeatYearly:false,
   slots:[{weekdays:['MONDAY'],allDay:false,fromTime:'08:00',toTime:'12:00'}],holidaySelectionEnabled:false});
  a.writeLocalCalendar(CA,specialCal);
  const cSync=async(st,now)=>{
   const c=a.collectCalendarSyncRows(st,now);
   const r=await a.callCalendarSheetApi(url,c.rows,'tok10',srv.gm);
   const ap=a.applyRemoteCalendarRows(st,r.calendars,c.meta);
   a.writeSheetSyncMeta(st,ap.meta,'calendars');
   return ap;
  };
  await cSync(CA,'2027-02-01T10:00:00.000Z');
  await cSync(CB,'2027-02-02T10:00:00.000Z');
  assert.equal(a.readLocalCalendar(CB,'cal-999001').name,'@Mercato -ZTL','Calendar name starting with @ round-trips cleanly');

  // 3. LockService concurrency & ordering checks.
  srv.lockEvents.length=0;
  await a.callPresetSheetApi(url,[],'tok10',srv.gm);
  await a.callCalendarSheetApi(url,[],'tok10',srv.gm);
  await a.callExpirySheetApi(url,'list',[],'tok10',srv.gm);
  await a.callExpirySheetApi(url,'sync',[],'tok10',srv.gm);
  assert.equal(srv.lockEvents.filter(e=>e[0]==='tryLock'&&e[1]===15000).length,4,'Lock acquired for all 4 sync actions');
  assert.equal(srv.lockEvents.filter(e=>e[0]==='releaseLock').length,4,'Lock released for all 4 sync actions');

  // Lock is released even when an error occurs inside the locked block.
  srv.lockEvents.length=0;
  srv.ctx.syncItems_=()=>{throw Error('boom');};
  const errOut=JSON.parse(srv.ctx.doPost({postData:{contents:JSON.stringify({action:'presets_sync',token:'tok10',presets:[]})}}).text);
  assert.equal(errOut.ok,false);
  assert.deepEqual(srv.lockEvents,[['tryLock',15000],['releaseLock']],'Lock released on internal error');

  // Unauthorized request fails before acquiring lock.
  srv.lockEvents.length=0;
  const unauthOut=JSON.parse(srv.ctx.doPost({postData:{contents:JSON.stringify({action:'list',token:'wrong'})}}).text);
  assert.equal(unauthOut.error,'unauthorized');
  assert.equal(srv.lockEvents.length,0,'Unauthorized request never acquires script lock');

  // Busy lock returns { ok: false, error: "busy" } without mutating sheets and client rejects with exp_network_error.
  const srvBusy=makeRealisticServer('tok10',{lockBusy:true});
  const busyOut=JSON.parse(srvBusy.ctx.doPost({postData:{contents:JSON.stringify({action:'sync',token:'tok10',entries:[entry]})}}).text);
  assert.deepEqual(busyOut,{ok:false,error:'busy'});
  assert.equal(srvBusy.sheets.size,0,'Busy lock must not touch any sheet');
  await assert.rejects(()=>a.callExpirySheetApi(url,'sync',[entry],'tok10',srvBusy.gm),/exp_network_error/);

  // 4. scripts/promote-alpha.cjs checks (without modifying dist/Restriction_Manager.user.js).
  const promote=require(path.join(__dirname,'..','scripts','promote-alpha.cjs'));
  const distPath=path.join(__dirname,'..','dist','Restriction_Manager.user.js');
  const distSrcBefore=fs.readFileSync(distPath,'utf8');
  assert.equal(promote.checkAlphaStableParity(src,distSrcBefore),true,'Header parity between alpha and stable must hold');
  const promoted=promote.promoteAlphaSource(src,{version:'4.0.5'});
  assert.ok(!promoted.includes('RM 4.0 RC')&&!promoted.includes('rm-guided-alpha'),'Promoted code has no alpha identifiers');
  assert.ok(/^\/\/ @name\s+Restriction Manager \(SDK\)$/m.test(promoted));
  assert.ok(/^\/\/ @namespace\s+https:\/\/github\.com\/community-userscripts$/m.test(promoted));
  assert.ok(/^\/\/ @version\s+4\.0\.5$/m.test(promoted));
  assert.ok(promoted.includes('const VERSION = "4.0.5";')&&promoted.includes('const ID = "restriction-manager-sdk";'));
  assert.ok(promoted.includes('const UPDATE_HIGHLIGHTS_VERSION = "4.0.5";'));
  new vm.Script(promoted,{filename:'Restriction_Manager.user.js'});
  assert.equal(fs.readFileSync(distPath,'utf8'),distSrcBefore,'promote-alpha checks must never alter dist on disk');
 }
 // 4.0.11: orphan label guard, localStorage quota handling, WCAG AA green buttons
 {
  // 1. Orphan label guard: every non-dynamic label key must be referenced at least once outside its definition.
  const dynPrefixes=['kind_desc_','cal_wiz_step_','cal_type_','cal_ord_','cal_month_'];
  const orphans=[];
  for(const k of Object.keys(a.labels)){
   if(dynPrefixes.some(p=>k.startsWith(p)))continue;
   const esc=k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
   const re=new RegExp(`["'\`]${esc}["'\`]|\\b${esc}\\b`,'g');
   if((src.match(re)||[]).length<=1)orphans.push(k);
  }
  assert.deepEqual(orphans,[],'Unused label keys found: '+orphans.join(', '));

  // 2. storage_quota_exceeded label in 7 languages + safeStorageSet error mapping across writers.
  assert.ok(Array.isArray(a.labels.storage_quota_exceeded)&&a.labels.storage_quota_exceeded.length===7&&
   a.labels.storage_quota_exceeded.every(s=>typeof s==='string'&&s.trim().length>0),
   'storage_quota_exceeded must have 7 non-empty translations');
  const makeThrowingStorage=(errObj)=>{
   const map=new Map();
   return {
    get length(){return map.size;},
    key:i=>[...map.keys()][i]??null,
    getItem:k=>map.has(k)?map.get(k):null,
    setItem:()=>{throw errObj;},
    removeItem:k=>map.delete(k)
   };
  };
  const quotaErr=Object.assign(new Error('Quota exceeded'),{name:'QuotaExceededError'});
  const genericErr=new Error('Storage denied');
  const qStore=makeThrowingStorage(quotaErr);
  const gStore=makeThrowingStorage(genericErr);
  const sampleRule={defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
   timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'12:00',weekdays:['MONDAY'],timeZone:null,repeatYearly:false,dayAlternation:null}],vehicleRules:{}};
  const samplePreset={formatVersion:5,legacy:false,sourceDirection:'A_TO_B',sourceDirectionLabel:'A→B',motorcycleDataCaptured:false,restrictions:[sampleRule],motorcycleConditions:[[]],calendarId:null};
  const sampleCal=a.normalizeStoredCalendar({id:'cal-q1',name:'Test Q',timeZone:'Europe/Rome',startDate:'2027-01-01',endDate:'2027-12-31',repeatYearly:false,
   slots:[{weekdays:['MONDAY'],allDay:false,fromTime:'08:00',toTime:'12:00'}],holidaySelectionEnabled:false});
  const sampleBackup={presets:[['QPreset',samplePreset]],calendars:[sampleCal]};

  assert.throws(()=>a.safeStorageSet(qStore,'k','v'),/storage_quota_exceeded/);
  assert.throws(()=>a.safeStorageSet(gStore,'k','v'),/preset_storage_unavailable/);
  assert.throws(()=>a.writeLocalPreset(qStore,'QPreset',samplePreset),/storage_quota_exceeded/);
  assert.throws(()=>a.writeLocalPreset(gStore,'QPreset',samplePreset),/preset_storage_unavailable/);
  assert.throws(()=>a.writeLocalCalendar(qStore,sampleCal),/storage_quota_exceeded/);
  assert.throws(()=>a.writeLocalCalendar(gStore,sampleCal),/preset_storage_unavailable/);
  assert.throws(()=>a.writeExpiryConfig(qStore,{warnDays:14}),/storage_quota_exceeded/);
  assert.throws(()=>a.writeExpiryConfig(gStore,{warnDays:14}),/preset_storage_unavailable/);
  assert.throws(()=>a.writeExpiryEntries(qStore,[]),/storage_quota_exceeded/);
  assert.throws(()=>a.writeExpiryEntries(gStore,[]),/preset_storage_unavailable/);
  assert.throws(()=>a.writeSheetSyncMeta(qStore,{},'presets'),/storage_quota_exceeded/);
  assert.throws(()=>a.writeSheetSyncMeta(gStore,{},'presets'),/preset_storage_unavailable/);
  assert.throws(()=>a.applyParsedBackup(qStore,sampleBackup),/storage_quota_exceeded/);
  assert.throws(()=>a.applyParsedBackup(gStore,sampleBackup),/preset_storage_unavailable/);

  // 3. WCAG AA contrast on green action buttons (#15803d with white text >= 4.5, no #16a34a + #fff remaining).
  assert.equal(/background:\s*#16a34a\s*;\s*color:\s*#fff/i.test(src),false,'No low-contrast #16a34a white-text buttons may remain');
  const themeChecks=require('./lib/theme-checks.cjs');
  assert.ok(themeChecks.contrast('#ffffff','#15803d')>=4.5,'Green button #15803d with #fff text must meet WCAG AA (>= 4.5)');
 }
 // 4.0.12: modular wizard & calendar editor step helpers + special-rules deduplication
 {
  assert.equal((src.match(/guidedCalSpecialSection/g)||[]).length,1,'Special-rules section must appear once (deduplicated helper)');
  for(const fnName of [
   'renderCalSpecialRulesSection','renderCalStepType','renderCalStepPeriod','renderCalStepSlots',
   'renderCalStepHolidays','renderCalStepExtras','renderCalStepSummary',
   'renderStepWhere','renderStepKind','renderStepVehicles','renderStepConditions','renderStepSchedule','renderStepSummary'
  ]){
   assert.ok(src.includes(fnName),'Missing modular step helper: '+fnName);
  }
  const calRenderStart=src.indexOf('const renderEditor = () => {');
  const calRenderEnd=src.indexOf('        renderEditor();',calRenderStart);
  assert.ok(calRenderStart>0&&calRenderEnd>calRenderStart);
  const calRenderLines=src.slice(calRenderStart,calRenderEnd).split('\n').length;
  assert.ok(calRenderLines<160,`renderEditor() dispatcher must stay concise (< 160 lines, got ${calRenderLines})`);

  const wizRenderStart=src.indexOf('function render(){');
  const wizRenderEnd=src.indexOf('        render();\n        dialog.showModal();',wizRenderStart);
  assert.ok(wizRenderStart>0&&wizRenderEnd>wizRenderStart);
  const wizRenderLines=src.slice(wizRenderStart,wizRenderEnd).split('\n').length;
  assert.ok(wizRenderLines<160,`openWizard render() dispatcher must stay concise (< 160 lines, got ${wizRenderLines})`);
 }
 // 4.0.13: explicit live sync feedback (in-progress state, seconds timestamp, sequential sheet sync)
 {
  for(const k of ['sheet_sync_in_progress','exp_sync_partial_err']){
   assert.ok(Array.isArray(a.labels[k])&&a.labels[k].length===7&&a.labels[k].every(s=>typeof s==='string'&&s.trim().length>0),
    k+' must have 7 non-empty translations');
  }
  const syncKindFn=src.slice(src.indexOf('async function syncKindToSheet'),src.indexOf('function syncPresetsToSheet'));
  assert.ok(syncKindFn.includes('pending: true')&&syncKindFn.indexOf('renderPanel()')<syncKindFn.indexOf('await ui.call('),
   'syncKindToSheet must show pending feedback immediately before calling the Sheet');
  const syncKindFin=syncKindFn.slice(syncKindFn.indexOf('} finally {'));
  assert.ok(syncKindFin.indexOf('ui.syncing = false')>=0&&syncKindFin.indexOf('ui.syncing = false')<syncKindFin.indexOf('renderPanel()'),
   'syncKindToSheet must clear ui.syncing before re-rendering');

  const syncExpFn=src.slice(src.indexOf('async function syncExpirySheet'),src.indexOf('async function handleWmeSaveFinished'));
  assert.ok(syncExpFn.includes('expiryStatusPending = true;')&&syncExpFn.indexOf('renderPanel()')<syncExpFn.indexOf('await callExpirySheetApi('),
   'syncExpirySheet must show in-progress status before network call');
  assert.ok(syncExpFn.includes('await syncPresetsToSheet(false)')&&syncExpFn.includes('await syncCalendarsToSheet(false)'),
   'syncExpirySheet must sync presets and calendars sequentially with await');
  const syncExpFin=syncExpFn.slice(syncExpFn.indexOf('} finally {'));
  assert.ok(syncExpFin.indexOf('expirySyncing = false')>=0&&syncExpFin.indexOf('expirySyncing = false')<syncExpFin.indexOf('renderPanel()'),
   'syncExpirySheet must clear expirySyncing before re-rendering');

  const expSec=src.slice(src.indexOf('function renderExpirySection()'),src.indexOf('function renderPanel()'));
  assert.ok(expSec.includes('syncBtn.disabled = expirySyncing;'),'Expiry Sync now button must be disabled while syncing');
  const statusIdx=expSec.indexOf('msg.dataset.guidedExpiryStatus');
  const btnRowAppendIdx=expSec.indexOf('body.append(btnRow);');
  const allListIdx=expSec.indexOf('tr("exp_all_list")');
  assert.ok(btnRowAppendIdx>=0&&statusIdx>btnRowAppendIdx&&statusIdx<allListIdx,
   'Expiry status feedback box must appear right below the action buttons');

  const fmtFn=src.slice(src.indexOf('function formatLocalDateTime'),src.indexOf('async function syncKindToSheet'));
  assert.ok(fmtFn.includes('getSeconds()'),'Local sync timestamps must include seconds');
 }
 // 4.0.14: disable guided buttons when editor lacks segment editing permissions
 {
  const emptyPerm=a.inspectSelectionPermissions([]);
  assert.deepEqual(emptyPerm,{
   allowed:false,status:'UNKNOWN',reason:'write_permission_unverified',
   deniedSegmentIds:[],unverifiedSegmentIds:[],totalCount:0
  });
  const okSinglePerm=a.inspectSelectionPermissions([{segment:{id:100},access:{hasPermissions:true}}]);
  assert.deepEqual(okSinglePerm,{
   allowed:true,status:'ALLOWED',reason:null,
   deniedSegmentIds:[],unverifiedSegmentIds:[],totalCount:1
  });
  const deniedSinglePerm=a.inspectSelectionPermissions([{segment:{id:101},access:{hasPermissions:false}}]);
  assert.deepEqual(deniedSinglePerm,{
   allowed:false,status:'NO_PERMISSION',reason:'conversion_no_permission',
   deniedSegmentIds:[101],unverifiedSegmentIds:[],totalCount:1
  });
  const unverifiedSinglePerm=a.inspectSelectionPermissions([{segment:{id:102},access:{hasPermissions:null}}]);
  assert.deepEqual(unverifiedSinglePerm,{
   allowed:false,status:'UNVERIFIED',reason:'write_permission_unverified',
   deniedSegmentIds:[],unverifiedSegmentIds:[102],totalCount:1
  });
  const okMultiPerm=a.inspectSelectionPermissions([
   {segment:{id:200},access:{hasPermissions:true}},
   {segment:{id:201},access:{hasPermissions:true}}
  ]);
  assert.equal(okMultiPerm.allowed,true);
  assert.equal(okMultiPerm.status,'ALLOWED');
  assert.equal(okMultiPerm.totalCount,2);
  const mixedDeniedPerm=a.inspectSelectionPermissions([
   {segment:{id:201},access:{hasPermissions:true}},
   {segment:{id:202},access:{hasPermissions:false}}
  ]);
  assert.equal(mixedDeniedPerm.allowed,false);
  assert.equal(mixedDeniedPerm.status,'NO_PERMISSION');
  assert.equal(mixedDeniedPerm.reason,'conversion_no_permission');
  assert.deepEqual(mixedDeniedPerm.deniedSegmentIds,[202]);
  assert.deepEqual(mixedDeniedPerm.unverifiedSegmentIds,[]);
  assert.equal(mixedDeniedPerm.totalCount,2);
  const mixedUnverifiedPerm=a.inspectSelectionPermissions([
   {segment:{id:201},access:{hasPermissions:true}},
   {segment:{id:203},access:{hasPermissions:null}}
  ]);
  assert.equal(mixedUnverifiedPerm.allowed,false);
  assert.equal(mixedUnverifiedPerm.status,'UNVERIFIED');
  assert.equal(mixedUnverifiedPerm.reason,'write_permission_unverified');
  assert.deepEqual(mixedUnverifiedPerm.deniedSegmentIds,[]);
  assert.deepEqual(mixedUnverifiedPerm.unverifiedSegmentIds,[203]);
  assert.equal(mixedUnverifiedPerm.totalCount,2);
  const deniedPrecedencePerm=a.inspectSelectionPermissions([
   {segment:{id:204},access:{hasPermissions:false}},
   {segment:{id:205},access:{hasPermissions:null}}
  ]);
  assert.equal(deniedPrecedencePerm.allowed,false);
  assert.equal(deniedPrecedencePerm.status,'NO_PERMISSION');
  assert.deepEqual(deniedPrecedencePerm.deniedSegmentIds,[204]);
  assert.deepEqual(deniedPrecedencePerm.unverifiedSegmentIds,[205]);

  for(const k of ['multi_no_permission','multi_permission_unverified']){
   assert.ok(Array.isArray(a.labels[k])&&a.labels[k].length===7,'7 translations required for '+k);
   for(const txt of a.labels[k]){
    assert.ok(typeof txt==='string'&&txt.trim().length>0,'Non-empty translation required for '+k);
    assert.ok(txt.includes('{n}')&&txt.includes('{total}'),`${k} translation must include {n} and {total}: ${txt}`);
   }
  }

  await(async()=>{
   const storeMap=new Map();
   const vmStorage={
    get length(){return storeMap.size;},
    key:i=>[...storeMap.keys()][i]??null,
    getItem:k=>storeMap.has(k)?storeMap.get(k):null,
    setItem:(k,v)=>storeMap.set(k,String(v)),
    removeItem:k=>storeMap.delete(k)
   };
   const seedRule={
    defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,
    timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'12:00',weekdays:['MONDAY'],timeZone:null,repeatYearly:false,dayAlternation:null}],
    vehicleRules:{}
   };
   a.writeLocalPreset(vmStorage,'Preset_4014',{
    formatVersion:5,legacy:false,sourceDirection:'A_TO_B',sourceDirectionLabel:'A→B',
    motorcycleDataCaptured:false,restrictions:[seedRule],motorcycleConditions:[[]],calendarId:null
   });
   a.writeLocalCalendar(vmStorage,a.normalizeStoredCalendar({
    id:'cal-401401',name:'Test 4014',timeZone:'Europe/Rome',startDate:'2027-01-01',endDate:'2027-12-31',
    repeatYearly:false,slots:[{weekdays:['MONDAY'],allDay:false,fromTime:'08:00',toTime:'12:00'}],holidaySelectionEnabled:false
   }));

   const toCamel=k=>k.replace(/^data-/,'').replace(/-([a-z0-9])/g,(_,c)=>c.toUpperCase());
   const readAttr=(el,name)=>{
    if(el.attrs&&Object.hasOwn(el.attrs,name))return el.attrs[name];
    if(name.startsWith('data-')&&el.dataset){
     const ck=toCamel(name);
     if(Object.hasOwn(el.dataset,ck))return String(el.dataset[ck]);
    }
    if(name==='id')return el.id||null;
    if(name==='role')return el.attrs?.role??null;
    return null;
   };
   const matchesSingle=(el,raw)=>{
    const s=raw.trim();
    if(!s||el.tagName==='TEXT')return false;
    if(s.startsWith('#'))return el.id===s.slice(1);
    if(s.startsWith('.'))return String(el.className||'').split(/\s+/).includes(s.slice(1));
    if(s.startsWith('[')&&s.endsWith(']')){
     const inner=s.slice(1,-1);
     const eqIdx=inner.indexOf('=');
     if(eqIdx>=0){
      const k=inner.slice(0,eqIdx).trim();
      const v=inner.slice(eqIdx+1).trim().replace(/^["']|["']$/g,'');
      return readAttr(el,k)===v;
     }
     return readAttr(el,inner)!==null;
    }
    return el.tagName===s.toUpperCase();
   };
   const matchesSel=(el,sel)=>sel.split(',').some(p=>matchesSingle(el,p));

   const mkEl=(tag,doc)=>{
    const el={
     tagName:String(tag||'div').toUpperCase(),id:'',className:'',type:'',value:'',title:'',
     checked:false,disabled:false,open:false,hidden:false,_text:'',
     style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
     get isConnected(){let p=this;while(p){if(p===doc.body||p===doc.head)return true;p=p.parentElement;}return false;},
     get textContent(){
      if(this.children.length){
       return (this._text||'')+this.children.map(c=>c.tagName==='TEXT'?(c.textContent||''):c.textContent).join('');
      }
      return this._text||'';
     },
     set textContent(v){for(const c of this.children)c.parentElement=null;this.children=[];this._text=String(v??'');},
     get innerText(){return this.textContent;},
     get previousElementSibling(){
      if(!this.parentElement)return null;
      const i=this.parentElement.children.indexOf(this);
      return i>0?this.parentElement.children[i-1]:null;
     },
     append(...nodes){
      for(const n of nodes){
       if(n===null||n===undefined)continue;
       if(typeof n==='string'){
        const t=doc.createTextNode(n);t.parentElement=this;this.children.push(t);
       }else{n.parentElement=this;this.children.push(n);}
      }
     },
     replaceChildren(...nodes){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...nodes);},
     remove(){
      if(!this.parentElement)return;
      this.parentElement.children=this.parentElement.children.filter(c=>c!==this);
      this.parentElement=null;
     },
     insertAdjacentElement(pos,n){
      if(pos!=='afterend'||!this.parentElement||!n)return;
      if(n.parentElement)n.remove();
      const i=this.parentElement.children.indexOf(this);
      n.parentElement=this.parentElement;
      this.parentElement.children.splice(i+1,0,n);
     },
     setAttribute(k,v){
      this.attrs[k]=String(v);
      if(k==='disabled'&&String(v)!=='false')this.disabled=true;
      if(k.startsWith('data-'))this.dataset[toCamel(k)]=String(v);
     },
     getAttribute(k){
      if(Object.hasOwn(this.attrs,k))return this.attrs[k];
      if(k==='disabled'&&this.disabled)return '';
      return null;
     },
     removeAttribute(k){
      delete this.attrs[k];
      if(k==='disabled')this.disabled=false;
     },
     contains(other){let c=other;while(c){if(c===this)return true;c=c.parentElement;}return false;},
     closest(sel){let c=this;while(c){if(matchesSel(c,sel))return c;c=c.parentElement;}return null;},
     getClientRects(){return (!this.hidden&&this.style?.display!=='none')?[{width:100,height:24}]:[];},
     addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
     click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this,stopPropagation(){},preventDefault(){}});},
     showModal(){this.open=true;},
     close(){this.open=false;},
     focus(){},
     querySelectorAll(sel){
      const out=[];
      const walk=n=>{for(const c of n.children){
       if(c.tagName==='TEXT')continue;
       if(matchesSel(c,sel))out.push(c);
       walk(c);
      }};
      walk(this);
      return out;
     },
     querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    };
    return el;
   };
   const fakeDoc={
    hidden:false,head:null,body:null,listeners:{},
    createElement(t){return mkEl(t,this);},
    createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
    querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];},
    querySelector(s){return this.querySelectorAll(s)[0]||null;}
   };
   fakeDoc.head=mkEl('head',fakeDoc);
   fakeDoc.body=mkEl('body',fakeDoc);
   const pane=fakeDoc.createElement('div');
   const tabLabel=fakeDoc.createElement('span');
   const nativePanel=fakeDoc.createElement('div');
   fakeDoc.body.append(pane,nativePanel);

   const dispatchRawClick=el=>{
    for(const fn of (el.listeners.click||[]))fn({target:el,stopPropagation(){},preventDefault(){}});
   };

   const segEmpty={id:9401,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
   const segWithEditable={
    id:9402,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
    restrictions:[{...seedRule,editable:true}]
   };
   const segMultiOk={
    id:9410,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
    restrictions:[{...seedRule,editable:true}]
   };
   const segMultiDenied={
    id:9411,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,
    restrictions:[{...seedRule,editable:true}]
   };
   const segUnverified={id:9420,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
   const segsById=new Map([
    [9401,segEmpty],[9402,segWithEditable],
    [9410,segMultiOk],[9411,segMultiDenied],
    [9420,segUnverified]
   ]);
   const permById=new Map([
    [9401,false],[9402,false],
    [9410,true],[9411,false],
    [9420,'THROW']
   ]);
   let selIds=[9401];
   let refreshCb=null;
   const warns=[];
   const sb={
    window:{},document:fakeDoc,
    unsafeWindow:{
     location:{href:'https://www.waze.com/it/editor?env=row'},
     addEventListener:()=>{},removeEventListener:()=>{},
     getWmeSdk:()=>({
      Sidebar:{registerScriptTab:async()=>({tabLabel,tabPane:pane})},
      Settings:{getLocale:async()=>({localeCode:'it'})},
      Editing:{getSelection:async()=>selIds.length?{objectType:'segment',ids:[...selIds]}:null,undo:async()=>{}},
      DataModel:{
       Segments:{
        getById:async({segmentId})=>segsById.get(segmentId)||null,
        getAddress:async()=>({street:{name:'Via Test'},city:{name:'Roma'},country:{id:106,name:'Italy',abbr:'IT'}}),
        hasPermissions:async({segmentId})=>{
         const v=permById.get(segmentId);
         if(v==='THROW')throw Error('permission check unavailable');
         return v;
        },
        isRoadTypeDrivable:async()=>true,
        isTollSegment:async()=>false
       },
       Countries:{getById:async()=>({id:106,name:'Italy',abbr:'IT',restrictionSubscriptions:[]})}
      }
     }),
     localStorage:vmStorage,
     confirm:()=>true,
     W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
    },
    console:{warn:(...args)=>warns.push(args.join(' '))},
    setTimeout,clearTimeout,setInterval:fn=>{refreshCb=fn;return 1;},
    Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
   };
   sb.window=sb.unsafeWindow;

   // Scenario 1: single segment, hasPermissions:false, 0 restrictions, native <wz-button disabled><span>Aggiungi restrizioni</span></wz-button>
   const wzBtn=fakeDoc.createElement('wz-button');
   wzBtn.disabled=true;wzBtn.setAttribute('disabled','');
   const wzSpan=fakeDoc.createElement('span');wzSpan.textContent='Aggiungi restrizioni';
   wzBtn.append(wzSpan);
   nativePanel.append(wzBtn);

   vm.runInNewContext(src,sb,{filename:file});
   await new Promise(r=>setTimeout(r,50));
   const rootEl=fakeDoc.getElementById('rm-guided-alpha-root');
   assert.ok(rootEl&&typeof refreshCb==='function','VM instance must mount root and register refresh interval');

   const pSel=rootEl.querySelector('[data-guided-preset-select="true"]');
   pSel.value='Preset_4014';for(const fn of (pSel.listeners.change||[]))fn({});
   const cSel=rootEl.querySelector('[data-guided-calendar-select="true"]');
   cSel.value='cal-401401';for(const fn of (cSel.listeners.change||[]))fn({});

   const native1=fakeDoc.getElementById('rm-guided-alpha-native');
   assert.ok(native1&&native1.isConnected,'Native button must stay visible even without editing permissions');
   assert.equal(native1.previousElementSibling,wzBtn,'Native button must be placed right after disabled <wz-button>');
   assert.equal(native1.textContent,a.labels.launch[0]);
   assert.equal(native1.disabled,true);
   assert.equal(native1.getAttribute('aria-disabled'),'true');
   assert.ok(native1.title&&native1.title.length>0,'Disabled native button must expose explanatory title');

   const alert1=rootEl.querySelector('[data-guided-no-permission="true"]');
   assert.ok(alert1,'Sidebar must display no-permission alert');
   assert.equal(alert1.dataset.guidedPermissionStatus,'NO_PERMISSION');

   const launch1=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]);
   const presetApply1=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetApplyBtn==='true');
   const calApply1=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarApplyBtn==='true');
   for(const [lbl,btn] of [['launch',launch1],['presetApply',presetApply1],['calApply',calApply1]]){
    assert.ok(btn,`${lbl} button must remain visible`);
    assert.equal(btn.disabled,true,`${lbl} button must be disabled when lacking permissions`);
    assert.ok(btn.title&&btn.title.length>0,`${lbl} button must have non-empty title`);
    dispatchRawClick(btn);
   }
   dispatchRawClick(native1);
   await new Promise(r=>setTimeout(r,20));
   assert.equal(Boolean(fakeDoc.getElementById('rm-guided-alpha-dialog')?.open),false,'Clicking disabled buttons must not open any dialog');

   // Scenario 2: single segment, hasPermissions:false, 1 editable restriction, enabled native <button>Modifica restrizioni</button>
   native1.remove();
   const nativeEditBtn=fakeDoc.createElement('button');
   nativeEditBtn.textContent='Modifica restrizioni';
   nativePanel.replaceChildren(nativeEditBtn);
   selIds=[9402];
   await refreshCb();

   const native2=fakeDoc.getElementById('rm-guided-alpha-native');
   assert.ok(native2&&native2.isConnected,'Native button must stay visible on segment with existing restriction & no permission');
   assert.equal(native2.textContent,a.labels.launch_existing[0]);
   assert.equal(native2.disabled,true);
   assert.ok(native2.title&&native2.title.length>0);

   const launch2=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch_existing[0]);
   const rowEdit2=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]);
   const rowRecreate2=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.delete_recreate_btn[0]);
   const rowDel2=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.delete_preview_btn[0]);
   const saveSinglePreset2=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedSaveSinglePreset==='1');
   const saveFromSeg2=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetSaveBtn==='true');

   for(const [lbl,btn] of [['launch',launch2],['edit_guided',rowEdit2],['delete_recreate',rowRecreate2],['delete_preview',rowDel2]]){
    assert.ok(btn,`${lbl} button must remain visible`);
    assert.equal(btn.disabled,true,`${lbl} button must be disabled without permissions`);
    assert.ok(btn.title&&btn.title.length>0,`${lbl} button must have non-empty title`);
    dispatchRawClick(btn);
   }
   assert.ok(saveSinglePreset2&&saveSinglePreset2.disabled===false,'Read-only save single preset must remain enabled');
   assert.ok(saveFromSeg2&&saveFromSeg2.disabled===false,'Read-only save from segment must remain enabled');
   await new Promise(r=>setTimeout(r,20));
   assert.equal(Boolean(fakeDoc.getElementById('rm-guided-alpha-dialog')?.open),false,'Disabled existing-row actions must not open dialogs');

   // Scenario 3: dynamic permission toggle on same native anchor node (false -> true -> false) + runtime guard race
   permById.set(9402,true);
   await refreshCb();
   const native3=fakeDoc.getElementById('rm-guided-alpha-native');
   assert.equal(native3,native2,'Same native button instance must be updated in-place on permission grant');
   assert.equal(native3.disabled,false);
   assert.equal(native3.getAttribute('aria-disabled'),null);
   assert.equal(native3.title,'');
   assert.equal(rootEl.querySelector('[data-guided-no-permission="true"]'),null);
   const launch3=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch_existing[0]);
   const rowEdit3=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]);
   const rowRecreate3=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.delete_recreate_btn[0]);
   const rowDel3=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.delete_preview_btn[0]);
   const presetApply3=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetApplyBtn==='true');
   const calApply3=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarApplyBtn==='true');
   for(const [lbl,btn] of [['launch',launch3],['edit',rowEdit3],['recreate',rowRecreate3],['del',rowDel3],['presetApply',presetApply3],['calApply',calApply3]]){
    assert.equal(btn.disabled,false,`${lbl} button must re-enable when permission returns true`);
   }

   // Race test: revoke permission in SDK before next refresh tick, then click stale-enabled sidebar launch
   permById.set(9402,false);
   launch3.click();
   await new Promise(r=>setTimeout(r,30));
   assert.equal(Boolean(fakeDoc.getElementById('rm-guided-alpha-dialog')?.open),false,'Runtime guard must abort openWizard when permission dropped');
   assert.equal(fakeDoc.getElementById('rm-guided-alpha-native').disabled,true,'Runtime guard must update native button to disabled');
   assert.equal(rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch_existing[0]).disabled,true,
    'Runtime guard must re-render sidebar launch as disabled');

   // Fallback check: hasPermissions true, but WME itself renders native <wz-button disabled>
   permById.set(9401,true);
   selIds=[9401];
   wzBtn.disabled=true;wzBtn.setAttribute('disabled','');
   nativePanel.replaceChildren(wzBtn);
   await refreshCb();
   const nativeFallback=fakeDoc.getElementById('rm-guided-alpha-native');
   assert.ok(nativeFallback&&nativeFallback.disabled===true,'#rm-guided-alpha-native must disable when WME native anchor is disabled even if hasPermissions is true');

   // Scenario 4: multi-segment mixed permissions (1 editable #9410 + 1 denied #9411)
   wzBtn.disabled=false;wzBtn.removeAttribute('disabled');
   wzSpan.textContent='Modifica restrizioni';
   selIds=[9410,9411];
   await refreshCb();
   const native4=fakeDoc.getElementById('rm-guided-alpha-native');
   const mLaunch4=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedMultiLaunch==='true');
   const mDel4=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedMultiDeleteBtn==='true');
   const expectedMultiLbl4=a.labels[a.launchButtonLabelKeyForSegments([segMultiOk,segMultiDenied])][0]+' (2 '+a.labels.multi_launch_suffix[0]+')';
   assert.equal(native4.textContent,expectedMultiLbl4,'Native button in Scenario 4 must display Modifica restrizione guidata (2 segmenti)');
   assert.equal(mLaunch4.textContent,expectedMultiLbl4,'Sidebar button in Scenario 4 must display Modifica restrizione guidata (2 segmenti)');
   const presetApply4=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetApplyBtn==='true');
   const calApply4=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarApplyBtn==='true');
   for(const [lbl,btn] of [['native4',native4],['multiLaunch',mLaunch4],['multiDel',mDel4],['presetApply',presetApply4],['calApply',calApply4]]){
    assert.ok(btn,`${lbl} must be rendered in mixed multi-segment view`);
    assert.equal(btn.disabled,true,`${lbl} must be disabled in mixed multi-segment view`);
    dispatchRawClick(btn);
   }
   const alert4=rootEl.querySelector('[data-guided-no-permission="true"]');
   assert.ok(alert4&&alert4.textContent.includes('#9411')&&!alert4.textContent.includes('#9410'),
    'Multi-segment permission alert must list only denied segment #9411');
   await new Promise(r=>setTimeout(r,20));
   assert.equal(Boolean(fakeDoc.getElementById('rm-guided-alpha-dialog')?.open),false);

   // Scenario 5: unverified permissions (hasPermissions throws -> null) fails closed with 0 console.warn calls
   selIds=[9420];
   wzSpan.textContent='Aggiungi restrizioni';
   await refreshCb();
   const native5=fakeDoc.getElementById('rm-guided-alpha-native');
   const launch5=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]);
   const presetApply5=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetApplyBtn==='true');
   const calApply5=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCalendarApplyBtn==='true');
   for(const [lbl,btn] of [['native5',native5],['launch5',launch5],['presetApply5',presetApply5],['calApply5',calApply5]]){
    assert.ok(btn&&btn.disabled===true,`${lbl} must fail closed when permission check throws`);
   }
   const alert5=rootEl.querySelector('[data-guided-no-permission="true"]');
   assert.ok(alert5,'Unverified permission check must display alert');
   assert.equal(alert5.dataset.guidedPermissionStatus,'UNVERIFIED');
   assert.equal(alert5.textContent,a.labels.write_permission_unverified[0]);
   assert.equal(warns.length,0,'No console.warn allowed during 4.0.14 permission-guard fake-DOM scenarios');
  })();
 }
 // 4.0.15: Brazilian Portuguese (pt-BR) 7th language & regional locale detection
 {
  const cases=[
   ['pt-BR','pt-BR'],['pt-br','pt-BR'],['pt_BR','pt-BR'],['pt-Latn-BR','pt-BR'],
   ['pt-PT','pt'],['pt_PT','pt'],['pt','pt'],
   ['it-IT','it'],['en-US','en'],['es-419','es'],['fr-CA','fr'],['de-AT','de'],
   ['ja','en'],['','en'],[null,'en'],[undefined,'en']
  ];
  for(const [input,expected] of cases){
   assert.equal(a.resolveSupportedLang(input),expected,`resolveSupportedLang(${String(input)}) must equal ${expected}`);
  }

  assert.equal(a.vehicleLabels.PRIVATE[6],'Carros particulares');
  assert.notEqual(a.vehicleLabels.PRIVATE[6],a.vehicleLabels.PRIVATE[5]);
  assert.equal(a.vehicleLabels.MOTORCYCLE[6],'Motocicletas');
  assert.notEqual(a.vehicleLabels.MOTORCYCLE[6],a.vehicleLabels.MOTORCYCLE[5]);
  assert.ok(/pedágio/i.test(a.labels.TOLL[6]),'pt-BR TOLL must use pedágio');
  assert.ok(/Faixa/.test(a.labels.left[6]),'pt-BR lane must use Faixa');
  assert.ok(/placa/i.test(a.labels.native_plate[6]),'pt-BR plate label must use placa');
  assert.ok(a.labels.cal_holiday_region[6].includes('BR-SP'),'pt-BR holiday region hint must use BR-SP');
  assert.ok(/arquivo/i.test(a.labels.backup_empty_error[6]),'pt-BR backup label must use arquivo');

  const sortedBr=a.sortPermits([{id:'2',name:'Área Azul'},{id:'1',name:'Água'}],'pt-BR');
  assert.equal(sortedBr.length,2);
  const brCountries=a.holidayCountryOptions('pt-BR');
  assert.equal(brCountries.find(c=>c.code==='BR')?.name,'Brasil');

  assert.equal(a.nativeRestrictionAction('Adicionar restrições'),'add');
  assert.equal(a.nativeRestrictionAction('Editar restrições'),'edit');
  assert.equal(a.nativeRestrictionAction('Modificar restrição'),'edit');

  await(async()=>{
   const vm=require('node:vm');
   const storeMap=new Map();
   const vmStorage={
    get length(){return storeMap.size;},
    key:i=>[...storeMap.keys()][i]??null,
    getItem:k=>storeMap.has(k)?storeMap.get(k):null,
    setItem:(k,v)=>storeMap.set(k,String(v)),
    removeItem:k=>storeMap.delete(k)
   };
   const mkEl=(tag)=>{
    const el={
     tagName:String(tag||'div').toUpperCase(),id:'',className:'',type:'',value:'',title:'',
     checked:false,disabled:false,open:false,hidden:false,_text:'',
     style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
     get isConnected(){let p=this;while(p){if(p===fakeDoc.body||p===fakeDoc.head)return true;p=p.parentElement;}return false;},
     get textContent(){return this.children.length?(this._text||'')+this.children.map(c=>c.textContent||'').join(''):(this._text||'');},
     set textContent(v){for(const c of this.children)c.parentElement=null;this.children=[];this._text=String(v??'');},
     get innerText(){return this.textContent;},
     get previousElementSibling(){if(!this.parentElement)return null;const i=this.parentElement.children.indexOf(this);return i>0?this.parentElement.children[i-1]:null;},
     append(...nodes){for(const n of nodes){if(n==null)continue;if(typeof n==='string'){const t=fakeDoc.createTextNode(n);t.parentElement=this;this.children.push(t);}else{n.parentElement=this;this.children.push(n);}}},
     replaceChildren(...nodes){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...nodes);},
     remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
     insertAdjacentElement(){},
     setAttribute(k,v){this.attrs[k]=String(v);},
     getAttribute(k){return Object.hasOwn(this.attrs,k)?this.attrs[k]:null;},
     removeAttribute(k){delete this.attrs[k];},
     contains(){return false;},closest(){return null;},getClientRects(){return [];},
     addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
     click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this,stopPropagation(){},preventDefault(){}});},
     showModal(){this.open=true;},close(){this.open=false;},focus(){},
     querySelectorAll(sel){
      const out=[];
      const walk=n=>{for(const c of n.children){
       if(c.tagName==='TEXT')continue;
       const m=sel.split(',').some(p=>{const s=p.trim();if(s.startsWith('#'))return c.id===s.slice(1);return c.tagName===s.toUpperCase();});
       if(m)out.push(c);walk(c);
      }};
      walk(this);return out;
     },
     querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    };
    return el;
   };
   const fakeDoc={
    hidden:false,head:null,body:null,listeners:{},
    createElement(t){return mkEl(t);},
    createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
    addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
    getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
    querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];},
    querySelector(s){return this.querySelectorAll(s)[0]||null;}
   };
   fakeDoc.head=mkEl('head');fakeDoc.body=mkEl('body');
   const pane=fakeDoc.createElement('div');
   const tabLabel=fakeDoc.createElement('span');
   fakeDoc.body.append(pane);

   let currentLocale='pt-BR';
   let refreshCb=null;
   const warns=[];
   const seg={id:9501,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
   const sb={
    window:{},document:fakeDoc,
    unsafeWindow:{
     location:{href:'https://www.waze.com/pt-BR/editor'},
     addEventListener:()=>{},removeEventListener:()=>{},
     getWmeSdk:()=>({
      Sidebar:{registerScriptTab:async()=>({tabLabel,tabPane:pane})},
      Settings:{getLocale:async()=>({localeCode:currentLocale})},
      Editing:{getSelection:async()=>({objectType:'segment',ids:[9501]}),undo:async()=>{}},
      DataModel:{
       Segments:{
        getById:async()=>seg,
        getAddress:async()=>({street:{name:'Av. Paulista'},city:{name:'São Paulo'},country:{id:30,name:'Brazil',abbr:'BR'}}),
        hasPermissions:async()=>true,
        isRoadTypeDrivable:async()=>true,
        isTollSegment:async()=>false
       },
       Countries:{getById:async()=>({id:30,name:'Brazil',abbr:'BR',restrictionSubscriptions:[]})}
      }
     }),
     localStorage:vmStorage,
     confirm:()=>true,
     W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
    },
    console:{warn:(...args)=>warns.push(args.join(' '))},
    setTimeout,clearTimeout,setInterval:fn=>{refreshCb=fn;return 1;},
    Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
   };
   sb.window=sb.unsafeWindow;

   vm.runInNewContext(src,sb,{filename:file});
   await new Promise(r=>setTimeout(r,50));
   const root=fakeDoc.getElementById('rm-guided-alpha-root');
   assert.ok(root&&typeof refreshCb==='function','pt-BR VM instance must mount root');
   assert.ok(root.querySelectorAll('button').some(b=>b.textContent===a.labels.launch[6]),'pt-BR sidebar must render launch[6]');
   assert.ok(root.querySelectorAll('summary,span,strong').some(el=>el.textContent.includes(a.labels.preset_section_title[6])),'pt-BR sidebar must display "Presets locais"');

   currentLocale='pt-PT';
   await refreshCb();
   assert.ok(root.querySelectorAll('button').some(b=>b.textContent===a.labels.launch[5]),'pt-PT sidebar must render launch[5]');
   assert.ok(root.querySelectorAll('summary,span,strong').some(el=>el.textContent.includes(a.labels.preset_section_title[5])),'pt-PT sidebar must display "Predefinições locais"');
   assert.equal(warns.length,0,'No console.warn allowed during 4.0.15 pt-BR/pt-PT fake-DOM scenario');
  })();
 }
 // 4.0.16-alpha.1: Full WME native restriction parity (5 vehicle types, multi-row OR/AND, Any vehicle, conditional TOLL, repeatYearly, FREE moto & empty sibling fixes)
 {
  const caPermits=[{id:'ontario-greenplate-canada',name:'Ontario Green Plate (Canada)'},{id:'ztl-it',name:'ZTL Test'}];
  const onSeg={id:40161,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:6,restrictions:[]};
  const brSeg={id:40162,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
  const accessOk={hasPermissions:true,isRoadTypeDrivable:true};

  // 1. Exact Screenshot 1 reproduction: Private + 2+ occ + pass, Motorcycle, Taxi, WHOLE_SEGMENT, HOV, date range + repeatYearly:true
  const shot1Rules=[
   {anyVehicle:false,vehicleTypes:['PRIVATE'],requiresPass:true,requiresOccupancy:true,requiresPlate:false,permitIds:['ontario-greenplate-canada'],minPassengers:2,licensePlateRule:null},
   {anyVehicle:false,vehicleTypes:['MOTORCYCLE'],requiresPass:false,requiresOccupancy:false,requiresPlate:false,permitIds:[],minPassengers:null,licensePlateRule:null},
   {anyVehicle:false,vehicleTypes:['TAXI'],requiresPass:false,requiresOccupancy:false,requiresPlate:false,permitIds:[],minPassengers:null,licensePlateRule:null}
  ];
  const shot1Schedule={startDate:'2026-05-01',endDate:'2026-10-31',weekdays:[...a.WEEKDAYS],allDay:true,repeatYearly:true,slots:[]};
  const shot1Draft={direction:'FWD',scope:'segment',lane:'hov',restrictionType:'ALLOWED',vehicleTypes:['PRIVATE','MOTORCYCLE','TAXI']};
  const shot1Ser=a.serializeDraftForSdk(shot1Draft,onSeg,shot1Schedule,shot1Rules,caPermits,{enabled:false,conditions:[]},{timeZone:'America/Toronto'});
  assert.equal(shot1Ser.status,'CANDIDATE_READY');
  assert.deepEqual(shot1Ser.blockers,[]);
  assert.ok(!shot1Ser.warnings.includes('conversion_conditions'),'Pass+Occupants must not warn conversion_conditions');
  assert.equal(shot1Ser.candidateRestrictions.length,1);
  assert.equal(shot1Ser.candidateRestrictions[0].laneScope,'WHOLE_SEGMENT');
  assert.equal(shot1Ser.candidateRestrictions[0].laneType,'HOV');
  assert.equal(shot1Ser.candidateRestrictions[0].timeFrames[0].repeatYearly,true);
  assert.deepEqual(shot1Ser.candidateRestrictions[0].vehicleRules,{
   FREE:[
    {licensePlateRule:null,minPassengers:2,subscriptions:['ontario-greenplate-canada'],vehicleTypes:['PRIVATE']},
    {licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['MOTORCYCLE']},
    {licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['TAXI']}
   ]
  });
  const shot1Existing={...shot1Ser.candidateRestrictions[0],editable:true,isExpired:false};
  const shot1Pre=a.preloadExistingRestrictionToWizard(shot1Existing,onSeg,caPermits,{country:{id:40,name:'Canada',code:'CA'}});
  assert.equal(shot1Pre.editableInWizard,true);
  assert.equal(shot1Pre.preloaded.ruleRows.length,3);
  assert.equal(shot1Pre.preloaded.redSchedule.repeatYearly,true);
  assert.equal(shot1Pre.preloaded.redSchedule.startDate,'2026-05-01');
  assert.equal(shot1Pre.preloaded.redSchedule.endDate,'2026-10-31');
  assert.equal(shot1Pre.preloaded.vehicleRules.PRIVATE.minPassengers,2);
  assert.deepEqual(shot1Pre.preloaded.vehicleRules.PRIVATE.permitIds,['ontario-greenplate-canada']);
  // Presets on FREE motorcycle restrictions MUST succeed without pageWindow
  const shot1SegWithRes={...onSeg,restrictions:[shot1Existing]};
  const shot1SinglePreset=a.buildPresetFromSingleRestriction(shot1SegWithRes,1,null);
  assert.equal(shot1SinglePreset.formatVersion,a.PRESET_FORMAT_VERSION);
  assert.equal(shot1SinglePreset.restrictions.length,1);
  assert.equal(shot1SinglePreset.restrictions[0].timeFrames[0].repeatYearly,true);
  const shot1SegPreset=a.buildPresetFromSegment(shot1SegWithRes,null);
  assert.equal(shot1SegPreset.restrictions.length,1);
  assert.equal(a.verifyAppliedSegmentRestrictions(shot1Ser.candidateRestrictions,shot1SegWithRes).ok,true);
  assert.equal(a.verifyAppliedSegmentRestrictions(shot1Ser.candidateRestrictions,{
   ...onSeg,restrictions:[{...shot1Existing,timeFrames:[{...shot1Existing.timeFrames[0],repeatYearly:false}]}]
  }).ok,false,'verifyAppliedSegmentRestrictions must catch repeatYearly mismatch');
  assert.equal(a.verifyAppliedSegmentRestrictions(shot1Ser.candidateRestrictions,{
   ...onSeg,restrictions:[{...shot1Existing,vehicleRules:{FREE:[{...shot1Existing.vehicleRules.FREE[0],minPassengers:3},shot1Existing.vehicleRules.FREE[1],shot1Existing.vehicleRules.FREE[2]]}}]
  }).ok,false,'verifyAppliedSegmentRestrictions must catch minPassengers mismatch');

  // 2. Exact Screenshot 2 reproduction: Ontario HOV with Any-vehicle conditional FREE rules
  const shot2Restriction={
   defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:'HOV',
   editable:true,isExpired:false,
   timeFrames:[{startDate:null,endDate:null,fromTime:null,toTime:null,weekdays:[...a.WEEKDAYS],timeZone:'America/Toronto',repeatYearly:false,dayAlternation:null}],
   vehicleRules:{
    FREE:[
     {licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['MOTORCYCLE']},
     {licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['TAXI']},
     {licensePlateRule:null,minPassengers:2,subscriptions:[],vehicleTypes:[]},
     {licensePlateRule:null,minPassengers:0,subscriptions:['ontario-greenplate-canada'],vehicleTypes:[]}
    ]
   }
  };
  const shot2Diag=a.inspectNativeVehicleRules(shot2Restriction);
  assert.equal(shot2Diag.available,true);
  assert.equal(shot2Diag.rows[0].status,'UNKNOWN','minPassengers:0 keeps conservative ZERO/UNKNOWN in diagnostic reader');
  assert.equal(shot2Diag.rows[0].occupancyStatus,'ZERO');
  assert.equal(a.inspectNativeVehicleCondition({vehicleTypes:['MOTORCYCLE'],subscriptions:[]},'FREE').status,'UNCONDITIONAL','FREE motorcycle without minPassengers:0 or engine fields is UNCONDITIONAL');
  assert.equal(a.inspectNativeVehicleCondition({vehicleTypes:['MOTORCYCLE'],subscriptions:[]},'BLOCKED').status,'UNKNOWN','BLOCKED motorcycle without engine fields remains UNKNOWN');
  assert.equal(shot2Diag.rows[2].anyVehicle,true);
  assert.equal(shot2Diag.rows[2].status,'CONDITIONAL');
  assert.equal(shot2Diag.rows[2].minPassengers,2);
  assert.equal(shot2Diag.rows[3].anyVehicle,true);
  assert.equal(shot2Diag.rows[3].status,'UNKNOWN','minPassengers:0 keeps conservative UNKNOWN while anyVehicle stays true for sidebar label');
  assert.equal(shot2Diag.rows[3].passCount,1);
  assert.equal(a.inspectNativeVehicleCondition({vehicleTypes:[],subscriptions:['ontario-greenplate-canada']},'FREE').status,'CONDITIONAL');
  const shot2Rt=a.serializeExistingRestrictionForSdk(shot2Restriction);
  assert.equal(shot2Rt.status,'CANDIDATE_READY');
  assert.deepEqual(shot2Rt.blockers,[]);
  const shot2Seg={...onSeg,restrictions:[shot2Restriction]};
  const shot2SinglePreset=a.buildPresetFromSingleRestriction(shot2Seg,1,null);
  const shot2Preset=a.buildPresetFromSegment(shot2Seg,null);
  assert.equal(shot2SinglePreset.restrictions.length,1);
  assert.equal(shot2Preset.restrictions.length,1);
  assert.equal(a.normalizeStoredPreset(shot2Preset).hasMotorcycle,false,'FREE motorcycle does not trigger internal motor requirement');
  const shot2ApplyPlan=a.buildPresetApplyPlan(shot2Preset,[{segment:{...onSeg,id:40169,restrictions:[]},access:accessOk,isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}]);
  assert.equal(shot2ApplyPlan.status,'CANDIDATE_COMPLETE');
  const shot2Pre=a.preloadExistingRestrictionToWizard(shot2Restriction,onSeg,caPermits,{country:{id:40,name:'Canada',code:'CA'}});
  assert.equal(shot2Pre.editableInWizard,true);
  assert.equal(shot2Pre.preloaded.ruleRows.length,4);
  assert.equal(shot2Pre.preloaded.ruleRows[2].anyVehicle,true);
  assert.equal(shot2Pre.preloaded.ruleRows[2].minPassengers,2);
  assert.equal(shot2Pre.preloaded.ruleRows[3].anyVehicle,true);
  assert.deepEqual(shot2Pre.preloaded.ruleRows[3].permitIds,['ontario-greenplate-canada']);
  const shot2CleanCond={
   ...shot2Restriction,
   vehicleRules:{
    FREE:[
     {licensePlateRule:null,subscriptions:[],vehicleTypes:['MOTORCYCLE']},
     {licensePlateRule:null,subscriptions:[],vehicleTypes:['TAXI']},
     {licensePlateRule:null,minPassengers:2,subscriptions:[],vehicleTypes:[]},
     {licensePlateRule:null,subscriptions:['ontario-greenplate-canada'],vehicleTypes:[]}
    ]
   }
  };
  const shot2ConflictRev=a.reviewVehicleConflictEffects(shot2CleanCond,a.normalizeDraft(shot1Draft,onSeg,shot1Rules),{vehicleRules:shot1Rules,permits:caPermits});
  assert.equal(shot2ConflictRev.rows.length,5);
  assert.ok(shot2ConflictRev.rows.every(r=>r.existingEffect==='CONDITIONAL'),'Any-vehicle conditional FREE rules classify all 5 types as CONDITIONAL, not UNKNOWN');

  // 3. All 5 VEHICLE_TYPES including PUBLIC_TRANSPORTATION on Red, Green, and conditional Blue TOLL
  const schedAllDay={startDate:'',endDate:'',weekdays:['MONDAY'],allDay:true,slots:[]};
  const redPub=a.serializeDraftForSdk(
   {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:['PUBLIC_TRANSPORTATION']},
   brSeg,schedAllDay,{},caPermits,{enabled:false,conditions:[]}
  );
  assert.equal(redPub.status,'CANDIDATE_READY');
  assert.deepEqual(redPub.candidateRestrictions[0].vehicleRules,{
   BLOCKED:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['PUBLIC_TRANSPORTATION']}]
  });
  const greenPub=a.serializeDraftForSdk(
   {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'ALLOWED',vehicleTypes:['PUBLIC_TRANSPORTATION']},
   brSeg,schedAllDay,
   [{anyVehicle:false,vehicleTypes:['PUBLIC_TRANSPORTATION'],requiresPass:true,requiresOccupancy:false,requiresPlate:false,permitIds:['ztl-it'],minPassengers:null,licensePlateRule:null}],
   caPermits,{enabled:false,conditions:[]}
  );
  assert.equal(greenPub.status,'CANDIDATE_READY');
  assert.deepEqual(greenPub.candidateRestrictions[0].vehicleRules.FREE[0].vehicleTypes,['PUBLIC_TRANSPORTATION']);
  const tollCondRules=[
   {anyVehicle:false,vehicleTypes:['PUBLIC_TRANSPORTATION'],requiresPass:true,requiresOccupancy:true,requiresPlate:true,permitIds:['ztl-it'],minPassengers:3,licensePlateRule:'ENDS_WITH_EVEN'},
   {anyVehicle:true,vehicleTypes:[],requiresPass:false,requiresOccupancy:true,requiresPlate:false,permitIds:[],minPassengers:4,licensePlateRule:null}
  ];
  const tollCond=a.serializeDraftForSdk(
   {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'TOLL',vehicleTypes:[]},
   brSeg,schedAllDay,tollCondRules,caPermits,{enabled:false,conditions:[]},{country:{id:30,name:'Brazil',code:'BR'}}
  );
  assert.equal(tollCond.status,'CANDIDATE_READY');
  assert.equal(tollCond.candidateRestrictions[0].defaultType,'TOLL');
  assert.deepEqual(tollCond.candidateRestrictions[0].vehicleRules,{
   FREE:[
    {licensePlateRule:'ENDS_WITH_EVEN',minPassengers:3,subscriptions:['ztl-it'],vehicleTypes:['PUBLIC_TRANSPORTATION']},
    {licensePlateRule:null,minPassengers:4,subscriptions:[],vehicleTypes:[]}
   ]
  });
  const tollCondPre=a.preloadExistingRestrictionToWizard({...tollCond.candidateRestrictions[0],editable:true},brSeg,caPermits,{country:{id:30,name:'Brazil',code:'BR'}});
  assert.equal(tollCondPre.editableInWizard,true);
  assert.equal(tollCondPre.preloaded.draft.restrictionType,'TOLL');
  assert.equal(tollCondPre.preloaded.ruleRows.length,2);
  assert.equal(tollCondPre.preloaded.ruleRows[1].anyVehicle,true);
  assert.equal(tollCondPre.preloaded.ruleRows[1].minPassengers,4);

  // 4. Multiple OR rows for same vehicle type + exact duplicate deduplication + round-trip preload
  const multiSameRules=[
   {anyVehicle:false,vehicleTypes:['PRIVATE'],requiresPass:false,requiresOccupancy:true,requiresPlate:false,permitIds:[],minPassengers:2,licensePlateRule:null},
   {anyVehicle:false,vehicleTypes:['PRIVATE'],requiresPass:true,requiresOccupancy:false,requiresPlate:false,permitIds:['ontario-greenplate-canada'],minPassengers:null,licensePlateRule:null},
   {anyVehicle:false,vehicleTypes:['PRIVATE'],requiresPass:true,requiresOccupancy:false,requiresPlate:false,permitIds:['ontario-greenplate-canada'],minPassengers:null,licensePlateRule:null},
   {anyVehicle:false,vehicleTypes:['EV'],requiresPass:false,requiresOccupancy:false,requiresPlate:false,permitIds:[],minPassengers:null,licensePlateRule:null}
  ];
  const multiSameSer=a.serializeDraftForSdk(
   {direction:'FWD',scope:'segment',lane:'hov',restrictionType:'ALLOWED',vehicleTypes:['PRIVATE','EV']},
   onSeg,schedAllDay,multiSameRules,caPermits,{enabled:false,conditions:[]}
  );
  assert.equal(multiSameSer.status,'CANDIDATE_READY');
  assert.equal(multiSameSer.candidateRestrictions[0].vehicleRules.FREE.length,3,'Exact duplicate FREE rule must be deduplicated');
  const multiSamePre=a.preloadExistingRestrictionToWizard({...multiSameSer.candidateRestrictions[0],editable:true},onSeg,caPermits);
  assert.equal(multiSamePre.editableInWizard,true);
  assert.equal(multiSamePre.preloaded.ruleRows.length,3);

  // 5. Strict fail-closed guardrails
  assert.equal(a.inspectNativeVehicleCondition({vehicleTypes:[],subscriptions:[],minPassengers:0},'FREE').status,'UNKNOWN');
  assert.equal(a.serializeExistingRestrictionForSdk({...shot2Restriction,vehicleRules:{FREE:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:[]}]}}).status,'BLOCKED');
  assert.throws(()=>a.normalizeStoredPreset([{...shot2Restriction,vehicleRules:{FREE:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:[]}]}}]),/preset_corrupt_error/);
  assert.equal(a.evaluateControlledWriteGate({status:'CANDIDATE_COMPLETE',candidateRestrictions:[{...shot2Restriction,vehicleRules:{FREE:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:[]}]}}]},onSeg,accessOk).allowed,false);
  // Empty vehicleTypes with minPassengers:2 inside BLOCKED must fail closed everywhere
  assert.equal(a.inspectNativeVehicleCondition({vehicleTypes:[],minPassengers:2},'BLOCKED').status,'UNKNOWN');
  assert.equal(a.serializeExistingRestrictionForSdk({defaultType:'FREE',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,timeFrames:shot2Restriction.timeFrames,vehicleRules:{BLOCKED:[{licensePlateRule:null,minPassengers:2,subscriptions:[],vehicleTypes:[]}]}}).status,'BLOCKED');
  assert.throws(()=>a.normalizeStoredPreset([{defaultType:'FREE',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,timeFrames:shot2Restriction.timeFrames,vehicleRules:{BLOCKED:[{licensePlateRule:null,minPassengers:2,subscriptions:[],vehicleTypes:[]}]}}]),/preset_corrupt_error/);
  assert.equal(a.evaluateControlledWriteGate({status:'CANDIDATE_COMPLETE',candidateRestrictions:[{defaultType:'FREE',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,timeFrames:shot2Restriction.timeFrames,vehicleRules:{BLOCKED:[{licensePlateRule:null,minPassengers:2,subscriptions:[],vehicleTypes:[]}]}}]},onSeg,accessOk).allowed,false);
  // minPassengers: 5 blocked
  assert.ok(a.serializeDraftForSdk(
   {direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'ALLOWED',vehicleTypes:['PRIVATE']},
   onSeg,schedAllDay,[{anyVehicle:false,vehicleTypes:['PRIVATE'],requiresPass:false,requiresOccupancy:true,requiresPlate:false,permitIds:[],minPassengers:5,licensePlateRule:null}],
   caPermits,{enabled:false,conditions:[]}
  ).blockers.includes('serializer_occupancy_out_of_range'));
  // repeatYearly: true requires both startDate and endDate
  assert.throws(()=>a.normalizeRedSchedule({startDate:'2026-05-01',endDate:'',weekdays:['MONDAY'],allDay:true,repeatYearly:true,slots:[]}),/Invalid repeatYearly/);
  assert.throws(()=>a.normalizeRedSchedule({startDate:'',endDate:'2026-10-31',weekdays:['MONDAY'],allDay:true,repeatYearly:true,slots:[]}),/Invalid repeatYearly/);
  assert.ok(a.preloadExistingRestrictionToWizard({...shot1Existing,timeFrames:[{...shot1Existing.timeFrames[0],startDate:null}]},onSeg,caPermits).blockers.includes('edit_preload_schedule'));
  assert.equal(a.evaluateControlledWriteGate({status:'CANDIDATE_COMPLETE',candidateRestrictions:[{...shot1Existing,timeFrames:[{...shot1Existing.timeFrames[0],endDate:null}]}]},onSeg,accessOk).allowed,false);
  // repeatYearly conflict check NEVER returns SEPARATE on same direction & lane
  const nonOverlapExisting={...shot1Existing,timeFrames:[{startDate:'2024-01-01',endDate:'2024-02-01',fromTime:null,toTime:null,weekdays:[...a.WEEKDAYS],timeZone:'America/Toronto',repeatYearly:false,dayAlternation:null}]};
  const repeatConflict=a.previewRestrictionConflicts(shot1Draft,{...onSeg,restrictions:[nonOverlapExisting]},shot1Schedule,{vehicleRules:shot1Rules,permits:caPermits});
  assert.notEqual(repeatConflict.status,'SEPARATE','repeatYearly draft must never be declared SEPARATE on same direction/lane');
  // weekdays: null preloads as all 7 WEEKDAYS while inspectNativeTimeFrame keeps reviewRequired: true
  const nullDaysFrame={startDate:null,endDate:null,fromTime:null,toTime:null,weekdays:null,timeZone:'America/Toronto',repeatYearly:false,dayAlternation:null};
  assert.equal(a.listExistingRestrictions({...onSeg,restrictions:[{...shot2Restriction,timeFrames:[nullDaysFrame]}]}).entries[0].frames[0].reviewRequired,true);
  const nullDaysPre=a.preloadExistingRestrictionToWizard({...shot2Restriction,timeFrames:[nullDaysFrame]},onSeg,caPermits);
  assert.equal(nullDaysPre.editableInWizard,true);
  assert.deepEqual(nullDaysPre.preloaded.redSchedule.weekdays,[...a.WEEKDAYS]);
  // BLOCKED motorcycle still requires engineCheck; FREE motorcycle passes without it
  assert.ok(a.serializeExistingRestrictionForSdk({defaultType:'FREE',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,timeFrames:shot2Restriction.timeFrames,vehicleRules:{BLOCKED:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['MOTORCYCLE']}]}}).blockers.includes('native_engine_review'));
  assert.equal(a.serializeExistingRestrictionForSdk({defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,timeFrames:shot2Restriction.timeFrames,vehicleRules:{FREE:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['MOTORCYCLE']}]}}).status,'CANDIDATE_READY');
  // Empty known sibling array passes; non-empty unexpected sibling fails closed
  const emptySiblingRes={...shot2Restriction,vehicleRules:{...shot2Restriction.vehicleRules,BLOCKED:[]}};
  assert.equal(a.serializeExistingRestrictionForSdk(emptySiblingRes).status,'CANDIDATE_READY');
  const nonEmptySiblingRes={...shot2Restriction,vehicleRules:{...shot2Restriction.vehicleRules,BLOCKED:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['TAXI']}]}};
  assert.equal(a.serializeExistingRestrictionForSdk(nonEmptySiblingRes).status,'BLOCKED');
  // Legacy non-addable categories remain blocked
  for(const legacy of ['TRUCK','HYBRID','RV']){
   assert.throws(()=>a.selectedVehicleTypes([legacy]),/Invalid vehicle selection/);
   assert.throws(()=>a.normalizeDraft({direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'ALLOWED',vehicleTypes:[legacy]},onSeg),/Invalid vehicle selection/);
   assert.equal(a.preloadExistingRestrictionToWizard({...shot2Restriction,vehicleRules:{FREE:[{licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:[legacy]}]}},onSeg,caPermits).editableInWizard,false);
  }

  // 6. 7-language completeness & update_highlights <= 260
  assert.equal(a.vehicleLabels.PUBLIC_TRANSPORTATION.length,7);
  assert.ok(a.vehicleLabels.PUBLIC_TRANSPORTATION.every(s=>typeof s==='string'&&s.trim().length>0));
  assert.equal(a.labels.any_vehicle.length,7);
  assert.ok(a.labels.any_vehicle.every(s=>typeof s==='string'&&s.trim().length>0));
  for(const [k,arr] of Object.entries(a.labels)){
   assert.equal(arr.length,7,`Label ${k} must have 7 translations`);
  }
  assert.ok(a.labels.update_highlights.every(s=>s.length<=260),'All update_highlights <= 260 chars');

  // 7. Fake-DOM end-to-end tests: Screenshot 2 sidebar/preset/edit, Screenshot 1 creation, Blue TOLL with Any+2+ & PUBLIC_TRANSPORTATION
  const mount4016Vm=async(initialSeg,countryObj,permitsList,tollFlags={fwdToll:false,revToll:false},hasPerm=true)=>{
   const storeMap=new Map();
   const storage={
    get length(){return storeMap.size;},key:i=>Array.from(storeMap.keys())[i]??null,
    getItem:k=>storeMap.has(k)?storeMap.get(k):null,setItem:(k,v)=>storeMap.set(k,String(v)),removeItem:k=>storeMap.delete(k)
   };
   const mkEl=(tag)=>{
    const el={
     tagName:tag.toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,
     textContent:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
     get isConnected(){let p=this;while(p){if(p===fakeDoc.body||p===fakeDoc.head)return true;p=p.parentElement;}return false;},
     append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentElement=this;this.children.push(n);}}},
     replaceChildren(...nodes){this.children=[];this.append(...nodes);},
     remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
     setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},removeAttribute(k){delete this.attrs[k];},
     closest(){return null;},getClientRects(){return [];},
     addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
     click(){if(this.disabled)return;for(const fn of (this.listeners.click||[]))fn({target:this});},
     showModal(){this.open=true;},close(){this.open=false;},
     querySelectorAll(sel){
      const out=[];
      const walk=n=>{for(const c of n.children){
       if(c.tagName==='TEXT')continue;
       const m=sel.split(',').some(p=>{
        const s=p.trim();
        if(s.startsWith('#'))return c.id===s.slice(1);
        if(s==='[data-guided-next="true"]')return c.dataset?.guidedNext==='true';
        if(s==='[data-guided-edit-step="6"]')return c.dataset?.guidedEditStep==='6';
        return c.tagName===s.toUpperCase();
       });
       if(m)out.push(c);walk(c);
      }};
      walk(this);return out;
     },
     querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    };
    return el;
   };
   const fakeDoc={
    hidden:false,head:null,body:null,
    createElement(t){return mkEl(t);},
    createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
    getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
    querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];}
   };
   fakeDoc.head=mkEl('head');fakeDoc.body=mkEl('body');
   const paneEl=fakeDoc.createElement('div');fakeDoc.body.append(paneEl);
   let activeSeg=JSON.parse(JSON.stringify(initialSeg));
   const updates=[];
   const fakeSdk={
    Sidebar:{registerScriptTab:async()=>({tabLabel:fakeDoc.createElement('span'),tabPane:paneEl})},
    Settings:{getLocale:async()=>({localeCode:'it'})},
    Editing:{getSelection:async()=>({objectType:'segment',ids:[activeSeg.id]}),undo:async()=>{}},
    DataModel:{
     Segments:{
      getById:async()=>activeSeg,
      getAddress:async()=>({country:countryObj}),
      hasPermissions:async()=>Boolean(hasPerm),isTollSegment:async()=>Boolean(tollFlags.fwdToll||tollFlags.revToll),isRoadTypeDrivable:async()=>true,
      updateSegment:async({segmentId,restrictions})=>{
       updates.push({segmentId,restrictions});
       activeSeg={...activeSeg,restrictions:restrictions.map(r=>({...r,editable:true}))};
      }
     },
     Countries:{getById:async()=>({restrictionSubscriptions:permitsList})}
    }
   };
   const warns=[];
   const sb={
    window:{},document:fakeDoc,
    unsafeWindow:{
     getWmeSdk:()=>fakeSdk,localStorage:storage,confirm:()=>true,
     W:{model:{segments:{getObjectById:()=>({attributes:tollFlags})},actionManager:{getActions:()=>[]}}}
    },
    console:{warn:(...args)=>warns.push(args.join(' '))},
    setTimeout,clearTimeout,setInterval:()=>1,
    Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
   };
   sb.window=sb.unsafeWindow;
   vm.runInNewContext(src,sb,{filename:file});
   await new Promise(r=>setTimeout(r,35));
   return {fakeDoc,rootEl:fakeDoc.getElementById('rm-guided-alpha-root'),storage,updates,warns};
  };
  const collectText=el=>{
   let s='';
   const w=n=>{if(n.textContent)s+=' '+n.textContent;for(const c of (n.children||[]))w(c);};
   w(el);return s;
  };
  await (async()=>{
   // 7a. Screenshot 2 sidebar displays "Qualsiasi veicolo" (never "Non rilevato"), Save as preset succeeds, Guided Edit opens 4 rule rows
   const s2=await mount4016Vm(
    {...onSeg,restrictions:[shot2Restriction]},
    {id:40,name:'Canada',abbr:'CA'},
    caPermits
   );
   const s2Text=collectText(s2.rootEl);
   assert.ok(s2Text.includes(a.labels.any_vehicle[0]),'Sidebar must render Qualsiasi veicolo for Any-vehicle FREE rules');
   assert.ok(!s2Text.includes(a.labels.unknown[0]),'Sidebar must not render Non rilevato for Screenshot 2 restriction');
   const spBtn=s2.rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedSaveSinglePreset==='1');
   assert.ok(spBtn,'Save as preset button must be present');
   spBtn.click();
   const spInp=s2.rootEl.querySelectorAll('input').find(i=>i.dataset?.guidedSinglePresetName==='1');
   spInp.value='Ontario_HOV';
   s2.rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedSinglePresetConfirm==='1').click();
   const savedS2=a.readLocalPreset(s2.storage,'Ontario_HOV');
   assert.ok(savedS2&&savedS2.restrictions.length===1,'Saving Screenshot 2 restriction as preset must succeed');
   const editBtn=s2.rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.edit_guided_btn[0]);
   assert.ok(editBtn&&!editBtn.disabled,'Guided Edit button must be enabled for Screenshot 2 restriction');
   editBtn.click();await new Promise(r=>setTimeout(r,20));
   const eDlg=s2.fakeDoc.getElementById('rm-guided-alpha-dialog');
   eDlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='4').click();
   await new Promise(r=>setTimeout(r,20));
   assert.equal(eDlg.querySelectorAll('fieldset').filter(f=>f.dataset?.guidedRuleRow!==undefined).length,4,'Guided Edit Step 4 must show all 4 preloaded rule rows');
   assert.equal(s2.warns.length,0);
   eDlg.close();

   // 7b. Create Screenshot 1 from scratch via unified Step 4 + Step 7 repeatYearly
   const s1=await mount4016Vm({...onSeg,restrictions:[]},{id:40,name:'Canada',abbr:'CA'},caPermits);
   s1.rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
   await new Promise(r=>setTimeout(r,20));
   const d1=s1.fakeDoc.getElementById('rm-guided-alpha-dialog');
   const next1=()=>d1.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
   const hovRadio=d1.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='hov');
   hovRadio.checked=true;for(const fn of (hovRadio.listeners.change||[]))fn({});
   next1().click();await new Promise(r=>setTimeout(r,20)); // 0 -> 3
   const allowedRadio=d1.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='ALLOWED');
   allowedRadio.checked=true;for(const fn of (allowedRadio.listeners.change||[]))fn({});
   next1().click();await new Promise(r=>setTimeout(r,20)); // 3 -> 4
   // Row 0: PRIVATE + 2+ occupants + ontario-greenplate-canada
   const r0Priv=d1.querySelectorAll('input').find(i=>i.dataset?.guidedRuleVehicle==='0:PRIVATE');
   r0Priv.checked=true;for(const fn of (r0Priv.listeners.change||[]))fn({});
   const r0Occ2=d1.querySelectorAll('input').find(i=>i.type==='radio'&&i.name.endsWith('-rule-occ-0')&&i.value==='2');
   r0Occ2.checked=true;for(const fn of (r0Occ2.listeners.change||[]))fn({});
   const r0PassToggle=d1.querySelectorAll('input').find(i=>i.dataset?.guidedRulePassToggle==='0');
   r0PassToggle.checked=true;for(const fn of (r0PassToggle.listeners.change||[]))fn({});
   const r0PassCb=d1.querySelectorAll('input').find(i=>i.type==='checkbox'&&i.parentElement?.children?.some(c=>c.tagName==='TEXT'&&c.textContent==='Ontario Green Plate (Canada)'));
   assert.ok(r0PassCb,'Permit checkbox for Ontario Green Plate must appear inside Row 0');
   r0PassCb.checked=true;for(const fn of (r0PassCb.listeners.change||[]))fn({});
   // Row 1: MOTORCYCLE
   d1.querySelectorAll('button').find(b=>b.dataset?.guidedAddRuleRow==='true').click();
   const r1Moto=d1.querySelectorAll('input').find(i=>i.dataset?.guidedRuleVehicle==='1:MOTORCYCLE');
   r1Moto.checked=true;for(const fn of (r1Moto.listeners.change||[]))fn({});
   // Row 2: TAXI
   d1.querySelectorAll('button').find(b=>b.dataset?.guidedAddRuleRow==='true').click();
   const r2Taxi=d1.querySelectorAll('input').find(i=>i.dataset?.guidedRuleVehicle==='2:TAXI');
   r2Taxi.checked=true;for(const fn of (r2Taxi.listeners.change||[]))fn({});
   next1().click();await new Promise(r=>setTimeout(r,20)); // 4 -> 7
   const repCb=d1.querySelectorAll('input').find(i=>i.dataset?.guidedRepeatYearly==='true');
   assert.equal(repCb.disabled,true,'repeatYearly must be disabled until both dates are set');
   const dates=d1.querySelectorAll('input').filter(i=>i.type==='date');
   dates[0].value='2026-05-01';for(const fn of (dates[0].listeners.change||[]))fn({});
   assert.equal(repCb.disabled,true,'repeatYearly must stay disabled with only startDate');
   dates[1].value='2026-10-31';for(const fn of (dates[1].listeners.change||[]))fn({});
   assert.equal(repCb.disabled,false,'repeatYearly must enable once both startDate and endDate are set');
   repCb.checked=true;for(const fn of (repCb.listeners.change||[]))fn({});
   next1().click();await new Promise(r=>setTimeout(r,30)); // 7 -> 6
   const c1=d1.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
   c1.checked=true;for(const fn of (c1.listeners.change||[]))fn({});
   d1.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
   await new Promise(r=>setTimeout(r,40));
   assert.equal(s1.updates.length,1);
   assert.equal(s1.updates[0].restrictions[0].laneType,'HOV');
   assert.equal(s1.updates[0].restrictions[0].timeFrames[0].startDate,'2026-05-01');
   assert.equal(s1.updates[0].restrictions[0].timeFrames[0].endDate,'2026-10-31');
   assert.equal(s1.updates[0].restrictions[0].timeFrames[0].repeatYearly,true);
   assert.deepEqual(JSON.parse(JSON.stringify(s1.updates[0].restrictions[0].vehicleRules)),{
    FREE:[
     {licensePlateRule:null,minPassengers:2,subscriptions:['ontario-greenplate-canada'],vehicleTypes:['PRIVATE']},
     {licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['MOTORCYCLE']},
     {licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['TAXI']}
    ]
   });
   assert.equal(s1.warns.length,0);
   d1.close();

   // 7c. Create Blue TOLL with Any vehicle + 2+ occ OR PUBLIC_TRANSPORTATION via unified Step 4
   const t1=await mount4016Vm({...onSeg,restrictions:[]},{id:40,name:'Canada',abbr:'CA'},caPermits);
   t1.rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
   await new Promise(r=>setTimeout(r,20));
   const dt=t1.fakeDoc.getElementById('rm-guided-alpha-dialog');
   const nextT=()=>dt.querySelectorAll('button').find(b=>b.dataset?.guidedNext==='true');
   nextT().click();await new Promise(r=>setTimeout(r,20)); // 0 -> 3
   const tollR=dt.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='TOLL');
   tollR.checked=true;for(const fn of (tollR.listeners.change||[]))fn({});
   nextT().click();await new Promise(r=>setTimeout(r,20)); // 3 -> 4
   const anyR=dt.querySelectorAll('input').find(i=>i.type==='radio'&&i.name.endsWith('-rule-target-0')&&i.value==='any');
   anyR.checked=true;for(const fn of (anyR.listeners.change||[]))fn({});
   assert.equal(nextT().disabled,true,'Any vehicle without conditions must disable Next on TOLL');
   const occ2=dt.querySelectorAll('input').find(i=>i.type==='radio'&&i.name.endsWith('-rule-occ-0')&&i.value==='2');
   occ2.checked=true;for(const fn of (occ2.listeners.change||[]))fn({});
   assert.equal(nextT().disabled,false,'Any vehicle with 2+ occupants must enable Next');
   dt.querySelectorAll('button').find(b=>b.dataset?.guidedAddRuleRow==='true').click();
   const r1Pub=dt.querySelectorAll('input').find(i=>i.dataset?.guidedRuleVehicle==='1:PUBLIC_TRANSPORTATION');
   r1Pub.checked=true;for(const fn of (r1Pub.listeners.change||[]))fn({});
   nextT().click();await new Promise(r=>setTimeout(r,20)); // 4 -> 7
   nextT().click();await new Promise(r=>setTimeout(r,30)); // 7 -> 6
   const cT=dt.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
   cT.checked=true;for(const fn of (cT.listeners.change||[]))fn({});
   dt.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
   await new Promise(r=>setTimeout(r,40));
   assert.equal(t1.updates.length,1);
   assert.equal(t1.updates[0].restrictions[0].defaultType,'TOLL');
   assert.deepEqual(JSON.parse(JSON.stringify(t1.updates[0].restrictions[0].vehicleRules)),{
    FREE:[
     {licensePlateRule:null,minPassengers:2,subscriptions:[],vehicleTypes:[]},
     {licensePlateRule:null,minPassengers:0,subscriptions:[],vehicleTypes:['PUBLIC_TRANSPORTATION']}
    ]
   });
   assert.equal(t1.warns.length,0);
   dt.close();
  })();

  // 4.0.16-alpha.2: Read-only preset saving (editable:false) & conservative repeatYearly/dayAlternation preset conflicts
  await(async()=>{
   const roOntario={
    defaultType:'BLOCKED',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:'HOV',editable:false,
    description:'HOV ReadOnly',
    timeFrames:[{startDate:'2026-06-01',endDate:'2026-08-31',fromTime:'07:00',toTime:'19:00',
     weekdays:['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'],repeatYearly:true,dayAlternation:null,timeZone:'America/Toronto'}],
    vehicleRules:{FREE:[
     {vehicleTypes:[],minPassengers:2,subscriptions:[],licensePlateRule:null},
     {vehicleTypes:[],minPassengers:0,subscriptions:['ontario-greenplate-canada'],licensePlateRule:null}
    ]}
   };
   const roSeg={...onSeg,id:40162,restrictions:[roOntario]};
   const pSingle=a.buildPresetFromSingleRestriction(roSeg,1,null);
   const pSeg=a.buildPresetFromSegment(roSeg,null);
   for(const p of [pSingle,pSeg]){
    assert.equal(p.restrictions.length,1);
    assert.deepEqual(JSON.parse(JSON.stringify(p.restrictions[0])),{
     defaultType:'BLOCKED',description:'HOV ReadOnly',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:'HOV',
     timeFrames:[{dayAlternation:null,endDate:'2026-08-31',fromTime:'07:00',repeatYearly:true,startDate:'2026-06-01',
      timeZone:'America/Toronto',toTime:'19:00',weekdays:['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY']}],
     vehicleRules:{FREE:[
      {licensePlateRule:null,minPassengers:2,subscriptions:[],vehicleTypes:[]},
      {licensePlateRule:null,minPassengers:0,subscriptions:['ontario-greenplate-canada'],vehicleTypes:[]}
     ]}
    });
   }
   // Default serializer stays blocked on editable:false and returns true editable boolean
   assert.equal(a.serializeExistingRestrictionForSdk(roOntario).status,'BLOCKED');
   assert.equal(a.serializeExistingRestrictionForSdk(roOntario,{allowReadOnlyTemplate:true}).editable,false);
   assert.equal(a.serializeExistingRestrictionForSdk({...roOntario,editable:true}).editable,true);
   // Unwritable legacy vehicle type STILL fails closed even when editable:false
   assert.throws(()=>a.buildPresetFromSingleRestriction({...roSeg,restrictions:[{...roOntario,vehicleRules:{FREE:[{vehicleTypes:['TRUCK'],minPassengers:0,subscriptions:[],licensePlateRule:null}]}}]},1),
    /preservation_field_shape/,'Legacy TRUCK must still fail closed on read-only preset save');
   // Empty target with edit permissions -> ALLOWED; read-only target -> BLOCKED
   const emptyTarget={...onSeg,id:40163,restrictions:[]};
   assert.equal(a.buildPresetApplyPlan(pSingle,[{segment:emptyTarget,access:{hasPermissions:true,isDrivable:true}}]).status,'CANDIDATE_COMPLETE');
   const roTargetPlan=a.buildPresetApplyPlan(pSingle,[{segment:emptyTarget,access:{hasPermissions:false,isDrivable:true}}]);
   assert.equal(roTargetPlan.status,'BLOCKED');
   assert.ok(roTargetPlan.blockers.includes('conversion_no_permission'));

   // Conservative conflict checks for repeatYearly:true and dayAlternation!=null
   const otherYearExisting={
    defaultType:'BLOCKED',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,description:'Estate 2027',
    timeFrames:[{startDate:'2027-07-01',endDate:'2027-07-31',fromTime:'08:00',toTime:'10:00',
     weekdays:['MONDAY'],repeatYearly:false,dayAlternation:null,timeZone:'America/Toronto'}],
    vehicleRules:{}
   };
   const otherYearSeg={...onSeg,id:40164,restrictions:[otherYearExisting]};
   const conflictYearly=a.presetRowsConflictWithExisting(otherYearSeg,pSingle.restrictions);
   assert.equal(conflictYearly.blocked,true,'repeatYearly preset must conservatively block same dir/lane in another year');
   assert.equal(conflictYearly.reason,'preset_conflict_blocked');
   const yearlyPlanBlocked=a.buildPresetApplyPlan(pSingle,[{segment:otherYearSeg,access:{hasPermissions:true,isDrivable:true}}]);
   assert.equal(yearlyPlanBlocked.status,'BLOCKED');
   assert.ok(yearlyPlanBlocked.blockers.includes('preset_conflict_blocked'));
   // Opposite direction (REV vs FWD) -> ALLOWED
   const revOtherYearSeg={...onSeg,id:40165,isAtoB:true,isBtoA:true,isTwoWay:true,restrictions:[{...otherYearExisting,direction:'REV'}]};
   assert.equal(a.presetRowsConflictWithExisting(revOtherYearSeg,pSingle.restrictions).blocked,false);
   assert.equal(a.buildPresetApplyPlan(pSingle,[{segment:revOtherYearSeg,access:{hasPermissions:true,isDrivable:true}}]).status,'CANDIDATE_COMPLETE');
   // Existing repeatYearly:true against non-yearly preset in another year -> BLOCKED
   const nonYearlyPreset={...pSingle,restrictions:[{...pSingle.restrictions[0],timeFrames:[{...pSingle.restrictions[0].timeFrames[0],startDate:'2028-07-01',endDate:'2028-07-31',repeatYearly:false}]}]};
   const yearlyExistingSeg={...onSeg,id:40166,restrictions:[{...otherYearExisting,startDate:undefined,timeFrames:[{...otherYearExisting.timeFrames[0],startDate:'2025-07-01',endDate:'2025-07-31',repeatYearly:true}]}]};
   assert.equal(a.presetRowsConflictWithExisting(yearlyExistingSeg,nonYearlyPreset.restrictions).blocked,true);
   // Proposed dayAlternation:'EVEN_DAYS' against non-overlapping date span on same dir/lane -> BLOCKED
   const evenPreset={...pSingle,restrictions:[{...pSingle.restrictions[0],timeFrames:[{...pSingle.restrictions[0].timeFrames[0],startDate:'2026-01-01',endDate:'2026-01-31',repeatYearly:false,dayAlternation:'EVEN_DAYS'}]}]};
   assert.equal(a.presetRowsConflictWithExisting(otherYearSeg,evenPreset.restrictions).blocked,true);
   assert.equal(a.presetRowsConflictWithExisting(otherYearSeg,evenPreset.restrictions).reason,'preset_conflict_blocked');

   // Fake-DOM: fully read-only segment (hasPermissions:false, editable:false) exposes Save preset buttons, keeps Apply disabled
   const vmRo=await mount4016Vm(roSeg,{id:40,name:'Canada',abbr:'CA'},caPermits,{fwdToll:false,revToll:false},false);
   assert.ok(vmRo.rootEl.querySelectorAll('p').some(p=>p.textContent===a.labels.edit_locked_note[0]),'Read-only row must still show locked note');
   const roSingleBtn=vmRo.rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedSaveSinglePreset==='1');
   const roSegSaveBtn=vmRo.rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetSaveBtn==='true');
   assert.ok(roSingleBtn&&roSingleBtn.disabled===false,'Read-only row must expose enabled Save as preset button');
   assert.ok(roSegSaveBtn&&roSegSaveBtn.disabled===false,'Read-only segment must expose enabled Save from segment button');
   roSingleBtn.click();
   const roNameInp=vmRo.rootEl.querySelectorAll('input').find(i=>i.dataset?.guidedSinglePresetName==='1');
   roNameInp.value='RO_Ontario_HOV';
   vmRo.rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedSinglePresetConfirm==='1').click();
   const roSaved=a.readLocalPreset(vmRo.storage,'RO_Ontario_HOV');
   assert.ok(roSaved&&roSaved.restrictions.length===1&&roSaved.restrictions[0].timeFrames[0].repeatYearly===true,
    'Saving from read-only segment DOM must persist full Ontario HOV repeatYearly preset');
   const roApplyBtn=vmRo.rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedPresetApplyBtn==='true');
   assert.ok(roApplyBtn&&roApplyBtn.disabled===true,'Apply preset button must stay disabled on read-only segment');
   assert.equal(vmRo.warns.length,0);
  })();

  // 4.0.16-alpha.3: Legacy WME single-digit hour times ("6:00"/"9:00") — Hwy 404 S HOV 4-restriction preset & audit regression
  await(async()=>{
   assert.equal(a.normalizeScheduleTime('6:00'),'06:00');
   assert.equal(a.normalizeScheduleTime('06:00'),'06:00');
   assert.equal(a.normalizeScheduleTime('9:00'),'09:00');
   assert.equal(a.normalizeScheduleTime('0:30'),'00:30');
   assert.equal(a.normalizeScheduleTime('14:00'),'14:00');
   assert.equal(a.normalizeScheduleTime('23:59'),'23:59');
   for(const bad of ['24:00','6:60','06:00:00',' 6:00','6:0','',null,undefined,['6:00'],600]){
    assert.equal(a.normalizeScheduleTime(bad),null,'Invalid time must return null: '+String(bad));
   }
   const mf404=['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'];
   const ss404=['SATURDAY','SUNDAY'];
   const all404=[...mf404,...ss404];
   const mk404=(fromTime,toTime,weekdays,startDate='2027-01-01',endDate='2027-12-31')=>({
    defaultType:'BLOCKED',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:'HOV',editable:true,description:'',
    timeFrames:[{startDate,endDate,fromTime,toTime,weekdays,timeZone:'America/Toronto',repeatYearly:false,dayAlternation:null}],
    vehicleRules:{FREE:[
     {vehicleTypes:[],minPassengers:2,subscriptions:[],licensePlateRule:null},
     {vehicleTypes:[],minPassengers:0,subscriptions:['ontario-greenplate-canada'],licensePlateRule:null},
     {vehicleTypes:['MOTORCYCLE'],minPassengers:0,subscriptions:[],licensePlateRule:null},
     {vehicleTypes:['TAXI'],minPassengers:0,subscriptions:[],licensePlateRule:null},
     {vehicleTypes:['PUBLIC_TRANSPORTATION'],minPassengers:0,subscriptions:[],licensePlateRule:null}
    ]}
   });
   const hwy404Seg={...onSeg,id:40401,restrictions:[
    mk404('6:00','10:00',mf404),
    mk404('14:00','20:00',mf404),
    mk404('9:00','21:00',ss404),
    mk404(null,null,all404,'2026-12-28','2026-12-31')
   ]};
   const listed404=a.listExistingRestrictions(hwy404Seg);
   assert.deepEqual(
    listed404.entries.map(e=>({i:e.index,from:e.frames[0].fromTime,to:e.frames[0].toTime,rev:e.frames[0].reviewRequired})),
    [
     {i:1,from:'06:00',to:'10:00',rev:false},
     {i:2,from:'14:00',to:'20:00',rev:false},
     {i:3,from:'09:00',to:'21:00',rev:false},
     {i:4,from:null,to:null,rev:false}
    ]
   );
   // Truly invalid times must still trigger reviewRequired
   assert.equal(a.listExistingRestrictions({...hwy404Seg,restrictions:[mk404('24:00','10:00',mf404)]}).entries[0].frames[0].reviewRequired,true);
   assert.equal(a.listExistingRestrictions({...hwy404Seg,restrictions:[mk404('6:60','10:00',mf404)]}).entries[0].frames[0].reviewRequired,true);
   assert.equal(a.listExistingRestrictions({...hwy404Seg,restrictions:[mk404('22:00','06:00',mf404)]}).entries[0].frames[0].reviewRequired,true);

   // Single-restriction AND full 4-restriction preset save MUST succeed and normalize to canonical HH:MM
   for(let i=1;i<=4;i++){
    const sp=a.buildPresetFromSingleRestriction(hwy404Seg,i,null);
    assert.equal(sp.restrictions.length,1);
    assert.equal(a.normalizeStoredPreset(sp).restrictions.length,1);
   }
   const full404=a.buildPresetFromSegment(hwy404Seg,null);
   assert.equal(full404.restrictions.length,4);
   assert.equal(full404.restrictions[0].timeFrames[0].fromTime,'06:00');
   assert.equal(full404.restrictions[2].timeFrames[0].fromTime,'09:00');
   const norm404=a.normalizeStoredPreset(full404);
   assert.equal(norm404.restrictions[0].timeFrames[0].fromTime,'06:00');
   // Direct normalizeStoredPreset on raw H:MM preset also normalizes cleanly
   const rawPreset404={...full404,restrictions:[mk404('6:00','10:00',mf404)]};
   assert.equal(a.normalizeStoredPreset(rawPreset404).restrictions[0].timeFrames[0].fromTime,'06:00');
   assert.throws(()=>a.normalizeStoredPreset({...full404,restrictions:[mk404('24:00','10:00',mf404)]}),/preset_corrupt_error/);

   // Guided Edit preload receives canonical HH:MM for <input type="time">
   const pre1=a.preloadExistingRestrictionToWizard(hwy404Seg.restrictions[0],hwy404Seg,caPermits);
   assert.equal(pre1.editableInWizard,true);
   assert.deepEqual(JSON.parse(JSON.stringify(pre1.preloaded.redSchedule.slots)),[{fromTime:'06:00',toTime:'10:00'}]);
   const pre3=a.preloadExistingRestrictionToWizard(hwy404Seg.restrictions[2],hwy404Seg,caPermits);
   assert.equal(pre3.editableInWizard,true);
   assert.deepEqual(JSON.parse(JSON.stringify(pre3.preloaded.redSchedule.slots)),[{fromTime:'09:00',toTime:'21:00'}]);

   // Applying the saved 4-restriction preset to an empty editable segment succeeds
   const target404={...onSeg,id:40402,restrictions:[]};
   const apply404=a.buildPresetApplyPlan(full404,[{segment:target404,access:{hasPermissions:true,isDrivable:true}}]);
   assert.equal(apply404.status,'CANDIDATE_COMPLETE');

   // Post-write verification matches canonical '06:00'/'09:00' against echoed '6:00'/'9:00' (no false rollback)
   assert.equal(a.verifyAppliedSegmentRestrictions(full404.restrictions,hwy404Seg).ok,true);

   // Internal calendar comparison matches SDK '6:00' against internal '06:00'
   const oneSdk=hwy404Seg.restrictions[0];
   const oneInternal={
    ...oneSdk,laneScope:undefined,disposition:1,laneType:1,
    timeFrames:[{...oneSdk.timeFrames[0],fromTime:'06:00',weekdays:31,daysOfMonth:null}],
    driveProfiles:{FREE:oneSdk.vehicleRules.FREE.map(x=>({...x,engineCapacities:[]}))}
   };
   const calPage={W:{model:{segments:{getObjectById:()=>({attributes:{restrictions:[{toJSON:()=>oneInternal}]}})}}}};
   const calCmp=a.inspectInternalCalendarPreservation(calPage,{...hwy404Seg,restrictions:[oneSdk]});
   assert.equal(calCmp[0].status,'MATCH');
  })();

  // 4.0.17-alpha.1: Quick Copy/Paste, directional re-targeting, WME-style privacy-safe inspector, shortcuts & directional Quick Delete
  await(async()=>{
   const accessOk={hasPermissions:true,isRoadTypeDrivable:true};
   const accessDenied={hasPermissions:false,isRoadTypeDrivable:true};
   const allDays=[...a.WEEKDAYS];
   const mf=['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'];
   const ss=['SATURDAY','SUNDAY'];
   const mkRule=(overrides={})=>({
    defaultType:'BLOCKED',description:'Regola test',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,
    editable:true,isExpired:false,
    timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'18:00',weekdays:mf,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}],
    vehicleRules:{},
    ...overrides
   });
   const mkMotoRaw=(dir='REV',threshold=125)=>({
    defaultType:'FREE',description:'Moto limit',direction:dir,laneScope:'WHOLE_SEGMENT',laneType:null,
    timeFrames:[{startDate:null,endDate:null,fromTime:'07:00',toTime:'20:00',weekdays:allDays,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}],
    driveProfiles:{BLOCKED:[{vehicleTypes:['MOTORCYCLE'],minPassengers:0,subscriptions:[],licensePlateRule:null,
     engineCapacities:[{vehicleType:'MOTORCYCLE',engineType:'GAS',operator:'LESS_THAN_OR_EQUAL',capacityThreshold:threshold}]}]}
   });
   const mkMotoSdk=(dir='REV',editable=true)=>({
    defaultType:'FREE',description:'Moto limit',direction:dir,laneScope:'WHOLE_SEGMENT',laneType:null,
    editable,isExpired:false,
    timeFrames:[{startDate:null,endDate:null,fromTime:'07:00',toTime:'20:00',weekdays:allDays,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}],
    vehicleRules:{BLOCKED:[{vehicleTypes:['MOTORCYCLE'],minPassengers:0,subscriptions:[],licensePlateRule:null}]}
   });
   const mkPlainRaw=(dir='FWD',desc='Regola test')=>({
    defaultType:'BLOCKED',description:desc,direction:dir,laneScope:'WHOLE_SEGMENT',laneType:null,
    timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'18:00',weekdays:mf,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}],
    driveProfiles:{}
   });
   const mkMotoPage=rows=>({
    W:{
     model:{
      segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false,restrictions:rows.map(r=>({
       getDriveProfileList(group){
        const list=Array.isArray(r.driveProfiles?.[group])?r.driveProfiles[group]:[];
        return {getDriveProfiles:()=>list.map(p=>({getEngineCapacities:()=>(p.engineCapacities||[]).map(c=>({attributes:{...c}}))}))};
       },
       toJSON:()=>JSON.parse(JSON.stringify(r)),
       with:patch=>({...r,...patch})
      }))}})},
      actionManager:{getActions:()=>[],add(){}}
     }
    }
   });
   const twoWayEmpty={id:501,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]};
   const oneWayFwd={id:502,isAtoB:true,isBtoA:false,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};
   const oneWayRev={id:503,isAtoB:false,isBtoA:true,isTwoWay:false,isDrivable:true,roadType:3,restrictions:[]};

   // 1. Clipboard capture: normal, read-only (editable:false), H:MM normalization, motorcycle engines, empty & legacy TRUCK rejection
   const normalSrc={...twoWayEmpty,id:510,restrictions:[mkRule({timeFrames:[{startDate:null,endDate:null,fromTime:'6:00',toTime:'9:00',weekdays:mf,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]})]};
   const clipNormal=a.buildClipboardFromSegment(normalSrc,null,{streetCity:'Via Roma, Milano'});
   assert.equal(clipNormal.sourceSegmentId,510);
   assert.equal(clipNormal.sourceStreetCity,'Via Roma, Milano');
   assert.equal(clipNormal.sourceIndex,null);
   assert.equal(clipNormal.preset.restrictions[0].timeFrames[0].fromTime,'06:00','Clipboard copy must normalize H:MM to HH:MM');
   assert.equal(clipNormal.preset.restrictions[0].timeFrames[0].toTime,'09:00');

   const roSrc={...twoWayEmpty,id:511,restrictions:[mkRule({editable:false,direction:'REV'})]};
   const clipRo=a.buildClipboardFromSegment(roSrc,null);
   assert.equal(clipRo.preset.restrictions.length,1,'Read-only editable:false segment must remain copyable');
   const clipRoSingle=a.buildClipboardFromSingleRestriction(roSrc,1,null);
   assert.equal(clipRoSingle.sourceIndex,1);
   assert.equal(clipRoSingle.preset.restrictions[0].direction,'REV');

   const motoSrc={...twoWayEmpty,id:512,restrictions:[mkMotoSdk('REV',true)]};
   const clipMoto=a.buildClipboardFromSegment(motoSrc,mkMotoPage([mkMotoRaw('REV',125)]));
   assert.equal(clipMoto.preset.motorcycleDataCaptured,true);
   assert.equal(clipMoto.preset.motorcycleConditions[0].length,1);
   assert.equal(clipMoto.preset.motorcycleConditions[0][0].capacityThreshold,125);

   assert.throws(()=>a.buildClipboardFromSegment({...twoWayEmpty,restrictions:[]},null),/preset_empty_segment/);
   assert.throws(()=>a.buildClipboardFromSegment({...twoWayEmpty,restrictions:[
    mkRule({vehicleRules:{FREE:[{vehicleTypes:['TRUCK'],minPassengers:0,subscriptions:[],licensePlateRule:null}]}})
   ]},null),/preservation_field_shape/);

   // 2. Retargeting: FWD->REV, REV->FWD, BOTH->FWD, exact-clone dedup, non-overlapping mixed merge, overlapping mixed block
   const rtFwdToRev=a.retargetClipboardItems(clipNormal.preset,'REV');
   assert.equal(rtFwdToRev.items[0].row.direction,'REV');
   assert.equal(rtFwdToRev.selfOverlap,false);
   const rtRevToFwd=a.retargetClipboardItems(clipMoto.preset,'FWD');
   assert.equal(rtRevToFwd.items[0].row.direction,'FWD');
   assert.equal(rtRevToFwd.items[0].motorSpec.rawJson.direction,'FWD','Retarget must update rawJson.direction for moto rules');
   const bothClip=a.buildClipboardFromSegment({...twoWayEmpty,id:513,restrictions:[mkRule({direction:'BOTH'})]},null);
   assert.equal(a.retargetClipboardItems(bothClip.preset,'FWD').items[0].row.direction,'FWD');

   const symSrc={...twoWayEmpty,id:514,restrictions:[mkRule({direction:'FWD'}),mkRule({direction:'REV'})]};
   const symClip=a.buildClipboardFromSegment(symSrc,null);
   const rtSym=a.retargetClipboardItems(symClip.preset,'FWD');
   assert.equal(rtSym.deduplicatedCount,1,'Symmetric FWD+REV exact clones must deduplicate');
   assert.equal(rtSym.items.length,1);
   assert.equal(rtSym.selfOverlap,false);

   const mixOkSrc={...twoWayEmpty,id:515,restrictions:[
    mkRule({direction:'FWD',timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'10:00',weekdays:mf,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]}),
    mkRule({direction:'REV',timeFrames:[{startDate:null,endDate:null,fromTime:'14:00',toTime:'16:00',weekdays:mf,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]})
   ]};
   const rtMixOk=a.retargetClipboardItems(a.buildClipboardFromSegment(mixOkSrc,null).preset,'FWD');
   assert.equal(rtMixOk.mixedSourceDirections,true);
   assert.equal(rtMixOk.items.length,2);
   assert.equal(rtMixOk.selfOverlap,false);

   const mixBadSrc={...twoWayEmpty,id:516,restrictions:[
    mkRule({direction:'FWD',timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'12:00',weekdays:mf,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]}),
    mkRule({direction:'REV',timeFrames:[{startDate:null,endDate:null,fromTime:'10:00',toTime:'14:00',weekdays:mf,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]})
   ]};
   const mixBadClip=a.buildClipboardFromSegment(mixBadSrc,null);
   const rtMixBad=a.retargetClipboardItems(mixBadClip.preset,'FWD');
   assert.equal(rtMixBad.selfOverlap,true);
   const mixBadPlan=a.buildClipboardPastePlan(mixBadClip,[{segment:twoWayEmpty,access:accessOk}],'REPLACE_FWD');
   assert.equal(mixBadPlan.status,'BLOCKED');
   assert.ok(mixBadPlan.blockers.includes('cp_retarget_self_overlap'));

   // 3. buildClipboardPastePlan across all 4 modes + safety blockers + controlled write execution
   const targetWithFwdAndRevMoto={
    ...twoWayEmpty,id:520,
    restrictions:[
     mkRule({direction:'FWD',description:'Old FWD'}),
     mkMotoSdk('REV',true)
    ]
   };
   const motoChecks=a.captureInternalMotorPreservation(mkMotoPage([mkPlainRaw('FWD','Old FWD'),mkMotoRaw('REV',250)]),targetWithFwdAndRevMoto);
   const repFwdPlan=a.buildClipboardPastePlan(clipNormal,[{segment:targetWithFwdAndRevMoto,access:accessOk,engineChecks:motoChecks}],'REPLACE_FWD');
   assert.equal(repFwdPlan.status,'CANDIDATE_COMPLETE');
   assert.equal(repFwdPlan.totalReplaced,1);
   assert.equal(repFwdPlan.totalRetained,1);
   assert.equal(repFwdPlan.totalAdded,1);
   assert.equal(repFwdPlan.usesInternalMotorPreservation,true);
   assert.equal(repFwdPlan.segmentPlans[0].plan.candidateRestrictions[0].direction,'REV');
   assert.equal(repFwdPlan.segmentPlans[0].plan.candidateRestrictions[1].direction,'FWD');
   assert.equal(repFwdPlan.segmentPlans[0].plan.internalMotorSpecs[0].rawJson.driveProfiles.BLOCKED[0].engineCapacities[0].capacityThreshold,250,
    'REPLACE_FWD must preserve REV motorcycle engineCapacities');

   // BOTH retained during REPLACE_FWD blocks on conflict
   const targetWithBoth={...twoWayEmpty,id:521,restrictions:[mkRule({direction:'BOTH'})]};
   const bothConflict=a.buildClipboardPastePlan(clipNormal,[{segment:targetWithBoth,access:accessOk}],'REPLACE_FWD');
   assert.equal(bothConflict.status,'BLOCKED');
   assert.ok(bothConflict.blockers.includes('preset_conflict_blocked'));

   // editable:false target row fails closed on REPLACE_FWD and REPLACE_EXACT
   const targetLocked={...twoWayEmpty,id:522,restrictions:[mkRule({direction:'FWD',editable:false})]};
   const lockedFwdPlan=a.buildClipboardPastePlan(clipNormal,[{segment:targetLocked,access:accessOk}],'REPLACE_FWD');
   assert.equal(lockedFwdPlan.status,'BLOCKED');
   assert.ok(lockedFwdPlan.blockers.includes('preservation_field_permission'));
   const lockedExactPlan=a.buildClipboardPastePlan(clipNormal,[{segment:targetLocked,access:accessOk}],'REPLACE_EXACT');
   assert.equal(lockedExactPlan.status,'BLOCKED');
   assert.ok(lockedExactPlan.blockers.includes('preservation_field_permission'));

   // One-way direction checks
   assert.ok(a.buildClipboardPastePlan(clipNormal,[{segment:oneWayRev,access:accessOk}],'REPLACE_FWD').blockers.includes('preset_direction_unavailable'));
   assert.ok(a.buildClipboardPastePlan(clipNormal,[{segment:oneWayFwd,access:accessOk}],'REPLACE_REV').blockers.includes('preset_direction_unavailable'));

   // REPLACE_REV keeps FWD
   const targetKeepFwd={...twoWayEmpty,id:523,restrictions:[mkRule({direction:'FWD',description:'Keep FWD'}),mkRule({direction:'REV',description:'Old REV'})]};
   const repRevPlan=a.buildClipboardPastePlan(clipNormal,[{segment:targetKeepFwd,access:accessOk}],'REPLACE_REV');
   assert.equal(repRevPlan.status,'CANDIDATE_COMPLETE');
   assert.equal(repRevPlan.segmentPlans[0].plan.candidateRestrictions[0].description,'Keep FWD');
   assert.equal(repRevPlan.segmentPlans[0].plan.candidateRestrictions[1].direction,'REV');

   // REPLACE_EXACT keeps original clipboard direction
   const repExactPlan=a.buildClipboardPastePlan(clipRoSingle,[{segment:targetKeepFwd,access:accessOk}],'REPLACE_EXACT');
   assert.equal(repExactPlan.status,'CANDIDATE_COMPLETE');
   assert.equal(repExactPlan.totalReplaced,2);
   assert.equal(repExactPlan.segmentPlans[0].plan.candidateRestrictions.length,1);
   assert.equal(repExactPlan.segmentPlans[0].plan.candidateRestrictions[0].direction,'REV');

   // APPEND blocks on overlap, succeeds on separate weekend schedule
   const appendConflict=a.buildClipboardPastePlan(clipNormal,[{segment:targetKeepFwd,access:accessOk}],'APPEND');
   assert.equal(appendConflict.status,'BLOCKED');
   assert.ok(appendConflict.blockers.includes('preset_conflict_blocked'));
   const weekendClip=a.buildClipboardFromSegment({...twoWayEmpty,id:524,restrictions:[
    mkRule({direction:'FWD',timeFrames:[{startDate:null,endDate:null,fromTime:'08:00',toTime:'18:00',weekdays:ss,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]})
   ]},null);
   const appendOk=a.buildClipboardPastePlan(weekendClip,[{segment:targetKeepFwd,access:accessOk}],'APPEND');
   assert.equal(appendOk.status,'CANDIDATE_COMPLETE');
   assert.equal(appendOk.totalRetained,2);
   assert.equal(appendOk.totalAdded,1);

   // TOLL exemption paste blocked on global toll road
   const tollClip=a.buildClipboardFromSegment({...twoWayEmpty,id:525,restrictions:[
    mkRule({defaultType:'TOLL',vehicleRules:{FREE:[{vehicleTypes:['EV'],minPassengers:0,subscriptions:[],licensePlateRule:null}]}})
   ]},null);
   const tollBlocked=a.buildClipboardPastePlan(tollClip,[{segment:twoWayEmpty,access:accessOk,isTollSegment:true,roadTollFlags:{fwdToll:true,revToll:true}}],'REPLACE_FWD');
   assert.equal(tollBlocked.status,'BLOCKED');
   assert.ok(tollBlocked.blockers.includes('toll_road_all_vehicles_blocked'));

   // Missing permissions & SAFE20 per-segment overflow
   const noPermPlan=a.buildClipboardPastePlan(clipNormal,[{segment:twoWayEmpty,access:accessDenied}],'REPLACE_FWD');
   assert.equal(noPermPlan.status,'BLOCKED');
   assert.ok(noPermPlan.blockers.includes('conversion_no_permission'));
   const full20Seg={...twoWayEmpty,id:526,restrictions:Array.from({length:20},(_,i)=>mkRule({
    direction:'REV',laneScope:'WHOLE_SEGMENT',
    timeFrames:[{startDate:`2027-01-${String(i+1).padStart(2,'0')}`,endDate:`2027-01-${String(i+1).padStart(2,'0')}`,fromTime:'08:00',toTime:'09:00',weekdays:allDays,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}]
   }))};
   const over20Plan=a.buildClipboardPastePlan(clipNormal,[{segment:full20Seg,access:accessOk}],'REPLACE_FWD');
   assert.equal(over20Plan.status,'BLOCKED');
   assert.ok(over20Plan.blockers.includes('conversion_overbudget'));

   // End-to-end executeControlledSegmentWrite & executeControlledBatchWrite (zero Editing.save!)
   let saveCalls=0;
   const singleStore=new Map([[530,{...twoWayEmpty,id:530,restrictions:[mkRule({direction:'FWD',description:'Old'})]}]]);
   const execSdk={
    Editing:{save:()=>{saveCalls++;},undo:async()=>{}},
    DataModel:{Segments:{
     getById:async({segmentId})=>singleStore.get(segmentId),
     isTollSegment:async()=>false,
     updateSegment:async({segmentId,restrictions})=>{
      const cur=singleStore.get(segmentId);
      singleStore.set(segmentId,{...cur,restrictions:restrictions.map(r=>({...r,editable:true}))});
     }
    }}
   };
   const sPlan=a.buildClipboardPastePlan(clipNormal,[{segment:singleStore.get(530),access:accessOk,isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}],'REPLACE_FWD');
   assert.equal(sPlan.status,'CANDIDATE_COMPLETE');
   const sOut=await a.executeControlledSegmentWrite(execSdk,null,530,sPlan.segmentPlans[0].plan.candidateRestrictions,a.restrictionSnapshot(singleStore.get(530),true),{plan:sPlan.segmentPlans[0].plan,access:accessOk,isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}});
   assert.equal(sOut.status,'APPLIED_PENDING');
   assert.equal(sOut.verified,true);
   assert.equal(singleStore.get(530).restrictions[0].timeFrames[0].fromTime,'06:00');
   assert.equal(saveCalls,0);

   singleStore.set(531,{...twoWayEmpty,id:531,restrictions:[]});
   singleStore.set(532,{...twoWayEmpty,id:532,restrictions:[mkRule({direction:'REV',description:'Keep REV'})]});
   const bEntries=[
    {segment:singleStore.get(531),access:accessOk,isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}},
    {segment:singleStore.get(532),access:accessOk,isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false}}
   ];
   const bPlan=a.buildClipboardPastePlan(clipNormal,bEntries,'REPLACE_FWD');
   assert.equal(bPlan.status,'CANDIDATE_COMPLETE');
   const bOut=await a.executeControlledBatchWrite(execSdk,null,bEntries.map((e,idx)=>({
    segmentId:e.segment.id,expectedRestrictions:bPlan.segmentPlans[idx].plan.candidateRestrictions,
    baselineSnapshot:a.restrictionSnapshot(e.segment,true),plan:bPlan.segmentPlans[idx].plan,
    access:e.access,isTollSegment:false,roadTollFlags:e.roadTollFlags,internalMotorSpecs:bPlan.segmentPlans[idx].plan.internalMotorSpecs
   })),{batchPlan:bPlan});
   assert.equal(bOut.status,'APPLIED_PENDING');
   assert.equal(bOut.appliedCount,2);
   assert.equal(singleStore.get(532).restrictions.length,2);
   assert.equal(singleStore.get(532).restrictions[0].description,'Keep REV');
   assert.equal(saveCalls,0);

   // 4. buildMultiSegmentDeletePlan with directionFilter (ALL/FWD/REV, empty scope, locked row, invalid filter)
   const delMixSeg={...twoWayEmpty,id:540,restrictions:[mkRule({direction:'FWD'}),mkMotoSdk('REV',true)]};
   const delChecks=a.captureInternalMotorPreservation(mkMotoPage([mkPlainRaw('FWD','Regola test'),mkMotoRaw('REV',300)]),delMixSeg);
   const delFwd=a.buildMultiSegmentDeletePlan([{segment:delMixSeg,access:accessOk,engineChecks:delChecks}],{directionFilter:'FWD'});
   assert.equal(delFwd.status,'CANDIDATE_COMPLETE');
   assert.equal(delFwd.directionFilter,'FWD');
   assert.equal(delFwd.totalRemoved,1);
   assert.equal(delFwd.totalKept,1);
   assert.equal(delFwd.segmentPlans[0].plan.candidateRestrictions[0].direction,'REV');
   assert.equal(delFwd.segmentPlans[0].plan.internalMotorSpecs[0].rawJson.driveProfiles.BLOCKED[0].engineCapacities[0].capacityThreshold,300);
   const delRev=a.buildMultiSegmentDeletePlan([{segment:{...twoWayEmpty,id:541,restrictions:[mkRule({direction:'FWD'}),mkRule({direction:'REV'})]},access:accessOk}],{directionFilter:'REV'});
   assert.equal(delRev.totalRemoved,1);
   assert.equal(delRev.segmentPlans[0].plan.candidateRestrictions[0].direction,'FWD');
   const delAll=a.buildMultiSegmentDeletePlan([{segment:{...twoWayEmpty,id:542,restrictions:[mkRule({direction:'FWD'}),mkRule({direction:'REV'})]},access:accessOk}],{directionFilter:'ALL'});
   assert.equal(delAll.totalRemoved,2);
   assert.equal(delAll.totalKept,0);
   const delEmptyScope=a.buildMultiSegmentDeletePlan([{segment:{...twoWayEmpty,id:543,restrictions:[mkRule({direction:'REV'})]},access:accessOk}],{directionFilter:'FWD'});
   assert.equal(delEmptyScope.status,'BLOCKED');
   assert.ok(delEmptyScope.blockers.includes('quick_delete_none_in_scope'));
   const delLocked=a.buildMultiSegmentDeletePlan([{segment:{...twoWayEmpty,id:544,restrictions:[mkRule({direction:'FWD'}),mkRule({direction:'REV',editable:false})]},access:accessOk}],{directionFilter:'FWD'});
   assert.equal(delLocked.status,'BLOCKED');
   assert.ok(delLocked.blockers.includes('preservation_field_permission'));
   const delBadFilter=a.buildMultiSegmentDeletePlan([{segment:delMixSeg,access:accessOk}],{directionFilter:'SIDEWAYS'});
   assert.equal(delBadFilter.status,'BLOCKED');
   assert.ok(delBadFilter.blockers.includes('preservation_unknown'));

   // 5. buildClipboardInspectorGroups: 3 badge kinds, multiple frames, 7 languages, strict privacy check
   const privSeg={...twoWayEmpty,id:550,restrictions:[
    mkRule({direction:'FWD',defaultType:'BLOCKED',vehicleRules:{},timeFrames:[
     {startDate:'2027-01-01',endDate:'2027-06-30',fromTime:'08:00',toTime:'10:00',weekdays:mf,timeZone:'Europe/Rome',repeatYearly:true,dayAlternation:null},
     {startDate:'2027-07-01',endDate:'2027-12-31',fromTime:'17:00',toTime:'19:00',weekdays:ss,timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}
    ]}),
    mkRule({direction:'REV',defaultType:'BLOCKED',description:'Ingresso ZTL',vehicleRules:{
     FREE:[{vehicleTypes:['PRIVATE'],minPassengers:2,subscriptions:['secret-pass-id-999'],licensePlateRule:'ENDS_WITH_EVEN'}]
    }}),
    mkRule({direction:'BOTH',defaultType:'TOLL',laneType:'HOT',vehicleRules:{
     FREE:[{vehicleTypes:['EV'],minPassengers:0,subscriptions:[],licensePlateRule:null}]
    }})
   ]};
   const privClip=a.buildClipboardFromSegment(privSeg,null);
   for(const lc of a.LANGS){
    const idx=a.LANGS.indexOf(lc);
    const groups=a.buildClipboardInspectorGroups(privClip.preset,k=>a.labels[k]?.[idx]||k,lc);
    assert.deepEqual(groups.map(g=>g.direction),['FWD','REV','BOTH']);
    assert.equal(groups[0].rows[0].badgeKind,'BLOCKED');
    assert.equal(groups[1].rows[0].badgeKind,'ALLOWED');
    assert.equal(groups[2].rows[0].badgeKind,'TOLL');
    const serialized=JSON.stringify(groups);
    assert.ok(!serialized.includes('secret-pass-id-999'),'Inspector must NEVER expose pass/subscription IDs');
    assert.ok(!serialized.includes('ENDS_WITH_EVEN'),'Inspector must NEVER expose raw license plate codes');
    assert.ok(!serialized.includes('engineCapacities')&&!serialized.includes('capacityThreshold')&&!serialized.includes('"GAS"'),'Inspector must NEVER expose raw engine JSON');
    assert.ok(groups[1].rows[0].details[0].includes('2+'));
    assert.ok(groups[1].rows[0].details[0].includes('1'));
   }
   // Also verify moto count privacy in inspector
   const motoGroups=a.buildClipboardInspectorGroups(clipMoto.preset,null,'it');
   assert.equal(motoGroups[0].rows[0].motorCount,1);
   const motoText=JSON.stringify(motoGroups);
   assert.ok(!motoText.includes('125')&&!motoText.includes('GAS')&&!motoText.includes('engineCapacities'));

   // 6. Fake-DOM integration tests: inline bar, read-only copy -> target paste mode switch -> Apply, single copy -> Save as preset, single quick delete -> FWD scope -> Apply, keyboard shortcuts
   const matchesSel=(el,sel)=>{
    const s=sel.trim();
    if(!s)return false;
    if(s.startsWith('#'))return el.id===s.slice(1);
    const attrM=/^\[([a-zA-Z0-9-]+)(?:="([^"]*)")?\]$/.exec(s);
    if(attrM){
     const v=attrM[1].startsWith('data-')?el.dataset?.[attrM[1].slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:el.getAttribute?.(attrM[1]);
     return attrM[2]===undefined?(v!==null&&v!==undefined):(String(v)===attrM[2]);
    }
    if(s==='dialog[open]')return el.tagName==='DIALOG'&&Boolean(el.open);
    return el.tagName===s.toUpperCase();
   };
   const mkDomEl=(tag)=>{
    const el={
     tagName:tag.toUpperCase(),id:'',className:'',type:'',name:'',value:'',checked:false,disabled:false,open:false,hidden:false,
     _text:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
     get textContent(){return this.children.length?this._text+this.children.map(c=>c.textContent).join(''):this._text;},
     set textContent(v){this._text=String(v??'');this.children=[];},
     get innerText(){return this.textContent;},
     get previousElementSibling(){if(!this.parentElement)return null;const i=this.parentElement.children.indexOf(this);return i>0?this.parentElement.children[i-1]:null;},
     get isConnected(){let p=this;while(p){if(p===fDoc.body||p===fDoc.head)return true;p=p.parentElement;}return false;},
     append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){if(n.parentElement)n.parentElement.children=n.parentElement.children.filter(c=>c!==n);n.parentElement=this;this.children.push(n);}}},
     replaceChildren(...nodes){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...nodes);},
     insertAdjacentElement(pos,n){if(pos!=='afterend'||!this.parentElement)return;if(n.parentElement)n.parentElement.children=n.parentElement.children.filter(c=>c!==n);const i=this.parentElement.children.indexOf(this);n.parentElement=this.parentElement;this.parentElement.children.splice(i+1,0,n);},
     remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
     contains(other){let c=other;while(c){if(c===this)return true;c=c.parentElement;}return false;},
     setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v);},
     getAttribute(k){return Object.hasOwn(this.attrs,k)?this.attrs[k]:null;},
     removeAttribute(k){delete this.attrs[k];},
     closest(sel){let c=this;while(c){if(sel.split(',').some(p=>matchesSel(c,p)))return c;c=c.parentElement;}return null;},
     getClientRects(){return this.tagName==='WZ-BUTTON'?[{width:100,height:30}]:[];},
     addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
     dispatch(e,ev={}){const payload={target:this,stopPropagation(){},preventDefault(){ev.defaultPrevented=true;},...ev};for(const fn of (this.listeners[e]||[]))fn(payload);return payload;},
     click(){if(this.disabled)return;this.dispatch('click');},
     showModal(){this.open=true;},close(){this.open=false;this.dispatch('close');},
     querySelectorAll(sel){
      const out=[];
      const walk=n=>{for(const c of n.children){if(c.tagName==='TEXT')continue;if(sel.split(',').some(p=>matchesSel(c,p)))out.push(c);walk(c);}};
      walk(this);return out;
     },
     querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    };
    return el;
   };
   const docListeners={};
   const fDoc={
    hidden:false,head:null,body:null,
    createElement(t){return mkDomEl(t);},
    createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
    addEventListener(e,fn){(docListeners[e]=docListeners[e]||[]).push(fn);},
    getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
    querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];},
    querySelector(s){return this.querySelectorAll(s)[0]||null;}
   };
   fDoc.head=mkDomEl('head');fDoc.body=mkDomEl('body');
   const nativePanel=mkDomEl('div');
   const wzAnchor=mkDomEl('wz-button');
   wzAnchor.textContent='Edit restrictions';
   nativePanel.append(wzAnchor);
   const paneEl=mkDomEl('div');
   fDoc.body.append(nativePanel,paneEl);

   const cpStoreMap=new Map();
   const cpStorage={
    get length(){return cpStoreMap.size;},key:i=>Array.from(cpStoreMap.keys())[i]??null,
    getItem:k=>cpStoreMap.has(k)?cpStoreMap.get(k):null,setItem:(k,v)=>cpStoreMap.set(k,String(v)),removeItem:k=>cpStoreMap.delete(k)
   };
   let activeSeg={...twoWayEmpty,id:601,restrictions:[mkRule({direction:'REV',editable:false,description:'RO source'})]};
   let activePerm=false;
   const cpUpdates=[];
   let cpRefresh=null;
   let cpSaves=0;
   const cpSdk={
    Sidebar:{registerScriptTab:async()=>({tabLabel:mkDomEl('span'),tabPane:paneEl})},
    Settings:{getLocale:async()=>({localeCode:'it'})},
    Editing:{getSelection:async()=>({objectType:'segment',ids:[activeSeg.id]}),save:()=>{cpSaves++;},undo:async()=>{}},
    DataModel:{
     Segments:{
      getById:async()=>activeSeg,
      getAddress:async()=>({country:{id:1,name:'Italy',abbr:'IT'},street:{name:'Via Garibaldi'}}),
      hasPermissions:async()=>activePerm,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
      updateSegment:async({segmentId,restrictions})=>{
       cpUpdates.push({segmentId,restrictions});
       activeSeg={...activeSeg,restrictions:restrictions.map(r=>({...r,editable:true}))};
      }
     },
     Countries:{getById:async()=>({restrictionSubscriptions:[]})}
    }
   };
   const cpWarns=[];
   const cpSb={
    window:{},document:fDoc,
    unsafeWindow:{
     getWmeSdk:()=>cpSdk,localStorage:cpStorage,confirm:()=>true,
     W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}
    },
    console:{warn:(...args)=>cpWarns.push(args.join(' '))},
    setTimeout,clearTimeout,setInterval:fn=>{cpRefresh=fn;return 1;},
    Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
   };
   cpSb.window=cpSb.unsafeWindow;
   vm.runInNewContext(src,cpSb,{filename:file});
   await new Promise(r=>setTimeout(r,40));

   // Inline placement invariants
   const nBtn=fDoc.getElementById('rm-guided-alpha-native');
   const cpBar=fDoc.getElementById('rm-guided-alpha-native-cp');
   assert.ok(nBtn&&cpBar,'Both guided native button and inline copy-paste bar must be injected');
   assert.equal(nBtn.previousElementSibling,wzAnchor,'Guided button must remain immediately after native anchor');
   assert.equal(cpBar.previousElementSibling,nBtn,'Inline copy-paste bar must appear immediately after guided button');
   const inCopyBtn=cpBar.querySelectorAll('button').find(b=>b.dataset?.guidedInlineCopy==='true');
   assert.ok(inCopyBtn&&inCopyBtn.disabled===false,'Inline Copy must stay enabled on read-only segment with restrictions');
   // Copy from read-only segment via inline bar
   inCopyBtn.click();
   await new Promise(r=>setTimeout(r,20));
   const rootEl=fDoc.getElementById('rm-guided-alpha-root');
   assert.ok(rootEl.querySelectorAll('table').length===1,'Sidebar clipboard inspector must render semantic <table>');
   // On read-only segment, Replace A->B in inline bar must be disabled
   const inPasteFwdRo=cpBar.querySelectorAll('button').find(b=>b.dataset?.guidedInlinePasteFwd==='true');
   assert.ok(inPasteFwdRo&&inPasteFwdRo.disabled===true,'Inline Replace A->B must stay disabled without edit permissions');

   // Switch to editable target segment -> click inline Replace A->B -> switch modal mode to REPLACE_EXACT -> confirm -> Apply
   activeSeg={...twoWayEmpty,id:602,restrictions:[mkRule({direction:'FWD',description:'Old FWD'}),mkRule({direction:'REV',description:'Old REV'})]};
   activePerm=true;
   await cpRefresh();
   await new Promise(r=>setTimeout(r,25));
   const inPasteFwd=cpBar.querySelectorAll('button').find(b=>b.dataset?.guidedInlinePasteFwd==='true');
   assert.ok(inPasteFwd&&inPasteFwd.disabled===false);
   inPasteFwd.click();
   await new Promise(r=>setTimeout(r,30));
   const pasteDlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assert.ok(pasteDlg&&pasteDlg.open&&pasteDlg.dataset.guidedClipboardPasteDialog==='true');
   const exactRadio=pasteDlg.querySelectorAll('input').find(i=>i.dataset?.guidedCpModeRadio==='REPLACE_EXACT');
   assert.ok(exactRadio);
   exactRadio.checked=true;exactRadio.dispatch('change');
   const cb=pasteDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
   cb.checked=true;cb.dispatch('change');
   const applyBtn=pasteDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true');
   applyBtn.click();
   await new Promise(r=>setTimeout(r,40));
   assert.equal(cpUpdates.length,1,'Confirming paste must call updateSegment exactly once');
   assert.equal(cpUpdates[0].restrictions.length,1,'REPLACE_EXACT must replace both existing rows with 1 copied rule');
   assert.equal(cpUpdates[0].restrictions[0].direction,'REV','REPLACE_EXACT must keep original REV direction');
   pasteDlg.close();

   // Copy single restriction from existing list -> Save clipboard as preset -> verified in rtmgr:
   activeSeg={...twoWayEmpty,id:603,restrictions:[mkRule({direction:'FWD',description:'Single Rule'}),mkRule({direction:'REV',description:'Keep REV'})]};
   await cpRefresh();
   await new Promise(r=>setTimeout(r,25));
   const copySingleBtn=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCopySingleRestriction==='1');
   assert.ok(copySingleBtn);
   copySingleBtn.click();
   await new Promise(r=>setTimeout(r,20));
   const savePresetToggle=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCpSavePresetToggle==='true');
   assert.ok(savePresetToggle);
   savePresetToggle.click();
   const presetNameInp=rootEl.querySelectorAll('input').find(i=>i.dataset?.guidedCpPresetName==='true');
   presetNameInp.value='Clip_Preset_Test';
   rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedCpPresetConfirm==='true').click();
   await new Promise(r=>setTimeout(r,20));
   const savedClipPreset=a.readLocalPreset(cpStorage,'Clip_Preset_Test');
   assert.ok(savedClipPreset&&savedClipPreset.restrictions.length===1&&savedClipPreset.restrictions[0].description==='Single Rule',
    'Save clipboard as preset must persist single-row clipboard in rtmgr:');

   // Quick Delete on single segment -> switch scope radio to FWD -> confirm -> Apply (retains REV)
   const singleDelBtn=rootEl.querySelectorAll('button').find(b=>b.dataset?.guidedSingleDeleteBtn==='true');
   assert.ok(singleDelBtn&&singleDelBtn.disabled===false);
   singleDelBtn.click();
   await new Promise(r=>setTimeout(r,30));
   const delDlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assert.ok(delDlg&&delDlg.open&&delDlg.dataset.guidedQuickDeleteDialog==='true');
   const fwdScopeRadio=delDlg.querySelectorAll('input').find(i=>i.dataset?.guidedQuickDeleteScope==='FWD');
   assert.ok(fwdScopeRadio);
   fwdScopeRadio.checked=true;fwdScopeRadio.dispatch('change');
   const delCb=delDlg.querySelectorAll('input').find(i=>i.dataset?.guidedWriteConfirm==='true');
   delCb.checked=true;delCb.dispatch('change');
   delDlg.querySelectorAll('button').find(b=>b.dataset?.guidedApplyBtn==='true').click();
   await new Promise(r=>setTimeout(r,40));
   assert.equal(cpUpdates.length,2,'Quick Delete apply must call updateSegment once');
   assert.equal(cpUpdates[1].restrictions.length,1);
   assert.equal(cpUpdates[1].restrictions[0].direction,'REV','Quick Delete FWD scope must retain REV');

   // Keyboard shortcuts: ignored inside dialog & inside <input>; active outside
   const fireKey=(code,target={tagName:'DIV',isContentEditable:false})=>{
    const ev={altKey:true,shiftKey:true,ctrlKey:false,metaKey:false,code,target,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};
    for(const fn of (docListeners.keydown||[]))fn(ev);
    return ev;
   };
   assert.equal(fireKey('KeyC').defaultPrevented,false,'Shortcuts must be ignored while a dialog is open');
   delDlg.close();
   assert.equal(fireKey('KeyC',{tagName:'INPUT',isContentEditable:false}).defaultPrevented,false,'Shortcuts must be ignored inside <input>');
   assert.equal(fireKey('KeyC').defaultPrevented,true,'Alt+Shift+C must copy outside inputs/dialogs');
   await new Promise(r=>setTimeout(r,15));
   assert.equal(fireKey('KeyV').defaultPrevented,true,'Alt+Shift+V must open Replace A->B paste modal');
   await new Promise(r=>setTimeout(r,25));
   assert.equal(fDoc.getElementById('rm-guided-alpha-dialog').open,true);
   fDoc.getElementById('rm-guided-alpha-dialog').close();
   assert.equal(fireKey('KeyB').defaultPrevented,true,'Alt+Shift+B must open Replace B->A paste modal');
   await new Promise(r=>setTimeout(r,25));
   const revDlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assert.equal(revDlg.open,true);
   assert.equal(revDlg.querySelectorAll('input').find(i=>i.dataset?.guidedCpModeRadio==='REPLACE_REV').checked,true);
   revDlg.close();
   assert.equal(cpSaves,0,'Quick Copy/Paste and Quick Delete must NEVER call Editing.save');
   assert.equal(cpWarns.length,0,'Zero warnings allowed in 4.0.17-alpha.1 fake-DOM test: '+cpWarns.join(' | '));
  })();
 }
 // 4.0.18-alpha.1: accurate multi-segment edit launch label, direct preloaded EDIT,
 // Edit Hub for 2+/mixed/protected restrictions, and multi-segment targeted REPLACE/DELETE.
 {
  const newLabelKeys=[
   'multi_existing_alert_body','edit_hub_intro_single','edit_hub_intro_multi_common',
   'edit_hub_intro_multi_mixed','edit_hub_all_segments','edit_hub_some_segments',
   'edit_hub_add_new_btn','edit_hub_back_btn','edit_hub_edit_multi_btn',
   'edit_hub_edit_single_seg_btn','edit_hub_delete_this_btn','edit_multi_mode_banner',
   'recreate_multi_mode_banner','edit_multi_duplicate_in_segment','delete_multi_single_title',
   'delete_multi_single_intro'
  ];
  for(const k of newLabelKeys){
   assert.ok(Array.isArray(a.labels[k])&&a.labels[k].length===7,`4.0.18 label ${k} must have 7 languages`);
   for(const txt of a.labels[k]){
    assert.ok(typeof txt==='string'&&txt.trim().length>0,`4.0.18 label ${k} must be non-empty`);
    assert.ok(!/\b(SDK|API|localStorage|JSON|payload|enum|SAFE12|SAFE20)\b/i.test(txt),`4.0.18 label ${k} must not contain jargon: ${txt}`);
   }
  }
  assert.ok(a.labels.update_highlights.every(s=>s.length<=260),'4.0.18 update_highlights <= 260 chars');

  const mk18Frame=(o={})=>({
   startDate:'2026-06-01',endDate:'2026-06-30',fromTime:'08:00',toTime:'12:00',
   weekdays:['MONDAY','TUESDAY'],timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null,...o
  });
  const mk18Rule=(o={})=>({
   defaultType:'BLOCKED',description:null,direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,
   editable:true,isExpired:false,timeFrames:[mk18Frame()],vehicleRules:{},...o
  });
  const itCountry={id:1,name:'Italy',code:'IT'};
  const frCountry={id:2,name:'France',code:'FR'};
  const permits18=[{id:'p_ztl',name:'Pass ZTL'}];
  const mk18Entry=(id,restrictions,extra={})=>({
   segment:{id,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions},
   access:{hasPermissions:true,isRoadTypeDrivable:true},
   country:itCountry,isTollSegment:false,roadTollFlags:{fwdToll:false,revToll:false},
   streetCity:'Via Test '+id,...extra
  });

  // 1. launchButtonLabelKeyForSegments
  assert.equal(a.launchButtonLabelKeyForSegments([]),'launch');
  assert.equal(a.launchButtonLabelKeyForSegments([mk18Entry(1,[]).segment,mk18Entry(2,[]).segment,mk18Entry(3,[]).segment]),'launch');
  assert.equal(a.launchButtonLabelKeyForSegments([mk18Entry(1,[]).segment,mk18Entry(2,[mk18Rule()]).segment,mk18Entry(3,[]).segment]),'launch_existing');
  assert.equal(a.launchButtonLabelKeyForSegments([mk18Entry(1,[]).segment,{id:2,restrictions:null}]),'launch_existing');

  // 2. groupExistingRestrictionsForEdit unit matrix
  const ruleMorning=mk18Rule({direction:'FWD',timeFrames:[mk18Frame({fromTime:'08:00',toTime:'12:00'})],description:'Morning'});
  const ruleEvening=mk18Rule({direction:'REV',timeFrames:[mk18Frame({fromTime:'16:00',toTime:'20:00'})],description:'Evening'});
  const ruleLocked=mk18Rule({direction:'FWD',editable:false,timeFrames:[mk18Frame({fromTime:'22:00',toTime:'23:00'})],description:'Locked'});

  // 1 seg x 1 rule -> directEditGroup
  const g1x1=a.groupExistingRestrictionsForEdit([mk18Entry(101,[ruleMorning])],permits18);
  assert.equal(g1x1.groups.length,1);
  assert.ok(g1x1.directEditGroup&&g1x1.directEditGroup.editableInWizard);
  // 1 seg x 2 identical rules -> individually keyed, both editable (Refinement 1)
  const g1x2Dup=a.groupExistingRestrictionsForEdit([mk18Entry(102,[ruleMorning,{...ruleMorning}])],permits18);
  assert.equal(g1x2Dup.directEditGroup,null);
  assert.equal(g1x2Dup.groups.length,2);
  assert.ok(g1x2Dup.groups.every(g=>g.editableInWizard&&!g.hasDuplicateInSegment));
  // 3 segs x 1 identical rule -> directEditGroup
  const g3x1=a.groupExistingRestrictionsForEdit([mk18Entry(201,[ruleMorning]),mk18Entry(202,[ruleMorning]),mk18Entry(203,[ruleMorning])],permits18);
  assert.equal(g3x1.groups.length,1);
  assert.ok(g3x1.directEditGroup&&g3x1.groups[0].matchesAllSegments);
  // 3 segs x 2 identical rules (screenshot scenario) -> Edit Hub with 2 common groups
  const g3x2=a.groupExistingRestrictionsForEdit([
   mk18Entry(301,[ruleMorning,ruleEvening]),
   mk18Entry(302,[ruleMorning,ruleEvening]),
   mk18Entry(303,[ruleMorning,ruleEvening])
  ],permits18);
  assert.equal(g3x2.directEditGroup,null);
  assert.equal(g3x2.groups.length,2);
  assert.ok(g3x2.groups.every(g=>g.matchesAllSegments&&g.editableInWizard&&g.targets.length===3));
  // Mixed/partial + read-only
  const gMixed=a.groupExistingRestrictionsForEdit([
   mk18Entry(401,[ruleMorning,ruleLocked]),
   mk18Entry(402,[ruleMorning]),
   mk18Entry(403,[ruleEvening])
  ],permits18);
  assert.equal(gMixed.directEditGroup,null);
  const gmM=gMixed.groups.find(g=>g.sampleRow.description==='Morning');
  const gmE=gMixed.groups.find(g=>g.sampleRow.description==='Evening');
  const gmL=gMixed.groups.find(g=>g.sampleRow.description==='Locked');
  assert.equal(gmM.matchesAllSegments,false);assert.deepEqual(gmM.segmentIds,[401,402]);assert.equal(gmM.editableInWizard,true);
  assert.equal(gmE.matchesAllSegments,false);assert.deepEqual(gmE.segmentIds,[403]);assert.equal(gmE.editableInWizard,true);
  assert.equal(gmL.allEditable,false);assert.equal(gmL.editableInWizard,false);
  // Duplicate identical rows on same segment in multi-segment -> blocked with edit_multi_duplicate_in_segment
  const gMultiDup=a.groupExistingRestrictionsForEdit([
   mk18Entry(501,[ruleMorning,{...ruleMorning}]),
   mk18Entry(502,[ruleMorning])
  ],permits18);
  assert.equal(gMultiDup.groups[0].hasDuplicateInSegment,true);
  assert.equal(gMultiDup.groups[0].editableInWizard,false);
  assert.ok(gMultiDup.groups[0].preloadBlockers.includes('edit_multi_duplicate_in_segment'));
  // Multi-country mismatch with permits -> blocked
  const passRule=mk18Rule({
   defaultType:'BLOCKED',
   vehicleRules:{FREE:[{vehicleTypes:['PRIVATE'],subscriptions:['p_ztl'],minPassengers:0,licensePlateRule:null}]}
  });
  const gMultiCountry=a.groupExistingRestrictionsForEdit([
   mk18Entry(601,[passRule],{country:itCountry}),
   mk18Entry(602,[passRule],{country:frCountry})
  ],permits18,{multiCountryMismatch:true});
  assert.equal(gMultiCountry.groups[0].editableInWizard,false);
  assert.ok(gMultiCountry.groups[0].preloadBlockers.includes('multi_country_mismatch'));

  // 3. checkMultiTollRoadCompatibility with editingExistingTollBySegment
  const tollRule18=mk18Rule({
   defaultType:'TOLL',
   vehicleRules:{FREE:[{vehicleTypes:['EV'],subscriptions:[],minPassengers:0,licensePlateRule:null}]}
  });
  const tollEntries=[
   mk18Entry(701,[tollRule18],{isTollSegment:true,roadTollFlags:null}),
   mk18Entry(702,[tollRule18],{isTollSegment:true,roadTollFlags:null})
  ];
  assert.equal(a.checkMultiTollRoadCompatibility(tollEntries).compatible,false);
  assert.equal(a.checkMultiTollRoadCompatibility(tollEntries,{editingExistingTollBySegment:new Map([['701',true],['702',true]])}).compatible,true);
  const globalTollEntries=[
   mk18Entry(703,[tollRule18],{isTollSegment:true,roadTollFlags:{fwdToll:true,revToll:true}})
  ];
  assert.equal(a.checkMultiTollRoadCompatibility(globalTollEntries,{editingExistingTollBySegment:new Map([['703',true]])}).compatible,false);

  // 4. buildMultiSegmentExistingActionPlan (REPLACE + conflict vs sibling + TOLL + targeted DELETE + fail-closed)
  const replEntries=[
   mk18Entry(801,[ruleMorning,ruleEvening]),
   mk18Entry(802,[ruleMorning,ruleEvening]),
   mk18Entry(803,[ruleMorning,ruleEvening])
  ];
  const replRefs=[{segmentId:801,targetIndex:1},{segmentId:802,targetIndex:1},{segmentId:803,targetIndex:1}];
  const replOk=a.buildMultiSegmentExistingActionPlan('REPLACE',replRefs,replEntries,{
   draft:{direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[],description:'Morning updated'},
   schedule:{startDate:'2026-06-01',endDate:'2026-06-30',weekdays:['MONDAY','TUESDAY'],allDay:false,slots:[{fromTime:'09:00',toTime:'11:00'}]},
   vehicleRules:{},permits:permits18,motorDraft:{enabled:false,conditions:[]}
  },{preserveMotorsWithInternal:true,country:itCountry});
  assert.equal(replOk.status,'CANDIDATE_COMPLETE');
  assert.equal(replOk.segmentPlans.length,3);
  assert.ok(replOk.segmentPlans.every(sp=>sp.plan.candidateRestrictions.length===2&&sp.plan.candidateRestrictions[0].description==='Morning updated'&&sp.plan.candidateRestrictions[1].description==='Evening'));
  // Self-exclusion must still block when edited rule conflicts with sibling Rule 2 (REV 16:00-20:00)
  const replConflict=a.buildMultiSegmentExistingActionPlan('REPLACE',replRefs,replEntries,{
   draft:{direction:'REV',scope:'segment',lane:'lane_none',restrictionType:'BLOCKED',vehicleTypes:[],description:'Collide'},
   schedule:{startDate:'2026-06-01',endDate:'2026-06-30',weekdays:['MONDAY','TUESDAY'],allDay:false,slots:[{fromTime:'17:00',toTime:'19:00'}]},
   vehicleRules:{},permits:permits18,motorDraft:{enabled:false,conditions:[]}
  },{preserveMotorsWithInternal:true,country:itCountry});
  assert.equal(replConflict.status,'BLOCKED');
  assert.ok(replConflict.blockers.includes('conversion_conflict_blocked'));
  // Multi-segment TOLL REPLACE succeeds when editing existing TOLL rules
  const tollRepl=a.buildMultiSegmentExistingActionPlan('REPLACE',[{segmentId:701,targetIndex:1},{segmentId:702,targetIndex:1}],tollEntries,{
   draft:{direction:'FWD',scope:'segment',lane:'lane_none',restrictionType:'TOLL',vehicleTypes:['EV'],description:'Toll edit'},
   schedule:{startDate:'2026-06-01',endDate:'2026-06-30',weekdays:['MONDAY','TUESDAY'],allDay:false,slots:[{fromTime:'08:00',toTime:'12:00'}]},
   vehicleRules:[{anyVehicle:false,vehicleTypes:['EV'],requiresPass:false,requiresOccupancy:false,requiresPlate:false,permitIds:[],minPassengers:null,licensePlateRule:null}],
   permits:permits18,motorDraft:{enabled:false,conditions:[]}
  },{preserveMotorsWithInternal:true,country:itCountry});
  assert.equal(tollRepl.status,'CANDIDATE_COMPLETE');
  // Targeted DELETE removes ONLY Rule 1 and retains editable sibling Rule 2 across both segments
  const delEdEntries=[mk18Entry(810,[ruleMorning,ruleEvening]),mk18Entry(812,[ruleMorning,ruleEvening])];
  const delEd=a.buildMultiSegmentExistingActionPlan('DELETE',[{segmentId:810,targetIndex:1},{segmentId:812,targetIndex:1}],delEdEntries,null,{preserveMotorsWithInternal:true});
  assert.equal(delEd.status,'CANDIDATE_COMPLETE');
  assert.ok(delEd.segmentPlans.every(sp=>sp.plan.candidateRestrictions.length===1&&sp.plan.candidateRestrictions[0].description==='Evening'));
  // Fail-closed: sibling editable:false row blocks rewriting that segment (preservation_field_permission)
  const delMixEntries=[mk18Entry(811,[ruleMorning,ruleLocked]),mk18Entry(812,[ruleMorning,ruleLocked])];
  const delMix=a.buildMultiSegmentExistingActionPlan('DELETE',[{segmentId:811,targetIndex:1},{segmentId:812,targetIndex:1}],delMixEntries,null,{preserveMotorsWithInternal:true});
  assert.equal(delMix.status,'BLOCKED');
  assert.ok(delMix.blockers.includes('preservation_field_permission'));
  // Fail-closed on no permission or editable:false target
  const delDenied=a.buildMultiSegmentExistingActionPlan('DELETE',[{segmentId:811,targetIndex:1}],
   [mk18Entry(811,[ruleMorning],{access:{hasPermissions:false,isRoadTypeDrivable:true}})],null,{});
  assert.equal(delDenied.status,'BLOCKED');
  assert.ok(delDenied.blockers.includes('conversion_no_permission'));
  const delRo=a.buildMultiSegmentExistingActionPlan('DELETE',[{segmentId:811,targetIndex:2}],delMixEntries,null,{});
  assert.equal(delRo.status,'BLOCKED');
  assert.ok(delRo.blockers.includes('edit_target_not_editable'));

  // 5. End-to-end Fake-DOM VM tests
  await (async()=>{
   const matchesSel=(el,sel)=>{
    const s=sel.trim();if(!s)return false;
    if(s.startsWith('#'))return el.id===s.slice(1);
    const dm=/^([a-z0-9-]+)?\[data-([a-z0-9-]+)(?:="([^"]*)")?\]$/i.exec(s);
    if(dm){
     if(dm[1]&&el.tagName!==dm[1].toUpperCase())return false;
     const ck=dm[2].replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
     return dm[3]!==undefined?String(el.dataset?.[ck])===dm[3]:Object.hasOwn(el.dataset||{},ck);
    }
    return el.tagName===s.toUpperCase();
   };
   const mkEl=tag=>{
    const el={
     tagName:String(tag).toUpperCase(),id:'',className:'',value:'',checked:false,disabled:false,open:false,hidden:false,
     _text:'',style:{},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
     get textContent(){return this.children.length?this._text+this.children.map(c=>c.textContent).join(''):this._text;},
     set textContent(v){this._text=String(v??'');this.children=[];},
     get innerText(){return this.textContent;},
     get previousElementSibling(){if(!this.parentElement)return null;const i=this.parentElement.children.indexOf(this);return i>0?this.parentElement.children[i-1]:null;},
     get isConnected(){let p=this;while(p){if(p===fDoc.body||p===fDoc.head)return true;p=p.parentElement;}return false;},
     append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){if(n.parentElement)n.parentElement.children=n.parentElement.children.filter(c=>c!==n);n.parentElement=this;this.children.push(n);}}},
     replaceChildren(...nodes){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...nodes);},
     insertAdjacentElement(pos,n){if(pos!=='afterend'||!this.parentElement)return;if(n.parentElement)n.parentElement.children=n.parentElement.children.filter(c=>c!==n);const i=this.parentElement.children.indexOf(this);n.parentElement=this.parentElement;this.parentElement.children.splice(i+1,0,n);},
     remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
     contains(other){let c=other;while(c){if(c===this)return true;c=c.parentElement;}return false;},
     setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v);},
     getAttribute(k){return Object.hasOwn(this.attrs,k)?this.attrs[k]:null;},
     removeAttribute(k){delete this.attrs[k];},
     closest(sel){let c=this;while(c){if(sel.split(',').some(p=>matchesSel(c,p)))return c;c=c.parentElement;}return null;},
     getClientRects(){return this.tagName==='WZ-BUTTON'?[{width:100,height:30}]:[];},
     addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
     dispatch(e,ev={}){const payload={target:this,stopPropagation(){},preventDefault(){ev.defaultPrevented=true;},...ev};for(const fn of (this.listeners[e]||[]))fn(payload);return payload;},
     click(){if(this.disabled)return;this.dispatch('click');},
     showModal(){this.open=true;},close(){this.open=false;this.dispatch('close');},
     querySelectorAll(sel){
      const out=[];
      const walk=n=>{for(const c of n.children){if(c.tagName==='TEXT')continue;if(sel.split(',').some(p=>matchesSel(c,p)))out.push(c);walk(c);}};
      walk(this);return out;
     },
     querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    };
    return el;
   };
   const fDoc={
    hidden:false,head:null,body:null,
    createElement(t){return mkEl(t);},
    createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
    addEventListener(){},
    getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
    querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];},
    querySelector(s){return this.querySelectorAll(s)[0]||null;}
   };
   fDoc.head=mkEl('head');fDoc.body=mkEl('body');
   const nativePanel=mkEl('div');
   const wzAnchor=mkEl('wz-button');
   wzAnchor.textContent='Modifica restrizioni';
   nativePanel.append(wzAnchor);
   const paneEl=mkEl('div');
   fDoc.body.append(nativePanel,paneEl);

   const greenAllowed=mk18Rule({
    defaultType:'BLOCKED',direction:'FWD',description:'Green ZTL',
    timeFrames:[mk18Frame({fromTime:'08:30',toTime:'17:30'})],
    vehicleRules:{FREE:[{vehicleTypes:['PRIVATE'],subscriptions:['p_ztl'],minPassengers:2,licensePlateRule:null}]}
   });
   const db=new Map([
    [901,{id:901,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(greenAllowed))]}],
    [911,{id:911,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(ruleMorning))]}],
    [912,{id:912,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(ruleMorning))]}],
    [913,{id:913,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(ruleMorning))]}],
    [921,{id:921,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(ruleMorning)),JSON.parse(JSON.stringify(ruleEvening))]}],
    [922,{id:922,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(ruleMorning)),JSON.parse(JSON.stringify(ruleEvening))]}],
    [923,{id:923,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(ruleMorning)),JSON.parse(JSON.stringify(ruleEvening))]}],
    [931,{id:931,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(ruleMorning))]}],
    [932,{id:932,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(ruleMorning)),JSON.parse(JSON.stringify(ruleEvening))]}],
    [933,{id:933,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(ruleLocked))]}]
   ]);
   let selIds=[901];
   const updates=[];
   let saves=0,refreshFn=null;
   const warns=[];
   const fakeSdk={
    Sidebar:{registerScriptTab:async()=>({tabLabel:mkEl('span'),tabPane:paneEl})},
    Settings:{getLocale:async()=>({localeCode:'it'})},
    Editing:{getSelection:async()=>({objectType:'segment',ids:selIds}),save:()=>{saves++;},undo:async()=>{}},
    DataModel:{
     Segments:{
      getById:async({segmentId})=>db.has(segmentId)?JSON.parse(JSON.stringify(db.get(segmentId))):null,
      getAddress:async()=>({country:itCountry,street:{name:'Via Roma'}}),
      hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
      updateSegment:async({segmentId,restrictions})=>{
       updates.push({segmentId,restrictions:JSON.parse(JSON.stringify(restrictions))});
       db.get(segmentId).restrictions=JSON.parse(JSON.stringify(restrictions)).map(r=>({...r,editable:true}));
      }
     },
     Countries:{getById:async()=>({restrictionSubscriptions:permits18})}
    }
   };
   const sb={
    window:{},document:fDoc,
    unsafeWindow:{getWmeSdk:()=>fakeSdk,W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}},
    console:{warn:(...args)=>warns.push(args.join(' '))},
    setTimeout,clearTimeout,setInterval:fn=>{refreshFn=fn;return 1;},
    Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
   };
   sb.window=sb.unsafeWindow;
   vm.runInNewContext(src,sb,{filename:file});
   await new Promise(r=>setTimeout(r,35));
   const rootEl=fDoc.getElementById('rm-guided-alpha-root');

   // Case A: Single segment x 1 green ALLOWED restriction -> direct preloaded EDIT (sidebar & native)
   const singleSideBtn=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch_existing[0]);
   const singleNatBtn=fDoc.getElementById('rm-guided-alpha-native');
   assert.ok(singleSideBtn&&singleNatBtn);
   assert.equal(singleNatBtn.textContent,a.labels.launch_existing[0]);
   singleNatBtn.click();
   await new Promise(r=>setTimeout(r,30));
   let dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assert.ok(dlg&&dlg.open&&dlg.querySelector('[data-guided-action-banner="EDIT"]'),'Native button must open direct preloaded EDIT');
   assert.ok(dlg.getAttribute('aria-labelledby'),'Modal dialog must have aria-labelledby');
   assert.equal(dlg.querySelectorAll('input').find(i=>i.value==='FWD').checked,true,'Direction FWD must be preselected');
   dlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='4').click();
   await new Promise(r=>setTimeout(r,20));
   assert.equal(dlg.querySelector('[data-guided-rule-vehicle="0:PRIVATE"]').checked,true,'PRIVATE must stay preselected on Step 4');
   assert.equal(dlg.querySelector('[data-guided-rule-pass-toggle="0"]').checked,true,'Pass toggle must stay preselected');
   dlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='7').click();
   await new Promise(r=>setTimeout(r,20));
   const descEl=dlg.querySelectorAll('textarea')[0];
   assert.equal(descEl.value,'Green ZTL','Description must be preloaded');
   descEl.value='Green ZTL v2';descEl.dispatch('input');
   dlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
   await new Promise(r=>setTimeout(r,30));
   const cbA=dlg.querySelector('[data-guided-write-confirm="true"]');
   cbA.checked=true;cbA.dispatch('change');
   dlg.querySelector('[data-guided-apply-btn="true"]').click();
   await new Promise(r=>setTimeout(r,40));
   assert.equal(updates.length,1);
   assert.equal(updates[0].restrictions[0].description,'Green ZTL v2');
   dlg.close();

   // Case B: 3 segments x 1 identical restriction -> "Modifica restrizione guidata (3 segmenti)" & direct multi EDIT
   updates.length=0;
   selIds=[911,912,913];
   await refreshFn();
   const mBtnB=rootEl.querySelector('[data-guided-multi-launch="true"]');
   const nBtnB=fDoc.getElementById('rm-guided-alpha-native');
   assert.equal(mBtnB.textContent,a.labels.launch_existing[0]+' (3 '+a.labels.multi_launch_suffix[0]+')');
   assert.equal(nBtnB.textContent,a.labels.launch_existing[0]+' (3 '+a.labels.multi_launch_suffix[0]+')');
   mBtnB.click();
   await new Promise(r=>setTimeout(r,30));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assert.ok(dlg&&dlg.open&&dlg.querySelector('[data-guided-action-banner="EDIT"]'));
   assert.equal(dlg.querySelectorAll('h2')[0].textContent,a.labels.launch_existing[0]+' (3 '+a.labels.multi_launch_suffix[0]+')');
   dlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='7').click();
   await new Promise(r=>setTimeout(r,20));
   const dB=dlg.querySelectorAll('textarea')[0];
   assert.equal(dB.value,'Morning');
   dB.value='Morning All3';dB.dispatch('input');
   dlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
   await new Promise(r=>setTimeout(r,30));
   const cbB=dlg.querySelector('[data-guided-write-confirm="true"]');
   cbB.checked=true;cbB.dispatch('change');
   dlg.querySelector('[data-guided-apply-btn="true"]').click();
   await new Promise(r=>setTimeout(r,45));
   assert.equal(updates.length,3);
   assert.ok(updates.every(u=>u.restrictions[0].description==='Morning All3'));
   dlg.close();

   // Case C: 3 segments x 2 identical restrictions (exact screenshot scenario!) -> Edit Hub
   updates.length=0;
   selIds=[921,922,923];
   await refreshFn();
   const mBtnC=rootEl.querySelector('[data-guided-multi-launch="true"]');
   assert.equal(mBtnC.textContent,a.labels.launch_existing[0]+' (3 '+a.labels.multi_launch_suffix[0]+')');
   mBtnC.click();
   await new Promise(r=>setTimeout(r,30));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assert.equal(dlg.dataset.guidedEditHub,'true','2+ restrictions must open Edit Hub');
   const hubGroups=dlg.querySelectorAll('[data-guided-hub-group="true"]');
   assert.equal(hubGroups.length,2,'Edit Hub must list both common restriction groups');
   assert.ok(hubGroups.every(g=>g.textContent.includes('Su tutti i 3 segmenti')));
   // Click Edit on Group 1 (Morning)
   hubGroups[0].querySelector('[data-guided-hub-edit="true"]').click();
   await new Promise(r=>setTimeout(r,30));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assert.ok(dlg.querySelector('[data-guided-action-banner="EDIT"]'));
   dlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='7').click();
   await new Promise(r=>setTimeout(r,20));
   const dC=dlg.querySelectorAll('textarea')[0];
   assert.equal(dC.value,'Morning');
   dC.value='Morning Edited';dC.dispatch('input');
   dlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
   await new Promise(r=>setTimeout(r,30));
   const cbC=dlg.querySelector('[data-guided-write-confirm="true"]');
   cbC.checked=true;cbC.dispatch('change');
   dlg.querySelector('[data-guided-apply-btn="true"]').click();
   await new Promise(r=>setTimeout(r,45));
   assert.equal(updates.length,3);
   assert.ok(updates.every(u=>u.restrictions.length===2&&u.restrictions[0].description==='Morning Edited'&&u.restrictions[1].description==='Evening'));
   // Reopen Hub and targeted-delete Group 2 (Evening) across all 3 segments
   updates.length=0;
   await refreshFn();
   rootEl.querySelector('[data-guided-multi-launch="true"]').click();
   await new Promise(r=>setTimeout(r,30));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   const grpEvening=dlg.querySelectorAll('[data-guided-hub-group="true"]').find(g=>g.textContent.includes('Evening'));
   grpEvening.querySelector('[data-guided-hub-delete="true"]').click();
   await new Promise(r=>setTimeout(r,30));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assert.equal(dlg.dataset.guidedTargetedDeleteDialog,'true');
   const cbDel=dlg.querySelector('[data-guided-write-confirm="true"]');
   cbDel.checked=true;cbDel.dispatch('change');
   dlg.querySelector('[data-guided-apply-btn="true"]').click();
   await new Promise(r=>setTimeout(r,45));
   assert.equal(updates.length,3);
   assert.ok(updates.every(u=>u.restrictions.length===1&&u.restrictions[0].description==='Morning Edited'));
   dlg.close();

   // Case D: Mixed/partial + read-only (editable: false)
   updates.length=0;
   selIds=[931,932,933];
   await refreshFn();
   rootEl.querySelector('[data-guided-multi-launch="true"]').click();
   await new Promise(r=>setTimeout(r,30));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   const dGroups=dlg.querySelectorAll('[data-guided-hub-group="true"]');
   assert.equal(dGroups.length,3);
   const dMorning=dGroups.find(g=>g.textContent.includes('Morning'));
   const dLocked=dGroups.find(g=>g.textContent.includes('Locked'));
   assert.ok(dMorning.textContent.includes('Su 2 di 3 segmenti'));
   assert.equal(dLocked.querySelector('[data-guided-hub-edit="true"]'),null,'Locked row must not show edit button');
   assert.equal(dLocked.querySelector('[data-guided-hub-delete="true"]'),null,'Locked row must not show delete button');
   dMorning.querySelector('[data-guided-hub-edit="true"]').click();
   await new Promise(r=>setTimeout(r,30));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   dlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='7').click();
   await new Promise(r=>setTimeout(r,20));
   const dD=dlg.querySelectorAll('textarea')[0];
   dD.value='Morning Partial';dD.dispatch('input');
   dlg.querySelectorAll('button').find(b=>b.dataset?.guidedEditStep==='6').click();
   await new Promise(r=>setTimeout(r,30));
   const cbD=dlg.querySelector('[data-guided-write-confirm="true"]');
   cbD.checked=true;cbD.dispatch('change');
   dlg.querySelector('[data-guided-apply-btn="true"]').click();
   await new Promise(r=>setTimeout(r,45));
   assert.deepEqual(updates.map(u=>u.segmentId),[931,932],'Partial edit must touch only segments 931 and 932');
   assert.equal(db.get(931).restrictions.length,1,'#931 must have 1 updated restriction');
   assert.equal(db.get(931).restrictions[0].description,'Morning Partial','#931 restriction must be updated');
   assert.equal(db.get(932).restrictions.length,2,'Sibling rule Evening on #932 must be retained');
   assert.equal(db.get(932).restrictions[0].description,'Morning Partial','#932 Morning rule must be updated');
   assert.equal(db.get(932).restrictions[1].description,'Evening','#932 Evening sibling must stay untouched');
   assert.equal(db.get(933).restrictions.length,1,'#933 must keep 1 restriction');
   assert.equal(db.get(933).restrictions[0].description,'Locked','Locked segment #933 must stay untouched');
   const stEl=fDoc.getElementById('rm-guided-alpha-styles');
   assert.ok(stEl&&stEl.textContent.includes('#rm-guided-alpha-native.rmg-btn'),'Injected style must protect #rm-guided-alpha-native.rmg-btn');
   assert.ok(stEl.textContent.includes('#rm-guided-alpha-native-cp .rmg-cp-mini-btn'),'Injected style must protect #rm-guided-alpha-native-cp .rmg-cp-mini-btn');
   assert.equal(saves,0,'4.0.18 flows must NEVER call Editing.save');
   assert.equal(warns.length,0,'Zero warnings allowed in 4.0.18-alpha.2 fake-DOM tests: '+warns.join(' | '));
  })();
 }
 // 4.0.18-alpha.2: defensive button intrinsic sizing & wrapping (prevent WME fixed-height overflow/overlap)
 {
  const nativeBtnCss=src.match(/#\$\{ID\}-native\.rmg-btn\{[^}]+\}/)?.[0]||'';
  assert.ok(nativeBtnCss,'#rm-guided-alpha-native.rmg-btn CSS rule must exist');
  for(const tok of ['height:auto!important','block-size:auto!important','max-height:none!important','line-height:1.3!important','white-space:normal!important','text-wrap:balance','flex:0 0 auto']){
   assert.ok(nativeBtnCss.includes(tok),`#rm-guided-alpha-native.rmg-btn must include ${tok}`);
  }
  const rootBtnCss=src.match(/#\$\{ID\}-root \.rmg-btn\{[^}]+\}/)?.[0]||'';
  assert.ok(rootBtnCss,'#rm-guided-alpha-root .rmg-btn CSS rule must exist');
  for(const tok of ['height:auto!important','block-size:auto!important','line-height:1.3!important','white-space:normal!important']){
   assert.ok(rootBtnCss.includes(tok),`#rm-guided-alpha-root .rmg-btn must include ${tok}`);
  }
  const miniBtnCss=src.match(/#\$\{ID\}-native-cp \.rmg-cp-mini-btn\{[^}]+\}/)?.[0]||'';
  assert.ok(miniBtnCss,'#rm-guided-alpha-native-cp .rmg-cp-mini-btn CSS rule must exist');
  for(const tok of ['height:auto!important','block-size:auto!important','max-height:none!important','white-space:normal!important']){
   assert.ok(miniBtnCss.includes(tok),`#rm-guided-alpha-native-cp .rmg-cp-mini-btn must include ${tok}`);
  }
 }
 // 4.0.19-alpha.1: DESIGN.md + general UI/UX/a11y polish
 {
  const designPath=path.join(__dirname,'..','DESIGN.md');
  assert.ok(fs.existsSync(designPath),'DESIGN.md must exist at repository root');
  const designText=fs.readFileSync(designPath,'utf8');
  for(const tok of ['colors:','components:','light:','dark:','black:']){
   assert.ok(designText.includes(tok),`DESIGN.md must contain ${tok}`);
  }
  for(const tok of ['.rmg-panel-head','.rmg-ver-badge','.rmg-context-bar','.rmg-card[data-rmg-kind="red"]','.rmg-meta-row','.rmg-meta-chip','.rmg-alert[data-tone="danger"]','.rmg-check-card','.rmg-btn-tint-info','.rmg-count-badge','scrollbar-gutter:stable','prefers-reduced-motion:reduce','::details-content']){
   assert.ok(src.includes(tok),`ensureGuidedStyles must include ${tok}`);
  }
  await (async()=>{
   const matchesSel=(el,sel)=>{
    const s=sel.trim();if(!s)return false;
    if(s.startsWith('#'))return el.id===s.slice(1);
    if(s.startsWith('.'))return String(el.className||'').split(/\s+/).includes(s.slice(1));
    const dm=/^([a-z0-9-]+)?\[data-([a-z0-9-]+)(?:="([^"]*)")?\]$/i.exec(s);
    if(dm){
     if(dm[1]&&el.tagName!==dm[1].toUpperCase())return false;
     const ck=dm[2].replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
     return dm[3]!==undefined?String(el.dataset?.[ck])===dm[3]:Object.hasOwn(el.dataset||{},ck);
    }
    return el.tagName===s.toUpperCase();
   };
   const mkEl=tag=>{
    const el={
     tagName:String(tag).toUpperCase(),id:'',className:'',type:'',value:'',checked:false,disabled:false,open:false,hidden:false,scrollTop:0,
     _text:'',style:{setProperty(k,v){this[k]=String(v);}},dataset:{},attrs:{},children:[],listeners:{},parentElement:null,
     get textContent(){return this.children.length?this._text+this.children.map(c=>c.textContent).join(''):this._text;},
     set textContent(v){this._text=String(v??'');this.children=[];},
     get innerText(){return this.textContent;},
     get previousElementSibling(){if(!this.parentElement)return null;const i=this.parentElement.children.indexOf(this);return i>0?this.parentElement.children[i-1]:null;},
     get isConnected(){let p=this;while(p){if(p===fDoc.body||p===fDoc.head)return true;p=p.parentElement;}return false;},
     append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){if(n.parentElement)n.parentElement.children=n.parentElement.children.filter(c=>c!==n);n.parentElement=this;this.children.push(n);}}},
     replaceChildren(...nodes){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...nodes);},
     insertAdjacentElement(pos,n){if(pos!=='afterend'||!this.parentElement)return;if(n.parentElement)n.parentElement.children=n.parentElement.children.filter(c=>c!==n);const i=this.parentElement.children.indexOf(this);n.parentElement=this.parentElement;this.parentElement.children.splice(i+1,0,n);},
     remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}},
     contains(other){let c=other;while(c){if(c===this)return true;c=c.parentElement;}return false;},
     setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v);},
     getAttribute(k){return Object.hasOwn(this.attrs,k)?this.attrs[k]:null;},
     removeAttribute(k){delete this.attrs[k];},
     getBoundingClientRect(){return {top:40,bottom:60,left:40,right:60,width:20,height:20};},
     getClientRects(){return this.tagName==='WZ-BUTTON'?[{width:100,height:30}]:[];},
     closest(sel){let c=this;while(c){if(sel.split(',').some(p=>matchesSel(c,p)))return c;c=c.parentElement;}return null;},
     focus(){},
     addEventListener(e,fn){(this.listeners[e]=this.listeners[e]||[]).push(fn);},
     dispatch(e,ev={}){const payload={target:this,defaultPrevented:false,propagationStopped:false,preventDefault(){this.defaultPrevented=true;if(ev&&ev!==this)ev.defaultPrevented=true;},stopPropagation(){this.propagationStopped=true;if(ev&&ev!==this)ev.propagationStopped=true;},...ev};for(const fn of (this.listeners[e]||[]))fn(payload);return payload;},
     click(){if(this.disabled)return;return this.dispatch('click');},
     showModal(){this.open=true;},close(){this.open=false;this.dispatch('close');},
     querySelectorAll(sel){
      const out=[];
      const walk=n=>{for(const c of n.children){if(c.tagName==='TEXT')continue;if(sel.split(',').some(p=>matchesSel(c,p)))out.push(c);walk(c);}};
      walk(this);return out;
     },
     querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    };
    return el;
   };
   const fDoc={
    hidden:false,head:null,body:null,
    createElement(t){return mkEl(t);},
    createTextNode(t){return {tagName:'TEXT',textContent:String(t),children:[],parentElement:null};},
    addEventListener(){},
    getElementById(id){return this.head.querySelector('#'+id)||this.body.querySelector('#'+id);},
    querySelectorAll(s){return [...this.head.querySelectorAll(s),...this.body.querySelectorAll(s)];},
    querySelector(s){return this.querySelectorAll(s)[0]||null;}
   };
   fDoc.head=mkEl('head');fDoc.body=mkEl('body');
   const paneEl=mkEl('div');
   const nativePanel=mkEl('div');
   const wzAnchor=mkEl('wz-button');
   wzAnchor.textContent='Modifica restrizioni';
   nativePanel.append(wzAnchor);
   fDoc.body.append(nativePanel,paneEl);

   const storeData=new Map();
   const fakeStorage={
    get length(){return storeData.size;},
    key(i){return [...storeData.keys()][i]??null;},
    getItem(k){return storeData.has(k)?storeData.get(k):null;},
    setItem(k,v){storeData.set(String(k),String(v));},
    removeItem(k){storeData.delete(k);}
   };
   const redRule={defaultType:'BLOCKED',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,isExpired:false,description:'Red Rule',timeFrames:[{startDate:'2026-12-01',endDate:'2026-12-31',fromTime:'08:00',toTime:'12:00',weekdays:['MONDAY'],timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}],vehicleRules:{}};
   const greenRule={defaultType:'BLOCKED',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,isExpired:false,description:'Green Rule',timeFrames:[{startDate:'2026-12-01',endDate:'2026-12-31',fromTime:'13:00',toTime:'16:00',weekdays:['TUESDAY'],timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}],vehicleRules:{FREE:[{vehicleTypes:['PRIVATE'],subscriptions:[],minPassengers:2,licensePlateRule:null}]}};
   const blueRule={defaultType:'TOLL',direction:'FWD',laneScope:'WHOLE_SEGMENT',laneType:null,editable:true,isExpired:false,description:'Blue Toll',timeFrames:[{startDate:'2026-12-01',endDate:'2026-12-31',fromTime:'17:00',toTime:'20:00',weekdays:['WEDNESDAY'],timeZone:'Europe/Rome',repeatYearly:false,dayAlternation:null}],vehicleRules:{FREE:[{vehicleTypes:['EV'],subscriptions:[],minPassengers:0,licensePlateRule:null}]}};
   const db=new Map([
    [951,{id:951,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(redRule)),JSON.parse(JSON.stringify(greenRule)),JSON.parse(JSON.stringify(blueRule))]}],
    [952,{id:952,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[JSON.parse(JSON.stringify(redRule))]}],
    [953,{id:953,isAtoB:true,isBtoA:true,isTwoWay:true,isDrivable:true,roadType:3,restrictions:[]}]
   ]);
   a.writeLocalPreset(fakeStorage,'Test Preset',a.buildPresetFromSegment(db.get(952),null));
   a.writeLocalCalendar(fakeStorage,{name:'Test Calendar',timeZone:'Europe/Rome',startDate:'2026-12-01',endDate:'2026-12-31',repeatYearly:false,slots:[{weekdays:['MONDAY'],allDay:false,fromTime:'08:00',toTime:'12:00'}]});
   a.upsertExpiryEntry(fakeStorage,{entryId:'exp-952',segmentId:'952',streetCity:'Via Test, Roma',country:'Italy',summary:'BLOCKED',expirationDate:'2026-12-25',status:'ACTIVE',updatedAt:new Date().toISOString()});

   let selIds=[951],saves=0,refreshFn=null;
   const warns=[];
   const fakeSdk={
    Sidebar:{registerScriptTab:async()=>({tabLabel:mkEl('span'),tabPane:paneEl})},
    Settings:{getLocale:async()=>({localeCode:'it'})},
    Editing:{getSelection:async()=>({objectType:'segment',ids:selIds}),save:()=>{saves++;},undo:async()=>{}},
    DataModel:{
     Segments:{
      getById:async({segmentId})=>db.has(segmentId)?JSON.parse(JSON.stringify(db.get(segmentId))):null,
      getAddress:async()=>({country:{id:1,name:'Italy',abbr:'IT'},street:{name:'Via Test'}}),
      hasPermissions:async()=>true,isTollSegment:async()=>false,isRoadTypeDrivable:async()=>true,
      updateSegment:async({segmentId,restrictions})=>{db.get(segmentId).restrictions=JSON.parse(JSON.stringify(restrictions)).map(r=>({...r,editable:true}));}
     },
     Countries:{getById:async()=>({restrictionSubscriptions:[]})}
    }
   };
   const sb={
    window:{},document:fDoc,localStorage:fakeStorage,
    unsafeWindow:{getWmeSdk:()=>fakeSdk,localStorage:fakeStorage,innerWidth:1280,innerHeight:800,W:{model:{segments:{getObjectById:()=>({attributes:{fwdToll:false,revToll:false}})},actionManager:{getActions:()=>[]}}}},
    console:{warn:(...args)=>warns.push(args.join(' '))},
    setTimeout,clearTimeout,setInterval:fn=>{refreshFn=fn;return 1;},
    Intl,JSON,Object,Array,Map,Set,String,Number,Boolean,Error,Promise,Date
   };
   sb.window=sb.unsafeWindow;
   vm.runInNewContext(src,sb,{filename:file});
   await new Promise(r=>setTimeout(r,35));

   const assertDialogA11y=(dlg,label)=>{
    assert.ok(dlg&&dlg.open,`${label} dialog must be open`);
    const titleId=dlg.getAttribute('aria-labelledby');
    assert.ok(titleId,`${label} dialog must have aria-labelledby`);
    const heading=dlg.querySelector('#'+titleId);
    assert.ok(heading&&heading.tagName==='H2',`${label} aria-labelledby must match an <h2> id`);
    assert.ok(dlg.querySelector('.rmg-dialog-footer'),`${label} dialog must have .rmg-dialog-footer`);
   };

   // 1. Existing restriction cards: semantic data-rmg-kind & compact .rmg-meta-row/.rmg-meta-chip <p>
   const rootEl=fDoc.getElementById('rm-guided-alpha-root');
   const cards=rootEl.querySelectorAll('.rmg-card');
   assert.equal(cards.length,3,'Segment #951 must render 3 .rmg-card items');
   assert.deepEqual(cards.map(c=>c.dataset.rmgKind),['red','green','blue'],'Cards must expose semantic red/green/blue data-rmg-kind');
   for(const c of cards){
    const metaRow=c.querySelector('.rmg-meta-row');
    assert.ok(metaRow,'Each card must render .rmg-meta-row');
    const chips=metaRow.querySelectorAll('p');
    assert.ok(chips.length>=4&&chips.every(p=>p.className==='rmg-meta-chip'),'Metadata chips must be <p class="rmg-meta-chip">');
   }

   // 2. Icon-only button aria-labels (Expiry delete + Notification Center minimize/dismiss)
   const expDel=rootEl.querySelector('[data-guided-exp-del-btn]');
   assert.ok(expDel&&expDel.getAttribute('aria-label'),'Expiry delete icon button must have aria-label');
   const notifMin=fDoc.querySelector('[data-guided-notif-min="true"]');
   const notifClose=fDoc.querySelector('[data-guided-notif-dismiss="true"]');
   assert.ok(notifMin&&notifMin.getAttribute('aria-label'),'Notification minimize button must have aria-label');
   assert.ok(notifClose&&notifClose.getAttribute('aria-label'),'Notification dismiss button must have aria-label');

   // 3. Tooltip ? badge click isolation (calls preventDefault + stopPropagation & shows tooltip)
   const helpBadge=rootEl.querySelector('.rmg-help');
   assert.ok(helpBadge,'Sidebar must include .rmg-help tooltip badge');
   const tipEv=helpBadge.dispatch('click');
   assert.equal(tipEv.defaultPrevented,true,'? badge click must call preventDefault()');
   assert.equal(tipEv.propagationStopped,true,'? badge click must call stopPropagation()');
   const floatTip=fDoc.getElementById('rm-guided-alpha-tooltip');
   assert.ok(floatTip&&floatTip.dataset.visible==='true','? badge click must show floating tooltip');

   // 4. Unified single EDIT nav bar & Back scrollTop reset on segment #952
   selIds=[952];
   await refreshFn();
   await new Promise(r=>setTimeout(r,20));
   rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch_existing[0]).click();
   await new Promise(r=>setTimeout(r,25));
   let dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assertDialogA11y(dlg,'openWizard EDIT');
   assert.equal(dlg.querySelectorAll('[data-guided-edit-nav="true"]').length,1,'EDIT mode must render exactly 1 unified nav bar');
   assert.ok(dlg.querySelector('[data-guided-progress-bar="true"]'),'EDIT nav bar must reuse progress bar');
   assert.equal(dlg.querySelectorAll('.rmg-progress-hint').length,1,'EDIT nav bar must show 1 .rmg-progress-hint');
   assert.equal(dlg.querySelectorAll('[data-guided-edit-step="7"]').length,1,'Step 7 quick-jump pill must appear only once');
   dlg.querySelector('[data-guided-edit-step="7"]').click();
   await new Promise(r=>setTimeout(r,20));
   dlg.scrollTop=180;
   dlg.querySelectorAll('button').find(b=>b.textContent===a.labels.back[0]).click();
   await new Promise(r=>setTimeout(r,20));
   assert.equal(dlg.scrollTop,0,'Wizard Back button must reset dialog.scrollTop to 0');
   dlg.close();

   // 5. Single-segment openDeletePreview & openQuickDeletePreview use danger red button + a11y + footer
   const cardDelBtn=rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.delete_preview_btn[0]);
   assert.ok(cardDelBtn,'Card delete button must exist on #952');
   cardDelBtn.click();
   await new Promise(r=>setTimeout(r,25));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assertDialogA11y(dlg,'openDeletePreview');
   let applyBtn=dlg.querySelector('[data-guided-apply-btn="true"]');
   assert.ok(applyBtn&&applyBtn.className.includes('rmg-btn-danger')&&!applyBtn.className.includes('rmg-btn-success'),'Single-segment openDeletePreview apply button must use rmg-btn-danger');
   dlg.close();

   const quickDelBtn=rootEl.querySelector('[data-guided-single-delete-btn="true"]');
   assert.ok(quickDelBtn,'Sidebar quick delete button must exist on #952');
   quickDelBtn.click();
   await new Promise(r=>setTimeout(r,25));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   assertDialogA11y(dlg,'openQuickDeletePreview');
   applyBtn=dlg.querySelector('[data-guided-apply-btn="true"]');
   assert.ok(applyBtn&&applyBtn.className.includes('rmg-btn-danger')&&!applyBtn.className.includes('rmg-btn-success'),'Single-segment openQuickDeletePreview apply button must use rmg-btn-danger');
   dlg.close();

   // 6. IME-safe Enter submit on inline Save-as-preset input
   const spToggle=rootEl.querySelector('[data-guided-save-single-preset="1"]');
   assert.ok(spToggle,'Single-row save-as-preset toggle must exist');
   assert.equal(spToggle.getAttribute('aria-expanded'),'false','Preset toggle must start aria-expanded=false');
   spToggle.click();
   assert.equal(spToggle.getAttribute('aria-expanded'),'true','Preset toggle must flip aria-expanded=true when opened');
   const spInp=rootEl.querySelector('[data-guided-single-preset-name="1"]');
   assert.ok(spInp&&spInp.getAttribute('aria-label'),'Inline preset input must have aria-label');
   spInp.value='IME Test Preset';
   spInp.dispatch('keydown',{key:'Enter',isComposing:true});
   await new Promise(r=>setTimeout(r,15));
   assert.equal(a.listLocalPresets(fakeStorage).includes('IME Test Preset'),false,'Enter during IME composition must NOT save preset');
   spInp.dispatch('keydown',{key:'Enter',isComposing:false});
   await new Promise(r=>setTimeout(r,15));
   assert.equal(a.listLocalPresets(fakeStorage).includes('IME Test Preset'),true,'Enter outside IME composition must save preset');

   // 7. Remaining dialog a11y + sticky footer checks
   const presetSel=rootEl.querySelector('[data-guided-preset-select="true"]');
   presetSel.value='Test Preset';presetSel.dispatch('change');
   await new Promise(r=>setTimeout(r,15));
   rootEl.querySelector('[data-guided-preset-apply-btn="true"]').click();
   await new Promise(r=>setTimeout(r,25));
   assertDialogA11y(fDoc.getElementById('rm-guided-alpha-dialog'),'openPresetApplyPreview');
   fDoc.getElementById('rm-guided-alpha-dialog').close();

   const calList=a.listLocalCalendars(fakeStorage);
   const calSel=rootEl.querySelector('[data-guided-calendar-select="true"]');
   calSel.value=calList[0].id;calSel.dispatch('change');
   await new Promise(r=>setTimeout(r,15));
   rootEl.querySelector('[data-guided-calendar-apply-btn="true"]').click();
   await new Promise(r=>setTimeout(r,25));
   assertDialogA11y(fDoc.getElementById('rm-guided-alpha-dialog'),'openCalendarOnlyApplyPreview');
   fDoc.getElementById('rm-guided-alpha-dialog').close();

   rootEl.querySelector('[data-guided-calendar-new-btn="true"]').click();
   await new Promise(r=>setTimeout(r,25));
   assertDialogA11y(fDoc.getElementById('rm-guided-alpha-dialog'),'openCalendarEditor');
   fDoc.getElementById('rm-guided-alpha-dialog').close();

   rootEl.querySelector('[data-guided-exp-setup-btn="true"]').click();
   await new Promise(r=>setTimeout(r,25));
   assertDialogA11y(fDoc.getElementById('rm-guided-alpha-dialog'),'openExpirySheetSetupDialog');
   fDoc.getElementById('rm-guided-alpha-dialog').close();

   // 8. Step 4 Red live status pill updates when vehicle checkbox toggles
   selIds=[953];
   await refreshFn();
   await new Promise(r=>setTimeout(r,20));
   rootEl.querySelectorAll('button').find(b=>b.textContent===a.labels.launch[0]).click();
   await new Promise(r=>setTimeout(r,25));
   dlg=fDoc.getElementById('rm-guided-alpha-dialog');
   const fwdRadio=dlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='FWD');
   fwdRadio.checked=true;fwdRadio.dispatch('change');
   const segRadio=dlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='segment');
   segRadio.checked=true;segRadio.dispatch('change');
   dlg.querySelector('[data-guided-next="true"]').click();
   await new Promise(r=>setTimeout(r,20));
   const redRadio=dlg.querySelectorAll('input').find(i=>i.type==='radio'&&i.value==='BLOCKED');
   redRadio.checked=true;redRadio.dispatch('change');
   dlg.querySelector('[data-guided-next="true"]').click();
   await new Promise(r=>setTimeout(r,20));
   const redLive=dlg.querySelector('[data-guided-red-live-status="true"]');
   assert.ok(redLive&&redLive.getAttribute('role')==='status','Step 4 Red must render live status pill with role=status');
   const beforeLive=redLive.textContent;
   const firstVehCb=dlg.querySelectorAll('input').find(i=>i.type==='checkbox'&&i.closest('.rmg-check-card'));
   assert.ok(firstVehCb,'Step 4 Red vehicle checkboxes must be wrapped in .rmg-check-card');
   firstVehCb.checked=true;firstVehCb.dispatch('change');
   await new Promise(r=>setTimeout(r,15));
   const redLiveAfter=dlg.querySelector('[data-guided-red-live-status="true"]');
   assert.ok(redLiveAfter&&redLiveAfter.dataset.tone==='warn','Step 4 Red live status pill must switch tone to warn when a vehicle is selected');
   assert.notEqual(redLiveAfter.textContent,beforeLive,'Step 4 Red live status pill must update when toggling vehicle');
   dlg.close();

   assert.equal(saves,0,'4.0.19 tests must NEVER call Editing.save');
   assert.equal(warns.length,0,'Zero warnings allowed in 4.0.19-alpha.1 fake-DOM tests: '+warns.join(' | '));
  })();
 }
 // 4.0.1: shared theme checks (also run on the stable by tests/validate.cjs).
 require('./lib/theme-checks.cjs').runThemeChecks(a,src,'alpha');
 require('./lib/update-notice-checks.cjs').runUpdateNoticeChecks(a,src,'alpha');
 require('./lib/holiday-mode-checks.cjs').runHolidayModeChecks(a,'alpha');
 console.log('PASS: guided alpha vehicle requirement, alphabetic permit autocomplete and read-only guards');
})().catch(e=>{console.error(e);process.exitCode=1;});
