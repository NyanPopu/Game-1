import type {Game} from './types';
import {personAge} from './family';
import {cities,supportedWorld} from './world';
import {administrationNames,historicalStateAt} from './historicalAdministration';

export const officeSalary=3,officeEnergy=8,officeEducation=4,officeWorkEnergy=10;
const entry=(g:Game,text:string)=>({date:`${g.day}-й день · ${Math.abs(g.year)} г. ${g.year<0?'до н. э.':'н. э.'}`,category:'ОБЩИННАЯ СЛУЖБА',text,personIds:[g.family.playerId]});
export function historicalOfficeError(g:Game,action:'join'|'leave'):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Служба этой эпохи ещё не реализована.';
 const admin=g.world.historicalAdministration;if(!admin)return 'Сначала включите историческую администрацию.';
 if(action==='leave')return admin.office?undefined:'Вы не состоите на общинной службе.';
 if(admin.office)return 'Вы уже состоите на общинной службе.';
 if(!historicalStateAt(g.year,g.world.currentCity))return 'В текущем городе и году служба не моделируется.';
 if(personAge(g.character,g.year,g.day)<18)return 'Поступить на службу можно с 18 лет.';
 if(g.character.education<officeEducation)return `Для службы нужно ${officeEducation} знаний.`;
 if(g.character.stats.energy<officeEnergy)return `Для службы нужно ${officeEnergy} сил.`;
 return undefined;
}
export function joinHistoricalOffice(g:Game):{game:Game;error?:string} {
 const error=historicalOfficeError(g,'join');if(error)return {game:g,error};
 const cityId=g.world.currentCity,state=historicalStateAt(g.year,cityId)!,admin=g.world.historicalAdministration!;
 return {game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-officeEnergy}},world:{...g.world,historicalAdministration:{...admin,office:{personId:g.family.playerId,cityId,state,appointedYear:g.year}}},entries:[entry(g,`Вы начали условную общинную службу в ${cities[cityId].name} при сценарии «${administrationNames[state]}». Потрачено ${officeEnergy} сил. Это игровая должность, не историческая реконструкция.`),...g.entries]}};
}
export function leaveHistoricalOffice(g:Game):{game:Game;error?:string} {
 const error=historicalOfficeError(g,'leave');if(error)return {game:g,error};
 const admin=g.world.historicalAdministration!;
 return {game:{...g,world:{...g.world,historicalAdministration:{...admin,office:null}},entries:[entry(g,'Вы покинули условную общинную службу.'),...g.entries]}};
}
/** Annual salary is paid from actual treasury after contributions, only when present. */
export function historicalOfficeYear(g:Game,travelling=false):Game {
 const admin=g.world.historicalAdministration,office=admin?.office;if(!admin||!office)return g;
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0||historicalStateAt(g.year,office.cityId)!==office.state){
  return {...g,world:{...g.world,historicalAdministration:{...admin,office:null}},entries:[entry(g,`Условная общинная служба в ${cities[office.cityId].name} завершена: персонаж умер или игровой исторический период закончился.`),...g.entries]};
 }
 if(travelling||g.world.currentCity!==office.cityId||admin.treasury[office.state]<officeSalary||!Number.isFinite(g.character.wealth)||g.character.wealth+officeSalary-g.character.wealth!==officeSalary)return g;
 return {...g,character:{...g.character,wealth:g.character.wealth+officeSalary},world:{...g.world,historicalAdministration:{...admin,treasury:{...admin.treasury,[office.state]:admin.treasury[office.state]-officeSalary}}},entries:[entry(g,`За общинную службу в ${cities[office.cityId].name} выплачено ${officeSalary} припаса из игровой казны «${administrationNames[office.state]}».`),...g.entries]};
}

/** Work is distinct from salary and can be done once per person per year, even after reappointment. */
export function historicalOfficeWorkError(g:Game):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Служба этой эпохи ещё не реализована.';
 const admin=g.world.historicalAdministration,office=admin?.office;if(!admin||!office||office.personId!==g.family.playerId)return 'Сначала поступите на общинную службу.';
 if(historicalStateAt(g.year,office.cityId)!==office.state)return 'Период службы закончился.';
 if(g.world.currentCity!==office.cityId)return 'Работа доступна только в городе службы.';
 if(admin.lastOfficeWork?.personId===g.family.playerId&&admin.lastOfficeWork.year===g.year)return 'В этом году вы уже выполнили общинную работу.';
 if(g.character.stats.energy<officeWorkEnergy)return `Для работы нужно ${officeWorkEnergy} сил.`;
 if(g.character.education>=1000000&&!g.family.members.some(p=>p.currentCity===office.cityId&&p.deathYear===undefined&&p.character.stats.health>0&&p.character.stats.happiness<100))return 'Знания и счастье местных родственников уже достигли игрового предела этого действия.';
 return undefined;
}
export function historicalOfficeWork(g:Game):{game:Game;error?:string} {
 const error=historicalOfficeWorkError(g);if(error)return {game:g,error};
 const admin=g.world.historicalAdministration!,office=admin.office!,affected:string[]=[];
 const members=g.family.members.map(p=>{
  if(p.currentCity!==office.cityId||p.deathYear!==undefined||p.character.stats.health<=0||p.character.stats.happiness>=100)return p;
  affected.push(p.id);return {...p,character:{...p.character,stats:{...p.character.stats,happiness:Math.min(100,p.character.stats.happiness+2)}}};
 });
 const educationGain=g.character.education<1000000?Math.min(1,1000000-g.character.education):0;
 const log=entry(g,`Вы выполняете условную общинную работу в ${cities[office.cityId].name}: силы −${officeWorkEnergy}, знания +${educationGain}; счастье ${affected.length} местных родственников +до 2. Это игровая абстракция.`);
 return {game:{...g,character:{...g.character,education:g.character.education+educationGain,stats:{...g.character.stats,energy:g.character.stats.energy-officeWorkEnergy}},family:{...g.family,members},world:{...g.world,historicalAdministration:{...admin,lastOfficeWork:{personId:g.family.playerId,year:g.year}}},entries:[{...log,personIds:[g.family.playerId,...affected]},...g.entries]}};
}
