import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createGame,advance as advanceWithoutEvents,perform} from './engine';
import {buyAsset,chooseCareer,level,pay,price,sellAsset} from './economy';
import {marry,haveChild,heirs,inherit} from './family';
import {load,save} from './storage';

test('careers enforce education and age; work is limited to once per day',()=>{
 let g=createGame(); assert.ok(chooseCareer(g,'farmer').error); assert.ok(buyAsset(g,'field').error);
 g=advance(g,12*360);assert.ok(chooseCareer(g,'scribe').error);g=chooseCareer(g,'farmer').game;
 for(let i=0;i<5;i++) {const before=g.character.wealth;g=perform(g,'work').game;assert.equal(g.character.wealth,before+5);assert.ok(perform(g,'work').error); g=advance(g,1);}
 assert.equal(level(g.economy.experience),2); assert.equal(pay(g),7);g=chooseCareer(g,'artisan').game; // lacking education: unchanged
 assert.equal(g.economy.career,'farmer');
});
test('assets charge exact market price, earn yearly income and sell for 60 percent',()=>{
 let g=advance(createGame(),12*360);g={...g,character:{...g.character,wealth:200}};
 const cost=price(g,'field');const original=g;g=buyAsset(g,'field').game;assert.equal(g.character.wealth,200-cost);assert.equal(original.economy.assets.length,0);
 g=advance(g,360);assert.equal(g.character.wealth,200-cost+3);const sale=Math.floor(price(g,'field')*.6);g=sellAsset(g,g.economy.assets[0].id).game;assert.equal(g.character.wealth,200-cost+3+sale);assert.equal(g.economy.assets.length,0);
});
test('inheritance keeps assets but resets career and preserves ancestor occupation',()=>{
 let g=advance(createGame(),18*360);g={...g,character:{...g.character,wealth:200}};g=chooseCareer(g,'farmer').game;g=buyAsset(g,'field').game;g=marry(g).game;g=haveChild(g).game;
 g=advance(g,100*360);const oldId=g.family.playerId,id=heirs(g)[0].id;g=inherit(g,id).game;
 assert.equal(g.economy.assets.length,1);assert.equal(g.economy.career,null);assert.equal(g.family.members.find(p=>p.id===oldId)?.occupation,'Земледелец');
});
test('ancient market is disabled outside its supported period',()=>{
 let g=advance(createGame(),12*360);g={...g,character:{...g.character,wealth:200}};g=buyAsset(g,'field').game;g={...g,year:-1000};
 assert.ok(buyAsset(g,'field').error);assert.ok(sellAsset(g,g.economy.assets[0].id).error);assert.ok(perform(g,'work').error);
 const before=g.character.wealth;g=advance(g,360);assert.equal(g.character.wealth,before);
});
test('legacy saves gain economy state; economy survives serialization',()=>{
 const values:Record<string,string>={};Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>values[k]??null,setItem:(k:string,v:string)=>{values[k]=v}},configurable:true});
 const old:any=createGame();delete old.economy;values['dynasty.save.1']=JSON.stringify({version:1,game:old});assert.equal(load(1)?.economy.assets.length,0);
 let g=advance(createGame(),12*360);g={...g,character:{...g.character,wealth:200}};g=buyAsset(g,'herd').game;assert.ok(save(2,g));assert.deepEqual(load(2)?.economy,g.economy);
});

function advance(g:import('./types').Game,days:number) {return advanceWithoutEvents(g,days,{events:false});}

