import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createGame,advance,perform} from './engine';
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
