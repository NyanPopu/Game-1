import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame} from './engine';
import {npcFamilyYear,maxLivingNpcsForBirth} from './npcFamily';
import {decodeSave,encodeSave} from './storage';
import {people} from './genealogy';
function eve():Game{let g=advance(createGame(),8*360,{events:false});return {...g,day:360};}
test('NPC couple may have another child in their real current location, with full links and chronicle',()=>{
 let g=eve();g={...g,family:{...g.family,members:g.family.members.map(p=>p.id==='p2'||p.id==='p3'?{...p,currentCity:'uruk' as const}:p)}};const result=advance(g,1,{events:false});
 const sibling=result.family.members.find(p=>p.parentIds.includes('p2')&&p.parentIds.includes('p3'))!;assert.ok(sibling);assert.equal(sibling.currentCity,'uruk');assert.equal(sibling.character.origin,'Урук, Шумер');assert.equal(sibling.character.bornYear,result.year);assert.equal(sibling.parentage,'birth');assert.ok(result.entries.some(e=>e.category==='РОЖДЕНИЕ'&&e.personIds?.includes(sibling.id)));assert.ok(result.social.ties.some(t=>t.a==='p2'&&t.b===sibling.id));
 assert.equal(npcFamilyYear(result),result);const restored=decodeSave(encodeSave(result))!;assert.ok(restored);assert.equal(people(restored).find(p=>p.id===sibling.id)?.parentIds.length,2);
});
test('NPC birth requires a living co-located couple and does not invent unknown places',()=>{
 let g=advance(eve(),1,{events:false});g={...g,family:{...g.family,members:g.family.members.filter(p=>p.id==='p2'||p.id==='p3'),nextId:4}};
 for(const city of [null,'uruk'] as const){const state={...g,family:{...g.family,members:g.family.members.map(p=>p.id==='p3'?{...p,currentCity:city}:p)}};assert.equal(npcFamilyYear(state),state);}
 const deceased={...g,family:{...g.family,members:g.family.members.map(p=>p.id==='p3'?{...p,deathYear:g.year}:p)}};assert.equal(npcFamilyYear(deceased),deceased);
 const later={...g,year:-1000};assert.equal(npcFamilyYear(later),later);
});
test('off-screen birth limit bounds living NPCs but preserves all historic people',()=>{
 let g=advance(eve(),1,{events:false});g={...g,family:{...g.family,members:g.family.members.filter(p=>p.id==='p2'||p.id==='p3'),nextId:200}};const base=g.family.members[0];const extra=Array.from({length:maxLivingNpcsForBirth-2},(_,i)=>({...base,id:`p${100+i}`,spouseId:null,parentIds:[]}));const state={...g,family:{...g.family,members:[...g.family.members,...extra]}};
 assert.equal(npcFamilyYear(state),state);assert.equal(state.family.members.length,maxLivingNpcsForBirth);
});

test('travelling NPC parents take their young child and births wait until after arrival',async()=>{
 const {adoptChild,heirs,personAge}=await import('./family');const {journeyWithGroup}=await import('./companionTravel');let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const parentId=heirs(g)[0].id;g=advance(g,(31-personAge(g.family.members.find(p=>p.id===parentId)!.character,g.year,g.day))*360,{events:false});const parent=g.family.members.find(p=>p.id===parentId)!,spouse=parent.spouseId!,first=g.family.members.find(p=>p.parentIds.includes(parentId)&&p.parentIds.includes(spouse))!;assert.ok(first);
 g={...g,day:360,character:{...g.character,stats:{...g.character.stats,energy:100}}};assert.ok(journeyWithGroup(g,'memphis',[first.id]).error);const departed=journeyWithGroup(g,'memphis',[parentId,spouse,first.id]);assert.equal(departed.error,undefined);g=departed.game;
 assert.equal(g.family.members.filter(p=>p.parentIds.includes(parentId)&&p.parentIds.includes(spouse)).length,1);assert.equal(g.family.members.find(p=>p.id===first.id)?.currentCity,'memphis');g=decodeSave(encodeSave(g))!;g=advance(g,360,{events:false});const children=g.family.members.filter(p=>p.parentIds.includes(parentId)&&p.parentIds.includes(spouse));assert.equal(children.length,2);assert.equal(children.find(c=>c.id!==first.id)?.currentCity,'memphis');assert.ok(decodeSave(encodeSave(g)));
});
test('a traveller does not suddenly create a family en route and gets a later opportunity',async()=>{
 const {adoptChild,heirs,personAge}=await import('./family');const {journeyWithGroup}=await import('./companionTravel');let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;g=advance(g,(24-personAge(g.family.members.find(p=>p.id===id)!.character,g.year,g.day))*360,{events:false});g={...g,day:360,character:{...g.character,stats:{...g.character.stats,energy:100}}};
 const trip=journeyWithGroup(g,'uruk',[id]);assert.equal(trip.error,undefined);g=trip.game;assert.equal(g.family.members.find(p=>p.id===id)?.spouseId,null);g=advance(g,360,{events:false});const person=g.family.members.find(p=>p.id===id)!;assert.ok(person.spouseId);const newborn=g.family.members.find(p=>p.parentIds.includes(id));assert.equal(newborn?.currentCity,'uruk');assert.equal(newborn?.character.origin,'Урук, Шумер');
});
