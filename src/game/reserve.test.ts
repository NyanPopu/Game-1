import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createGame} from './engine';
import {decodeSave,encodeSave} from './storage';

test('reserve starts empty, migrates legacy saves and rejects invalid values',()=>{
 const g=createGame();assert.equal(g.economy.reserve,0);assert.equal(decodeSave(encodeSave(g))?.economy.reserve,0);
 const old:any=JSON.parse(JSON.stringify(g));delete old.economy.reserve;assert.equal(decodeSave(JSON.stringify({version:1,game:old}))?.economy.reserve,0);
 for(const bad of [-1,1.5,1000001,null,'5']){old.economy.reserve=bad;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);}
});

test('deposit moves supplies into reserve once without creating wealth',async()=>{
 const {depositReserve}=await import('./reserve');let g=createGame();g={...g,year:-2980,character:{...g.character,wealth:50}};const before=g;
 const result=depositReserve(g,12);assert.equal(result.error,undefined);g=result.game;assert.equal(g.character.wealth,38);assert.equal(g.economy.reserve,12);assert.equal(before.character.wealth,50);assert.deepEqual(g.entries[0].personIds,[g.family.playerId]);
 for(const amount of [0,1.5,-1,10001,Infinity]){const r=depositReserve(g,amount);assert.ok(r.error);assert.equal(r.game,g);}
});

test('withdrawal restores spending supplies and never exceeds the balance',async()=>{
 const {depositReserve,withdrawReserve}=await import('./reserve');let g=createGame();g={...g,year:-2980,character:{...g.character,wealth:50}};g=depositReserve(g,20).game;
 const result=withdrawReserve(g,7);assert.equal(result.error,undefined);assert.equal(result.game.character.wealth,37);assert.equal(result.game.economy.reserve,13);assert.equal(result.game.character.wealth+result.game.economy.reserve,50);
 assert.ok(withdrawReserve(g,21).error);assert.equal(withdrawReserve(g,21).game,g);assert.ok(withdrawReserve({...g,character:{...g.character,wealth:Number.MAX_SAFE_INTEGER}},1).error);
});

test('reserve stays with estate on succession, independent of heir cash',async()=>{
 const {advance}=await import('./engine');const {adoptChild,heirs,inherit}=await import('./family');const {depositReserve,withdrawReserve}=await import('./reserve');
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;g=depositReserve(g,40).game;
 const wealth=g.character.wealth,heirWealth=g.family.members.find(p=>p.id===id)!.character.wealth;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;g=decodeSave(encodeSave(g))!;
 assert.equal(g.economy.reserve,40);assert.equal(g.character.wealth,wealth+heirWealth);assert.ok(withdrawReserve(g,20).error);g=advance(g,10*360,{events:false});assert.equal(withdrawReserve(g,20).error,undefined);assert.equal(withdrawReserve(g,20).game.economy.reserve,20);
});

test('reserve operations validate life, age, pending choice, era, resources and capacity',async()=>{
 const {depositReserve,withdrawReserve,reserveError}=await import('./reserve');let g=createGame();g={...g,year:-2980,character:{...g.character,wealth:200},economy:{...g.economy,reserve:30}};
 const cases=[{...g,family:{...g.family,playerDeathYear:g.year}},{...g,character:{...g.character,stats:{...g.character.stats,health:0}}},{...g,year:-1000},{...g,character:{...g.character,bornYear:g.year-5}},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}}];
 for(const state of cases)for(const op of ['deposit','withdraw'] as const){const result=op==='deposit'?depositReserve(state,10):withdrawReserve(state,10);assert.ok(result.error);assert.equal(result.game,state);assert.equal(result.error,reserveError(state,op,10));}
 assert.ok(depositReserve({...g,character:{...g.character,wealth:0}},1).error);
 assert.ok(depositReserve({...g,economy:{...g.economy,reserve:1000000}},1).error);
 assert.ok(withdrawReserve({...g,economy:{...g.economy,reserve:0}},1).error);
 assert.ok(reserveError(g,'toString' as any,1));
});

