import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {improveCity} from './cityDevelopment';
import {seekTreatment,treatmentCost,treatmentError,treatmentRecovery} from './healthcare';
import {adoptChild,heirs,inherit} from './family';
import {decodeSave,encodeSave} from './storage';

function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,health:50,energy:100}}};return improveCity(g,'nekhen','healing').game;}
test('paid treatment is local, capped, recorded and limited per day',()=>{
 let g=setup();const before=g;assert.equal(treatmentRecovery(g,'nekhen'),10);
 const result=seekTreatment(g,'nekhen');assert.equal(result.error,undefined);g=result.game;
 assert.equal(g.character.stats.health,60);assert.equal(g.character.wealth,before.character.wealth-treatmentCost);assert.equal(before.character.stats.health,50);
 assert.equal(g.entries[0].category,'ЗДОРОВЬЕ');assert.deepEqual(g.entries[0].personIds,[g.family.playerId]);assert.ok(treatmentError(g,'nekhen'));
 g=decodeSave(encodeSave(g))!;assert.ok(seekTreatment(g,'nekhen').error);g=advance(g,1,{events:false});assert.equal(seekTreatment(g,'nekhen').error,undefined);
 const almostFull={...g,character:{...g.character,stats:{...g.character.stats,health:99}}};assert.equal(seekTreatment(almostFull,'nekhen').game.character.stats.health,100);
});
test('requires project, resources, local presence, life and supported era',()=>{
 const g=setup(),cases=[
  {...g,character:{...g.character,wealth:5}},
  {...g,character:{...g.character,stats:{...g.character.stats,health:100}}},
  {...g,family:{...g.family,playerDeathYear:g.year}},
  {...g,character:{...g.character,stats:{...g.character.stats,health:0}}},
  {...g,events:{...g.events,pending:{id:'x',year:g.year}}},
  {...g,year:-1000},
  {...g,world:{...g.world,cities:g.world.cities.map(c=>c.id==='nekhen'?{...c,infrastructure:{...c.infrastructure,healing:0}}:c)}}
 ];
 for(const state of cases){const result=seekTreatment(state,'nekhen');assert.ok(result.error);assert.equal(result.game,state);}
 assert.ok(seekTreatment(g,'uruk').error);assert.ok(seekTreatment(g,'toString' as any).error);
 const moved=journey(g,'uruk');assert.equal(moved.error,undefined);assert.ok(seekTreatment(moved.game,'uruk').error);
});
test('treatment cooldown belongs to the person, not an heir',()=>{
 let g=setup();g=adoptChild(g).game;const id=heirs(g)[0].id;g=seekTreatment(g,'nekhen').game;
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;assert.equal(g.world.lastTreatment?.personId,'p1');
 assert.ok(decodeSave(encodeSave(g)));assert.equal(seekTreatment(g,'nekhen').error,undefined);assert.equal(seekTreatment(g,'nekhen').game.world.lastTreatment?.personId,id);
});
test('legacy saves receive empty treatment state and malformed records are rejected',()=>{
 const g=setup(),old:any=JSON.parse(JSON.stringify(g));delete old.world.lastTreatment;
 assert.equal(decodeSave(JSON.stringify({version:1,game:old}))?.world.lastTreatment,null);
 for(const record of [{personId:'missing',year:g.year,day:g.day},{personId:'p1',year:0,day:1},{personId:'p1',year:g.year,day:361},{personId:'p1',year:g.year+1,day:1},{personId:'p1',year:g.year,day:g.day+1}]){
  old.world.lastTreatment=record;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);
 }
});

