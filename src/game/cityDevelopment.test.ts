import {newspaperEntries} from './world';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance as advanceWithoutEvents,createGame,journey} from './engine';
import {improveCity,improvementCost} from './cityDevelopment';
import {assetIncome,buyAsset,price} from './economy';
import {load,save} from './storage';

test('projects validate age, location, funds, energy and maximum level',()=>{
 let g=createGame();assert.ok(improveCity(g,'nekhen','market').error);g=advance(g,16*360);
 assert.ok(improveCity(g,'uruk','market').error);assert.ok(improveCity(g,'nekhen','market').error);
 g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:5}}};assert.ok(improveCity(g,'nekhen','market').error);
 g={...g,character:{...g.character,stats:{...g.character.stats,energy:100}}};const original=g;
 for(let i=1;i<=3;i++){assert.equal(improvementCost(g,'nekhen','market'),36*i);const before=g.character.wealth;g=improveCity(g,'nekhen','market').game;assert.equal(g.character.wealth,before-36*i);assert.equal(g.world.cities[0].infrastructure.market,i)}
 assert.ok(improveCity(g,'nekhen','market').error);assert.equal(original.world.cities[0].infrastructure.market,0);assert.ok(g.entries.some(e=>e.category==='ГОРОДСКОЙ ПРОЕКТ'));
});
test('irrigation, markets and shrines have distinct yearly effects',()=>{
 let g=advance(createGame(),16*360);g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100,happiness:60}}};
 const control=g;g=improveCity(g,'nekhen','irrigation').game;g=improveCity(g,'nekhen','market').game;g=improveCity(g,'nekhen','shrine').game;
 assert.ok(price(g,'field')<=price(control,'field'));g=buyAsset(g,'field').game;assert.equal(assetIncome(g,g.economy.assets[0]),4);
 const wealth=g.character.wealth, happiness=g.character.stats.happiness;
 const next=advance(g,360), baseline=advance(control,360);
 assert.equal(next.character.wealth,wealth+4);assert.equal(next.character.stats.happiness,happiness); // yearly -1 plus shrine +1
 assert.ok(next.world.cities[0].population>baseline.world.cities[0].population);
 assert.equal(next.world.cities[1].population,baseline.world.cities[1].population);
 assert.ok(newspaperEntries(next,next.world.newspapers.at(-1)!).some(e=>e.category==='ГОРОДСКОЙ ПРОЕКТ'));
});
test('infrastructure is public, location-specific and persists across travel and saves',()=>{
 let g=advance(createGame(),16*360);g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};
 g=improveCity(g,'nekhen','market').game;g=buyAsset(g,'field').game;g=journey(g,'uruk').game;
 assert.equal(assetIncome(g,g.economy.assets[0]),4);assert.equal(g.world.cities.find(c=>c.id==='uruk')!.infrastructure.market,0);
 const values:Record<string,string>={};Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>values[k]??null,setItem:(k:string,v:string)=>{values[k]=v}},configurable:true});
 assert.ok(save(1,g));assert.deepEqual(load(1)?.world,g.world);
 const legacy:any=JSON.parse(JSON.stringify(g));for(const city of legacy.world.cities)delete city.infrastructure;
 values['dynasty.save.2']=JSON.stringify({version:1,game:legacy});assert.equal(load(2)?.world.cities[0].infrastructure.market,0);
 legacy.world.cities[0].infrastructure={irrigation:4,market:0,shrine:0};values['dynasty.save.3']=JSON.stringify({version:1,game:legacy});assert.equal(load(3),null);
});
test('projects and annual effects are disabled outside the supported era',()=>{
 let g=createGame();g={...g,year:-1001,day:360,character:{...g.character,bornYear:-1020,wealth:100,stats:{...g.character.stats,happiness:60}}};
 g=improveCity(g,'nekhen','shrine').game;const next=advance(g,1);assert.equal(next.character.stats.happiness,59);assert.ok(improveCity(next,'nekhen','market').error);
});

function advance(g:import('./types').Game,days:number) {return advanceWithoutEvents(g,days,{events:false});}

test('community healers have local capped annual effects, after aging, without healing relatives',()=>{
 let g=advance(createGame(),20*360);g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,health:70,energy:100}}};
 const base=g;assert.equal(improvementCost(g,'nekhen','healing'),32);assert.ok(improveCity(g,'uruk','healing').error);
 for(let i=1;i<=3;i++){const before=g.character.wealth;const result=improveCity(g,'nekhen','healing');assert.equal(result.error,undefined);g=result.game;assert.equal(g.character.wealth,before-32*i);}
 assert.ok(improveCity(g,'nekhen','healing').error);
 const next=advance(g,360),control=advance(base,360);assert.equal(next.character.stats.health,76);assert.equal(control.character.stats.health,70);
 assert.equal(next.family.members.find(p=>p.id==='p2')!.character.stats.health,control.family.members.find(p=>p.id==='p2')!.character.stats.health);
 const almostFull={...g,character:{...g.character,stats:{...g.character.stats,health:99}}};assert.equal(advance(almostFull,360).character.stats.health,100);
 const elsewhere={...g,world:{...g.world,currentCity:'uruk' as const}};assert.equal(advance(elsewhere,360).character.stats.health,70);
});
test('healers do not reverse a death or apply in an unsupported era',()=>{
 let g=advance(createGame(),20*360);g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,health:1,energy:100}}};g=improveCity(g,'nekhen','healing').game;
 const nearDeath={...g,day:360,character:{...g.character,bornYear:g.year-60}};const dead=advance(nearDeath,1);
 assert.notEqual(dead.family.playerDeathYear,null);assert.equal(dead.character.stats.health,0);
 const outside={...g,year:-1001,day:360,character:{...g.character,bornYear:-1020,stats:{...g.character.stats,health:50}}};
 const after=advance(outside,1);assert.equal(after.year,-1000);assert.equal(after.character.stats.health,50);assert.ok(improveCity(after,'nekhen','healing').error);
});
test('healer level persists, migrates old city data and rejects invalid levels',async()=>{
 const {decodeSave,encodeSave}=await import('./storage');let g=advance(createGame(),20*360);g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};g=improveCity(g,'nekhen','healing').game;
 const loaded=decodeSave(encodeSave(g))!;assert.equal(loaded.world.cities[0].infrastructure.healing,1);
 const old:any=JSON.parse(JSON.stringify(g));for(const city of old.world.cities)delete city.infrastructure.healing;
 const migrated=decodeSave(JSON.stringify({version:1,game:old}))!;assert.equal(migrated.world.cities[0].infrastructure.healing,0);assert.equal(migrated.world.cities[0].infrastructure.market,g.world.cities[0].infrastructure.market);
 for(const bad of [-1,4,1.5,null]){old.world.cities[0].infrastructure.healing=bad;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);}
});
