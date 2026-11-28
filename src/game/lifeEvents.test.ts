import {newspaperEntries} from './world';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey,perform} from './engine';
import {choiceError,currentLifeEvent,lifeEvents,resolveLifeEvent,rollLifeEvent} from './lifeEvents';
import {marry,haveChild,heirs,inherit} from './family';
import {chooseCareer} from './economy';
import {improveCity} from './cityDevelopment';
import {load,save} from './storage';

test('every event has an unconditional affordable choice',()=>{
 for(const event of lifeEvents) assert.ok(event.choices.some(choice=>(choice.wealth||0)>=0&&(choice.changes?.energy||0)>=0),event.id);
});
test('annual events are deterministic, contextual and avoid recent repeats',()=>{
 let g={...createGame(),seed:4};const one=rollLifeEvent(g),two=rollLifeEvent(g);
 assert.equal(one.events.pending?.id,two.events.pending?.id);assert.ok(one.events.pending);
 g={...g,events:{pending:null,recent:[one.events.pending!.id]}};
 assert.notEqual(rollLifeEvent(g).events.pending?.id,one.events.pending?.id);
 const child=createGame(),adult={...child,year:-2980};
 assert.equal(lifeEvents.find(e=>e.id==='child_game')!.eligible(child),true);
 assert.equal(lifeEvents.find(e=>e.id==='child_game')!.eligible(adult),false);
 assert.equal(lifeEvents.find(e=>e.id==='canal')!.eligible(adult),false);
 assert.equal(lifeEvents.find(e=>e.id==='canal')!.eligible({...adult,world:{...adult.world,currentCity:'uruk'}}),true);
});
test('pending choice pauses time and actions; choices validate cost and record consequences exactly once',()=>{
 const original=createGame();let g:import('./types').Game={...original,character:{...original.character,wealth:0},events:{pending:{id:'festival',year:original.year},recent:['festival']}};
 assert.equal(advance(g,360),g);assert.ok(perform(g,'study').error);assert.ok(chooseCareer(g,'farmer').error);assert.ok(marry(g).error);assert.ok(improveCity(g,'nekhen','market').error);assert.ok(journey(g,'uruk').error);
 assert.ok(resolveLifeEvent(g,0).error);assert.ok(resolveLifeEvent(g,-1).error);
 const happiness=g.character.stats.happiness;g=resolveLifeEvent(g,1).game;
 assert.equal(g.events.pending,null);assert.equal(g.character.stats.happiness,happiness+3);assert.equal(g.entries[0].category,'ЖИЗНЕННАЯ СИТУАЦИЯ');assert.ok(resolveLifeEvent(g,1).error);
 const next=advance(g,360,{events:false});assert.ok(newspaperEntries(next,next.world.newspapers[0]).some(e=>e.category==='ЖИЗНЕННАЯ СИТУАЦИЯ'));
});
test('pending events survive saves; invalid event state is rejected and legacy saves migrate',()=>{
 const g=createGame();const pending={...g,events:{pending:{id:'festival',year:g.year},recent:['festival']}};
 const values:Record<string,string>={};Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>values[k]??null,setItem:(k:string,v:string)=>{values[k]=v}},configurable:true});
 assert.ok(save(1,pending));assert.equal(load(1)?.events.pending?.id,'festival');
 const legacy:any=JSON.parse(JSON.stringify(g));delete legacy.events;values['dynasty.save.2']=JSON.stringify({version:1,game:legacy});assert.equal(load(2)?.events.pending,null);
 values['dynasty.save.3']=JSON.stringify({version:1,game:{...g,events:{pending:{id:'unknown',year:g.year},recent:[]}}});assert.equal(load(3),null);
});
test('natural events can be resolved across multiple generations without breaking inheritance',()=>{
 let g=advance(createGame(),18*360,{events:false});g=marry(g).game;g=haveChild(g).game;let resolved=0;
 for(let generation=1;generation<=5;generation++){
  for(let i=0;i<100&&g.family.playerDeathYear===null;i++){
   g=advance(g,360);
   if(g.events.pending){const event=currentLifeEvent(g)!;const choice=event.choices.findIndex(c=>!choiceError(g,c));assert.ok(choice>=0);g=resolveLifeEvent(g,choice).game;resolved++;}
  }
  assert.notEqual(g.family.playerDeathYear,null);const heir=heirs(g)[0];assert.ok(heir,`generation ${generation}`);g=inherit(g,heir.id).game;
 }
 assert.ok(resolved>0);assert.equal(g.family.generation,6);assert.ok(g.family.members.some(p=>p.id==='p1'));
});
test('journeys never stop midway for a random event',()=>{
 let g=advance(createGame(),12*360,{events:false});g={...g,day:350,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};
 const moved=journey(g,'uruk');assert.equal(moved.game.world.currentCity,'uruk');assert.equal(moved.game.day,80);assert.equal(moved.game.events.pending,null);
});

