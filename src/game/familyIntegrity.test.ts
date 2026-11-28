import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,haveChild,heirs,inherit,marry} from './family';
import {validFamilyGraph} from './familyIntegrity';
import {decodeSave,encodeSave,inspectSlot} from './storage';

test('duplicate IDs, unsafe counters and known parent cycles are rejected without repairing history',()=>{
 const g=createGame(),copy=()=>JSON.parse(JSON.stringify(g));const cases:any[]=[];
 {const s=copy();s.family.members[1].id=s.family.members[0].id;cases.push(s);}
 {const s=copy();s.family.members[0].id=s.family.playerId;cases.push(s);}
 for(const n of [0,-1,3,Number.MAX_SAFE_INTEGER+1]){const s=copy();s.family.nextId=n;cases.push(s);}
 {const s=copy();s.family.parentIds=['p1'];cases.push(s);}
 {const s=copy();s.family.parentIds=['p2','p2'];cases.push(s);}
 {const s=copy();s.family.members[0].parentIds=['p1'];cases.push(s);}
 {const s=copy();s.family.parentIds=['p2'];s.family.members[0].parentIds=['p3'];s.family.members[1].parentIds=['p1'];cases.push(s);}
 for(const state of cases){assert.equal(decodeSave(encodeSave(state)),null);assert.equal(decodeSave(JSON.stringify({version:1,game:state})),null);}
 const raw=encodeSave(cases[0]);Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>raw},configurable:true});assert.equal(inspectSlot(1).status,'invalid');assert.equal(inspectSlot(1).raw,raw);
});
test('legacy saves and unknown external parents remain intact without fabricating people',()=>{
 const old:any=JSON.parse(JSON.stringify(createGame()));delete old.family.designatedHeirId;delete old.family.members[0].parentage;
 old.family.members[0].parentIds=['unknown-ancestor'];
 const restored=decodeSave(JSON.stringify({version:1,game:old}))!;assert.ok(restored);assert.deepEqual(restored.family.members[0].parentIds,['unknown-ancestor']);assert.ok(!restored.family.members.some(p=>p.id==='unknown-ancestor'));
});
test('many generations stay valid through save and inheritance',()=>{
 let g=advance(createGame(),18*360,{events:false});g=marry(g).game;g=haveChild(g).game;
 for(let i=0;i<25;i++){g=advance(g,100*360,{events:false});const id=heirs(g)[0]?.id;assert.ok(id);g=inherit(g,id).game;assert.ok(validFamilyGraph(g.family));g=decodeSave(encodeSave(g))!;assert.ok(g);}
 assert.equal(g.family.generation,26);
});
test('deep ancestry validation is iterative and detects large cycles',()=>{
 const base=createGame().family,p=base.members[0],count=12000;
 const members=Array.from({length:count},(_,i)=>({...p,id:`custom-${i}`,parentIds:i? [`custom-${i-1}`]:[]}));
 const family={...base,playerId:'focus',parentIds:[`custom-${count-1}`],members};
 assert.equal(validFamilyGraph(family),true);members[0]={...members[0],parentIds:['focus']};assert.equal(validFamilyGraph(family),false);
});
test('exhausted identifier counters prevent new family allocations',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100},family:{...g.family,nextId:Number.MAX_SAFE_INTEGER}};
 assert.ok(marry(g).error);assert.ok(adoptChild(g).error);
});
