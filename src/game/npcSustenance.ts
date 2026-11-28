import type {Game,Person} from './types';
import {personAge} from './family';
import {supportedWorld} from './world';

export function toggleNpcSustenance(g:Game,enabled:boolean):{game:Game;error?:string} {
 if(typeof enabled!=='boolean')return {game:g,error:'Некорректная настройка питания.'};
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return {game:g,error:'Сначала выберите живого персонажа.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!supportedWorld(g.year))return {game:g,error:'Питание этой эпохи ещё не реализовано.'};
 if(!!g.economy.npcSustenance===enabled)return {game:g,error:'Настройка уже действует.'};
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return {game:{...g,economy:{...g.economy,npcSustenance:enabled},entries:[{date,category:'ПИТАНИЕ',personIds:[g.family.playerId],text:`Годовое питание NPC ${enabled?'включено':'выключено'}.`},...g.entries]}};
}
/** Sequential family-order simulation: one supply per living NPC, after their annual income. */
export function npcSustenanceYear(g:Game):Game {
 if(!g.economy.npcSustenance||!supportedWorld(g.year))return g;
 const members=g.family.members.map(p=>({...p,character:{...p.character,stats:{...p.character.stats}}}));
 const index=new Map<string,Person>(members.map(p=>[p.id,p]));let character=g.character,spouseId=g.family.spouseId,entries=g.entries,paidByPlayer=0;const supportedChildren:string[]=[];
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 for(const p of members){
  if(p.deathYear!==undefined||p.character.stats.health<=0)continue;
  let funded=false;
  if(p.character.wealth>=1){p.character.wealth-=1;funded=true;}
  if(!funded&&personAge(p.character,g.year,g.day)<12&&p.currentCity!=null){
   for(const parentId of p.parentIds){
    if(parentId===g.family.playerId){
     if(g.family.playerDeathYear===null&&g.world.currentCity===p.currentCity&&character.wealth>=1){character={...character,wealth:character.wealth-1};funded=true;paidByPlayer++;supportedChildren.push(p.id);break;}
    }else {
     const parent=index.get(parentId);
     if(parent&&parent.deathYear===undefined&&parent.currentCity===p.currentCity&&parent.character.wealth>=1){parent.character.wealth-=1;funded=true;break;}
    }
   }
  }
  if(funded)continue;
  const loss=Math.min(3,p.character.stats.health);p.character.stats.health-=loss;
  const name=`${p.character.firstName} ${p.character.lastName}`;
  entries=[{date,category:'ПИТАНИЕ',personIds:[p.id],text:`${name} не хватает припасов для годового питания: здоровье −${loss}.`},...entries];
  if(p.character.stats.health<=0){p.deathYear=g.year;if(spouseId===p.id)spouseId=null;entries=[{date,category:'УТРАТА',personIds:[p.id],text:`${name} умирает после нехватки припасов.`,},...entries];}
 }
 if(paidByPlayer)entries=[{date,category:'ПИТАНИЕ',personIds:[g.family.playerId,...supportedChildren],text:`Вы автоматически выделили ${paidByPlayer} припасов на питание своих детей младше 12 лет в вашем поселении.`,},...entries];
 return {...g,character,entries,family:{...g.family,members,spouseId}};
}
