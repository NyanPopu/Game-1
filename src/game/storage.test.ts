import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createGame,advance,perform} from './engine';
import {newspaperEntries} from './world';
import {decodeSave,encodeSave,inspectSlot,load,remove,save} from './storage';
import {haveChild,heirs,inherit,marry} from './family';

test('versioned save round trips Unicode and rejects altered or unsupported payloads',()=>{
 let g=createGame({firstName:'Неферу',lastName:'Хетеп'});g=perform(g,'study').game;g=advance(g,360,{events:false});
 const encoded=encodeSave(g);assert.deepEqual(decodeSave(encoded),g);
 const damaged=JSON.parse(encoded);damaged.payload=damaged.payload.replace('Неферу','Неферx');assert.equal(decodeSave(JSON.stringify(damaged)),null);
 assert.equal(decodeSave('{broken'),null);assert.equal(decodeSave(JSON.stringify({version:99,game:g})),null);
 assert.deepEqual(decodeSave(JSON.stringify({version:1,game:g})),g);
});
test('legacy duplicate archives migrate without losing entries, including identical entries',()=>{
 let g=createGame();g=perform(g,'study').game;g=perform(g,'study').game;g=advance(g,360,{events:false});
 const expected=newspaperEntries(g,g.world.newspapers[0]);assert.equal(expected.filter(e=>e.category==='ВАША ЖИЗНЬ').length,2);
 const old:any=JSON.parse(JSON.stringify(g));old.world.newspapers=old.world.newspapers.map((paper:any)=>{const current=g.world.newspapers.find(p=>p.year===paper.year)!;return {year:paper.year,cityId:paper.cityId,population:paper.population,entries:newspaperEntries(g,current)}});
 const migrated=decodeSave(JSON.stringify({version:1,game:old}))!;assert.ok(migrated);assert.deepEqual(newspaperEntries(migrated,migrated.world.newspapers[0]),expected);
 const later=perform(migrated,'walk').game;assert.deepEqual(newspaperEntries(later,later.world.newspapers[0]),expected);
 old.world.newspapers[0].entries[0].text='Нет в летописи';assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);
});
test('compact archives preserve many generations with substantially less duplicated data',()=>{
 let g=advance(createGame(),18*360,{events:false});g=marry(g).game;g=haveChild(g).game;
 for(let i=0;i<30;i++){g=advance(g,100*360,{events:false});const heir=heirs(g)[0];assert.ok(heir);g=inherit(g,heir.id).game;}
 const compact=JSON.stringify(g.world.newspapers).length;
 const old=JSON.stringify(g.world.newspapers.map(p=>({year:p.year,cityId:p.cityId,population:p.population,entries:newspaperEntries(g,p)}))).length;
 assert.ok(compact<old*.7,`${compact} vs ${old}`);assert.ok(g.world.newspapers.length>500);
 const restored=decodeSave(encodeSave(g))!;assert.equal(restored.family.generation,31);assert.deepEqual(newspaperEntries(restored,restored.world.newspapers[0]),newspaperEntries(g,g.world.newspapers[0]));
});
test('unreadable slots and storage failures do not overwrite existing data',()=>{
 const values:Record<string,string>={'dynasty.save.1':'broken'};let fail=false;
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>values[k]??null,setItem:(k:string,v:string)=>{if(fail)throw Error('quota');values[k]=v},removeItem:(k:string)=>{if(fail)throw Error('denied');delete values[k]}},configurable:true});
 assert.equal(inspectSlot(0).status,'empty');assert.equal(inspectSlot(1).status,'invalid');fail=true;
 assert.equal(save(1,createGame()),false);assert.equal(values['dynasty.save.1'],'broken');assert.equal(remove(1),false);
 fail=false;assert.ok(save(2,createGame()));assert.equal(inspectSlot(2).status,'valid');assert.ok(load(2));assert.ok(remove(2));assert.equal(inspectSlot(2).status,'empty');
});

test('asset IDs and next counter are validated without silently repairing ambiguous saves',async()=>{
 const {buyAsset,sellAsset,upgradeAsset}=await import('./economy');
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:500}};g=buyAsset(g,'field').game;g=buyAsset(g,'herd').game;
 assert.deepEqual(decodeSave(encodeSave(g))?.economy.assets,g.economy.assets);
 const clone=()=>JSON.parse(JSON.stringify(g));
 const invalid:any[]=[];
 {const s=clone();s.economy.assets[1].id=s.economy.assets[0].id;invalid.push(s);}
 for(const id of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1]){const s=clone();s.economy.assets[0].id=id;invalid.push(s);}
 for(const next of [0,-1,1,2,Number.MAX_SAFE_INTEGER+1]){const s=clone();s.economy.nextAssetId=next;invalid.push(s);}
 for(const s of invalid){assert.equal(decodeSave(JSON.stringify({version:1,game:s})),null);assert.equal(decodeSave(encodeSave(s)),null);}
 const legacy=clone();delete legacy.economy.cargo;for(const asset of legacy.economy.assets){delete asset.level;delete asset.cityId;}
 const migrated=decodeSave(JSON.stringify({version:1,game:legacy}))!;assert.deepEqual(migrated.economy.assets.map(a=>a.id),[1,2]);assert.equal(migrated.economy.nextAssetId,3);
 const corrupt=invalid[0];const sell=sellAsset(corrupt,1),upgrade=upgradeAsset(corrupt,1);assert.ok(sell.error);assert.equal(sell.game,corrupt);assert.ok(upgrade.error);assert.equal(upgrade.game,corrupt);
 const exhausted={...g,economy:{...g.economy,nextAssetId:Number.MAX_SAFE_INTEGER}};assert.ok(buyAsset(exhausted,'field').error);
});

test('a rejected ambiguous slot remains available for raw export and is not changed by inspection',async()=>{
 const {buyAsset}=await import('./economy');let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:500}};g=buyAsset(g,'field').game;
 const broken:any=JSON.parse(JSON.stringify(g));broken.economy.assets.push({...broken.economy.assets[0]});const raw=encodeSave(broken);
 const values:Record<string,string>={'dynasty.save.1':raw};Object.defineProperty(globalThis,'localStorage',{value:{getItem:(key:string)=>values[key]??null,setItem:(key:string,value:string)=>{values[key]=value}},configurable:true});
 const inspected=inspectSlot(1);assert.equal(inspected.status,'invalid');assert.equal(inspected.raw,raw);assert.equal(load(1),null);assert.equal(values['dynasty.save.1'],raw);
});
