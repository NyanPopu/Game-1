import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame,journey} from './engine';
import {adoptChild,heirs,inherit} from './family';
import {buyGoods,tradeSellPriceAt} from './trade';
import {initialStock,stockAt} from './marketStock';
import {caravanQuote,dispatchCaravan,recoverCaravan,retryCaravanSale} from './caravan';
import {decodeSave,encodeSave} from './storage';
function setup():Game{let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};return buyGoods(g,'grain',10).game;}
function market(g:Game,amount:number):Game{return {...g,world:{...g.world,cities:g.world.cities.map(c=>c.id==='memphis'?{...c,marketStock:{...initialStock(),grain:amount}}:c)}};}
test('caravan reserves goods and costs, sells on arrival, then returns real proceeds',()=>{
 const g=setup(),before=JSON.stringify(g),quote=caravanQuote(g,'memphis',10),sent=dispatchCaravan(g,'memphis','grain',10);assert.equal(sent.error,undefined);assert.equal(JSON.stringify(g),before);
 let n=sent.game;assert.equal(n.economy.cargo.grain,0);assert.equal(n.character.wealth,g.character.wealth-quote.cost);assert.equal(n.character.stats.energy,g.character.stats.energy-8);
 n=advance(n,quote.days-1,{events:false});assert.equal(n.economy.caravan?.phase,'outbound');assert.equal(n.economy.caravan?.daysRemaining,1);const price=tradeSellPriceAt(n,'memphis','grain'),stock=stockAt(n,'memphis','grain'),wealth=n.character.wealth;
 n=advance(n,1,{events:false});assert.equal(n.economy.caravan?.phase,'returning');assert.equal(n.economy.caravan?.proceeds,price*10);assert.equal(n.character.wealth,wealth);assert.equal(stockAt(n,'memphis','grain'),stock+10);const home=n.economy.caravan!.daysRemaining;
 n=decodeSave(encodeSave(n))!;n=advance(n,home,{events:false});assert.equal(n.economy.caravan,null);assert.equal(n.character.wealth,wealth+price*10);assert.ok(n.entries.some(e=>e.category==='КАРАВАН'&&e.text.includes('вернулся')));assert.ok(decodeSave(encodeSave(n)));
});
test('full destination causes stranded cargo, allows retry or local recovery without duplication',()=>{
 let g=market(setup(),99),sent=dispatchCaravan(g,'memphis','grain',10).game;sent=advance(sent,sent.economy.caravan!.daysRemaining,{events:false});assert.equal(sent.economy.caravan?.phase,'stranded');assert.equal(sent.economy.caravan?.daysRemaining,0);assert.ok(retryCaravanSale(sent).error);assert.equal(retryCaravanSale(sent).game,sent);assert.ok(recoverCaravan(sent).error);assert.ok(decodeSave(encodeSave(sent)));
 const released=market(sent,80);const retried=retryCaravanSale(released);assert.equal(retried.error,undefined);assert.equal(stockAt(retried.game,'memphis','grain'),90);assert.equal(retried.game.economy.caravan?.phase,'returning');assert.ok(retryCaravanSale(retried.game).error);
 let moved=journey(sent,'memphis').game;assert.equal(moved.world.currentCity,'memphis');const recovered=recoverCaravan(moved);assert.equal(recovered.error,undefined);assert.equal(recovered.game.economy.cargo.grain,10);assert.equal(recovered.game.economy.caravan,null);assert.ok(recoverCaravan(recovered.game).error);
});
test('actions and calendar enforce restrictions and first-era boundary',()=>{
 const g=setup();for(const state of [{...g,year:-1000},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,character:{...g.character,bornYear:g.year-17}},{...g,character:{...g.character,wealth:0}},{...g,character:{...g.character,stats:{...g.character.stats,energy:7}}},{...g,year:-1001,day:359}]){const result=dispatchCaravan(state,'memphis','grain',5);assert.ok(result.error);assert.equal(result.game,state);}
 for(const [destination,good,quantity] of [['nekhen','grain',1],['toString','grain',1],['memphis','missing',1],['memphis','grain',11],['memphis','grain',1.5],['memphis','grain',0]] as any[]){const result=dispatchCaravan(g,destination,good,quantity);assert.ok(result.error);assert.equal(result.game,g);}
 let active=dispatchCaravan(g,'memphis','grain',5).game;assert.ok(dispatchCaravan(active,'uruk','grain',1).error);const blocked={...active,events:{...active.events,pending:{id:'festival',year:active.year}}};assert.equal(advance(blocked,10),blocked);assert.equal(advance({...active,year:-1000},10,{events:false}).economy.caravan?.daysRemaining,active.economy.caravan?.daysRemaining);
});
test('death pauses an in-flight caravan; heir receives it and keeps original sender in history',()=>{
 let g=setup();g=adoptChild(g).game;const heir=heirs(g)[0].id;g=dispatchCaravan(g,'memphis','grain',10).game;const days=g.economy.caravan!.daysRemaining;g={...g,family:{...g.family,playerDeathYear:g.year}};assert.equal(advance(g,10),g);g=inherit(g,heir).game;assert.equal(g.economy.caravan?.daysRemaining,days);assert.equal(g.economy.caravan?.sentBy,'p1');g=decodeSave(encodeSave(g))!;g=advance(g,days,{events:false});assert.equal(g.economy.caravan?.phase,'returning');g=advance(g,g.economy.caravan!.daysRemaining,{events:false});assert.equal(g.economy.caravan,null);assert.ok(g.entries.some(e=>e.category==='КАРАВАН'&&e.personIds?.includes('p1')&&e.personIds.includes(heir)));assert.ok(decodeSave(encodeSave(g)));
});
test('saves reject forged caravan states and old saves remain compatible',()=>{
 const plain=setup();assert.equal(decodeSave(encodeSave(plain))?.economy.caravan,undefined);const g=dispatchCaravan(plain,'memphis','grain',5).game;
 for(const change of [(c:any)=>c.sentBy='missing',(c:any)=>c.startedYear=g.year+1,(c:any)=>c.quantity=31,(c:any)=>c.phase='x',(c:any)=>c.daysRemaining=0,(c:any)=>c.proceeds=1,(c:any)=>c.destination=c.origin,(c:any)=>c.good='toString']){const raw:any=JSON.parse(JSON.stringify(g));change(raw.economy.caravan);assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);}
});

