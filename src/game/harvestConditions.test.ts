import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {buyAsset} from './economy';
import {fieldHarvestYield,harvestField} from './fieldHarvest';
import {harvestConditions} from './harvestConditions';
import {tradeBuyPriceAt,annualTradeShift,cargoPlan} from './trade';
import {decodeSave,encodeSave} from './storage';
test('crop conditions affect output, prices, capacity and survive save/load',()=>{
 let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};g=buyAsset(g,'field').game;const field=g.economy.assets[0];
 for(const [year,shift] of [[-2982,0],[-2981,-1],[-2976,1]] as const){const state={...g,year};const conditions=harvestConditions(year,'nekhen');assert.equal(conditions.yieldShift,shift);assert.equal(fieldHarvestYield(field,state),2+shift);const result=harvestField(state,field.id);assert.equal(result.game.economy.cargo.grain,2+shift);assert.equal(tradeBuyPriceAt(state,'nekhen','grain'),6+annualTradeShift(year,'nekhen','grain')-shift);assert.equal(harvestConditions(year,'nekhen').yieldShift,harvestConditions(year,decodeSave(encodeSave(state))!.world.currentCity).yieldShift);}
 const full={...g,year:-2976,economy:{...g.economy,cargo:{...g.economy.cargo,linen:28}}};assert.ok(harvestField(full,field.id).error);
 assert.equal(harvestConditions(-1000,'nekhen').yieldShift,0);assert.equal(cargoPlan({...g,day:360},'uruk').arrivalYear,g.year+1);
});