test('historical loss affects accessible supplies, not the abstract reserve',async()=>{
 const {advance}=await import('./engine');const {depositReserve,withdrawReserve}=await import('./reserve');
 let g=createGame();g={...g,year:-2201,day:360,character:{...g.character,bornYear:-2221,wealth:20}};g=depositReserve(g,18).game;g=advance(g,1,{events:false});
 assert.equal(g.character.wealth,0);assert.equal(g.economy.reserve,18);assert.ok(g.entries.some(e=>e.category==='ИСТОРИЧЕСКОЕ СОБЫТИЕ'&&e.text.includes('теряет 2')));
 g=withdrawReserve(g,5).game;assert.equal(g.character.wealth,5);assert.equal(g.economy.reserve,13);
});
test('reserve is not automatically spent on actions or travel',async()=>{
 const {perform,journey}=await import('./engine');let g=createGame();g={...g,year:-2980,character:{...g.character,wealth:0},economy:{...g.economy,reserve:50}};
 assert.ok(perform(g,'eat').error);assert.ok(journey(g,'uruk').error);assert.equal(g.economy.reserve,50);
});

test('maximum presets honor balance, capacity, transaction limit and safe numeric range',async()=>{
 const {maxReserveAmount,depositReserve,withdrawReserve}=await import('./reserve');let g=createGame();g={...g,year:-2980,character:{...g.character,wealth:20000},economy:{...g.economy,reserve:999995}};
 assert.equal(maxReserveAmount(g,'deposit'),5);assert.equal(maxReserveAmount(g,'withdraw'),10000);assert.equal(depositReserve(g,5).game.economy.reserve,1000000);assert.equal(withdrawReserve(g,10000).game.economy.reserve,989995);
 assert.equal(maxReserveAmount({...g,character:{...g.character,wealth:Number.MAX_SAFE_INTEGER}},'withdraw'),0);
});

test('reserve transactions remain in person-filtered chronicle and annual archive',async()=>{
 const {advance}=await import('./engine');const {newspaperEntries}=await import('./world');const {filterChronicle}=await import('./chronicle');const {depositReserve,withdrawReserve}=await import('./reserve');
 let g=createGame();g={...g,year:-2980,day:360,character:{...g.character,wealth:50}};g=depositReserve(g,15).game;g=withdrawReserve(g,4).game;g=advance(g,1,{events:false});g=decodeSave(encodeSave(g))!;
 const entries=filterChronicle(g.entries,{query:'',category:'ЗАПАС РОДА',personId:g.family.playerId,includeDaily:false});assert.equal(entries.length,2);
 const issue=g.world.newspapers.at(-1)!;assert.equal(newspaperEntries(g,issue).filter(e=>e.category==='ЗАПАС РОДА').length,2);
});

test('reserve supports a real multi-step journey and purchase with no automatic spending',async()=>{
 const {advance,journey}=await import('./engine');const {buyAsset}=await import('./economy');const {depositReserve,withdrawReserve}=await import('./reserve');
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};
 g=depositReserve(g,190).game;assert.ok(journey(g,'uruk').error);g=withdrawReserve(g,60).game;g=journey(g,'uruk').game;
 assert.equal(g.world.currentCity,'uruk');assert.equal(g.economy.reserve,130);const buy=buyAsset(g,'field');assert.equal(buy.error,undefined);g=decodeSave(encodeSave(buy.game))!;
 assert.equal(g.economy.assets[0].cityId,'uruk');assert.equal(g.economy.reserve,130);
});
test('reserve survives leaving supported era but cannot be accessed there',async()=>{
 const {advance}=await import('./engine');const {depositReserve,withdrawReserve}=await import('./reserve');
 let g=createGame();g={...g,year:-1001,day:360,character:{...g.character,bornYear:-1020,wealth:50}};g=depositReserve(g,20).game;g=advance(g,1,{events:false});
 assert.equal(g.year,-1000);assert.equal(g.economy.reserve,20);assert.ok(withdrawReserve(g,1).error);assert.equal(decodeSave(encodeSave(g))?.economy.reserve,20);
});
