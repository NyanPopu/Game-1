import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {historicalPolities,politiesAt} from './historicalPolities';
import {HistoricalPolitiesPanel} from '../components/HistoricalPolitiesPanel';

test('historical polity cards follow inclusive approximate boundaries without projecting beyond the first era',()=>{
 const ids=(year:number)=>politiesAt(year).map(p=>p.id);
 assert.deepEqual(ids(-3000),['egypt','sumer','elam','byblos']);assert.ok(!ids(-2335).includes('akkad'));assert.ok(ids(-2334).includes('akkad'));assert.ok(ids(-2154).includes('akkad'));assert.ok(!ids(-2153).includes('akkad'));assert.ok(!ids(-2113).includes('ur3'));assert.ok(ids(-2112).includes('ur3'));assert.ok(ids(-2004).includes('ur3'));assert.ok(!ids(-2003).includes('ur3'));assert.equal(ids(-3001).length,0);assert.equal(ids(-1000).length,0);assert.equal(ids(0).length,0);assert.equal(ids(-2000.5).length,0);
});
test('reference has unique ids, valid ranges, HTTPS sources and honest UI boundaries',()=>{
 assert.equal(new Set(historicalPolities.map(x=>x.id)).size,historicalPolities.length);assert.ok(historicalPolities.every(p=>p.from<=p.to&&p.from>=-3000&&p.to<=-1001&&p.source.url.startsWith('https://')));
 const html=renderToStaticMarkup(createElement(HistoricalPolitiesPanel,{year:-2200}));assert.match(html,/Аккадское государство/);assert.doesNotMatch(html,/Государство III династии Ура/);assert.match(html,/Справочник сам не управляет городами/);assert.match(html,/noopener noreferrer/);
 assert.match(renderToStaticMarkup(createElement(HistoricalPolitiesPanel,{year:-1000})),/ещё не подготовлен/);
});
