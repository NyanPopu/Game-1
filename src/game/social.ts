import {proximityError} from './proximity';
import type {Family,Game,SocialAction,SocialState,SocialTie} from './types';
import {personAge} from './family';

/** Scores are mutual and tied to people, not inherited with the active character. */
const pair=(a:string,b:string)=>a<b?[a,b]:[b,a];
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
export function link(state:SocialState,a:string,b:string,score:number):SocialState {
 const [first,second]=pair(a,b);if(first===second||state.ties.some(t=>t.a===first&&t.b===second))return state;
 return {ties:[...state.ties,{a:first,b:second,score:clamp(score),lastInteraction:null,memories:[]}]};
}
export function initialSocial(family:Family):SocialState {
 let state:SocialState={ties:[]};for(const p of family.members)state=link(state,family.playerId,p.id,p.relation);
 return state;
}
export function relationship(g:Game,otherId:string):SocialTie {
 const [a,b]=pair(g.family.playerId,otherId);
 return g.social.ties.find(t=>t.a===a&&t.b===b)||{a,b,score:40,lastInteraction:null,memories:[]};
}
export function relationshipLabel(score:number){return score>=80?'Близкие':score>=60?'Тёплые':score>=40?'Нейтральные':score>=20?'Напряжённые':'Конфликт';}
export const socialActions:Record<SocialAction,{label:string;description:string;energy:number;wealth:number;score:number;happiness:number}>={
 talk:{label:'Поговорить',description:'−5 сил · отношения +8 · счастье +3',energy:5,wealth:0,score:8,happiness:3},
 gift:{label:'Подарить припасы',description:'Передать 3 припаса · −2 силы · отношения +12',energy:2,wealth:3,score:12,happiness:4},
 argue:{label:'Поссориться',description:'−2 силы · отношения −20 · счастье −4',energy:2,wealth:0,score:-20,happiness:-4},
 apologize:{label:'Помириться',description:'−4 силы · отношения +15 при отношениях ниже 60',energy:4,wealth:0,score:15,happiness:2},
 ask_help:{label:'Попросить помощи',description:'Получить 3 припаса · −3 силы · отношения −5; нужны тёплые отношения',energy:3,wealth:0,score:-5,happiness:0}
};
export function interactionError(g:Game,id:string,action:SocialAction):string|undefined {
 if(g.family.playerDeathYear!==null)return 'Сначала выберите наследника.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!Object.hasOwn(socialActions,action))return 'Неизвестное действие.';
 const target=g.family.members.find(p=>p.id===id);if(!target||target.deathYear!==undefined)return 'Этот человек недоступен для общения.';
 const locationError=proximityError(g,target);if(locationError)return locationError;
 const tie=relationship(g,id),def=socialActions[action];
 if(tie.lastInteraction?.year===g.year&&tie.lastInteraction.day===g.day)return 'Сегодня вы уже общались с этим человеком.';
 if(g.character.stats.energy<def.energy)return 'Недостаточно сил.';
 if(g.character.wealth<def.wealth)return 'Недостаточно припасов.';
 if((action==='talk'||action==='gift')&&tie.score<20)return 'Отношения слишком плохие: сначала попробуйте помириться.';
 if(action==='ask_help'&&(personAge(g.character,g.year,g.day)<12||personAge(target.character,g.year,g.day)<12))return 'Просить помощь можно у человека с 12 лет, начиная с 12 лет.';
 if(action==='ask_help'&&tie.score<60)return 'Для просьбы нужны отношения не ниже 60.';
 if(action==='ask_help'&&target.character.wealth<3)return 'У человека меньше 3 припасов.';
 if(action==='apologize'&&tie.score>=60)return 'Сейчас примирение не требуется.';
 return undefined;
}
/** Record a mutual interaction without applying costs or adding a chronicle entry. */
export function recordSocialInteraction(g:Game,id:string,action:SocialAction,scoreChange:number,text:string):SocialState {
 const tie=relationship(g,id);
 const memory={year:g.year,day:g.day,actorId:g.family.playerId,action,text};
 const updated:SocialTie={...tie,score:clamp(tie.score+scoreChange),lastInteraction:{year:g.year,day:g.day},memories:[memory,...tie.memories].slice(0,10)};
 const found=g.social.ties.some(t=>t.a===tie.a&&t.b===tie.b);
 return {ties:found?g.social.ties.map(t=>t.a===tie.a&&t.b===tie.b?updated:t):[...g.social.ties,updated]};
}
export function interact(g:Game,id:string,action:SocialAction):{game:Game;error?:string} {
 const error=interactionError(g,id,action);if(error)return {game:g,error};
 const target=g.family.members.find(p=>p.id===id)!,def=socialActions[action];
 const name=`${target.character.firstName} ${target.character.lastName}`;
 const text=action==='talk'?`Вы провели время с ${name}.`:action==='gift'?`Вы подарили 3 припаса: ${name}.`:action==='ask_help'?`${name} передаёт вам 3 припаса по вашей просьбе.`:action==='argue'?`Вы поссорились: ${name}.`:`Вы попытались помириться: ${name}.`;
 const social=recordSocialInteraction(g,id,action,def.score,text);
 const entry={date:`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`,category:'ОТНОШЕНИЯ',text,personIds:[g.family.playerId,id]};
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-def.wealth+(action==='ask_help'?3:0),stats:{...g.character.stats,energy:g.character.stats.energy-def.energy,happiness:clamp(g.character.stats.happiness+def.happiness)}},family:action==='gift'||action==='ask_help'?{...g.family,members:g.family.members.map(p=>p.id===id?{...p,character:{...p.character,wealth:p.character.wealth+(action==='gift'?3:-3)}}:p)}:g.family,social,entries:[entry,...g.entries]}};
}
/** After three years of neglect, positive active relationships slowly return toward neutral. */
export function socialYear(g:Game):Game {
 const alive=new Set(g.family.members.filter(p=>p.deathYear===undefined).map(p=>p.id));
 if(g.family.playerDeathYear===null)alive.add(g.family.playerId);
 const ties=g.social.ties.map(t=>{if(!t.lastInteraction||!alive.has(t.a)||!alive.has(t.b)||t.score<=40)return t;
 const elapsed=g.year-t.lastInteraction.year-(t.lastInteraction.year<0&&g.year>0?1:0);
 return elapsed*360+(g.day-t.lastInteraction.day)>=3*360?{...t,score:t.score-1}:t;
 });
 return {...g,social:{ties}};
}
