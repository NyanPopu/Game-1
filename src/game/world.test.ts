import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance as advanceWithoutEvents,createGame,perform} from './engine';
import {cityForOrigin,newspaperEntries} from './world';
import {load,save} from './storage';

test('yearly world simulation and archive stay in sync with the calendar',()=>{
 let g=createGame();g=perform(g,'study').game;g=advance(g,360);
 assert.equal(g.year,-2999);assert.equal(g.world.newspapers.length,1);assert.equal(g.world.newspapers[0].year,-3000);
 assert.equal(g.world.newspapers[0].cityId,cityForOrigin(g.character.origin));
 assert.ok(newspaperEntries(g,g.world.newspapers[0]).some(e=>e.category==='ВАША ЖИЗНЬ'));
 assert.ok(g.world.cities.some((c,i)=>c.population!==createGame().world.cities[i].population));
 g=advance(g,360);assert.deepEqual(g.world.newspapers.map(p=>p.year),[-3000,-2999]);
});
test('historical events occur once and local effects depend on geography',()=>{
 function prepare(origin:string){const g=createGame({origin});return {...g,year:-2201,day:360,character:{...g.character,bornYear:-2220,wealth:20}};}
 const egypt=advance(prepare('Нехен, Древний Египет'),1);
 assert.equal(egypt.year,-2200);assert.equal(egypt.character.wealth,17);
 assert.equal(egypt.entries.filter(e=>e.category==='ИСТОРИЧЕСКОЕ СОБЫТИЕ').length,1);
 const uruk=advance(prepare('Урук, Шумер'),1);assert.equal(uruk.character.wealth,20);
 const next=advance(egypt,360);assert.equal(next.entries.filter(e=>e.category==='ИСТОРИЧЕСКОЕ СОБЫТИЕ').length,1);
 assert.ok(newspaperEntries(next,next.world.newspapers.at(-1)!).some(e=>e.category==='ИСТОРИЧЕСКОЕ СОБЫТИЕ'));
});
test('unsupported eras freeze cities and legacy saves initialise without fake past archives',()=>{
 let g=createGame();g={...g,year:-1001,day:360,character:{...g.character,bornYear:-1020}};
 const cities=JSON.stringify(g.world.cities);g=advance(g,1);assert.equal(JSON.stringify(g.world.cities),cities);
 const legacy:any=createGame();delete legacy.world;legacy.year=-2500;
 const values:Record<string,string>={'dynasty.save.1':JSON.stringify({version:1,game:legacy})};
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>values[k]??null,setItem:(k:string,v:string)=>{values[k]=v}},configurable:true});
 const migrated=load(1)!;assert.equal(migrated.world.initializedYear,-2500);assert.equal(migrated.world.newspapers.length,0);
 assert.ok(save(2,g));assert.deepEqual(load(2)?.world,g.world);
});

function advance(g:import('./types').Game,days:number) {return advanceWithoutEvents(g,days,{events:false});}

test('new dated world milestones occur once and enter the year archive in each region',async()=>{
 const {historicalEvents}=await import('./world');const {decodeSave,encodeSave}=await import('./storage');
 for(const [year,title] of [[-2055,'Объединение Египта'],[-2004,'Падение Ура'],[-1595,'Разграбление Вавилона']] as const){
  assert.equal(historicalEvents.filter(e=>e.year===year&&e.title===title).length,1);
  for(const origin of ['Нехен, Древний Египет','Урук, Шумер']){
   let g=createGame({origin});g={...g,year:year-1,day:360,character:{...g.character,bornYear:year-20,wealth:20}};
   const starting=g.character.wealth;g=advance(g,1);assert.equal(g.character.wealth,starting);
   const matches=g.entries.filter(e=>e.category==='ИСТОРИЧЕСКОЕ СОБЫТИЕ'&&e.text.includes(title));assert.equal(matches.length,1);
   g=decodeSave(encodeSave(g))!;g=advance(g,360);assert.equal(g.entries.filter(e=>e.category==='ИСТОРИЧЕСКОЕ СОБЫТИЕ'&&e.text.includes(title)).length,1);
   assert.ok(newspaperEntries(g,g.world.newspapers.at(-1)!).some(e=>e.text.includes(title)));
  }
 }
});

test('reference timeline lists only already dated milestones in reverse chronological order',async()=>{
 const {historicalTimeline,historicalEvents}=await import('./world');
 assert.deepEqual(historicalTimeline(-3000),[]);const shown=historicalTimeline(-2004);
 assert.ok(shown.some(e=>e.title==='Падение Ура'));assert.ok(!shown.some(e=>e.title==='Разграбление Вавилона'));
 assert.ok(shown.every((e,i)=>i===0||shown[i-1].year>=e.year));assert.equal(historicalTimeline(1).length,historicalEvents.length);
 assert.ok(historicalTimeline(-2005).every(e=>e.year<=-2005));
});

test('first millennium historical milestones enter records while local world model stays frozen',async()=>{
 const {historicalEvents}=await import('./world');const {decodeSave,encodeSave}=await import('./storage');
 for(const year of [-671,-612,-539,-525,-332]){
  const event=historicalEvents.find(e=>e.year===year)!;assert.ok(event);
  for(const origin of ['Нехен, Древний Египет','Урук, Шумер']){
   let g=createGame({origin});g={...g,year:year-1,day:360,character:{...g.character,bornYear:year-20,wealth:30}};const cities=JSON.stringify(g.world.cities);
   g=advance(g,1);assert.equal(JSON.stringify(g.world.cities),cities);assert.equal(g.character.wealth,30);assert.equal(g.entries.filter(e=>e.text.includes(event.title)).length,1);
   g=decodeSave(encodeSave(g))!;g=advance(g,360);assert.ok(newspaperEntries(g,g.world.newspapers.at(-1)!).some(e=>e.text.includes(event.title)));assert.equal(g.entries.filter(e=>e.text.includes(event.title)).length,1);
  }
 }
});
