import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {advance,createGame} from './engine';
import {historicalRulers,rulersAt} from './historicalRulers';
import {HistoricalRulersPanel} from '../components/HistoricalRulersPanel';
import {historicalTimeline,newspaperEntries} from './world';
import {decodeSave,encodeSave} from './storage';

test('partial ruler reference respects inclusive dates, region and co-regency',()=>{
 const names=(year:number,city:any)=>rulersAt(year,city).map(r=>r.id);
 assert.deepEqual(names(-2335,'ur'),[]);assert.deepEqual(names(-2334,'ur'),['sargon']);assert.deepEqual(names(-2279,'lagash'),['sargon']);assert.deepEqual(names(-2278,'uruk'),[]);assert.deepEqual(names(-2112,'ur'),['ur-nammu']);assert.deepEqual(names(-2094,'ur'),['shulgi']);assert.deepEqual(names(-1479,'thebes'),['thutmose3','hatshepsut']);assert.deepEqual(names(-1458,'memphis'),['thutmose3','hatshepsut']);assert.deepEqual(names(-1457,'nekhen'),['thutmose3']);assert.deepEqual(names(-1265,'susa'),['untash']);assert.deepEqual(names(-1245,'susa'),['untash']);assert.deepEqual(names(-1244,'susa'),[]);assert.deepEqual(names(-1279,'byblos'),[]);assert.deepEqual(names(-1000,'nekhen'),[]);assert.deepEqual(names(-1279,'toString'),[]);assert.deepEqual(names(-1279.5,'memphis'),[]);
 assert.equal(new Set(historicalRulers.map(r=>r.id)).size,historicalRulers.length);assert.ok(historicalRulers.every(r=>r.from<=r.to&&r.source.startsWith('https://')));
});
test('reference UI is explicit about uncertainty and unknown years, and links sources',()=>{
 const html=renderToStaticMarkup(createElement(HistoricalRulersPanel,{year:-1479,city:'thebes'}));assert.match(html,/Тутмос III/);assert.match(html,/Хатшепсут/);assert.match(html,/не доказывает/);assert.match(html,/noopener noreferrer/);const empty=renderToStaticMarkup(createElement(HistoricalRulersPanel,{year:-3000,city:'thebes'}));assert.match(empty,/не означает отсутствия власти/);
});
test('new ruler chronicle events occur once on annual boundary and survive saves and archives',()=>{
 for(const [year,title] of [[-2112,'Начало правления Ур-Намму'],[-2094,'Начало правления Шульги'],[-1479,'Тутмос III и Хатшепсут'],[-1279,'Начало правления Рамсеса II'],[-1265,'Унташ-Галь и Элам']] as const){
  let g=advance(createGame(),20*360,{events:false});g={...g,year:year-1,day:360,character:{...g.character,bornYear:year-21}};g=advance(g,1,{events:false});assert.equal(g.entries.filter(e=>e.category==='ИСТОРИЧЕСКОЕ СОБЫТИЕ'&&e.text.includes(title)).length,1);assert.ok(historicalTimeline(year).some(e=>e.title===title));g=decodeSave(encodeSave(g))!;assert.ok(g);g=advance(g,360,{events:false});assert.equal(g.entries.filter(e=>e.category==='ИСТОРИЧЕСКОЕ СОБЫТИЕ'&&e.text.includes(title)).length,1);assert.ok(g.world.newspapers.flatMap(p=>newspaperEntries(g,p)).some(e=>e.text.includes(title)));assert.ok(decodeSave(encodeSave(g)));
 }
});
