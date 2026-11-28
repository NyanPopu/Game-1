import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {adoptChild,heirs,mentorChild} from './family';
import {interact} from './social';
import {transferToDescendant} from './familyTransfers';
import {careForRelative} from './healthcare';
import {eventChild,eventRelative,lifeEvents} from './lifeEvents';
import {decodeSave,encodeSave} from './storage';
import type {Game} from './types';

function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:500,education:5,stats:{...g.character.stats,energy:100}},world:{...g.world,cities:g.world.cities.map(c=>({...c,infrastructure:{...c.infrastructure,healing:1}}))}};g=adoptChild(g).game;g=advance(g,6*360,{events:false});return {...g,character:{...g.character,stats:{...g.character.stats,energy:100}}};}
function adjust(g:Game,id:string,city:'nekhen'|'uruk'|null):Game{return {...g,family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,currentCity:city,character:{...p.character,wealth:0,stats:{...p.character.stats,health:50}}}:p)}};}
test('direct family actions reject known distant people without changing state, allow unknown legacy locations',()=>{
 let g=setup();const id=heirs(g)[0].id;g=adjust(g,id,'uruk');
 for(const action of [(x:Game)=>interact(x,id,'talk'),(x:Game)=>transferToDescendant(x,id,3),(x:Game)=>mentorChild(x,id),(x:Game)=>careForRelative(x,id)]){
  const result=action(g);assert.match(result.error!,/другом поселении/);assert.equal(result.game,g);
  assert.equal(action(adjust(g,id,null)).error,undefined);
  assert.equal(action(adjust(g,id,'nekhen')).error,undefined);
 }
});
test('events select local or unknown relatives and children, never a known distant target',()=>{
 let g=setup();const id=heirs(g)[0].id;g={...g,family:{...g.family,members:g.family.members.map(p=>({...p,currentCity:'uruk',character:{...p.character,wealth:20}}))}};g=adjust(g,id,'uruk');
 assert.equal(eventChild(g),undefined);assert.equal(eventRelative(g),undefined);assert.equal(lifeEvents.find(e=>e.id==='child_tutor')!.eligible(g),false);assert.equal(lifeEvents.find(e=>e.id==='relative_support')!.eligible(g),false);
 for(const city of ['nekhen',null] as const){const local=adjust(g,id,city);assert.equal(eventChild(local)?.id,id);assert.equal(eventRelative(local)?.id,id);}
 const restored=decodeSave(encodeSave(g))!;assert.equal(eventChild(restored),undefined);assert.equal(eventRelative(restored),undefined);
});
test('returning to the family settlement restores access after travel and save',()=>{
 let g=setup();const id=heirs(g)[0].id;g=journey(g,'uruk').game;assert.ok(interact(g,id,'talk').error);g=decodeSave(encodeSave(g))!;g=journey(g,'nekhen').game;assert.equal(interact(g,id,'talk').error,undefined);
});
