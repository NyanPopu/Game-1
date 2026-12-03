import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,heirs,inherit} from './family';
import {buyAsset} from './economy';
import {activatePolitics,joinPolity} from './politics';
import {toggleSustenance} from './sustenance';
import {toggleNpcSustenance} from './npcSustenance';
import {toggleNpcMarket} from './npcMarket';
import {activateEpidemics} from './epidemics';
import {buyGoods} from './trade';
import {serveMilitia} from './military';
import {decodeSave,encodeSave} from './storage';
import {newspaperEntries} from './world';

test('first-era models evolve together through decades, succession, chronicle and save',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:5000,stats:{...g.character.stats,energy:100}}};g=buyAsset(g,'field').game;g=adoptChild(g).game;const heir=heirs(g)[0].id;g=joinPolity(activatePolitics(g).game).game;g=toggleSustenance(g,true).game;g=toggleNpcSustenance(g,true).game;g=toggleNpcMarket(g,true).game;g=activateEpidemics(g).game;g=buyGoods(g,'grain',5).game;g={...g,world:{...g.world,cities:g.world.cities.map(c=>({...c,infrastructure:{...c.infrastructure,healing:3}})),politics:{...g.world.politics!,warYears:3},epidemics:{...g.world.epidemics!,outbreaks:{nekhen:2,memphis:0,uruk:0,ur:0,lagash:0,susa:0,byblos:0,thebes:0,mohenjo:0}}}};const service=serveMilitia(g);assert.equal(service.error,undefined);g=service.game;
 const start=g.year;g=advance(g,65*360,{events:false});assert.notEqual(g.family.playerDeathYear,null);assert.ok(g.year>start);assert.ok(g.entries.some(e=>e.category==='ПИТАНИЕ'));assert.ok(g.entries.some(e=>e.category==='ПОЛИТИКА'));assert.ok(g.entries.some(e=>e.category==='СЛУЖБА'));assert.ok(g.entries.some(e=>e.category==='ЗДОРОВЬЕ'&&e.text.includes('Болезнь')));assert.ok(g.entries.some(e=>e.category==='ТОРГОВЛЯ'&&e.text.includes('самостоятельно передали')));assert.ok(g.world.cities[0].marketStock);assert.ok(g.world.newspapers.length>40);assert.equal(g.economy.assets.length,1);
 const restored=decodeSave(encodeSave(g))!;assert.ok(restored);assert.ok(restored.world.newspapers.flatMap(p=>newspaperEntries(restored,p)).some(e=>e.category==='ПОЛИТИКА'));const count=restored.entries.length;g=inherit(restored,heir).game;assert.equal(g.family.playerId,heir);assert.equal(g.world.politics?.allegiance,null);assert.equal(g.economy.sustenance,true);assert.equal(g.economy.npcSustenance,true);assert.equal(g.economy.npcMarket,true);assert.ok(g.world.epidemics);assert.ok(g.entries.length>count);assert.ok(decodeSave(encodeSave(g)));
});