test('arrival uses new-year market prices, including autonomous stock changes, not dispatch estimate',async()=>{
 const {toggleNpcMarket}=await import('./npcMarket');let g=toggleNpcMarket(setup(),true).game;g={...g,day:350};const quote=caravanQuote(g,'memphis',10),estimate=tradeSellPriceAt(g,'memphis','grain');let n=dispatchCaravan(g,'memphis','grain',10).game;n=advance(n,quote.days-1,{events:false});assert.equal(n.year,g.year+1);const price=tradeSellPriceAt(n,'memphis','grain');assert.notEqual(n.year,g.year);n=advance(n,1,{events:false});assert.equal(n.economy.caravan?.proceeds,price*10);assert.ok(Number.isInteger(estimate));
});
test('wartime routes cost more and a blocked return cannot be retried past the era boundary',async()=>{
 const {activatePolitics}=await import('./politics');let g=activatePolitics(setup()).game;const normal=caravanQuote(g,'uruk',10);g={...g,world:{...g.world,politics:{...g.world.politics!,warYears:3}}};const war=caravanQuote(g,'uruk',10);assert.equal(war.days,normal.days+15);assert.equal(war.cost,normal.cost+4);assert.equal(war.returnDays,normal.returnDays+15);
 let stranded=market(setup(),99);stranded=dispatchCaravan(stranded,'memphis','grain',10).game;stranded=advance(stranded,stranded.economy.caravan!.daysRemaining,{events:false});stranded=market(stranded,40);const late={...stranded,year:-1001,day:359};assert.ok(retryCaravanSale(late).error);assert.equal(retryCaravanSale(late).game,late);
});
test('stranded recovery requires enough cargo space and a character of at least twelve',()=>{
 let g=market(setup(),99);g=dispatchCaravan(g,'memphis','grain',10).game;g=advance(g,g.economy.caravan!.daysRemaining,{events:false});g=journey(g,'memphis').game;
 const full={...g,economy:{...g.economy,cargo:{...g.economy.cargo,linen:25}}};assert.ok(recoverCaravan(full).error);assert.equal(recoverCaravan(full).game,full);const child={...g,character:{...g.character,bornYear:g.year-11}};assert.ok(recoverCaravan(child).error);assert.ok(retryCaravanSale(child).error);
});

test('stranded cargo can be recovered in parts without duplication and survives saving',()=>{
 let g=market(setup(),99);g=dispatchCaravan(g,'memphis','grain',10).game;g=advance(g,g.economy.caravan!.daysRemaining,{events:false});g=journey(g,'memphis').game;
 g={...g,economy:{...g.economy,cargo:{...g.economy.cargo,linen:25}}};
 for(const amount of [0,-1,1.5,11,NaN,6]){const result=recoverCaravan(g,amount);assert.ok(result.error);assert.equal(result.game,g);}
 const result=recoverCaravan(g,5);assert.equal(result.error,undefined);assert.equal(result.game.economy.cargo.grain,5);assert.equal(result.game.economy.caravan?.quantity,5);
 let saved=decodeSave(encodeSave(result.game))!;assert.ok(saved);assert.equal(saved.economy.caravan?.quantity,5);assert.ok(recoverCaravan(saved,1).error);
 saved={...saved,economy:{...saved.economy,cargo:{...saved.economy.cargo,linen:20}}};const done=recoverCaravan(saved,5);assert.equal(done.game.economy.caravan,null);assert.equal(done.game.economy.cargo.grain,10);assert.ok(decodeSave(encodeSave(done.game)));
});
test('remaining stranded cargo can be sold after partial local recovery',()=>{
 let g=market(setup(),99);g=dispatchCaravan(g,'memphis','grain',10).game;g=advance(g,g.economy.caravan!.daysRemaining,{events:false});g=journey(g,'memphis').game;g=recoverCaravan(g,4).game;g=market(g,94);const price=tradeSellPriceAt(g,'memphis','grain');g=retryCaravanSale(g).game;assert.equal(g.economy.caravan?.quantity,6);assert.equal(g.economy.caravan?.proceeds,6*price);assert.equal(stockAt(g,'memphis','grain'),100);assert.equal(g.economy.cargo.grain,4);assert.ok(decodeSave(encodeSave(g)));
});