test('grain buyer consumes actual cargo and pays the local price, while refusal preserves it',async()=>{
 const {buyGoods,tradeSellPrice}=await import('./trade');
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:300,stats:{...g.character.stats,energy:100}}};
 g=improveCity(g,'nekhen','market').game;g=buyGoods(g,'grain',5).game;
 const event=lifeEvents.find(e=>e.id==='grain_barter')!;assert.equal(event.eligible(g),true);
 const pending={...g,events:{pending:{id:event.id,year:g.year},recent:[event.id]}};const expected=tradeSellPrice(pending,'grain');
 assert.ok(journey(pending,'uruk').error);
 const refused=resolveLifeEvent(pending,1).game;assert.equal(refused.economy.cargo.grain,5);assert.equal(refused.character.wealth,g.character.wealth);
 const sold=resolveLifeEvent(pending,0).game;assert.equal(sold.economy.cargo.grain,4);assert.equal(sold.character.wealth,g.character.wealth+expected);assert.match(sold.entries[0].text,new RegExp(`Получено ${expected}`));
 assert.ok(resolveLifeEvent(sold,0).error);
 const empty={...pending,economy:{...pending.economy,cargo:{...pending.economy.cargo,grain:0}}};assert.equal(event.eligible(empty),false);assert.ok(resolveLifeEvent(empty,0).error);assert.equal(resolveLifeEvent(empty,1).error,undefined);
});
test('tutor event names and teaches the actual child, preserves its independent mentoring limit and survives save/load',async()=>{
 const {adoptChild,mentorChild}=await import('./family');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:200,education:10,stats:{...g.character.stats,energy:100}}};
 g=adoptChild(g).game;const child=heirs(g)[0];g=advance(g,5*360,{events:false});const event=lifeEvents.find(e=>e.id==='child_tutor')!;assert.ok(event.eligible(g));
 let pending:import('./types').Game={...g,events:{pending:{id:event.id,year:g.year},recent:[event.id]}};pending=decodeSave(encodeSave(pending))!;
 assert.ok(mentorChild(pending,child.id).error);const refused=resolveLifeEvent(pending,1).game;assert.equal(refused.family.members.find(p=>p.id===child.id)!.character.education,0);
 const solved=resolveLifeEvent(pending,0).game;const taught=solved.family.members.find(p=>p.id===child.id)!;
 assert.equal(taught.character.education,1);assert.equal(taught.character.stats.intelligence,child.character.stats.intelligence+2);assert.equal(solved.character.wealth,g.character.wealth-3);
 assert.ok(solved.entries[0].personIds?.includes(child.id));assert.match(solved.entries[0].text,new RegExp(child.character.firstName));
 assert.equal(mentorChild(solved,child.id).error,undefined);
 const broke={...pending,character:{...pending.character,wealth:2}};assert.ok(resolveLifeEvent(broke,0).error);assert.equal(resolveLifeEvent(broke,1).error,undefined);
});

