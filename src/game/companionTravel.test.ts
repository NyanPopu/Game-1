import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {journeyQuote} from './world';
import {companionTravelError,companionCost,journeyWithCompanion} from './companionTravel';
import {decodeSave,encodeSave} from './storage';
function setup(){let g=advance(createGame(),20*360,{events:false});return {...g,character:{...g.character,wealth:300,stats:{...g.character.stats,energy:100}}};}
test('joint journey deducts additional supplies and changes both locations only on arrival',()=>{
 const g=setup(),before=JSON.stringify(g),quote=journeyQuote(g,'uruk'),result=journeyWithCompanion(g,'uruk','p2');assert.equal(result.error,undefined);
 const next=result.game;assert.equal(JSON.stringify(g),before);assert.equal(next.world.currentCity,'uruk');assert.equal(next.family.members.find(p=>p.id==='p2')?.currentCity,'uruk');assert.equal(next.family.members.find(p=>p.id==='p3')?.currentCity,'nekhen');
 assert.equal(next.character.wealth,g.character.wealth-quote.cost-companionCost);assert.equal(next.character.stats.energy,g.character.stats.energy-quote.energy);assert.ok(next.entries.some(e=>e.personIds?.includes('p1')&&e.personIds.includes('p2')&&e.text.includes('прибыл')));assert.equal(decodeSave(encodeSave(next))?.family.members.find(p=>p.id==='p2')?.currentCity,'uruk');
});
test('joint journey rejects invalid companions and resources without mutation',()=>{
 const g=setup(),p=g.family.members.find(p=>p.id==='p2')!,quote=journeyQuote(g,'uruk');const replace=(person:typeof p)=>({...g,family:{...g.family,members:g.family.members.map(x=>x.id===p.id?person:x)}});
 const cases=[replace({...p,currentCity:null}),replace({...p,currentCity:'memphis'}),replace({...p,deathYear:g.year}),replace({...p,character:{...p.character,bornYear:g.year-5}}),{...g,character:{...g.character,wealth:quote.cost+companionCost-1}},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}}];
 for(const state of cases){const result=journeyWithCompanion(state,'uruk','p2');assert.ok(result.error);assert.equal(result.game,state);assert.equal(result.error,companionTravelError(state,'uruk','p2'));}
 assert.ok(journeyWithCompanion(g,'uruk','missing').error);assert.ok(journeyWithCompanion(g,'toString' as any,'p2').error);assert.ok(journeyWithCompanion(g,'nekhen','p2').error);
});
test('death during travel never fabricates arrival for either person',()=>{
 const base=setup();const playerDying={...base,day:360,character:{...base.character,bornYear:base.year-84,stats:{...base.character.stats,health:50}}};
 const first=journeyWithCompanion(playerDying,'uruk','p2').game;assert.notEqual(first.family.playerDeathYear,null);assert.equal(first.world.currentCity,'nekhen');assert.equal(first.family.members.find(p=>p.id==='p2')?.currentCity,'nekhen');
 const p=base.family.members.find(x=>x.id==='p2')!;const companionDying={...base,day:360,family:{...base.family,members:base.family.members.map(x=>x.id==='p2'?{...p,character:{...p.character,bornYear:base.year-84}}:x)}};
 const second=journeyWithCompanion(companionDying,'uruk','p2').game;assert.equal(second.world.currentCity,'uruk');assert.notEqual(second.family.members.find(x=>x.id==='p2')?.deathYear,undefined);assert.equal(second.family.members.find(x=>x.id==='p2')?.currentCity,'nekhen');
 assert.equal(journey(base,'uruk').game.family.members.find(x=>x.id==='p2')?.currentCity,'nekhen');
});

