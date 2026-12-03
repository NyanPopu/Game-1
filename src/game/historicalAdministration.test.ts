import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {activateHistoricalAdministration,historicalAdministrationYear,historicalRelief,historicalStateAt,historicalProject} from './historicalAdministration';
import {activatePolitics} from './politics';
import {activateEpidemics} from './epidemics';
import {tradeBuyPrice} from './trade';
import {improveCity} from './cityDevelopment';
import {decodeSave,encodeSave} from './storage';
import {adoptChild,heirs,inherit} from './family';

function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,year:-2334,day:1,character:{...g.character,bornYear:-2359,wealth:100,stats:{...g.character.stats,energy:100}},world:{...g.world,currentCity:'ur' as const}};return activateHistoricalAdministration(g).game;}
test('historical windows are inclusive and confined to three cities',()=>{
 for(const city of ['ur','uruk','lagash'] as const){assert.equal(historicalStateAt(-2335,city),null);assert.equal(historicalStateAt(-2334,city),'akkad');assert.equal(historicalStateAt(-2154,city),'akkad');assert.equal(historicalStateAt(-2153,city),null);assert.equal(historicalStateAt(-2112,city),'ur3');assert.equal(historicalStateAt(-2004,city),'ur3');assert.equal(historicalStateAt(-2003,city),null);}
 for(const city of ['susa','byblos','memphis','nekhen'] as const)assert.equal(historicalStateAt(-2200,city),null);assert.equal(historicalStateAt(-2200.5,'ur'),null);
});
test('yearly contribution, relief and save have real bounded effects',()=>{
 let g=setup();assert.ok(g.world.historicalAdministration);g={...g,day:360};const old=g.character.wealth;g=advance(g,1,{events:false});assert.equal(g.character.wealth,old-2);assert.equal(g.world.historicalAdministration?.treasury.akkad,2);assert.ok(g.entries.some(e=>e.category==='ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ'&&e.text.includes('взнос')));assert.ok(historicalRelief(g).error);
 g={...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,akkad:10}}}};const before=g.world.cities.find(c=>c.id==='ur')!.population;const result=historicalRelief(g);assert.equal(result.error,undefined);g=result.game;assert.equal(g.world.cities.find(c=>c.id==='ur')!.population,before+10);assert.equal(g.world.historicalAdministration?.treasury.akkad,0);assert.equal(g.character.stats.energy,92);assert.ok(historicalRelief(g).error);assert.ok(decodeSave(encodeSave(g)));
});
test('contributions exclude travellers, children, death and states outside their window',()=>{
 let g=setup();assert.equal(historicalAdministrationYear(g,true),g);assert.equal(historicalAdministrationYear({...g,year:-2153}).world.historicalAdministration?.treasury.akkad,0);assert.equal(historicalAdministrationYear({...g,character:{...g.character,bornYear:g.year-11}}).world.historicalAdministration?.treasury.akkad,0);assert.equal(historicalAdministrationYear({...g,family:{...g.family,playerDeathYear:g.year}}).world.historicalAdministration?.treasury.akkad,0);
 const poor={...g,character:{...g.character,wealth:1}},paid=historicalAdministrationYear(poor);assert.equal(paid.character.wealth,0);assert.equal(paid.world.historicalAdministration?.treasury.akkad,1);
});
test('historical administration remains separate from fictional politics and survives succession',()=>{
 let g=setup();g=activatePolitics(g).game;g=activateEpidemics(g).game;g=adoptChild(g).game;const heir=heirs(g)[0].id;g=historicalAdministrationYear(g);const treasury=g.world.historicalAdministration?.treasury.akkad;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;assert.equal(g.world.historicalAdministration?.treasury.akkad,treasury);assert.ok(g.world.politics);assert.ok(g.world.epidemics);assert.ok(decodeSave(encodeSave(g)));
});
test('legacy saves default to disabled; malformed treasury and dates are rejected',()=>{
 assert.equal(decodeSave(encodeSave(createGame()))?.world.historicalAdministration,undefined);const g=setup();for(const change of [(a:any)=>a.startedYear=g.year+1,(a:any)=>a.treasury.akkad=-1,(a:any)=>a.treasury.ur3=1.5,(a:any)=>a.treasury.other=1,(a:any)=>a.lastAidYear=g.year+1]){const raw:any=JSON.parse(JSON.stringify(g));change(raw.world.historicalAdministration);assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);}
});