test('property can only be sold locally; old property with unknown location remains sellable',()=>{
 let g=advance(createGame(),12*360);g={...g,character:{...g.character,wealth:200}};
 g=buyAsset(g,'field').game;
 const id=g.economy.assets[0].id;
 const away={...g,world:{...g.world,currentCity:'uruk' as const}};
 const blocked=sellAsset(away,id);
 assert.ok(blocked.error);assert.equal(blocked.game,away);
 const legacy={...away,economy:{...away.economy,assets:away.economy.assets.map(a=>({...a,cityId:null}))}};
 const amount=Math.floor(price(legacy,'field')*.6);
 const soldLegacy=sellAsset(legacy,id);assert.equal(soldLegacy.error,undefined);assert.equal(soldLegacy.game.character.wealth,legacy.character.wealth+amount);
 const sold=sellAsset(g,id);assert.equal(sold.error,undefined);assert.equal(sold.game.economy.assets.length,0);
});

test('asset location survives travel, annual income and save/load',async()=>{
 const {journey}=await import('./engine');
 const values:Record<string,string>={};Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>values[k]??null,setItem:(k:string,v:string)=>{values[k]=v}},configurable:true});
 let g=advance(createGame(),12*360);g={...g,character:{...g.character,wealth:300}};
 g=buyAsset(g,'field').game;const id=g.economy.assets[0].id;
 const trip=journey(g,'memphis');assert.equal(trip.error,undefined);g=trip.game;
 assert.equal(g.world.currentCity,'memphis');assert.equal(g.economy.assets[0].cityId,'nekhen');
 assert.ok(sellAsset(g,id).error);
 const wealth=g.character.wealth;g=advance(g,360);assert.equal(g.character.wealth,wealth+3);
 assert.ok(save(1,g));g=load(1)!;assert.equal(g.economy.assets[0].cityId,'nekhen');assert.ok(sellAsset(g,id).error);
 g={...g,character:{...g.character,stats:{...g.character.stats,energy:100}}};
 const back=journey(g,'nekhen');assert.equal(back.error,undefined);assert.equal(sellAsset(back.game,id).error,undefined);
});

test('invalid prototype keys are not accepted as market or career identifiers',()=>{
 let g=advance(createGame(),12*360);g={...g,character:{...g.character,wealth:200}};
 assert.ok(buyAsset(g,'toString' as any).error);assert.ok(chooseCareer(g,'toString' as any).error);
});

test('property income forecast groups locations and matches the next rollover',async()=>{
 const {nextAssetIncome}=await import('./economy');const {journey}=await import('./engine');const {improveCity}=await import('./cityDevelopment');
 let g=advance(createGame(),18*360);g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};
 g=improveCity(g,'nekhen','market').game;g=buyAsset(g,'field').game;g=journey(g,'memphis').game;g=buyAsset(g,'herd').game;
 const old={...g.economy.assets[0],id:g.economy.nextAssetId,cityId:null};g={...g,economy:{...g.economy,assets:[...g.economy.assets,old],nextAssetId:old.id+1}};
 const before=JSON.stringify(g),forecast=nextAssetIncome(g);assert.equal(JSON.stringify(g),before);assert.equal(forecast.available,true);assert.equal(forecast.total,11);
 assert.deepEqual(forecast.locations.map(x=>[x.cityId,x.count,x.income]),[['nekhen',1,4],['memphis',1,4],[null,1,3]]);
 const after=advance(g,360-g.day+1);assert.equal(after.character.wealth-g.character.wealth,forecast.total);
 const boundary=nextAssetIncome({...g,year:-1001});assert.equal(boundary.available,false);assert.equal(boundary.total,0);
});

test('income forecast survives inheritance and serialization without assigning legacy locations',async()=>{
 const {nextAssetIncome,upgradeAsset}=await import('./economy');const {adoptChild}=await import('./family');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),25*360);g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};g=buyAsset(g,'field').game;g=upgradeAsset(g,g.economy.assets[0].id).game;g=adoptChild(g).game;
 const id=heirs(g)[0].id,before=nextAssetIncome(g);g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;g=decodeSave(encodeSave(g))!;
 assert.deepEqual(nextAssetIncome(g),before);const wealth=g.character.wealth;g=advance(g,360-g.day+1);assert.equal(g.character.wealth-wealth,before.total);
});