test('care transfers resources into a real relative health gain and retains the yearly limit',async()=>{
 const {careForRelative}=await import('./healthcare');let g=setup();const target=g.family.members.find(p=>p.id==='p2')!,old=g;
 const result=careForRelative(g,'p2');assert.equal(result.error,undefined);g=result.game;
 assert.equal(g.family.members.find(p=>p.id==='p2')!.character.stats.health,target.character.stats.health+10);
 assert.equal(g.character.wealth,old.character.wealth-6);assert.equal(g.character.stats.energy,old.character.stats.energy-8);assert.equal(old.family.members.find(p=>p.id==='p2')!.character.stats.health,target.character.stats.health);
 assert.deepEqual(g.entries[0].personIds,['p1','p2']);assert.equal(g.entries[0].category,'ЗДОРОВЬЕ');assert.ok(careForRelative(g,'p2').error);
 g=decodeSave(encodeSave(g))!;assert.ok(careForRelative(g,'p2').error);assert.equal(careForRelative(g,'p3').error,undefined);
 g=advance(g,360,{events:false});assert.equal(careForRelative(g,'p2').error,undefined);
});
test('relative care validates life, resources, health, age, location model and era',async()=>{
 const {careForRelative}=await import('./healthcare');const g=setup(),p=g.family.members.find(p=>p.id==='p2')!;
 const replace=(person:typeof p)=>({...g,family:{...g.family,members:g.family.members.map(x=>x.id===p.id?person:x)}});
 const cases=[
  {...g,character:{...g.character,wealth:5}}, {...g,character:{...g.character,stats:{...g.character.stats,energy:7}}},
  {...g,character:{...g.character,bornYear:g.year-10}}, {...g,family:{...g.family,playerDeathYear:g.year}},
  {...g,events:{...g.events,pending:{id:'x',year:g.year}}}, {...g,year:-1000},
  replace({...p,deathYear:g.year}),replace({...p,character:{...p.character,stats:{...p.character.stats,health:100}}}),
  {...g,world:{...g.world,currentCity:'uruk' as const}}
 ];
 for(const state of cases){const result=careForRelative(state,'p2');assert.ok(result.error);assert.equal(result.game,state);}
 assert.ok(careForRelative(g,'missing').error);
});
test('cared-for descendants retain health on inheritance and old saves migrate without fabricated care',async()=>{
 const {careForRelative}=await import('./healthcare');let g=setup();g=adoptChild(g).game;const id=heirs(g)[0].id;
 const before=g.family.members.find(p=>p.id===id)!.character.stats.health;g=careForRelative(g,id).game;const child=g.family.members.find(p=>p.id===id)!;assert.equal(child.character.stats.health,before+10);
 const old:any=JSON.parse(JSON.stringify(g));delete old.family.members.find((p:any)=>p.id===id).lastCareYear;
 assert.ok(decodeSave(JSON.stringify({version:1,game:old})));old.family.members.find((p:any)=>p.id===id).lastCareYear=g.year+1;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;assert.equal(g.character.stats.health,child.character.stats.health);assert.ok(decodeSave(encodeSave(g)));
});

test('relative care preview matches the actual capped effect at each project level',async()=>{
 const {relativeCareRecovery,relativeCareError,careForRelative}=await import('./healthcare');
 for(const level of [0,1,2,3])for(const health of [40,99,100]){
  const base=setup();const g={...base,world:{...base.world,cities:base.world.cities.map(c=>c.id==='nekhen'?{...c,infrastructure:{...c.infrastructure,healing:level}}:c)},family:{...base.family,members:base.family.members.map(p=>p.id==='p2'?{...p,character:{...p.character,stats:{...p.character.stats,health}}}:p)}};
  const expected=level?Math.min(100-health,8+2*level):0;
  assert.equal(relativeCareRecovery(g,'p2'),expected);assert.equal(relativeCareRecovery(g,'unknown'),0);
  const result=careForRelative(g,'p2');assert.equal(result.error,relativeCareError(g,'p2'));
  if(!result.error)assert.equal(result.game.family.members.find(p=>p.id==='p2')!.character.stats.health-health,expected);
 }
});
test('care cannot predate the relative’s birth in imported saves',()=>{
 const g=setup(),old:any=JSON.parse(JSON.stringify(g));const person=old.family.members[0];person.lastCareYear=person.character.bornYear-1;
 assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);
});

test('relative care restriction survives a change of caregiver and save/load',async()=>{
 const {careForRelative,relativeCareError}=await import('./healthcare');
 let g=setup();g=adoptChild(g).game;const heir=heirs(g)[0].id;g=careForRelative(g,'p2').game;
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;
 // The heir is a child; make the year advance naturally so the age restriction is checked separately.
 assert.equal(g.family.members.find(p=>p.id==='p2')?.lastCareYear,g.year);
 assert.ok(relativeCareError(g,'p2'));assert.equal(careForRelative(g,'p2').game,g);
});
