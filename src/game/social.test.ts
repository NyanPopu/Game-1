import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {haveChild,heirs,inherit,marry,spendTime} from './family';
import {interact,relationship} from './social';
import {load,save} from './storage';

test('social actions have distinct consequences, cooldowns and a route out of conflict',()=>{
 let g=createGame();const parent='p2';assert.equal(relationship(g,parent).score,70);
 const prior=g;g=interact(g,parent,'talk').game;assert.equal(relationship(g,parent).score,78);assert.equal(g.character.stats.energy,75);assert.equal(prior.social.ties[0].score,70);
 assert.ok(interact(g,parent,'gift').error);g=advance(g,1,{events:false});const wealth=g.character.wealth;g=interact(g,parent,'gift').game;assert.equal(g.character.wealth,wealth-3);assert.equal(relationship(g,parent).score,90);
 for(let i=0;i<4;i++){g=advance(g,1,{events:false});g=interact(g,parent,'argue').game;}
 assert.equal(relationship(g,parent).score,10);g=advance(g,1,{events:false});assert.ok(interact(g,parent,'talk').error);
 g=interact(g,parent,'apologize').game;assert.equal(relationship(g,parent).score,25);assert.ok(g.entries.some(e=>e.category==='ОТНОШЕНИЯ'));
});
test('neglect is calculated in elapsed days and memory is bounded but chronicle remains complete',()=>{
 let g=createGame();g=spendTime(g,'p2').game;assert.equal(relationship(g,'p2').score,78);
 g=advance(g,3*360,{events:false});assert.equal(relationship(g,'p2').score,77);
 for(let i=0;i<12;i++){g=advance(g,1,{events:false});g=interact(g,'p2','talk').game;}
 assert.equal(relationship(g,'p2').memories.length,10);assert.equal(g.entries.filter(e=>e.category==='ОТНОШЕНИЯ').length,13);
});
test('heir uses their own pairwise relationship instead of inheriting another person’s scores',()=>{
 let g=advance(createGame(),18*360,{events:false});g=marry(g).game;g=haveChild(g).game;const first=heirs(g)[0].id;
 g=advance(g,360,{events:false});g=haveChild(g).game;const sibling=heirs(g).find(p=>p.id!==first)!.id;
 assert.equal(relationship(g,sibling).score,80);g=advance(g,100*360,{events:false});g=inherit(g,first).game;
 assert.equal(relationship(g,sibling).score,40);const oldTie=g.social.ties.find(t=>[t.a,t.b].includes('p1')&&[t.a,t.b].includes(sibling));assert.equal(oldTie?.score,80);
 g=interact(g,sibling,'talk').game;assert.equal(relationship(g,sibling).score,48);assert.equal(g.social.ties.find(t=>[t.a,t.b].includes('p1')&&[t.a,t.b].includes(sibling))?.score,80);
});
test('legacy relations migrate, survive saving and corrupt pair references are rejected',()=>{
 const g=createGame(),old:any=JSON.parse(JSON.stringify(g));delete old.social;
 const values:Record<string,string>={'dynasty.save.1':JSON.stringify({version:1,game:old})};Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>values[k]??null,setItem:(k:string,v:string)=>{values[k]=v}},configurable:true});
 const migrated=load(1)!;assert.equal(relationship(migrated,'p2').score,70);assert.equal(relationship(migrated,'p2').memories.length,0);
 assert.ok(save(2,migrated));assert.deepEqual(load(2)?.social,migrated.social);
 old.social={ties:[{a:'p1',b:'unknown',score:50,lastInteraction:null,memories:[]}]};values['dynasty.save.3']=JSON.stringify({version:1,game:old});assert.equal(load(3),null);
});

test('gifts transfer actual supplies and later inherit with the recipient',async()=>{
 const {adoptChild}=await import('./family');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;
 const id=heirs(g)[0].id,recipient=g.family.members.find(p=>p.id===id)!,before=g;
 g=interact(g,id,'gift').game;assert.equal(g.character.wealth,before.character.wealth-3);assert.equal(g.family.members.find(p=>p.id===id)!.character.wealth,recipient.character.wealth+3);
 assert.equal(before.family.members.find(p=>p.id===id)!.character.wealth,recipient.character.wealth);
 g=decodeSave(encodeSave(g))!;assert.equal(g.family.members.find(p=>p.id===id)!.character.wealth,3);
 g=advance(g,100*360,{events:false});const playerWealth=g.character.wealth,heirWealth=g.family.members.find(p=>p.id===id)!.character.wealth;
 g=inherit(g,id).game;assert.equal(g.character.wealth,playerWealth+heirWealth);
});
test('asking for assistance transfers resources, lowers trust and respects prerequisites and cooldown',async()=>{
 const {decodeSave,encodeSave}=await import('./storage');let g=advance(createGame(),12*360,{events:false});
 g={...g,character:{...g.character,stats:{...g.character.stats,energy:100}}};const target=g.family.members.find(p=>p.id==='p2')!;const before=g;
 const result=interact(g,'p2','ask_help');assert.equal(result.error,undefined);g=result.game;
 assert.equal(g.character.wealth,before.character.wealth+3);assert.equal(g.family.members.find(p=>p.id==='p2')!.character.wealth,target.character.wealth-3);
 assert.equal(relationship(g,'p2').score,65);assert.equal(g.character.stats.energy,before.character.stats.energy-3);assert.equal(relationship(g,'p2').memories[0].action,'ask_help');assert.ok(interact(g,'p2','ask_help').error);
 g=decodeSave(encodeSave(g))!;assert.equal(relationship(g,'p2').memories[0].action,'ask_help');g=advance(g,1,{events:false});g=interact(g,'p2','ask_help').game;assert.equal(relationship(g,'p2').score,60);
 g=advance(g,1,{events:false});g=interact(g,'p2','ask_help').game;assert.equal(relationship(g,'p2').score,55);g=advance(g,1,{events:false});assert.ok(interact(g,'p2','ask_help').error);
});
test('assistance rejects children, poor or deceased contacts, conflict and pending events',()=>{
 const young=createGame();assert.ok(interact(young,'p2','ask_help').error);
 let g=advance(young,12*360,{events:false});
 const target=g.family.members.find(p=>p.id==='p2')!;
 const replace=(p:typeof target)=>({...g,family:{...g.family,members:g.family.members.map(x=>x.id===p.id?p:x)}});
 const cases=[replace({...target,character:{...target.character,wealth:2}}),replace({...target,character:{...target.character,bornYear:g.year-5}}),replace({...target,deathYear:g.year}),{...g,events:{...g.events,pending:{id:'x',year:g.year}}},{...g,character:{...g.character,stats:{...g.character.stats,energy:2}}}];
 for(const state of cases){const result=interact(state,'p2','ask_help');assert.ok(result.error);assert.equal(result.game,state);}
 g=interact(g,'p2','argue').game;g=advance(g,1,{events:false});assert.ok(interact(g,'p2','ask_help').error);
});