test('new scenarios can be rolled in eligible contexts and respect ancient era',async()=>{
 const {buyGoods}=await import('./trade');const {adoptChild}=await import('./family');
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};
 g=adoptChild(g).game;g=advance(g,5*360,{events:false});g=buyGoods(g,'grain',1).game;
 const ids=new Set<string>();for(let seed=4;seed<1000;seed+=4){const rolled=rollLifeEvent({...g,seed,events:{pending:null,recent:[]}});if(rolled.events.pending)ids.add(rolled.events.pending.id);}
 assert.ok(ids.has('child_tutor'));assert.ok(ids.has('grain_barter'));
 for(const id of ['child_tutor','grain_barter'])assert.equal(lifeEvents.find(e=>e.id===id)!.eligible({...g,year:-1000}),false);
});

test('barter event swaps real cargo atomically and stays valid with a full cart',async()=>{
 const {buyGoods,cargoSize}=await import('./trade');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:1000}};g=buyGoods(g,'grain',30).game;
 const event=lifeEvents.find(e=>e.id==='barter_linen')!;assert.ok(event.eligible(g));
 g={...g,events:{pending:{id:event.id,year:g.year},recent:[event.id]}};g=decodeSave(encodeSave(g))!;
 const refused=resolveLifeEvent(g,1).game;assert.deepEqual(refused.economy.cargo,g.economy.cargo);
 const changed=resolveLifeEvent(g,0).game;assert.equal(changed.economy.cargo.grain,29);assert.equal(changed.economy.cargo.linen,1);assert.equal(cargoSize(changed),30);assert.equal(changed.character.wealth,g.character.wealth);
 assert.equal(g.economy.cargo.grain,30);assert.ok(resolveLifeEvent(changed,0).error);
 const missing={...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:0}}};assert.ok(resolveLifeEvent(missing,0).error);assert.equal(resolveLifeEvent(missing,1).error,undefined);
 assert.equal(event.eligible({...g,year:-1000}),false);
});

test('family support transfers real supplies to the named relative, with refusal and save protection',async()=>{
 const {eventRelative}=await import('./lifeEvents');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:50},family:{...g.family,members:g.family.members.map((p,i)=>i===0?{...p,character:{...p.character,wealth:0}}:p)}};
 const relative=eventRelative(g)!;assert.ok(relative);const event=lifeEvents.find(e=>e.id==='relative_support')!;assert.ok(event.eligible(g));
 const pending=decodeSave(encodeSave({...g,events:{pending:{id:event.id,year:g.year},recent:[event.id]}}))!;
 const refused=resolveLifeEvent(pending,1).game;assert.equal(refused.family.members.find(p=>p.id===relative.id)!.character.wealth,0);
 const result=resolveLifeEvent(pending,0).game;assert.equal(result.character.wealth,47);assert.equal(result.family.members.find(p=>p.id===relative.id)!.character.wealth,3);
 assert.deepEqual(result.entries[0].personIds,[g.family.playerId,relative.id]);assert.ok(result.entries[0].text.includes(relative.character.firstName));assert.ok(decodeSave(encodeSave(result)));
 const broke={...pending,character:{...pending.character,wealth:2}};assert.ok(resolveLifeEvent(broke,0).error);assert.equal(resolveLifeEvent(broke,1).error,undefined);
});

test('new scenarios are reachable in annual rolls and excluded in unsupported eras',async()=>{
 const {buyGoods}=await import('./trade');let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:100},family:{...g.family,members:g.family.members.map((p,i)=>i===0?{...p,character:{...p.character,wealth:0}}:p)}};g=buyGoods(g,'grain',1).game;
 const ids=new Set<string>();for(let seed=4;seed<1200;seed+=4){const rolled=rollLifeEvent({...g,seed,events:{pending:null,recent:[]}});if(rolled.events.pending)ids.add(rolled.events.pending.id);}
 for(const id of ['barter_linen','relative_support']){assert.ok(ids.has(id));assert.equal(lifeEvents.find(e=>e.id===id)!.eligible({...g,year:-1000}),false);}
});
test('support to a descendant remains part of that descendant’s wealth after inheritance',async()=>{
 const {adoptChild}=await import('./family');let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;
 g={...g,family:{...g.family,members:g.family.members.map(p=>({...p,character:{...p.character,wealth:p.id===id?0:20}}))},events:{pending:{id:'relative_support',year:g.year},recent:['relative_support']}};
 g=resolveLifeEvent(g,0).game;const household=g.character.wealth;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;assert.equal(g.character.wealth,household+3);assert.ok(g.entries.some(e=>e.personIds?.includes(id)&&e.text.includes('получает 3 припаса')));
});

