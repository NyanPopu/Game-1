import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,heirs,inherit,mentorChild,personAge} from './family';
import {chooseCareer} from './economy';
import {decodeSave,encodeSave} from './storage';

const advanceSafe=(g:ReturnType<typeof createGame>,days:number)=>advance(g,days,{events:false});
function setup(){let g=advanceSafe(createGame(),25*360);g={...g,character:{...g.character,wealth:200,education:10,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const child=heirs(g)[0];g=advanceSafe(g,5*360);g={...g,character:{...g.character,stats:{...g.character.stats,energy:100}}};return {g,id:child.id};}

test('mentoring changes one child, costs resources and has a per-child annual limit',()=>{
 let {g,id}=setup();const child=g.family.members.find(p=>p.id===id)!;assert.ok(personAge(child.character,g.year,g.day)>=6);
 const before=g,result=mentorChild(g,id);assert.equal(result.error,undefined);g=result.game;
 const after=g.family.members.find(p=>p.id===id)!;assert.equal(after.character.education,1);assert.equal(after.character.stats.intelligence,child.character.stats.intelligence+2);
 assert.equal(g.character.wealth,before.character.wealth-2);assert.equal(g.character.stats.energy,before.character.stats.energy-10);assert.equal(before.family.members.find(p=>p.id===id)!.character.education,0);
 assert.ok(g.entries[0].personIds?.includes(id));assert.equal(g.entries[0].category,'ОБУЧЕНИЕ');assert.ok(mentorChild(g,id).error);
 g=decodeSave(encodeSave(g))!;assert.ok(mentorChild(g,id).error);
 g=advanceSafe(g,360);assert.equal(mentorChild(g,id).game.family.members.find(p=>p.id===id)!.character.education,2);
});
test('mentoring validates ages, family, knowledge, cost, life and pending events',()=>{
 const {g,id}=setup(),child=g.family.members.find(p=>p.id===id)!;
 const replace=(value:typeof child)=>({...g,family:{...g.family,members:g.family.members.map(p=>p.id===id?value:p)}});
 const states=[
  {...g,character:{...g.character,education:child.character.education}},
  {...g,character:{...g.character,wealth:1}},
  {...g,character:{...g.character,stats:{...g.character.stats,energy:9}}},
  {...g,character:{...g.character,bornYear:g.year-10}},
  {...g,family:{...g.family,playerDeathYear:g.year}},
  {...g,events:{...g.events,pending:{id:'test',year:g.year}}},
  replace({...child,deathYear:g.year}),replace({...child,parentIds:[]}),
  replace({...child,character:{...child.character,bornYear:g.year-5}}),
  replace({...child,character:{...child.character,bornYear:g.year-18}})
 ];
 for(const state of states){const result=mentorChild(state,id);assert.ok(result.error);assert.equal(result.game,state);}
 assert.ok(mentorChild(g,'missing').error);
});
test('child knowledge transfers to heir and unlocks eligible careers',()=>{
 let {g,id}=setup();for(let i=0;i<4;i++){g=mentorChild(g,id).game;g=advanceSafe(g,360);}
 assert.equal(g.family.members.find(p=>p.id===id)!.character.education,4);
 g=advanceSafe(g,100*360);assert.notEqual(g.family.playerDeathYear,null);g=inherit(g,id).game;
 assert.equal(g.character.education,4);assert.equal(chooseCareer(g,'merchant').error,undefined);
 assert.equal(decodeSave(encodeSave(g))?.character.education,4);
});
test('legacy people need no mentoring metadata; invalid cooldown data is rejected',()=>{
 const {g,id}=setup();const old:any=JSON.parse(JSON.stringify(g));delete old.family.members.find((p:any)=>p.id===id).lastMentoredYear;
 const restored=decodeSave(JSON.stringify({version:1,game:old}))!;assert.ok(restored);assert.equal(mentorChild(restored,id).error,undefined);
 for(const value of [null,'-2900',0,1.5]){old.family.members.find((p:any)=>p.id===id).lastMentoredYear=value;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);}
});
