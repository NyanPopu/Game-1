import {useState} from 'react';
import {Archive,Download,Upload} from 'lucide-react';
import {decodeSave,encodeSave,inspectSlot,remove,save} from '../game/storage';
import {date} from '../game/engine';
import type {Game} from '../game/types';

const MAX_IMPORT=10*1024*1024;
function download(raw:string,name:string){const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),10000);}
export function SavesPage({game,onLoad,onDiscardAuto,notify}:{game:Game;onLoad:(g:Game)=>void;onDiscardAuto:()=>boolean;notify:(text:string)=>void}) {
 const [target,setTarget]=useState(1),[busy,setBusy]=useState(false),[,refresh]=useState(0);
 const update=()=>refresh(n=>n+1);
 const importFile=async(file:File|null)=>{
  if(!file)return;if(file.size>MAX_IMPORT){notify('Файл превышает лимит 10 МБ.');return;}
  setBusy(true);try{
   const imported=decodeSave(await file.text());if(!imported){notify('Файл повреждён или его формат не поддерживается.');return;}
   const current=inspectSlot(target);if(current.status==='unavailable'){notify('Хранилище браузера недоступно.');return;}
   if(current.status!=='empty'&&!confirm(`Перезаписать слот ${target} импортированной историей?`))return;
   if(!save(target,imported)){notify('Не удалось записать слот. Проверьте место и разрешения браузера.');return;}
   update();notify(`История импортирована в слот ${target}. Для продолжения нажмите «Загрузить».`);
  }catch{notify('Не удалось прочитать файл.');}finally{setBusy(false)}
 };
 return <div className="saves-page"><section className="panel save-transfer"><div><span className="section-number">РЕЗЕРВНАЯ КОПИЯ</span><h2>Возьмите историю с собой</h2><p>Экспортируйте текущую игру в JSON-файл или импортируйте файл в ручной слот. Импорт не заменяет активную игру автоматически.</p></div><div className="transfer-actions"><button onClick={()=>{try{download(encodeSave(game),'dynasty-current.json')}catch{notify('Не удалось подготовить файл.')}}}><Download/> Скачать текущую историю</button><div className="import-controls"><label>Слот <select value={target} onChange={e=>setTarget(Number(e.target.value))}><option value="1">01</option><option value="2">02</option><option value="3">03</option></select></label><label className={'import-file '+(busy?'busy':'')}><Upload/> {busy?'Чтение…':'Импортировать файл'}<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const file=e.currentTarget.files?.[0]||null;e.currentTarget.value='';void importFile(file)}}/></label></div></div></section><p className="save-explanation">Файлы нового формата содержат контрольную сумму для выявления случайного повреждения; она не защищает от подделки. Сохранения хранятся локально в браузере и могут быть удалены при очистке его данных.</p><section className="save-grid">{[0,1,2,3].map(slot=>{const info=inspectSlot(slot),saved=info.game;return <div className="panel save-card" key={slot}><div className="panel-title"><span>{slot===0?'АВТОСОХРАНЕНИЕ':`СЛОТ 0${slot}`}</span><Archive/></div><h3>{saved?`${saved.character.firstName} ${saved.character.lastName}`:info.status==='empty'?'Пустой слот':info.status==='unavailable'?'Хранилище недоступно':'Не удалось прочитать'}</h3><p>{saved?date(saved.year,saved.day):info.status==='empty'?'Здесь пока нет истории.':info.status==='unavailable'?'Проверьте разрешения браузера.':'Сохранение повреждено или формат не поддерживается.'}</p><div className="save-buttons">{slot!==0&&info.status!=='unavailable'&&<button onClick={()=>{if(info.status!=='empty'&&!confirm('Перезаписать сохранение в этом слоте?'))return;if(save(slot,game)){update();notify('История сохранена.')}else notify('Не удалось сохранить историю.')}}>Сохранить</button>}{saved&&<button onClick={()=>onLoad(saved)}>Загрузить</button>}{info.raw!==undefined&&<button onClick={()=>{try{download(info.raw!,`dynasty-slot-${slot}.json`)}catch{notify('Не удалось скачать файл.')}}}>Скачать</button>}{info.raw!==undefined&&(slot!==0||info.status==='invalid')&&<button onClick={()=>{const message=slot===0?'Удалить повреждённое автосохранение и заменить его текущей историей?':'Удалить это сохранение?';if(!confirm(message))return;if(remove(slot)){const restored=slot===0?onDiscardAuto():true;update();notify(restored?'Сохранение удалено.':'Старое сохранение удалено, но создать новое автосохранение не удалось.')}else notify('Не удалось удалить сохранение.')}}>Удалить</button>}</div></div>})}</section></div>;
}
