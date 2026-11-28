import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {activatePolitics,joinPolity,leavePolity,mediatePolities,fundRelief,politicsYear} from './politics';
import {journeyQuote} from './world';
import {tradeBuyPriceAt,cargoPlan} from './trade';
import {adoptChild,heirs,inherit} from './family';
import {decodeSave,encodeSave} from './storage';

function setup(){let g=advance(createGame(),25*360,{events:false});return {...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};}
test('activation is explicit, old saves remain unchanged, membership and treasury persist',()=>{
 const g=setup();assert.equal(g.world.politics,undefined);assert.equal(decodeSave(encodeSave(g))?.world.politics,undefined);
 const active=activatePolitics(g).game;assert.ok(activatePolitics(active).error);const joined=joinPolity(active).game;assert.equal(joined.world.politics?.allegiance?.polity,'nile');assert.ok(joinPolity(joined).error);
 const restored=decodeSave(encodeSave(joined))!;assert.equal(restored.world.politics?.treasury.nile,50);const next=advance(restored,360,{events:false});assert.equal(next.character.wealth,joined.character.wealth-2);assert.equal(next.world.politics?.treasury.nile,55);assert.equal(leavePolity(next).game.world.politics?.allegiance,null);
});
test('fictional conflict has bounded duration, consequences, costs and recovery',()=>{
 let g=activatePolitics(setup()).game;g={...g,seed:23};const peacePrices=tradeBuyPriceAt(g,'uruk','grain'),peaceQuote=journeyQuote(g,'uruk'),population=g.world.cities[0].population;
 g=politicsYear(g);assert.equal(g.world.politics?.warYears,3);assert.ok(g.world.cities[0].population<population);assert.equal(tradeBuyPriceAt(g,'uruk','grain'),peacePrices+2);assert.equal(journeyQuote(g,'uruk').cost,peaceQuote.cost+4);assert.equal(journeyQuote(g,'uruk').days,peaceQuote.days+15);
 assert.equal(cargoPlan({...g,day:360},'uruk').arrivalYear,g.year+1);
 g=politicsYear({...g,seed:1});assert.equal(g.world.politics?.warYears,2);g=politicsYear(g);assert.equal(g.world.politics?.warYears,1);g=politicsYear(g);assert.equal(g.world.politics?.warYears,0);assert.ok(g.entries.some(e=>e.text.includes('перемирием')));assert.ok(decodeSave(encodeSave(g)));
});
test('mediation ends war at threshold and relief consumes local treasury, with annual limit',()=>{
 let g=joinPolity(activatePolitics(setup()).game).game;g={...g,world:{...g.world,politics:{...g.world.politics!,warYears:2,relation:45}}};const wealth=g.character.wealth;
 const mediated=mediatePolities(g);assert.equal(mediated.error,undefined);g=mediated.game;assert.equal(g.world.politics?.warYears,0);assert.equal(g.world.politics?.relation,65);assert.equal(g.character.wealth,wealth-10);assert.ok(fundRelief(g).error);
 g=advance(g,360,{events:false});const population=g.world.cities[0].population,treasury=g.world.politics!.treasury.nile;const aid=fundRelief(g);assert.equal(aid.error,undefined);assert.equal(aid.game.world.cities[0].population,population+20);assert.equal(aid.game.world.politics!.treasury.nile,treasury-25);assert.ok(mediatePolities(aid.game).error);
});
test('political actions reject invalid state, age, resources, remote region and pending events',()=>{
 const base=setup(),active=activatePolitics(base).game;assert.ok(joinPolity({...active,character:{...active.character,bornYear:active.year-10}}).error);assert.ok(joinPolity({...active,events:{...active.events,pending:{id:'festival',year:active.year}}}).error);assert.ok(activatePolitics({...base,year:-1000}).error);
 const joined=joinPolity(active).game;const poor={...joined,character:{...joined.character,wealth:0}};assert.ok(mediatePolities(poor).error);const remote=journey(joined,'uruk').game;assert.ok(mediatePolities(remote).error);assert.ok(fundRelief({...joined,world:{...joined.world,politics:{...joined.world.politics!,treasury:{nile:0,mesopotamia:50}}}}).error);
});
test('succession clears personal membership without erasing political history',()=>{
 let g=setup();g=adoptChild(g).game;const id=heirs(g)[0].id;g=joinPolity(activatePolitics(g).game).game;const prior=g.world.politics!;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;assert.equal(g.world.politics?.allegiance,null);assert.equal(g.world.politics?.relation,prior.relation);assert.equal(g.world.politics?.treasury.nile,prior.treasury.nile);assert.ok(decodeSave(encodeSave(g)));
});
test('malformed political saves rejected instead of silently rewriting history',()=>{
 const g=joinPolity(activatePolitics(setup()).game).game;for(const change of [(p:any)=>p.relation=101,(p:any)=>p.warYears=4,(p:any)=>p.treasury.nile=-1,(p:any)=>p.startedYear=g.year+1,(p:any)=>p.allegiance.personId='fake',(p:any)=>p.lastActionYear=g.year+1]){const raw:any=JSON.parse(JSON.stringify(g));change(raw.world.politics);assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);}
});

test('preparing a settlement reduces only its next annual war losses, persists, and cannot be repeated',async()=>{
 const {prepareDefense}=await import('./politics');let g=activatePolitics(setup()).game;g={...g,day:360,world:{...g.world,politics:{...g.world.politics!,warYears:3}}};const before=g;const prepared=prepareDefense(g);assert.equal(prepared.error,undefined);assert.equal(prepared.game.character.wealth,g.character.wealth-6);assert.equal(prepared.game.character.stats.energy,g.character.stats.energy-15);assert.ok(prepareDefense(prepared.game).error);
 const persisted=decodeSave(encodeSave(prepared.game))!;assert.equal(persisted.world.cities[0].defenseYear,g.year+1);const safe=advance(persisted,1,{events:false}),normal=advance(before,1,{events:false});assert.ok(safe.world.cities[0].population>normal.world.cities[0].population);assert.equal(safe.world.cities[1].population,normal.world.cities[1].population);
 const raw:any=JSON.parse(JSON.stringify(prepared.game));raw.world.cities[0].defenseYear=g.year+2;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
 assert.ok(prepareDefense({...g,world:{...g.world,politics:{...g.world.politics!,warYears:1}}}).error);assert.ok(prepareDefense({...g,year:-1001}).error);
});
test('political simulation and effects stop after first epoch without discarding history',()=>{
 let g=activatePolitics(setup()).game;g={...g,year:-1001,day:360,character:{...g.character,bornYear:-1020},world:{...g.world,politics:{...g.world.politics!,warYears:2}}};const frozen=JSON.stringify(g.world.politics);g=advance(g,1,{events:false});assert.equal(g.year,-1000);assert.equal(JSON.stringify(g.world.politics),frozen);assert.ok(decodeSave(encodeSave(g)));
});