test('family support records pairwise social memory, uses daily cooldown and survives inheritance',async()=>{
 const {relationship,interact}=await import('./social');const {eventRelative}=await import('./lifeEvents');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:100},family:{...g.family,members:g.family.members.map((p,i)=>i===0?{...p,character:{...p.character,wealth:0}}:p)}};
 const relative=eventRelative(g)!,score=relationship(g,relative.id).score;g={...g,events:{pending:{id:'relative_support',year:g.year},recent:['relative_support']}};
 const refusal=resolveLifeEvent(g,1).game;assert.equal(relationship(refusal,relative.id).score,score);
 const helped=resolveLifeEvent(g,0).game,tie=relationship(helped,relative.id);assert.equal(tie.score,Math.min(100,score+12));assert.equal(tie.memories[0].action,'gift');assert.ok(tie.memories[0].text.includes('семейная просьба'));assert.ok(interact(helped,relative.id,'talk').error);
 const restored=decodeSave(encodeSave(helped))!;assert.deepEqual(relationship(restored,relative.id),tie);
 const blocked={...g,social:helped.social};assert.ok(resolveLifeEvent(blocked,0).error);assert.equal(resolveLifeEvent(blocked,1).error,undefined);
 const conflicting={...g,social:{ties:g.social.ties.map(t=>t.a===tie.a&&t.b===tie.b?{...t,score:10}:t)}};assert.ok(resolveLifeEvent(conflicting,0).error);
});

test('support event memories remain attached to the original pair through succession',async()=>{
 const {adoptChild}=await import('./family');const {relationship}=await import('./social');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const child=heirs(g)[0].id,founder=g.family.playerId;
 g={...g,family:{...g.family,members:g.family.members.map(p=>({...p,character:{...p.character,wealth:p.id===child?0:20}}))},events:{pending:{id:'relative_support',year:g.year},recent:['relative_support']}};
 g=resolveLifeEvent(g,0).game;const pair=relationship(g,child);g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,child).game;g=decodeSave(encodeSave(g))!;
 assert.deepEqual(relationship(g,founder),pair);assert.equal(g.character.wealth,92);assert.ok(g.entries.some(e=>e.personIds?.includes(child)&&e.personIds.includes(founder)&&e.text.includes('3 припаса')));
});
test('social memory from support is capped and scores never exceed 100',async()=>{
 const {relationship}=await import('./social');let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:1000},family:{...g.family,members:g.family.members.map((p,i)=>i===0?{...p,character:{...p.character,wealth:0}}:p)}};
 for(let n=0;n<12;n++){g={...g,day:n+1,family:{...g.family,members:g.family.members.map(p=>p.id==='p2'?{...p,character:{...p.character,wealth:0}}:p)},events:{pending:{id:'relative_support',year:g.year},recent:['relative_support']}};const result=resolveLifeEvent(g,0);assert.equal(result.error,undefined);g=result.game;}
 assert.equal(relationship(g,'p2').memories.length,10);assert.equal(relationship(g,'p2').score,100);
});

