import {familyGraph} from '../game/familyGraph';
import type {Person} from '../game/types';

/** Links are decorative; accessible person buttons and a legend convey the same information. */
export function FamilyGraph({person,parents,spouses,children,onOpen}:{person:Person;parents:Person[];spouses:Person[];children:Person[];onOpen:(person:Person)=>void}) {
 const graph=familyGraph(person,parents,spouses,children),nodes=new Map(graph.nodes.map(node=>[node.person.id,node]));
 return <section className="family-graph-section" aria-label="Связи выбранного человека">
  <div className="section-number">СХЕМА СВЯЗЕЙ ВЫБРАННОГО ЧЕЛОВЕКА</div>
  <p>Показаны только прямые родители, супруги и дети. Выберите человека, чтобы перестроить схему. Если она шире экрана, прокрутите её горизонтально.</p>
  <div className="family-graph-legend"><span><i/> Родственная связь</span><span><i className="adopted"/> Усыновление</span><span><i className="marriage"/> Брак</span></div>
  <div className="family-graph-scroll" tabIndex={0} role="region" aria-label="Схема семьи, прокручивается горизонтально">
   <div className="family-graph" style={{width:graph.width,height:graph.height}}>
    <svg width={graph.width} height={graph.height} aria-hidden="true">{graph.links.map((link,i)=>{const from=nodes.get(link.from),to=nodes.get(link.to);if(!from||!to)return null;const isMarriage=link.kind==='marriage';const startY=isMarriage?from.y+27:from.y+54,endY=isMarriage?to.y+27:to.y;const path=isMarriage?`M ${from.x} ${startY} L ${to.x} ${endY}`:`M ${from.x} ${startY} V ${(startY+endY)/2} H ${to.x} V ${endY}`;return <path key={`${link.from}-${link.to}-${i}`} d={path} className={`family-link ${link.kind}`}/>})}</svg>
    {graph.nodes.map(({person:p,x,y,role})=><button key={p.id} style={{left:x,top:y}} className={'family-graph-node '+(role==='focus'?'focus':'')} onClick={()=>onOpen(p)} aria-current={role==='focus'?'true':undefined}><strong>{p.character.firstName} {p.character.lastName}</strong><small>{role==='focus'?'Выбранный человек':role==='parent'?(person.parentage==='adopted'?'Приёмный родитель':'Родитель'):role==='spouse'?'Супруг(а)':p.parentage==='adopted'?'Приёмный ребёнок':'Ребёнок'}</small></button>)}
   </div>
  </div>
 </section>;
}
