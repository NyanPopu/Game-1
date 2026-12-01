import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame,journey} from './engine';
import {toggleSustenance,toggleWarehouseSustenance,sustenanceYear} from './sustenance';
import {emptyWarehouse,moveWarehouseGoods} from './warehouses';
import {decodeSave,encodeSave} from './storage';
import {adoptChild,heirs,inherit} from './family';
import {newspaperEntries} from './world';
function setup():Game {let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2,stats:{...g.character.stats,energy:100,health:80}},economy:{...g.economy,cargo:{...g.economy.cargo,grain:1},warehouses:{nekhen:{...emptyWarehouse(),grain:5},ur:{...emptyWarehouse(),grain:9}},reserve:99}};return g;}
test('opt-in food uses personal supplies, cargo then local stored grain exactly; remote and family reserve remain untouched',()=>{
 let g=toggleWarehouseSustenance(toggleSustenance(setup(),true).game,true).game;const before=JSON.stringify(g),n=sustenanceYear(g);assert.equal(JSON.stringify(g),before);assert.equal(n.character.wealth,0);assert.equal(n.economy.cargo.grain,0);assert.equal(n.economy.warehouses?.nekhen?.grain,4);assert.equal(n.economy.warehouses?.ur?.grain,9);assert.equal(n.economy.reserve,99);assert.equal(n.character.stats.health,80);assert.match(n.entries[0].text,/1 зерна местного склада/);assert.ok(n.entries[0].personIds?.includes(g.family.playerId));assert.ok(decodeSave(encodeSave(n)));
});
test('defaults and toggle-off never consume stored grain; disabled main food ignores setting',()=>{
 let g=toggleSustenance(setup(),true).game;assert.equal(g.economy.warehouseSustenance,undefined);assert.equal(sustenanceYear(g).economy.warehouses?.nekhen?.grain,5);g=toggleWarehouseSustenance(g,true).game;g=toggleWarehouseSustenance(g,false).game;assert.equal(sustenanceYear(g).economy.warehouses?.nekhen?.grain,5);g=toggleSustenance(toggleWarehouseSustenance(g,true).game,false).game;assert.equal(sustenanceYear(g),g);
});
test('shortage uses only available local grain and applies remaining health damage without creating a warehouse',()=>{
 let g=toggleWarehouseSustenance(toggleSustenance(setup(),true).game,true).game;g={...g,character:{...g.character,wealth:0},economy:{...g.economy,cargo:{...g.economy.cargo,grain:0},warehouses:{nekhen:{...emptyWarehouse(),grain:2},ur:{...emptyWarehouse(),grain:9}}}};const n=sustenanceYear(g);assert.equal(n.economy.warehouses?.nekhen?.grain,0);assert.equal(n.economy.warehouses?.ur?.grain,9);assert.equal(n.character.stats.health,74);assert.match(n.entries[0].text,/Не хватает 2/);const absent={...g,world:{...g.world,currentCity:'memphis' as const}};const result=sustenanceYear(absent);assert.equal(result.character.stats.health,68);assert.equal(result.economy.warehouses?.memphis,undefined);
});
test('annual step during actual journey never uses origin stock, but after arrival local access works',()=>{
 let g=toggleWarehouseSustenance(toggleSustenance(setup(),true).game,true).game;g={...g,day:360,character:{...g.character,wealth:12,stats:{...g.character.stats,health:80}},economy:{...g.economy,cargo:{...g.economy.cargo,grain:0}}};const trip=journey(g,'ur');assert.equal(trip.error,undefined);g=trip.game;assert.equal(g.world.currentCity,'ur');assert.equal(g.economy.warehouses?.nekhen?.grain,5);assert.equal(g.economy.warehouses?.ur?.grain,9);assert.ok(g.entries.some(e=>e.category==='ПИТАНИЕ'&&e.text.includes('в пути склад недоступен')&&e.text.includes('Не хватает 4')));assert.ok(decodeSave(encodeSave(g)));
 g={...g,character:{...g.character,wealth:0},economy:{...g.economy,cargo:{...g.economy.cargo,grain:0}}};const after=sustenanceYear(g);assert.equal(after.economy.warehouses?.ur?.grain,5);assert.equal(after.economy.warehouses?.nekhen?.grain,5);
});
test('setting validation, old save compatibility, inheritance and archival history',()=>{
 let g=setup();assert.equal(decodeSave(encodeSave(g))?.economy.warehouseSustenance,undefined);for(const state of [{...g,year:-1000},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,family:{...g.family,playerDeathYear:g.year}},{...g,character:{...g.character,stats:{...g.character.stats,health:0}}}]){const result=toggleWarehouseSustenance(state,true);assert.ok(result.error);assert.equal(result.game,state);}assert.ok(toggleWarehouseSustenance(g,'yes' as any).error);g=adoptChild({...g,character:{...g.character,wealth:100}}).game;const id=heirs(g)[0].id;g=toggleWarehouseSustenance(toggleSustenance(g,true).game,true).game;assert.ok(toggleWarehouseSustenance(g,true).error);const bad:any=JSON.parse(JSON.stringify(g));bad.economy.warehouseSustenance='yes';assert.equal(decodeSave(JSON.stringify({version:1,game:bad})),null);
 g={...g,character:{...g.character,wealth:0},economy:{...g.economy,cargo:{...g.economy.cargo,grain:0}}};const annual=advance(g,720,{events:false});assert.ok(newspaperEntries(annual,annual.world.newspapers.at(-1)!).some(e=>e.category==='ПИТАНИЕ'&&e.text.includes('местного склада')));g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;g=decodeSave(encodeSave(g))!;assert.ok(g);assert.equal(g.economy.warehouseSustenance,true);assert.equal(g.economy.warehouses?.nekhen?.grain,5);
});
test('existing warehouse moves and annual food remain separate operations',()=>{
 let g=toggleWarehouseSustenance(toggleSustenance(setup(),true).game,true).game;g=moveWarehouseGoods(g,'nekhen','grain',1,'withdraw').game;const food=sustenanceYear(g);assert.equal(food.economy.cargo.grain,0);assert.equal(food.economy.warehouses?.nekhen?.grain,4);assert.equal(food.character.stats.health,80);
});
test('Indus new year narration never describes Sumerian rivers as local',()=>{
 let g=setup();for(let seed=1;seed<=50;seed++){g={...g,seed,day:360,world:{...g.world,currentCity:'mohenjo'},character:{...g.character,wealth:100,stats:{...g.character.stats,health:80}}};const next=advance(g,1,{events:false});const entry=next.entries.find(e=>e.category==='НОВЫЙ ГОД')!;assert.ok(entry);assert.doesNotMatch(entry.text,/Шумера|Нила/);}
});