test('harvest grain is real cargo, respects capacity and energy, and can be sold',async()=>{
 const {buyGoods,cargoCapacity,cargoSize,tradeSellPrice,sellGoods}=await import('./trade');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};g=chooseCareer(g,'farmer').game;
 assert.ok(lifeEvents.find(e=>e.id==='harvest')!.eligible(g));g={...g,events:{pending:{id:'harvest',year:g.year},recent:['harvest']}};g=decodeSave(encodeSave(g))!;
 const result=resolveLifeEvent(g,2);assert.equal(result.error,undefined);let got=result.game;assert.equal(got.economy.cargo.grain,1);assert.equal(g.economy.cargo.grain,0);assert.equal(got.character.stats.energy,92);assert.equal(got.character.wealth,g.character.wealth);
 assert.ok(resolveLifeEvent(got,2).error);const value=tradeSellPrice(got,'grain');const sold=sellGoods(got,'grain',1);assert.equal(sold.game.character.wealth,got.character.wealth+value);
 let full=buyGoods({...g,events:{pending:null,recent:[]}},'linen',cargoCapacity).game;full={...full,events:g.events};assert.equal(cargoSize(full),cargoCapacity);assert.equal(resolveLifeEvent(full,2).game,full);assert.ok(resolveLifeEvent(full,2).error);assert.equal(resolveLifeEvent(full,1).error,undefined);
 const tired={...g,character:{...g.character,stats:{...g.character.stats,energy:7}}};assert.ok(resolveLifeEvent(tired,2).error);
});

test('harvest grain can feed the player without spending supplies and leaves less cargo to sell',async()=>{
 const {sellGoods,cargoSize}=await import('./trade');let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:30,stats:{...g.character.stats,energy:50,health:60,happiness:60}}};g=chooseCareer(g,'farmer').game;
 g={...g,events:{pending:{id:'harvest',year:g.year},recent:['harvest']}};g=resolveLifeEvent(g,2).game;const before=g;
 g=perform(g,'eat_grain').game;assert.equal(g.economy.cargo.grain,0);assert.equal(cargoSize(g),0);assert.equal(g.character.wealth,before.character.wealth);assert.equal(g.character.stats.health,before.character.stats.health+2);assert.equal(g.character.stats.energy,before.character.stats.energy+5);assert.equal(g.character.stats.happiness,before.character.stats.happiness+2);
 assert.ok(sellGoods(g,'grain',1).error);assert.ok(perform(g,'eat_grain').error);assert.equal(before.economy.cargo.grain,1);
});

test('grain from harvest survives travel and inheritance as ordinary cargo',async()=>{
 const {adoptChild}=await import('./family');const {journeyQuote}=await import('./world');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};g=chooseCareer(g,'farmer').game;g=adoptChild(g).game;const id=heirs(g)[0].id;
 g={...g,events:{pending:{id:'harvest',year:g.year},recent:['harvest']}};g=resolveLifeEvent(g,2).game;assert.equal(journeyQuote(g,'uruk').cargo,1);
 const result=journey(g,'uruk');assert.equal(result.error,undefined);assert.equal(result.game.world.currentCity,'uruk');g=result.game;
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;g=decodeSave(encodeSave(g))!;assert.equal(g.economy.cargo.grain,1);assert.equal(perform(g,'eat_grain').game.economy.cargo.grain,0);
});

