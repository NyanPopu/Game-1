import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,heirs,inherit} from './family';
import {npcSocialYear} from './npcSocial';
import {relationship} from './social';
import {decodeSave,encodeSave} from './storage';

test('NPC relatives form memories and relationships that survive succession and save',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;g=advance(g,25*360,{events:false});const child=g.family.members.find(p=>p.id===id)!,spouse=child.spouseId!;assert.ok(spouse);
 let seed=1;while(!npcSocialYear({...g,seed}).entries.some(e=>e.category==='ОТНОШЕНИЯ'&&e.personIds?.includes(id)&&e.personIds.includes(spouse)))seed++;
 g={...g,seed};const key=[id,spouse].sort(),before=g.social.ties.find(t=>t.a===key[0]&&t.b===key[1])!;const next=npcSocialYear(g);const updated=next.social.ties.find(t=>t.a===key[0]&&t.b===key[1])!;
 assert.equal(updated.score,Math.min(100,before.score+2));assert.equal(updated.memories[0].actorId,key[0]);assert.ok(next.entries[0].personIds?.length===2);assert.ok(decodeSave(encodeSave(next)));
 const playerDead={...next,family:{...next.family,playerDeathYear:next.year}};const inherited=inherit(playerDead,id).game;assert.equal(relationship(inherited,spouse).score,updated.score);assert.equal(relationship(inherited,spouse).memories[0].text,updated.memories[0].text);
 const excluded=npcSocialYear(g,new Set([id]));assert.equal(excluded.social.ties.find(t=>t.a===key[0]&&t.b===key[1])?.score,before.score);
 const remote={...g,family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,currentCity:'uruk' as const}:p.id===spouse?{...p,currentCity:'nekhen' as const}:p)}};assert.equal(npcSocialYear(remote).social.ties.find(t=>t.a===key[0]&&t.b===key[1])?.score,before.score);
});
