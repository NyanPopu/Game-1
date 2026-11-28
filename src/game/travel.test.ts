import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance as advanceWithoutEvents,createGame,journey} from './engine';
import {buyAsset,price} from './economy';
import {haveChild,heirs,marry} from './family';
import {load,save} from './storage';

test('journeys validate age, resources, origin and preserve the original state',()=>{
 const child=createGame();assert.ok(journey(child,'uruk').error);
 let g=advance(child,12*360);assert.ok(journey(g,'nekhen').error);assert.ok(journey({...g,character:{...g.character,wealth:11}},'uruk').error);assert.ok(journey({...g,character:{...g.character,stats:{...g.character.stats,energy:19}}},'uruk').error);
 g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};
 const before=g;const result=journey(g,'uruk');assert.equal(result.error,undefined);g=result.game;
 assert.equal(g.day,91);assert.equal(g.world.currentCity,'uruk');assert.equal(g.character.wealth,88);assert.equal(g.character.stats.energy,80);
 assert.equal(before.world.currentCity,'nekhen');assert.equal(before.character.wealth,100);
 assert.deepEqual(g.entries.slice(0,2).map(e=>e.category),['ПУТЕШЕСТВИЕ','ПУТЕШЕСТВИЕ']);
});
test('cross-year trip is still at departure city during annual simulation, death prevents arrival',()=>{
 let g=createGame();g={...g,year:-2201,day:350,character:{...g.character,bornYear:-2220,wealth:30,stats:{...g.character.stats,energy:80}}};
 const arrived=journey(g,'uruk').game;assert.equal(arrived.year,-2200);assert.equal(arrived.day,80);assert.equal(arrived.world.currentCity,'uruk');
 assert.equal(arrived.world.newspapers.at(-1)?.cityId,'nekhen');assert.equal(arrived.character.wealth,15); // route 12 + Egyptian crisis 3
 g={...g,character:{...g.character,bornYear:-2265,stats:{...g.character.stats,health:1}}};
 const dead=journey(g,'uruk').game;assert.notEqual(dead.family.playerDeathYear,null);assert.equal(dead.world.currentCity,'nekhen');assert.ok(!dead.entries.some(e=>e.text==='Вы прибыли в Урук.'));
});
test('new births use current location and local markets price property at each location',()=>{
 let g=advance(createGame(),18*360);g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};
 const localPrice=price(g,'field');const moved=journey(g,'uruk').game;assert.notEqual(price(moved,'field'),localPrice);
 g=buyAsset(moved,'field').game;assert.equal(g.economy.assets[0].cityId,'uruk');g=marry(g).game;g=haveChild(g).game;
 assert.equal(heirs(g)[0].character.origin,'Урук, Шумер');assert.equal(g.character.origin,'Нехен, Древний Египет');
});
test('old saves migrate missing locations without inventing where assets were bought',()=>{
 let g=advance(createGame({origin:'Урук, Шумер'}),12*360);g={...g,character:{...g.character,wealth:100}};g=buyAsset(g,'field').game;
 const old:any=JSON.parse(JSON.stringify(g));delete old.world.currentCity;delete old.economy.assets[0].cityId;
 const values:Record<string,string>={'dynasty.save.1':JSON.stringify({version:1,game:old})};Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>values[k]??null,setItem:(k:string,v:string)=>{values[k]=v}},configurable:true});
 const migrated=load(1)!;assert.equal(migrated.world.currentCity,'uruk');assert.equal(migrated.economy.assets[0].cityId,null);assert.ok(save(2,migrated));assert.deepEqual(load(2)?.world,migrated.world);
});

function advance(g:import('./types').Game,days:number) {return advanceWithoutEvents(g,days,{events:false});}

test('cargo tiers increase quoted journey cost and duration and quote matches execution',async()=>{
 const {buyGoods}=await import('./trade');const {journeyQuote}=await import('./world');
 let g=advance(createGame(),12*360);g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};
 assert.deepEqual(journeyQuote(g,'uruk'),{days:90,cost:12,energy:20,cargo:0,extra:{days:0,cost:0,energy:0}});
 for(const count of [1,10,11,20,21,30]){
  const laden=buyGoods(g,'grain',count).game,blocks=Math.ceil(count/10);
  const quote=journeyQuote(laden,'uruk');assert.equal(quote.cost,12+4*blocks);assert.equal(quote.days,90+5*blocks);assert.equal(quote.energy,20+2*blocks);
  const local=journeyQuote(laden,'memphis');assert.equal(local.cost,4+2*blocks);assert.equal(local.days,30+2*blocks);
  const noMoney={...laden,character:{...laden.character,wealth:quote.cost-1}};assert.ok(journey(noMoney,'uruk').error);
  const noEnergy={...laden,character:{...laden.character,stats:{...laden.character.stats,energy:quote.energy-1}}};assert.ok(journey(noEnergy,'uruk').error);
  const result=journey(laden,'uruk');assert.equal(result.error,undefined);assert.equal(result.game.day,laden.day+quote.days);assert.equal(result.game.character.wealth,laden.character.wealth-quote.cost);assert.equal(result.game.character.stats.energy,laden.character.stats.energy-quote.energy);assert.equal(result.game.economy.cargo.grain,count);
 }
});

test('cargo remains with the estate if a loaded journey ends in death',async()=>{
 const {buyGoods}=await import('./trade');
 let g=advance(createGame(),18*360);g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};g=buyGoods(g,'pottery',10).game;
 g={...g,day:350,character:{...g.character,bornYear:g.year-65,stats:{...g.character.stats,health:1}}};
 const result=journey(g,'uruk');assert.equal(result.error,undefined);assert.notEqual(result.game.family.playerDeathYear,null);assert.equal(result.game.world.currentCity,'nekhen');assert.equal(result.game.economy.cargo.pottery,10);
});

test('journey preview agrees with execution for common restrictions and does not mutate',async()=>{
 const {journeyError}=await import('./engine');let g=advance(createGame(),20*360);g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};
 const scenarios=[g,{...g,character:{...g.character,wealth:0}},{...g,character:{...g.character,stats:{...g.character.stats,energy:0}}},{...g,events:{...g.events,pending:{id:'x',year:g.year}}},{...g,character:{...g.character,stats:{...g.character.stats,health:0}}},{...g,year:-1000}];
 for(const state of scenarios){const before=JSON.stringify(state),error=journeyError(state,'uruk');assert.equal(journey(state,'uruk').error,error);assert.equal(JSON.stringify(state),before);}
 assert.ok(journeyError(g,'toString' as any));assert.ok(journeyError(g,g.world.currentCity));
});
