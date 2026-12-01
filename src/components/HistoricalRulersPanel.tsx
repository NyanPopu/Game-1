import type {CityId} from '../game/types';
import {rulersAt} from '../game/historicalRulers';
export function HistoricalRulersPanel({year,city}:{year:number;city:CityId}){
 const rulers=rulersAt(year,city);
 return <section className="city-projects"><div className="section-number">ИСТОРИЧЕСКИЙ КОНТЕКСТ</div><p>Неполная справка о правителях региона на выбранный год. Даты приблизительны; карточка не доказывает, что правитель контролировал выбранный город. Реальные границы, действия правителей и их дипломатия не моделируются.</p>{rulers.length?rulers.map(r=><div key={r.id}><strong>{r.name}</strong><p>Около {Math.abs(r.from)}–{Math.abs(r.to)} гг. до н. э. {r.description} <a href={r.source} target="_blank" rel="noopener noreferrer">Источник ↗</a></p></div>):<p>Для этого региона и года сведений о правителе в справочнике пока нет; это не означает отсутствия власти.</p>}</section>;
}
