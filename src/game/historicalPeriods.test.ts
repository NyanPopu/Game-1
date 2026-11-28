import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {regionalPeriod} from './historicalPeriods';
test('regional period boundaries are inclusive and do not project a later era',()=>{
 assert.equal(regionalPeriod(-3000,'nekhen')?.title,'Раннединастический Египет');assert.equal(regionalPeriod(-2701,'memphis')?.title,'Раннединастический Египет');assert.equal(regionalPeriod(-2700,'memphis')?.title,'Древнее царство');assert.equal(regionalPeriod(-2334,'uruk')?.title,'Аккадский период');assert.equal(regionalPeriod(-1001,'nekhen')?.title,'Третий переходный период');assert.equal(regionalPeriod(-1000,'nekhen'),null);assert.equal(regionalPeriod(-3001,'uruk'),null);
});