test('late ancient scenarios are region-specific, playable and do not enable the frozen economy',async()=>{
 const {supportedLifeEvents}=await import('./lifeEvents');const {buyGoods}=await import('./trade');
 let g=advance(createGame(),18*360,{events:false});g={...g,year:-800,character:{...g.character,bornYear:-820,wealth:20,stats:{...g.character.stats,energy:100}}};
 assert.equal(supportedLifeEvents(-1000),true);assert.equal(supportedLifeEvents(-1),true);assert.equal(supportedLifeEvents(1),false);
 const egypt=lifeEvents.find(e=>e.id==='late_egypt_water')!,mesopotamia=lifeEvents.find(e=>e.id==='late_mesopotamia_tablet')!,family=lifeEvents.find(e=>e.id==='late_family_story')!;
 assert.equal(egypt.eligible(g),true);assert.equal(mesopotamia.eligible(g),false);assert.equal(family.eligible(g),true);assert.ok(buyGoods(g,'grain',1).error);
 const uruk={...g,world:{...g.world,currentCity:'uruk' as const}};assert.equal(egypt.eligible(uruk),false);assert.equal(mesopotamia.eligible(uruk),true);
 const pending={...uruk,events:{pending:{id:mesopotamia.id,year:uruk.year},recent:[mesopotamia.id]}};assert.equal(advance(pending,1),pending);const result=resolveLifeEvent(pending,0);assert.equal(result.error,undefined);assert.equal(result.game.character.education,uruk.character.education+1);assert.equal(result.game.character.stats.energy,94);assert.equal(result.game.events.pending,null);
});
test('late ancient events are selected naturally, saved pending and absent after year zero boundary',async()=>{
 const {decodeSave,encodeSave}=await import('./storage');let g=advance(createGame(),18*360,{events:false});g={...g,year:-700,character:{...g.character,bornYear:-720}};
 const ids=new Set<string>();for(let seed=4;seed<300;seed+=4){const next=rollLifeEvent({...g,seed,events:{pending:null,recent:[]}});if(next.events.pending)ids.add(next.events.pending.id);}
 assert.ok(ids.has('late_egypt_water'));assert.ok(ids.has('late_family_story'));const pending=rollLifeEvent({...g,seed:4,events:{pending:null,recent:[]}});assert.ok(decodeSave(encodeSave(pending))?.events.pending);
 assert.equal(rollLifeEvent({...g,year:1,seed:4,events:{pending:null,recent:[]}}).events.pending,null);
});

test('crossing into the first millennium keeps existing holdings frozen and offers the new scenario set',async()=>{
 const {buyAsset}=await import('./economy');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:300,stats:{...g.character.stats,energy:100}}};g=buyAsset(g,'field').game;
 g={...g,year:-1001,day:360,character:{...g.character,bornYear:-1020}};const population=JSON.stringify(g.world.cities),asset=g.economy.assets[0];
 g=advance(g,1,{events:false});assert.equal(g.year,-1000);assert.equal(JSON.stringify(g.world.cities),population);assert.equal(g.economy.assets[0].id,asset.id);assert.ok(buyAsset(g,'field').error);assert.ok(g.entries.some(e=>e.text.includes('отдельные жизненные ситуации')));
 g=rollLifeEvent({...g,seed:4,events:{pending:null,recent:[]}});assert.ok(g.events.pending?.id.startsWith('late_'));g=decodeSave(encodeSave(g))!;assert.ok(g.events.pending);const choice=currentLifeEvent(g)!.choices.findIndex(c=>!choiceError(g,c));g=resolveLifeEvent(g,choice).game;assert.equal(g.events.pending,null);assert.equal(g.economy.assets[0].id,asset.id);
});

test('late-period family situations affect real people and persist through succession',async()=>{
 const {adoptChild}=await import('./family');const {relationship}=await import('./social');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;
 g={...g,year:-800,character:{...g.character,bornYear:-825},family:{...g.family,members:g.family.members.map(p=>({...p,character:{...p.character,bornYear:p.id===id?-808:-830,wealth:p.id===id?0:20}}))}};
 const tutor=lifeEvents.find(e=>e.id==='late_child_tutor')!;assert.ok(tutor.eligible(g));let pending:import('./types').Game={...g,events:{pending:{id:tutor.id,year:g.year},recent:[tutor.id]}};pending=decodeSave(encodeSave(pending))!;
 g=resolveLifeEvent(pending,0).game;assert.equal(g.family.members.find(p=>p.id===id)!.character.education,1);assert.equal(g.character.wealth,89);
 const score=relationship(g,id).score;g={...g,events:{pending:{id:'late_relative_support',year:g.year},recent:['late_relative_support']}};const result=resolveLifeEvent(g,0);assert.equal(result.error,undefined);g=result.game;
 assert.equal(g.family.members.find(p=>p.id===id)!.character.wealth,3);assert.equal(relationship(g,id).score,Math.min(100,score+12));g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;g=decodeSave(encodeSave(g))!;
 assert.equal(g.character.education,1);assert.equal(g.character.wealth,89);assert.ok(g.entries.some(e=>e.category==='ЖИЗНЕННАЯ СИТУАЦИЯ'&&e.personIds?.includes(id)));
});
