import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {chroniclePage,filterChronicle} from './chronicle';
import {advance,createGame} from './engine';
import {adoptChild,heirs,inherit} from './family';
import {decodeSave,encodeSave} from './storage';
import type {Entry} from './types';

const all={query:'',category:'',personId:'',includeDaily:true};
test('chronicle combines literal, case-insensitive search with category, person and daily filters',()=>{
 const entries:Entry[]=[
  {date:'1-й день · 3000 г. до н. э.',category:'СЕМЬЯ',text:'Родилась Неферу',personIds:['p1','p2']},
  {date:'2-й день · 3000 г. до н. э.',category:'НОВЫЙ ДЕНЬ',text:'Новый день'},
  {date:'3-й день · 3000 г. до н. э.',category:'СЕМЬЯ',text:'Встреча Неферу',personIds:['p2']},
  {date:'4-й день · 3000 г. до н. э.',category:'СЕМЬЯ',text:'Неферу в старой записи'},
 ];
 assert.equal(filterChronicle(entries,all).length,4);assert.equal(filterChronicle(entries,{...all,includeDaily:false}).length,3);
 assert.equal(filterChronicle(entries,{...all,query:'  НЕФЕРУ  ',category:'СЕМЬЯ',personId:'p2'}).length,2);
 assert.equal(filterChronicle(entries,{...all,personId:'p1'}).length,1);
 assert.equal(filterChronicle(entries,{...all,query:'3000 г.'}).length,4);
 assert.equal(filterChronicle(entries,{...all,query:'.*'}).length,0);
 assert.equal(filterChronicle(entries,{...all,category:'НОВЫЙ ДЕНЬ',includeDaily:false}).length,0);
});
test('pagination covers each match once and clamps invalidated page without losing history',()=>{
 const entries=Array.from({length:121},(_,i)=>({date:`${i}`,category:'СЕМЬЯ',text:`Запись ${i}`}));
 const matches=filterChronicle(entries,all);const pages=[0,1,2].flatMap(p=>chroniclePage(matches,p).items);
 assert.equal(pages.length,121);assert.deepEqual(pages.map(m=>m.archiveId),matches.map(m=>m.archiveId));
 assert.equal(chroniclePage(matches,99).current,2);assert.equal(chroniclePage([],4).current,0);assert.equal(chroniclePage([],4).pages,1);
 const prepended=filterChronicle([{date:'новая',category:'X',text:'событие'},...entries],all);
 assert.deepEqual(prepended.slice(1).map(m=>m.archiveId),matches.map(m=>m.archiveId));
});
test('person-linked history survives inheritance and serialization without fabricating legacy links',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100}};g=adoptChild(g).game;
 const child=heirs(g)[0],founder=g.family.playerId;g=advance(g,100*360,{events:false});g=inherit(g,child.id).game;g=decodeSave(encodeSave(g))!;
 const events=filterChronicle(g.entries,{...all,personId:founder,includeDaily:false});assert.ok(events.some(e=>e.entry.category==='УСЫНОВЛЕНИЕ'));assert.ok(events.some(e=>e.entry.category==='НАСЛЕДОВАНИЕ'));
 const historical:Entry={date:'неизвестно',category:'СЕМЬЯ',text:'Историческая запись'};
 assert.equal(filterChronicle([historical],{...all,personId:founder}).length,0);assert.equal(filterChronicle([historical],all).length,1);
});

test('explicit person links resolve without fabricating people or duplicating names',async()=>{
 const {chroniclePeople}=await import('./chronicle');const names=new Map([['p1','Неферу · 1 поколение'],['p2','Неферу · 2 поколение']]);
 assert.deepEqual(chroniclePeople({date:'',category:'',text:'',personIds:['p2','p1','p2','lost']},names),[
  {id:'p2',name:'Неферу · 2 поколение'},{id:'p1',name:'Неферу · 1 поколение'},{id:'lost',name:'Неизвестный человек (lost)'}]);
 assert.deepEqual(chroniclePeople({date:'',category:'',text:''},names),[]);
});
test('health records remain filterable by both participants after inheritance and save/load',async()=>{
 const {improveCity}=await import('./cityDevelopment');const {seekTreatment,careForRelative}=await import('./healthcare');
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,health:50,energy:100}}};
 g=improveCity(g,'nekhen','healing').game;g=adoptChild(g).game;const child=heirs(g)[0].id,founder=g.family.playerId;
 g=seekTreatment(g,'nekhen').game;g=careForRelative(g,child).game;
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,child).game;g=decodeSave(encodeSave(g))!;
 const health={...all,category:'ЗДОРОВЬЕ'};assert.equal(filterChronicle(g.entries,{...health,personId:founder}).length,2);
 const childEvents=filterChronicle(g.entries,{...health,personId:child});assert.equal(childEvents.length,1);assert.deepEqual(childEvents[0].entry.personIds,[founder,child]);
});

test('page jump accepts only existing whole one-based pages and preserves page boundaries',async()=>{
 const {parseChroniclePage}=await import('./chronicle');
 assert.equal(parseChroniclePage(' 1 ',3),0);assert.equal(parseChroniclePage('3',3),2);
 for(const text of ['', '0','-1','4','1.5','1e0','Infinity','999999999999999999999'])assert.equal(parseChroniclePage(text,3),null);
 const items=Array.from({length:121},(_,i)=>i);assert.equal(chroniclePage(items,parseChroniclePage('3',3)!).items[0],100);
 assert.equal(chroniclePage(items,NaN,0).items.length,50);assert.equal(chroniclePage(items,Infinity).current,0);
});

test('plain-text export includes every filtered result in order and preserves Unicode without changing entries',async()=>{
 const {chronicleText}=await import('./chronicle');const entries:Entry[]=Array.from({length:75},(_,i)=>({date:`${i}-й день`,category:i%2?'ЗДОРОВЬЕ':'СЕМЬЯ',text:`Запись ${i}: Неферу`}));
 const matches=filterChronicle(entries,{...all,category:'ЗДОРОВЬЕ'}),before=JSON.stringify(entries),text=chronicleText(matches);
 assert.match(text,/Записей: 37/);assert.ok(text.includes('1-й день · ЗДОРОВЬЕ\nЗапись 1: Неферу'));assert.ok(text.includes('73-й день'));assert.ok(!text.includes('Запись 2:'));
 assert.equal(JSON.stringify(entries),before);assert.match(chronicleText([]),/Записей: 0/);
});
