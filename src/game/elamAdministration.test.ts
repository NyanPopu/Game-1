import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {activateHistoricalAdministration,historicalStateAt,historicalRelief,historicalProject,toggleHistoricalNpcContributions,historicalNpcContributionsYear} from './historicalAdministration';
import {activatePolitics} from './politics';
import {cityController} from './jurisdiction';
import {decodeSave,encodeSave} from './storage';
import {regionalPeriod} from './historicalPeriods';
function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,year:-1249,character:{...g.character,bornYear:-1274,wealth:100,stats:{...g.character.stats,energy:100}},world:{...g.world,currentCity:'susa' as const},family:{...g.family,members:g.family.members.map((p,i)=>({...p,deathYear:undefined,currentCity:i===0?'susa' as const:null,character:{...p.character,bornYear:-1280,wealth:5,stats:{...p.character.stats,health:80}}}))}};g=activatePolitics(g).game;return activateHistoricalAdministration(g).game;}
test('Elam scenario is limited to Susa and inclusive approximate window',()=>{
 assert.equal(historicalStateAt(-1251,'susa'),null);assert.equal(historicalStateAt(-1250,'susa'),'elamMiddle');assert.equal(historicalStateAt(-1120,'susa'),'elamMiddle');assert.equal(historicalStateAt(-1119,'susa'),null);for(const city of ['ur','uruk','lagash','nekhen','memphis','byblos'] as const)assert.notEqual(historicalStateAt(-1200,city),'elamMiddle');assert.match(regionalPeriod(-1250,'susa')!.title,/Среднеэламский/);assert.match(regionalPeriod(-1119,'susa')!.description,/не является точной/);
});
test('player and NPC contributions fund Susa projects independently of fictional alliance',()=>{
 let g=toggleHistoricalNpcContributions(setup(),true).game;const side=cityController(g,'susa');g={...g,day:360};g=advance(g,1,{events:false});assert.equal(g.world.historicalAdministration?.treasury.elamMiddle,3);assert.equal(cityController(g,'susa'),side);assert.ok(g.entries.some(e=>e.category==='ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ'&&e.text.includes('Родственники-NPC')));
 g={...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,elamMiddle:30}}}};const personal=g.character.wealth;g=historicalProject(g,'irrigation').game;assert.equal(g.world.cities.find(c=>c.id==='susa')?.infrastructure.irrigation,1);assert.equal(g.world.historicalAdministration?.treasury.elamMiddle,6);assert.equal(g.character.wealth,personal);assert.ok(historicalRelief(g).error);assert.ok(decodeSave(encodeSave(g)));
});
test('NPCs outside scenario are not charged and capacity is enforced',()=>{
 let g=toggleHistoricalNpcContributions(setup(),true).game;g={...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,elamMiddle:1000000}}}};assert.equal(historicalNpcContributionsYear(g),g);g={...g,year:-1119,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,elamMiddle:0}}}};assert.equal(historicalNpcContributionsYear(g),g);
});
test('five-treasury saves migrate without changing balances; incomplete shapes are rejected',()=>{
 const raw:any=JSON.parse(JSON.stringify(setup()));raw.world.historicalAdministration.treasury.akkad=77;delete raw.world.historicalAdministration.treasury.elamMiddle;const migrated=decodeSave(JSON.stringify({version:1,game:raw}));assert.ok(migrated);assert.equal(migrated.world.historicalAdministration?.treasury.akkad,77);assert.equal(migrated.world.historicalAdministration?.treasury.elamMiddle,0);assert.ok(decodeSave(encodeSave(migrated)));
 delete raw.world.historicalAdministration.treasury.ur3;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
});