test('Egyptian periods have inclusive approximate boundaries and no rule in intermediate gaps',()=>{
 for(const city of ['nekhen','memphis'] as const){for(const [year,expected] of [[-2701,null],[-2700,'egyptOld'],[-2201,'egyptOld'],[-2200,null],[-2056,null],[-2055,'egyptMiddle'],[-1651,'egyptMiddle'],[-1650,null],[-1551,null],[-1550,'egyptNew'],[-1070,'egyptNew'],[-1069,null]] as const)assert.equal(historicalStateAt(year,city),expected,`${city}: ${year}`);}
 assert.equal(historicalStateAt(-2010,'ur'),'ur3');assert.equal(historicalStateAt(-2000,'susa'),null);
});
test('Egyptian aid and annual contribution affect only the active period treasury',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,year:-2600,day:360,character:{...g.character,bornYear:-2625,wealth:100,stats:{...g.character.stats,energy:100}}};g=activateHistoricalAdministration(g).game;
 g=advance(g,1,{events:false});assert.equal(g.world.historicalAdministration?.treasury.egyptOld,2);assert.equal(g.world.historicalAdministration?.treasury.akkad,0);
 g={...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,egyptOld:10}}}};const pop=g.world.cities.find(c=>c.id==='nekhen')!.population;g=historicalRelief(g).game;assert.equal(g.world.cities.find(c=>c.id==='nekhen')!.population,pop+10);assert.equal(g.world.historicalAdministration?.treasury.egyptOld,0);assert.ok(decodeSave(encodeSave(g)));
});
test('old administration saves migrate only the original exact treasury shape',()=>{
 const raw:any=JSON.parse(JSON.stringify(setup()));raw.world.historicalAdministration.treasury={akkad:7,ur3:3};const migrated=decodeSave(JSON.stringify({version:1,game:raw}));assert.ok(migrated);assert.deepEqual(migrated.world.historicalAdministration?.treasury,{akkad:7,ur3:3,egyptOld:0,egyptMiddle:0,egyptNew:0,elamMiddle:0});assert.ok(decodeSave(encodeSave(migrated)));
 raw.world.historicalAdministration.treasury={akkad:7,ur3:3,egyptOld:1};assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);raw.world.historicalAdministration.treasury={akkad:7,other:3};assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
});

test('treasury funds the same city improvements and alters real market prices',()=>{
 let g=setup();g={...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,akkad:100}}}};const before=JSON.stringify(g),price=tradeBuyPrice(g,'grain'),wealth=g.character.wealth;
 const result=historicalProject(g,'irrigation');assert.equal(result.error,undefined);assert.equal(JSON.stringify(g),before);g=result.game;assert.equal(g.world.cities.find(c=>c.id==='ur')!.infrastructure.irrigation,1);assert.equal(g.world.historicalAdministration?.treasury.akkad,76);assert.equal(g.character.wealth,wealth);assert.equal(g.character.stats.energy,90);assert.equal(tradeBuyPrice(g,'grain'),price-1);assert.ok(g.achievements.unlocked.some(a=>a.id==='city_project'));assert.ok(historicalRelief(g).error);assert.ok(historicalProject(g,'market').error);assert.ok(decodeSave(encodeSave(g)));
});
test('ordinary projects and historical projects share infrastructure; annual limit is shared with relief',()=>{
 let g=setup();g=improveCity(g,'ur','market').game;g={...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,akkad:200}}}};g=historicalProject(g,'market').game;assert.equal(g.world.cities.find(c=>c.id==='ur')!.infrastructure.market,2);assert.equal(g.world.historicalAdministration?.treasury.akkad,128);
 let other=setup();other={...other,world:{...other.world,historicalAdministration:{...other.world.historicalAdministration!,treasury:{...other.world.historicalAdministration!.treasury,akkad:200}}}};other=historicalRelief(other).game;assert.ok(historicalProject(other,'market').error);
});
test('projects reject invalid, unaffordable, underage, capped, pending and unavailable requests atomically',()=>{
 const g=setup(),full={...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,akkad:200}},cities:g.world.cities.map(c=>c.id==='ur'?{...c,infrastructure:{...c.infrastructure,market:3}}:c)}};
 const cases:[[typeof g,string],...Array<[typeof g,string]>]=[[g,'irrigation'],[full,'market'],[full,'toString'],[{...full,events:{...full.events,pending:{id:'festival',year:full.year}}},'irrigation'],[{...full,character:{...full.character,bornYear:full.year-17}},'irrigation'],[{...full,character:{...full.character,stats:{...full.character.stats,energy:9}}},'irrigation'],[{...full,year:-2153},'irrigation']];
 for(const [state,id] of cases){const result=historicalProject(state,id as any);assert.ok(result.error);assert.equal(result.game,state);}
});
test('annual player contributions require an exact personal debit',()=>{
 let g=setup();g={...g,character:{...g.character,wealth:1e17}};assert.ok(decodeSave(encodeSave(g)));assert.equal(historicalAdministrationYear(g),g);
});
