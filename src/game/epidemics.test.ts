import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame} from './engine';
import {activateEpidemics,epidemicsYear,respondToEpidemic} from './epidemics';
import {journeyWithGroup} from './companionTravel';
import {adoptChild,heirs,inherit} from './family';
import {decodeSave,encodeSave} from './storage';
function setup():Game{let g=advance(createGame(),25*360,{events:false});g={...g,seed:1,character:{...g.character,wealth:500,stats:{...g.character.stats,health:80,energy:100}}};return activateEpidemics(g).game;}
function outbreak(g:Game):Game{return {...g,world:{...g.world,epidemics:{...g.world.epidemics!,outbreaks:{nekhen:2,memphis:0,uruk:0,ur:0,lagash:0,susa:0,byblos:0,thebes:0,mohenjo:0}}}};}
test('outbreak hurts local people and population, not remote or unknown people, without mutating input',()=>{
 let g=outbreak(setup());g={...g,family:{...g.family,members:g.family.members.map(p=>p.id==='p3'?{...p,currentCity:'uruk'}:p)}};const before=JSON.stringify(g),person=g.family.members.find(p=>p.id==='p2')!,remote=g.family.members.find(p=>p.id==='p3')!,next=epidemicsYear(g);
 assert.equal(JSON.stringify(g),before);assert.equal(next.character.stats.health,74);assert.equal(next.family.members.find(p=>p.id==='p2')?.character.stats.health,person.character.stats.health-4);assert.equal(next.family.members.find(p=>p.id==='p3')?.character.stats.health,remote.character.stats.health);assert.ok(next.world.cities[0].population<g.world.cities[0].population);assert.equal(next.world.epidemics?.outbreaks.nekhen,1);assert.ok(decodeSave(encodeSave(next)));
 const unknown={...g,family:{...g.family,members:g.family.members.map(p=>p.id==='p2'?{...p,currentCity:null}:p)}};assert.equal(epidemicsYear(unknown).family.members.find(p=>p.id==='p2')?.character.stats.health,person.character.stats.health);
});
test('project of healers reduces exposure and community action shortens active outbreaks',()=>{
 let g=outbreak(setup());g={...g,world:{...g.world,cities:g.world.cities.map(c=>c.id==='nekhen'?{...c,infrastructure:{...c.infrastructure,healing:3}}:c)}};const next=epidemicsYear(g);assert.equal(next.character.stats.health,g.character.stats.health);assert.equal(next.family.members.find(p=>p.id==='p2')!.character.stats.health,g.family.members.find(p=>p.id==='p2')!.character.stats.health-1);
 const action=respondToEpidemic(g,'nekhen');assert.equal(action.error,undefined);assert.equal(action.game.character.wealth,g.character.wealth-10);assert.equal(action.game.character.stats.energy,g.character.stats.energy-8);assert.equal(action.game.world.epidemics!.outbreaks.nekhen,1);assert.ok(respondToEpidemic(action.game,'nekhen').error);const cleared=epidemicsYear(action.game);assert.equal(cleared.world.epidemics!.outbreaks.nekhen,0);assert.equal(cleared.character.stats.health,g.character.stats.health);assert.ok(cleared.entries.some(e=>e.text.includes('закончилась')));
});
test('spawn, expiry and actions require valid era, city, age and resources',()=>{
 const base=setup();const start=epidemicsYear({...base,seed:37});assert.equal(start.world.epidemics?.outbreaks.nekhen,2);const second=epidemicsYear({...start,seed:1});assert.equal(second.world.epidemics?.outbreaks.nekhen,1);assert.equal(epidemicsYear(second).world.epidemics?.outbreaks.nekhen,0);
 assert.ok(activateEpidemics(base).error);assert.ok(respondToEpidemic(base,'nekhen').error);const active=outbreak(base);
 for(const bad of [{...active,year:-1000},{...active,events:{...active.events,pending:{id:'festival',year:active.year}}},{...active,character:{...active.character,bornYear:active.year-15}},{...active,character:{...active.character,wealth:9}},{...active,character:{...active.character,stats:{...active.character.stats,energy:7}}}])assert.ok(respondToEpidemic(bad,'nekhen').error);
 assert.ok(respondToEpidemic(active,'uruk').error);const frozen={...active,year:-1000};assert.equal(epidemicsYear(frozen),frozen);
});
test('illness can kill player and relatives, leaving a valid inheritable history',()=>{
 let g=setup();g=adoptChild(g).game;const id=heirs(g)[0].id;g=outbreak({...g,character:{...g.character,stats:{...g.character.stats,health:3}},family:{...g.family,members:g.family.members.map(p=>p.id==='p2'?{...p,character:{...p.character,stats:{...p.character.stats,health:2}}}:p)}});
 g=epidemicsYear(g);assert.equal(g.family.playerDeathYear,g.year);assert.equal(g.family.members.find(p=>p.id==='p2')?.deathYear,g.year);assert.ok(g.entries.some(e=>e.category==='УТРАТА'&&e.personIds?.includes('p2')));g=decodeSave(encodeSave(g))!;g=inherit(g,id).game;assert.equal(g.family.playerId,id);assert.ok(g.entries.some(e=>e.category==='НАСЛЕДИЕ'&&e.text.includes('болезни')));assert.ok(decodeSave(encodeSave(g)));
});
test('world remains affected during journeys, but travelling party is excluded from origin exposure',()=>{
 let g=outbreak(setup());g={...g,day:360};const playerHealth=g.character.stats.health,companion=g.family.members.find(p=>p.id==='p2')!,other=g.family.members.find(p=>p.id==='p3')!,population=g.world.cities[0].population;
 const result=journeyWithGroup(g,'memphis',['p2']);assert.equal(result.error,undefined);const n=result.game;assert.equal(n.character.stats.health,playerHealth);assert.equal(n.family.members.find(p=>p.id==='p2')?.character.stats.health,companion.character.stats.health-1);assert.equal(n.family.members.find(p=>p.id==='p3')?.character.stats.health,other.character.stats.health-5);assert.ok(n.world.cities[0].population<population);assert.equal(n.family.members.find(p=>p.id==='p2')?.currentCity,'memphis');assert.ok(decodeSave(encodeSave(n)));
});
test('save loading keeps old games inactive and rejects malformed epidemic state',()=>{
 const plain=advance(createGame(),20*360,{events:false});assert.equal(decodeSave(encodeSave(plain))?.world.epidemics,undefined);const g=setup();
 for(const change of [(e:any)=>e.startedYear=g.year+1,(e:any)=>e.outbreaks.uruk=3,(e:any)=>delete e.outbreaks.nekhen,(e:any)=>e.lastResponse.memphis=g.year+1,(e:any)=>e.lastResponse.uruk='y']){const raw:any=JSON.parse(JSON.stringify(g));change(raw.world.epidemics);assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);}
});
