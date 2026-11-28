import {activateEpidemics,epidemicActionError,respondToEpidemic} from '../game/epidemics';
import {supportedWorld} from '../game/world';
import type {Game} from '../game/types';

export function EpidemicsPanel({game,onAction}:{game:Game;onAction:(result:{game:Game;error?:string})=>void}){
 if(!supportedWorld(game.year))return null;
 const state=game.world.epidemics,city=game.world.currentCity,action=state?'respond':'start',error=epidemicActionError(game,action,city);
 return <section className="city-projects"><div className="section-number">БОЛЕЗНИ И ПОМОЩЬ ОБЩИНЫ</div><p>Вспышки вымышлены и рассчитываются раз в год по каждому поселению; это не реконструкция исторических эпидемий. Модель включается отдельно и не восстанавливает прошлые болезни.</p>{state?<><p>Сейчас: <strong>{state.outbreaks[city]?`вспышка, оставшихся годовых шагов: ${state.outbreaks[city]}`:'нет вспышки'}</strong>. В годы вспышки уменьшается население и здоровье находящихся здесь персонажей; уровень помощи лекарей снижает ущерб. Люди с неизвестным местом и путешественники в пути не подвергаются этой проверке.</p><p>Поддержка общины с 16 лет сокращает вспышку на один шаг за 10 припасов и 8 сил, не чаще раза в год в поселении. Это условная игровая помощь, не медицинская инструкция.</p><button disabled={!!error} onClick={()=>{if(confirm('Выделить 10 припасов и 8 сил на помощь общине?'))onAction(respondToEpidemic(game,city));}}>Помочь общине</button>{error&&<p>{error}</p>}</>:<><button disabled={!!error} onClick={()=>{if(confirm('Включить модель болезней? Она может вызвать смерть и её нельзя отключить.'))onAction(activateEpidemics(game));}}>Включить модель болезней</button>{error&&<p>{error}</p>}</>}</section>;
}
