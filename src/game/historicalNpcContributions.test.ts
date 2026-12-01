import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {activateHistoricalAdministration,toggleHistoricalNpcContributions,historicalNpcContributionsYear} from './historicalAdministration';
import {decodeSave,encodeSave} from './storage';
import {adoptChild,heirs,inherit} from './family';
function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,year:-2334,day:1,character:{...g.character,bornYear:-2359,wealth:100},world:{...g.world,currentCity:'ur' as const},family:{...g.family,members:g.family.members.map((p,i)=>({...p,deathYear:undefined,currentCity:i===0?'ur' as const:i===1?'nekhen' as const:null,character:{...p.character,bornYear:-2364,wealth:5,stats:{...p.character.stats,health:80}}}))}};return activateHistoricalAdministration(g).game;}
test('opt-in contributions transfer real NPC supplies to separate state treasuries and chronicle',()=>{
 let g=setup();assert.equal(historicalNpcContributionsYear(g),g);g=toggleHistoricalNpcContributions(g,true).game;const before=JSON.stringify(g),next=historicalNpcContributionsYear(g);assert.equal(JSON.stringify(g),before);assert.deepEqual(next.family.members.map(p=>p.character.wealth),[4,4,5]);assert.equal(next.world.historicalAdministration!.treasury.akkad,1);assert.equal(next.world.historicalAdministration!.treasury.egyptOld,1);assert.equal(next.character.wealth,g.character.wealth);const entries=next.entries.filter(e=>e.category==='ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ'&&e.text.includes('Родственники-NPC'));assert.equal(entries.length,2);assert.deepEqual(entries.flatMap(e=>e.personIds??[]).sort(),g.family.members.slice(0,2).map(p=>p.id).sort());const restored=decodeSave(encodeSave(next));assert.ok(restored);assert.equal(restored.world.historicalAdministration?.npcContributions,true);
});
test('excluded travellers, minors, dead, unknown cities, poor and full treasuries do not pay',()=>{
 let g=toggleHistoricalNpcContributions(setup(),true).game;const [a,b]=g.family.members;assert.equal(historicalNpcContributionsYear(g,new Set([a.id,b.id])),g);
 for(const mutate of [(p:any)=>p.deathYear=g.year,(p:any)=>p.character.stats.health=0,(p:any)=>p.currentCity=null,(p:any)=>p.currentCity='byblos',(p:any)=>p.character.bornYear=g.year-17,(p:any)=>p.character.wealth=0]){const next:any=JSON.parse(JSON.stringify(g));next.family.members=next.family.members.slice(0,1);mutate(next.family.members[0]);assert.equal(historicalNpcContributionsYear(next),next);}
 g={...g,family:{...g.family,members:[a]},world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,akkad:1000000}}}};assert.equal(historicalNpcContributionsYear(g),g);
});
test('yearly engine runs NPC contributions after player contribution and supports old saves',()=>{
 let g=toggleHistoricalNpcContributions(setup(),true).game;g={...g,day:360};g=advance(g,1,{events:false});assert.equal(g.world.historicalAdministration?.treasury.akkad,3);assert.equal(g.world.historicalAdministration?.treasury.egyptOld,1);assert.ok(decodeSave(encodeSave(g)));g=toggleHistoricalNpcContributions(g,false).game;assert.equal(historicalNpcContributionsYear(g),g);assert.ok(toggleHistoricalNpcContributions(g,false).error);
 const legacy:any=JSON.parse(JSON.stringify(setup()));assert.equal(decodeSave(JSON.stringify({version:1,game:legacy}))?.world.historicalAdministration?.npcContributions,undefined);legacy.world.historicalAdministration.npcContributions='yes';assert.equal(decodeSave(JSON.stringify({version:1,game:legacy})),null);
});

test('NPC contribution setting and balances persist after succession',()=>{
 let g=toggleHistoricalNpcContributions(setup(),true).game;g=adoptChild(g).game;const heir=heirs(g)[0].id;g=historicalNpcContributionsYear(g);const treasury={...g.world.historicalAdministration!.treasury};g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;assert.equal(g.world.historicalAdministration?.npcContributions,true);assert.deepEqual(g.world.historicalAdministration?.treasury,treasury);assert.ok(decodeSave(encodeSave(g)));
});
test('unrepresentable personal deductions never mint NPC treasury contributions',()=>{
 let g=toggleHistoricalNpcContributions(setup(),true).game;g={...g,family:{...g.family,members:g.family.members.map((p,i)=>({...p,character:{...p.character,wealth:i===0?1e16:0}}))}};
 assert.ok(decodeSave(encodeSave(g)));assert.equal(historicalNpcContributionsYear(g),g);
});
