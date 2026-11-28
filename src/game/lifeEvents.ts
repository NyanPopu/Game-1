import {isAccessiblePerson} from './proximity';
import {withAchievements} from './achievements';
import {personAge} from './family';
import {supportedWorld} from './world';
import {cargoCapacity,cargoSize,tradeSellPrice} from './trade';
import {recordSocialInteraction,relationship} from './social';
import type {EventState, Game, Stats} from './types';

type Choice = {label:string; outcome:string; changes?:Partial<Stats>; wealth?:number; education?:number; sellGrain?:boolean; receiveGrain?:boolean; swapGrainForLinen?:boolean; tutorChild?:boolean; supportRelative?:boolean};
type EventDefinition = {id:string;title:string;description:string;eligible:(game:Game)=>boolean;choices:Choice[]};
const adult=(g:Game)=>personAge(g.character,g.year,g.day)>=12;
const ancient=(g:Game)=>supportedWorld(g.year);
/** Later period has only a small separate set of scenarios, not a complete world/economy model. */
export const supportedLifeEvents=(year:number)=>year>=-3000&&year<=-1;
const lateAncient=(g:Game)=>g.year>=-1000&&g.year<=-1;
/** Deterministic selection; pending events block other changes until resolved. */
export const eventChild=(g:Game)=>g.family.members.find(p=>p.deathYear===undefined&&isAccessiblePerson(g,p)&&p.parentIds.includes(g.family.playerId)&&personAge(p.character,g.year,g.day)>=6&&personAge(p.character,g.year,g.day)<=17&&p.character.education<10);
/** First eligible local person in family order; unknown legacy locations remain accessible. */
export const eventRelative=(g:Game)=>g.family.members.find(p=>p.deathYear===undefined&&isAccessiblePerson(g,p)&&p.character.stats.health>0&&p.character.wealth<10);
export const lifeEvents:EventDefinition[]=[
 {id:'elder',title:'Рассказ старейшины',description:'Один из старейшин селения делится историей о прошлом. Вы можете остаться и слушать или помочь ему в хозяйстве.',eligible:g=>ancient(g),choices:[{label:'Слушать рассказ',outcome:'Вы выслушали рассказ старейшины и узнали нечто новое.',changes:{intelligence:2},education:1},{label:'Помочь по хозяйству',outcome:'Вы помогли старейшине и ощутили благодарность соседей.',changes:{happiness:4,energy:-4}}]},
 {id:'festival',title:'Праздник общины',description:'Соседи собираются на праздник после урожая. Вносить угощение необязательно, но это поможет устроить общий стол.',eligible:g=>ancient(g),choices:[{label:'Принести припасы',outcome:'Вы внесли угощение и вместе с общиной встретили праздник.',wealth:-3,changes:{happiness:8}},{label:'Прийти без угощения',outcome:'Вы посетили праздник и провели время с соседями.',changes:{happiness:3}}]},
 {id:'nile',title:'Вода на полях',description:'На берегах Нила канаву нужно расчистить до следующего разлива. Соседи просят помощи.',eligible:g=>ancient(g)&&g.world.currentCity!=='uruk'&&adult(g),choices:[{label:'Помочь соседям',outcome:'Вы участвовали в расчистке канавы и получили благодарность общины.',changes:{energy:-8,strength:2,happiness:3}},{label:'Остаться дома',outcome:'Вы решили поберечь силы и остались дома.',changes:{energy:3}}]},
 {id:'canal',title:'Работы на канале',description:'Вокруг Урука нужна помощь с поддержанием оросительного канала.',eligible:g=>ancient(g)&&g.world.currentCity==='uruk'&&adult(g),choices:[{label:'Присоединиться к работам',outcome:'Вы помогли с каналом и укрепили связи с соседями.',changes:{energy:-8,strength:2,happiness:3}},{label:'Не участвовать',outcome:'Вы посвятили день отдыху.',changes:{energy:3}}]},
 {id:'merchant',title:'Предложение торговца',description:'Проезжий торговец предлагает приобрести полезные материалы по условной цене.',eligible:g=>ancient(g)&&adult(g),choices:[{label:'Купить материалы',outcome:'Материалы пригодились для работы и помогли вам развить навыки.',wealth:-4,changes:{intelligence:3},education:1},{label:'Отказаться',outcome:'Вы решили сохранить припасы.',changes:{happiness:1}}]},
 {id:'apprentice',title:'Урок ремесленника',description:'Местный мастер готов поделиться знаниями, если вы поможете ему с работой.',eligible:g=>ancient(g)&&adult(g)&&g.character.education>=2,choices:[{label:'Стать учеником на день',outcome:'Вы поучились у мастера и помогли в мастерской.',changes:{energy:-8,intelligence:3},education:2},{label:'Отказаться от урока',outcome:'Вы решили заняться своими делами.',changes:{energy:2}}]},
 {id:'illness',title:'Недомогание',description:'Вы чувствуете усталость и недомогание. Можно отдохнуть и воспользоваться припасами или просто замедлиться.',eligible:g=>ancient(g)&&g.character.stats.health<90,choices:[{label:'Уделить время восстановлению',outcome:'Вы потратили припасы на заботу о себе и почувствовали себя лучше.',wealth:-2,changes:{health:5,energy:4}},{label:'Поберечь силы',outcome:'Вы отдохнули и немного восстановили силы.',changes:{energy:6}}]},
 {id:'family',title:'Семейная просьба',description:'Близкие просят провести время вместе. Их можно поддержать делом или просто поговорить.',eligible:g=>ancient(g)&&g.family.members.some(p=>p.deathYear===undefined&&isAccessiblePerson(g,p)),choices:[{label:'Помочь с делами',outcome:'Вы помогли семье справиться с повседневными заботами.',changes:{energy:-6,happiness:5}},{label:'Поговорить с близкими',outcome:'Вы провели вечер в разговоре с семьёй.',changes:{happiness:2}}]},
 {id:'relative_support',title:'Семейные припасы',description:'Родственнику с небольшим запасом припасов нужна помощь. Помощь получит первый подходящий человек в семейном списке; если место известно, получатель должен находиться в вашем поселении.',eligible:g=>ancient(g)&&adult(g)&&!!eventRelative(g),choices:[{label:'Передать припасы',outcome:'Вы поддержали родственника припасами.',wealth:-3,supportRelative:true},{label:'Оставить припасы себе',outcome:'Вы решили сохранить припасы.'}]},
 {id:'harvest',title:'Тяжёлый урожай',description:'Община собирает урожай. Дополнительные руки помогут быстрее закончить работу.',eligible:g=>ancient(g)&&g.economy.career==='farmer',choices:[{label:'Помочь на поле',outcome:'Вы поработали на сборе урожая и получили долю припасов.',wealth:4,changes:{energy:-10,strength:1}},{label:'Поберечь силы',outcome:'Вы дали себе время восстановиться.',changes:{energy:3}},{label:'Получить зерно в обоз',outcome:'Вы помогли с урожаем и получили единицу зерна в обоз.',receiveGrain:true,changes:{energy:-8}}]},
 {id:'grain_barter',title:'Покупатель зерна',description:'На местном рынке покупатель заинтересовался зерном из вашего обоза. Вы можете продать одну единицу по текущей местной цене продажи или сохранить груз.',eligible:g=>ancient(g)&&adult(g)&&g.economy.cargo.grain>0,choices:[{label:'Продать единицу зерна',outcome:'Вы продали покупателю единицу зерна по местной цене.',sellGrain:true},{label:'Сохранить груз',outcome:'Вы решили не продавать зерно.'}]},
 {id:'barter_linen',title:'Обмен на рынке',description:'Местный житель предлагает обменять одну единицу зерна из вашего обоза на одну единицу льна. Это условное игровое предложение, а не рыночная сделка по ценам.',eligible:g=>ancient(g)&&adult(g)&&g.economy.cargo.grain>0,choices:[{label:'Обменять зерно на лён',outcome:'Вы обменяли единицу зерна на единицу льна.',swapGrainForLinen:true},{label:'Отказаться от обмена',outcome:'Вы сохранили груз без изменений.'}]},
 {id:'child_tutor',title:'Наставник для ребёнка',description:'Местный наставник предлагает обучить вашего ребёнка. Вы можете оплатить урок или отказаться. Если подходящих детей несколько, урок получит первый в семейном списке.',eligible:g=>ancient(g)&&personAge(g.character,g.year,g.day)>=18&&!!eventChild(g),choices:[{label:'Оплатить урок',outcome:'Наставник провёл урок для ребёнка.',wealth:-3,tutorChild:true},{label:'Отказаться от урока',outcome:'Вы решили не оплачивать урок.'}]},
 {id:'late_egypt_water',title:'Работа у воды',description:'Соседи у Нила просят помочь с повседневной работой у воды. Вы можете участвовать или отдохнуть.',eligible:g=>lateAncient(g)&&g.world.currentCity!=='uruk'&&adult(g),choices:[{label:'Помочь соседям',outcome:'Вы помогли соседям у воды.',changes:{energy:-7,strength:2,happiness:2}},{label:'Отдохнуть',outcome:'Вы остались дома и восстановили силы.',changes:{energy:3}}]},
 {id:'late_mesopotamia_tablet',title:'Урок письма',description:'Знакомый предлагает показать знаки на глиняной табличке. Урок потребует сил.',eligible:g=>lateAncient(g)&&g.world.currentCity==='uruk'&&adult(g),choices:[{label:'Учиться письму',outcome:'Вы познакомились с несколькими знаками письма.',education:1,changes:{energy:-6,intelligence:2}},{label:'Отказаться',outcome:'Вы отложили урок и сохранили силы.'}]},
 {id:'late_relative_support',title:'Забота о близком',description:'Родственнику с небольшим запасом нужна помощь. Получатель — первый подходящий человек семейного списка; если место известно, получатель должен находиться в вашем поселении.',eligible:g=>lateAncient(g)&&adult(g)&&!!eventRelative(g),choices:[{label:'Передать припасы',outcome:'Вы поддержали родственника припасами.',wealth:-3,supportRelative:true},{label:'Сохранить припасы',outcome:'Вы решили сохранить припасы.'}]},
 {id:'late_child_tutor',title:'Урок для ребёнка',description:'Знакомый предлагает помочь ребёнку с учёбой. Если подходящих детей несколько, урок получит первый в семейном списке.',eligible:g=>lateAncient(g)&&personAge(g.character,g.year,g.day)>=18&&!!eventChild(g),choices:[{label:'Оплатить урок',outcome:'Ребёнок получил урок.',wealth:-3,tutorChild:true},{label:'Не оплачивать урок',outcome:'Вы отказались от урока.'}]},
 {id:'late_family_story',title:'История рода',description:'Семья вспоминает историю предков. Можно выслушать рассказ или помочь с домашними заботами.',eligible:g=>lateAncient(g),choices:[{label:'Выслушать историю',outcome:'Вы выслушали семейный рассказ.',changes:{happiness:3,intelligence:1}},{label:'Помочь дома',outcome:'Вы помогли с домашними делами.',changes:{energy:-4,strength:1}}]},
 {id:'child_game',title:'Игра у дома',description:'Другие дети зовут вас играть рядом с домом. Старшие также готовы научить вас счёту.',eligible:g=>ancient(g)&&!adult(g),choices:[{label:'Играть с детьми',outcome:'Игра с другими детьми подняла вам настроение.',changes:{happiness:5,energy:-3}},{label:'Учиться счёту',outcome:'Старшие показали вам, как вести простой счёт.',education:1,changes:{intelligence:2}}]}
];
export const initialEvents=():EventState=>({pending:null,recent:[]});
const clamp=(n:number,min=0)=>Math.max(min,Math.min(100,n));
/** Deterministic annual roll; the last three events cannot immediately repeat. */
export function rollLifeEvent(g:Game):Game {
 if(g.events.pending||g.family.playerDeathYear!==null||!supportedLifeEvents(g.year)||g.seed%4!==0)return g;
 const candidates=lifeEvents.filter(e=>!g.events.recent.includes(e.id)&&e.eligible(g));
 if(!candidates.length)return g;
 const event=candidates[Math.floor(g.seed/4)%candidates.length];
 return {...g,events:{pending:{id:event.id,year:g.year},recent:[event.id,...g.events.recent].slice(0,3)}};
}
export function currentLifeEvent(g:Game) {return g.events.pending?lifeEvents.find(e=>e.id===g.events.pending!.id):undefined;}
export function choiceError(g:Game,choice:Choice):string|undefined {
 if(choice.receiveGrain&&cargoSize(g)>=cargoCapacity)return 'В обозе нет свободного места';
 if((choice.sellGrain||choice.swapGrainForLinen)&&g.economy.cargo.grain<1)return 'В обозе нет зерна';
 if(choice.supportRelative){const relative=eventRelative(g);if(!relative)return 'Нет подходящего родственника';const tie=relationship(g,relative.id);if(tie.lastInteraction?.year===g.year&&tie.lastInteraction.day===g.day)return 'Сегодня вы уже общались с этим человеком';if(tie.score<20)return 'Отношения слишком плохие: сначала попробуйте помириться';}
 if(choice.tutorChild&&!eventChild(g))return 'Нет подходящего ребёнка';
 if((choice.wealth||0)<0 && g.character.wealth<-(choice.wealth||0))return 'Недостаточно припасов';
 if((choice.changes?.energy||0)<0 && g.character.stats.energy<-(choice.changes?.energy||0))return 'Недостаточно сил';
 return undefined;
}
function resolveLifeEventRaw(g:Game,index:number):{game:Game;error?:string} {
 const event=currentLifeEvent(g); if(!event||g.family.playerDeathYear!==null)return {game:g,error:'Нет доступного события.'};
 const choice=event.choices[index]; if(!Number.isInteger(index)||!choice)return {game:g,error:'Неизвестный вариант.'};
 const error=choiceError(g,choice);if(error)return {game:g,error};
 const stats={...g.character.stats};for(const [key,value] of Object.entries(choice.changes||{}))stats[key as keyof Stats]=clamp(stats[key as keyof Stats]+value,key==='health'?1:0);
 const child=choice.tutorChild?eventChild(g):undefined;
 const relative=choice.supportRelative?eventRelative(g):undefined;
 const social=relative?recordSocialInteraction(g,relative.id,'gift',12,`Вы передали 3 припаса: ${relative.character.firstName} ${relative.character.lastName} (семейная просьба).`):g.social;
 const entry={date:`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`,category:'ЖИЗНЕННАЯ СИТУАЦИЯ',personIds:child?[g.family.playerId,child.id]:relative?[g.family.playerId,relative.id]:[g.family.playerId],text:`${event.title}. ${choice.outcome}${child?` ${child.character.firstName} ${child.character.lastName} получает 1 знание.`:''}${choice.sellGrain?` Получено ${tradeSellPrice(g,'grain')} припасов.`:''}${relative?` ${relative.character.firstName} ${relative.character.lastName} получает 3 припаса.`:''}`};
 return {game:{...g,character:{...g.character,stats,wealth:g.character.wealth+(choice.wealth||0)+(choice.sellGrain?tradeSellPrice(g,'grain'):0),education:g.character.education+(choice.education||0)},economy:choice.sellGrain||choice.swapGrainForLinen||choice.receiveGrain?{...g.economy,cargo:{...g.economy.cargo,grain:g.economy.cargo.grain+(choice.receiveGrain?1:-1),linen:g.economy.cargo.linen+(choice.swapGrainForLinen?1:0)}}:g.economy,family:child?{...g.family,members:g.family.members.map(p=>p.id===child.id?{...p,character:{...p.character,education:p.character.education+1,stats:{...p.character.stats,intelligence:Math.min(100,p.character.stats.intelligence+2)}}}:p)}:relative?{...g.family,members:g.family.members.map(p=>p.id===relative.id?{...p,character:{...p.character,wealth:p.character.wealth+3}}:p)}:g.family,social,events:{...g.events,pending:null},entries:[entry,...g.entries]}};
}

export function resolveLifeEvent(g:Game,index:number){return withAchievements(resolveLifeEventRaw(g,index));}
