import {useMemo,useState} from 'react';
import {people} from '../game/genealogy';
import {chroniclePage,filterChronicle,chroniclePeople,parseChroniclePage,chronicleText} from '../game/chronicle';
import type {Game} from '../game/types';

export function ChroniclePage({game,initialPersonId=""}:{game:Game;initialPersonId?:string}) {
 const [query,setQuery]=useState(''),[category,setCategory]=useState(''),[personId,setPersonId]=useState(initialPersonId),[includeDaily,setIncludeDaily]=useState(true),[page,setPage]=useState(0);
 const [jump,setJump]=useState(''),[jumpError,setJumpError]=useState('');
 const categories=useMemo(()=>[...new Set(game.entries.map(e=>e.category))].sort((a,b)=>a.localeCompare(b,'ru')),[game.entries]);
 const persons=useMemo(()=>people(game).sort((a,b)=>`${a.character.firstName} ${a.character.lastName}`.localeCompare(`${b.character.firstName} ${b.character.lastName}`,'ru')||a.id.localeCompare(b.id)),[game]);
 const personNames=useMemo(()=>new Map(persons.map(p=>[p.id,`${p.character.firstName} ${p.character.lastName} · ${p.generation} поколение`])),[persons]);
 const matches=useMemo(()=>filterChronicle(game.entries,{query,category,personId,includeDaily}),[game.entries,query,category,personId,includeDaily]);
 const result=chroniclePage(matches,page);
 const exportText=()=>{const blob=new Blob([chronicleText(matches)],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='dynasty-chronicle.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 const reset=()=>{setQuery('');setCategory('');setPersonId('');setIncludeDaily(true);setPage(0)};
 return <section className="panel full-chronicle"><div className="panel-title"><span>ВСЕ СОБЫТИЯ</span><span>{game.entries.length} ЗАПИСЕЙ</span></div>
  <div className="chronicle-filters"><label>Поиск по записи<input type="search" placeholder="Имя, событие или дата" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label><label>Категория<select value={category} onChange={e=>{setCategory(e.target.value);setPage(0)}}><option value="">Все категории</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select></label><label>Человек<select value={personId} onChange={e=>{setPersonId(e.target.value);setPage(0)}}><option value="">Вся династия</option>{persons.map(p=><option key={p.id} value={p.id}>{p.character.firstName} {p.character.lastName} · {p.generation} поколение · {p.id}</option>)}</select></label><label className="chronicle-check"><input type="checkbox" checked={includeDaily} onChange={e=>{setIncludeDaily(e.target.checked);setPage(0)}}/> Показывать записи о новом дне</label><button onClick={reset}>Сбросить фильтры</button></div>
  <p className="chronicle-help">Фильтр по человеку показывает только записи с его личной привязкой. В старых сохранениях она может отсутствовать. Нажмите на имя в записи, чтобы показать связанные события.</p>
  <button className="chronicle-export" onClick={exportText} disabled={!matches.length}>Скачать найденные записи · TXT</button><p className="chronicle-help">Текстовый файл содержит все найденные записи, а не только текущую страницу; это не игровое сохранение.</p>
  <div className="chronicle-summary" aria-live="polite">Найдено {matches.length} из {game.entries.length} · страница {result.current+1} из {result.pages}</div>
  {result.items.length?result.items.map(({entry,archiveId})=><div className="chronicle-row" key={archiveId}><div><small>{entry.date}</small><b>{entry.category}</b></div><div><p>{entry.text}</p>{entry.personIds?.length? <div className="chronicle-people" aria-label="Люди в записи">{chroniclePeople(entry,personNames).map(person=><button key={person.id} onClick={()=>{setPersonId(person.id);setPage(0)}} disabled={!personNames.has(person.id)} title={personNames.has(person.id)?`Показать записи: ${person.name}`:"Человек отсутствует в сохранении"}>{person.name}</button>)}</div>:null}</div></div>):<p className="chronicle-empty">Нет записей по выбранным условиям.</p>}
  {result.pages>1&&<form className="chronicle-jump" onSubmit={e=>{e.preventDefault();const target=parseChroniclePage(jump,result.pages);if(target===null){setJumpError(`Введите номер от 1 до ${result.pages}.`);return}setPage(target);setJumpError('');setJump('')}}><label>Перейти к странице <input type="number" min="1" max={result.pages} step="1" value={jump} onChange={e=>{setJump(e.target.value);setJumpError('')}} aria-describedby="chronicle-jump-error"/></label><button type="submit">Перейти</button><span id="chronicle-jump-error" role="status">{jumpError}</span></form>}
  <div className="chronicle-pagination"><button disabled={result.current===0} onClick={()=>setPage(result.current-1)}>← Новее</button><span>Страница {result.current+1} / {result.pages}</span><button disabled={result.current===result.pages-1} onClick={()=>setPage(result.current+1)}>Старее →</button></div>
 </section>;
}
