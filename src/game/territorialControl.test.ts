import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game,PolityId} from './types';
import {createGame,advance,journey} from './engine';
import {activatePolitics,joinPolity,leavePolity,mediatePolities,politicsYear} from './politics';
import {cityController,nativePolity} from './jurisdiction';
import {tradeBuyPriceAt} from './trade';
import {serveMilitia} from './military';
import {decodeSave,encodeSave} from './storage';
function setup(winner:PolityId|null):Game{let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};g=activatePolitics(g).game;const forces=winner==='nile'?{nile:110,mesopotamia:100}:winner==='mesopotamia'?{nile:100,mesopotamia:110}:{nile:109,mesopotamia:100};return {...g,seed:1,world:{...g.world,politics:{...g.world.politics!,warYears:1,forces}}};}
test('armistice transfers at most one city on sufficient superiority and changes local prices',()=>{
 const before=setup('nile'),peaceful={...before,world:{...before.world,politics:{...before.world.politics!,warYears:0}}},price=tradeBuyPriceAt(peaceful,'uruk','grain'),after=politicsYear(before);
 assert.equal(cityController(before,'uruk'),'mesopotamia');assert.equal(cityController(after,'uruk'),'nile');assert.equal(cityController(after,'memphis'),'nile');assert.equal(nativePolity('uruk'),'mesopotamia');assert.equal(after.world.politics?.warYears,0);assert.equal(tradeBuyPriceAt(after,'uruk','grain'),price+1);assert.ok(after.entries.some(e=>e.text.includes('контроль над поселением')));assert.equal(decodeSave(encodeSave(after))?.world.cities.find(c=>c.id==='uruk')?.controller,'nile');
 const tie=politicsYear(setup(null));assert.equal(cityController(tie,'uruk'),'mesopotamia');assert.ok(!tie.entries.some(e=>e.text.includes('контроль над поселением')));
 const other=politicsYear(setup('mesopotamia'));assert.equal(cityController(other,'memphis'),'mesopotamia');assert.equal(cityController(other,'nekhen'),'nile');
});
test('reconquest can restore native control; negotiated peace never changes territory',()=>{
 let g=politicsYear(setup('nile'));g={...g,world:{...g.world,politics:{...g.world.politics!,warYears:1,forces:{nile:50,mesopotamia:80}}}};const restored=politicsYear(g);assert.equal(cityController(restored,'uruk'),'mesopotamia');
 g=joinPolity(setup('nile')).game;g={...g,world:{...g.world,politics:{...g.world.politics!,relation:45}}};const result=mediatePolities(g);assert.equal(result.error,undefined);assert.equal(result.game.world.politics?.warYears,0);assert.equal(cityController(result.game,'uruk'),'mesopotamia');
});
test('membership and service use present control, not geography; control survives travel and saving',()=>{
 let g=politicsYear(setup('mesopotamia'));g=journey(g,'memphis').game;assert.equal(cityController(g,'memphis'),'mesopotamia');g=joinPolity(g).game;assert.equal(g.world.politics?.allegiance?.polity,'mesopotamia');
 g={...g,world:{...g.world,politics:{...g.world.politics!,warYears:2}}};assert.equal(serveMilitia(g).error,undefined);const persisted=decodeSave(encodeSave(g))!;assert.equal(cityController(persisted,'memphis'),'mesopotamia');assert.equal(leavePolity(persisted).error,undefined);
});
test('peacetime forces gradually recover using treasury and invalid controllers are rejected',()=>{
 let g=setup(null);g={...g,seed:1,world:{...g.world,politics:{...g.world.politics!,warYears:0,forces:{nile:10,mesopotamia:100}}}};const next=politicsYear(g);assert.equal(next.world.politics?.forces?.nile,12);assert.equal(next.world.politics?.treasury.nile,g.world.politics!.treasury.nile+2);assert.equal(next.world.politics?.treasury.mesopotamia,g.world.politics!.treasury.mesopotamia+3);
 const raw:any=JSON.parse(JSON.stringify(g));raw.world.cities[0].controller='unknown';assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
});

test('conquest history and occupation survive succession and invalid unactivated control is refused',async()=>{
 const {adoptChild,heirs,inherit}=await import('./family');let g=setup('mesopotamia');g=adoptChild(g).game;const id=heirs(g)[0].id;g=politicsYear(g);const before=g.entries.length;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;
 assert.equal(cityController(g,'memphis'),'mesopotamia');assert.ok(g.entries.length>before);assert.ok(g.entries.some(e=>e.text.includes('контроль над поселением')));assert.equal(cityController(decodeSave(encodeSave(g))!,'memphis'),'mesopotamia');
 const raw:any=JSON.parse(JSON.stringify(g));delete raw.world.politics;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
});
