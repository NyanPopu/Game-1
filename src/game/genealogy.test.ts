import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createGame,advance as advanceWithoutEvents} from './engine';
import {marry,haveChild,heirs,inherit} from './family';
import {familyRelations,inferMarriages,people,updateDynasty} from './genealogy';
import {load} from './storage';

test('tree connects ancestors, children and historical marriages through inheritance',()=>{
 let g=advance(createGame(),18*360); g=marry(g).game; const spouse=g.family.spouseId!;g=haveChild(g).game;
 const founder=g.family.playerId, child=heirs(g)[0].id;
 assert.equal(familyRelations(g,founder)?.children[0].id,child);
 assert.equal(familyRelations(g,child)?.parents.length,2);
 assert.equal(familyRelations(g,founder)?.spouses[0].year,g.year);
 g=advance(g,100*360); g=inherit(g,child).game;
 assert.ok(familyRelations(g,child)?.parents.some(p=>p.id===founder));
 assert.ok(familyRelations(g,founder)?.spouses.some(s=>s.person.id===spouse));
 assert.ok(familyRelations(g,founder)?.events.some(e=>e.category==='НАСЛЕДИЕ'));
 assert.equal(people(g).filter(p=>p.id===child).length,1);
});
test('dynasty customization validates input and leaves original unchanged',()=>{
 const g=createGame(); assert.ok(updateDynasty(g,'   ','','☼').error);assert.ok(updateDynasty(g,'Род','','?').error);
 const next=updateDynasty(g,'  Новый род  ','Наш путь','❖').game;
 assert.equal(next.family.dynasty.name,'Новый род'); assert.equal(g.family.dynasty.name,'Хетеп');
});
test('migration reconstructs spouse links without inventing dates',()=>{
 let g=advance(createGame(),18*360);g=marry(g).game;g=haveChild(g).game;
 const old=JSON.parse(JSON.stringify(g));delete old.family.marriages;delete old.family.dynasty;
 const raw=JSON.stringify({version:1,game:old});Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>raw},configurable:true});
 const restored=load(1)!;assert.equal(restored.family.dynasty.founderId,'p1');assert.equal(restored.family.marriages.length,inferMarriages(g).length);assert.ok(restored.family.marriages.every(m=>m.year===null));
});
test('fifty successive generations retain the founder and ancestry',()=>{
 let g=advance(createGame(),18*360);g=marry(g).game;g=haveChild(g).game;
 for(let i=0;i<49;i++){
  g=advance(g,100*360);assert.notEqual(g.family.playerDeathYear,null,`generation ${i+1}`);
  const heir=heirs(g)[0]; assert.ok(heir,`heir generation ${i+1}`);g=inherit(g,heir.id).game;
 }
 assert.equal(g.family.generation,50);assert.ok(g.achievements.unlocked.some(a=>a.id==='generations'));assert.ok(people(g).some(p=>p.id==='p1'));
 let id=g.family.playerId;for(let gen=50;gen>1;gen--){const info=familyRelations(g,id)!; const parent=info.parents.find(p=>p.generation===gen-1&&p.parentIds.length>0);assert.ok(parent,`parent of ${gen}`);id=parent.id;}
 assert.equal(id,'p1');
});

function advance(g:import('./types').Game,days:number) {return advanceWithoutEvents(g,days,{events:false});}