test('descendant accompanying player travels, retains the location and inherits there',async()=>{
 const {adoptChild,heirs,inherit}=await import('./family');let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;
 g=advance(g,10*360,{events:false});g=journeyWithCompanion(g,'uruk',id).game;assert.equal(g.family.members.find(p=>p.id===id)?.currentCity,'uruk');g=decodeSave(encodeSave(g))!;
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;assert.equal(g.world.currentCity,'uruk');assert.equal(g.family.members.find(p=>p.id==='p1')?.currentCity,'uruk');assert.ok(decodeSave(encodeSave(g)));
});
test('spouses who travel together can have a child at destination',async()=>{
 const {marry,haveChild,heirs}=await import('./family');let g=setup();g=marry(g).game;const spouse=g.family.spouseId!;const result=journeyWithCompanion(g,'uruk',spouse);assert.equal(result.error,undefined);g=result.game;
 assert.equal(haveChild(g).error,undefined);g=haveChild(g).game;assert.equal(heirs(g)[0].currentCity,'uruk');assert.equal(heirs(g)[0].character.origin,'Урук, Шумер');
});

test('adult parent can accompany one young child; unrelated young people cannot travel',async()=>{
 const {adoptChild,heirs}=await import('./family');let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;
 const original=g;const result=journeyWithCompanion(g,'uruk',id);assert.equal(result.error,undefined);g=result.game;assert.equal(g.family.members.find(p=>p.id===id)?.currentCity,'uruk');assert.equal(decodeSave(encodeSave(g))?.family.members.find(p=>p.id===id)?.currentCity,'uruk');
 const youngParent={...original,character:{...original.character,bornYear:original.year-16}};assert.ok(companionTravelError(youngParent,'uruk',id));
 const unrelated={...original,family:{...original.family,members:original.family.members.map(p=>p.id===id?{...p,parentIds:[]}:p)}};assert.ok(companionTravelError(unrelated,'uruk',id));
 const distant={...original,family:{...original.family,members:original.family.members.map(p=>p.id===id?{...p,currentCity:'memphis' as const}:p)}};assert.ok(companionTravelError(distant,'uruk',id));
});

test('group travel is atomic, charges each passenger and preserves locations across saves',async()=>{
 const {groupTravelError,journeyWithGroup}=await import('./companionTravel');const g=setup();const trip=journeyQuote(g,'uruk');const before=JSON.stringify(g);
 const result=journeyWithGroup(g,'uruk',['p2','p3']);assert.equal(result.error,undefined);assert.equal(JSON.stringify(g),before);assert.equal(result.game.character.wealth,g.character.wealth-trip.cost-2*companionCost);
 for(const id of ['p2','p3'])assert.equal(decodeSave(encodeSave(result.game))!.family.members.find(p=>p.id===id)?.currentCity,'uruk');
 for(const ids of [['p2','p2'],['p2','missing'],['p2','p3','p4','p5','p6','p7']]){assert.ok(groupTravelError(g,'uruk',ids));assert.equal(journeyWithGroup(g,'uruk',ids).game,g);}
 const poor={...g,character:{...g.character,wealth:trip.cost+2*companionCost-1}};assert.ok(groupTravelError(poor,'uruk',['p2','p3']));assert.equal(journeyWithGroup(poor,'uruk',['p2','p3']).game,poor);
});
test('group arrival moves surviving companions, not the companion who died in transit',async()=>{
 const {journeyWithGroup}=await import('./companionTravel');const base=setup(),p=base.family.members.find(x=>x.id==='p2')!;
 const g={...base,day:360,family:{...base.family,members:base.family.members.map(x=>x.id==='p2'?{...p,character:{...p.character,bornYear:base.year-84}}:x)}};
 const result=journeyWithGroup(g,'uruk',['p2','p3']);assert.equal(result.error,undefined);assert.notEqual(result.game.family.members.find(p=>p.id==='p2')?.deathYear,undefined);assert.equal(result.game.family.members.find(p=>p.id==='p2')?.currentCity,'nekhen');assert.equal(result.game.family.members.find(p=>p.id==='p3')?.currentCity,'uruk');assert.ok(decodeSave(encodeSave(result.game)));
});
