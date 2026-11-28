import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {chooseCareer,buyAsset,sellAsset} from './economy';
import {marry,haveChild,heirs,inherit} from './family';
import {improveCity} from './cityDevelopment';
import {achievementDefinitions,dynastyYears,reconcileAchievements} from './achievements';
import {load,save} from './storage';
import type {Game} from './types';
const has=(g:Game,id:string)=>g.achievements.unlocked.some(a=>a.id===id);

test('earned milestones survive sale, career changes and inheritance without duplicates',()=>{
 let g=advance(createGame(),18*360,{events:false});assert.ok(has(g,'founder'));
 g={...g,character:{...g.character,wealth:300,stats:{...g.character.stats,energy:100}}};
 g=chooseCareer(g,'farmer').game;g=marry(g).game;g=haveChild(g).game;g=buyAsset(g,'field').game;g=improveCity(g,'nekhen','market').game;
 for(const id of ['career','marriage','child','property','city_project','wealth'])assert.ok(has(g,id),id);
 g=sellAsset(g,g.economy.assets[0].id).game;assert.ok(has(g,'property'));assert.equal(g.achievements.unlocked.filter(a=>a.id==='property').length,1);
 g=advance(g,100*360,{events:false});const heir=heirs(g)[0];assert.ok(heir);g=inherit(g,heir.id).game;
 assert.ok(has(g,'career'));assert.ok(has(g,'property'));assert.equal(g.achievements.unlocked.find(a=>a.id==='property')?.personId,'p1');
 assert.equal(g.entries.filter(e=>e.category==='ДОСТИЖЕНИЕ'&&e.text.includes('Первое достояние')).length,1);
});
test('visits are recorded only upon arrival and persist across generations',()=>{
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};
 g=journey(g,'memphis').game;assert.deepEqual(g.achievements.visited,['nekhen','memphis']);assert.equal(has(g,'explorer'),false);
 g=journey(g,'uruk').game;assert.deepEqual(g.achievements.visited,['nekhen','memphis','uruk']);assert.ok(has(g,'explorer'));
 g=journey(g,'memphis').game;assert.equal(g.achievements.visited.length,3);
});
test('year count skips year zero and millennium is recorded at the boundary',()=>{
 let g=createGame();g={...g,year:-2001,day:360,character:{...g.character,bornYear:-2020}};
 g=advance(g,1,{events:false});assert.equal(dynastyYears(g),1000);assert.equal(g.achievements.unlocked.find(a=>a.id==='millennium')?.year,-2000);
 const cross={...g,year:1,achievements:{...g.achievements,foundedYear:-1}};assert.equal(dynastyYears(cross),1);
 assert.equal(reconcileAchievements(g),g);
});
test('old saves infer only current durable evidence without invented achievement dates',()=>{
 let g=advance(createGame(),18*360,{events:false});g=marry(g).game;g=haveChild(g).game;
 const old:any=JSON.parse(JSON.stringify(g));delete old.achievements;
 const values:Record<string,string>={'dynasty.save.1':JSON.stringify({version:1,game:old})};
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>values[k]??null,setItem:(k:string,v:string)=>{values[k]=v}},configurable:true});
 const restored=load(1)!;assert.ok(has(restored,'marriage'));assert.ok(has(restored,'child'));assert.equal(restored.achievements.unlocked.find(a=>a.id==='child')?.year,null);assert.deepEqual(restored.achievements.visited,['nekhen']);
 assert.ok(save(2,restored));assert.deepEqual(load(2)?.achievements,restored.achievements);
 old.achievements={foundedYear:-3000,visited:['nekhen'],unlocked:[{id:'fake',year:-3000,personId:'p1'}]};values['dynasty.save.3']=JSON.stringify({version:1,game:old});assert.equal(load(3),null);
 assert.equal(new Set(achievementDefinitions.map(d=>d.id)).size,achievementDefinitions.length);
});
