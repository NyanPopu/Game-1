import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,haveChild,heirs,inherit,marry} from './family';
import {familyRelations} from './genealogy';
import {familyGraph} from './familyGraph';
import {decodeSave,encodeSave} from './storage';

test('focus graph distinguishes birth, adoption and marriage without adding invented links',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};
 g=marry(g).game;g=haveChild(g).game;g=adoptChild(g).game;
 const r=familyRelations(g,g.family.playerId)!;const graph=familyGraph(r.person,r.parents,r.spouses.map(s=>s.person),r.children);
 assert.equal(graph.nodes.length,1+r.parents.length+r.spouses.length+r.children.length);
 assert.equal(graph.links.filter(l=>l.kind==='marriage').length,1);assert.equal(graph.links.filter(l=>l.kind==='adopted').length,1);
 assert.equal(graph.links.filter(l=>l.to===r.person.id&&l.kind==='birth').length,r.parents.length);
 const adopted=r.children.find(c=>c.parentage==='adopted')!;
 const child=familyRelations(g,adopted.id)!;const childGraph=familyGraph(child.person,child.parents,child.spouses.map(s=>s.person),child.children);
 assert.equal(childGraph.links.filter(l=>l.to===adopted.id&&l.kind==='adopted').length,2);
});
test('graph fits big families and produces distinct node positions without changing person data',()=>{
 const r=familyRelations(createGame(),'p1')!;const children=Array.from({length:20},(_,i)=>({...r.person,id:`child-${i}`,parentIds:[r.person.id],generation:2}));
 const original=JSON.stringify(children),graph=familyGraph(r.person,r.parents,[],children);
 assert.equal(JSON.stringify(children),original);assert.ok(graph.width>=20*170);
 const xs=graph.nodes.filter(n=>n.role==='child').map(n=>n.x);assert.equal(new Set(xs).size,20);
 assert.ok(xs.every(x=>x>=72.5&&x<=graph.width-72.5));assert.equal(graph.links.filter(l=>l.to.startsWith('child-')).length,20);
});
test('direct graph remains navigable after inheritance and serialization',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100}};g=adoptChild(g).game;const heir=heirs(g)[0],founder=g.family.playerId;
 g=advance(g,100*360,{events:false});g=inherit(g,heir.id).game;g=decodeSave(encodeSave(g))!;
 const r=familyRelations(g,heir.id)!;const graph=familyGraph(r.person,r.parents,r.spouses.map(s=>s.person),r.children);
 assert.ok(graph.nodes.some(n=>n.person.id===founder&&n.role==='parent'));assert.ok(graph.links.some(l=>l.from===founder&&l.to===heir.id&&l.kind==='adopted'));
});
