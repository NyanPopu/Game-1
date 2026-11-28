import type {Game} from './types';
import {initialFamily,isDescendant} from './family';
import {validFamilyGraph} from './familyIntegrity';
import {inferMarriages} from './genealogy';
import {initialEconomy, careers, assets} from './economy';
import {tradeGoods} from './trade';
import {initialWorld, cities, cityForOrigin} from './world';
import {initialEvents,lifeEvents} from './lifeEvents';
import {initialAchievements,reconcileAchievements,achievementDefinitions} from './achievements';
import {initialSocial,socialActions} from './social';
const key=(slot:number)=>`dynasty.save.${slot}`;
export function hasSave(slot:number):boolean {try{return localStorage.getItem(key(slot))!==null}catch{return false}}
// FNV-1a detects accidental corruption, not malicious tampering or authenticity.
function checksum(text:string):string {let h=0x811c9dc5;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(16).padStart(8,'0');}
export function encodeSave(game:Game):string {const payload=JSON.stringify(game);return JSON.stringify({version:2,savedAt:new Date().toISOString(),payload,checksum:checksum(payload)});}
export function readSlotRaw(slot:number):string|null {try{return localStorage.getItem(key(slot))}catch{return null}}
export function save(slot:number,game:Game):boolean {try{localStorage.setItem(key(slot),encodeSave(game));return true}catch{return false}}
export function load(slot:number):Game|null {const raw=readSlotRaw(slot);return raw===null?null:decodeSave(raw);}
export function decodeSave(raw:string):Game|null {try{const data=JSON.parse(raw);let g:any;
 if(data?.version===1)g=data.game;
 else if(data?.version===2 && typeof data.payload==='string' && typeof data.checksum==='string' && checksum(data.payload)===data.checksum)g=JSON.parse(data.payload);
 else return null;
 if(g?.version!==1||!Number.isInteger(g.year)||g.year===0||!Number.isInteger(g.seed)||!Number.isInteger(g.actionsToday)||!Number.isInteger(g.day)||g.day<1||g.day>360||typeof g.character?.firstName!=='string'||!g.character?.stats||!Array.isArray(g.entries))return null;
 // Version 1 saves created before the family module are migrated on load.
 if(g.family===undefined)g.family=initialFamily(g.character);
 if(g.family && g.family.designatedHeirId===undefined)g.family.designatedHeirId=null;
 if(g.family && g.family.parentage===undefined)g.family.parentage='birth';
 if(g.family && g.family.lastAdoptionYear===undefined)g.family.lastAdoptionYear=null;
 if(Array.isArray(g.family?.members))for(const person of g.family.members){if(person && person.parentage===undefined)person.parentage='birth';if(person && person.currentCity===undefined)person.currentCity=null;}
 if(typeof g.family.playerId!=='string'||!Array.isArray(g.family.members)||!Array.isArray(g.family.parentIds)||!['birth','adopted'].includes(g.family.parentage)||!(g.family.lastAdoptionYear===null||Number.isInteger(g.family.lastAdoptionYear))||!Number.isInteger(g.family.nextId)||!Number.isInteger(g.family.generation)||!(g.family.spouseId===null||typeof g.family.spouseId==='string')||!(g.family.lastBirthYear===null||Number.isInteger(g.family.lastBirthYear))||!(g.family.playerDeathYear===null||Number.isInteger(g.family.playerDeathYear)))return null;
 if(g.economy===undefined)g.economy=initialEconomy();
 if(g.economy && g.economy.reserve===undefined)g.economy.reserve=0;
 if(g.economy?.npcMarket!==undefined&&typeof g.economy.npcMarket!=='boolean')return null;
 if(g.economy?.npcSustenance!==undefined&&typeof g.economy.npcSustenance!=='boolean')return null;
 if(g.economy?.sustenance!==undefined&&typeof g.economy.sustenance!=='boolean')return null;
 if(!Number.isSafeInteger(g.economy?.reserve)||g.economy.reserve<0||g.economy.reserve>1000000)return null;
 if(!g.economy || !(g.economy.career===null || Object.hasOwn(careers,g.economy.career)) || !Number.isInteger(g.economy.experience) || g.economy.experience<0 || !Number.isInteger(g.economy.nextAssetId) || !Array.isArray(g.economy.assets) || !g.economy.assets.every((a:any)=>a && Number.isInteger(a.id) && Object.hasOwn(assets,a.kind) && Number.isInteger(a.acquiredYear)) || !(g.economy.lastWorkYear===null||Number.isInteger(g.economy.lastWorkYear)) || !(g.economy.lastWorkDay===null||Number.isInteger(g.economy.lastWorkDay)))return null;
 const caravan=g.economy.caravan;
 if(caravan!==undefined&&caravan!==null&&(!caravan||typeof caravan.sentBy!=='string'||!Number.isInteger(caravan.startedYear)||caravan.startedYear< -3000||caravan.startedYear> -1001||caravan.startedYear>g.year||!Object.hasOwn(cities,caravan.origin)||!Object.hasOwn(cities,caravan.destination)||caravan.origin===caravan.destination||!Object.hasOwn(tradeGoods,caravan.good)||!Number.isSafeInteger(caravan.quantity)||caravan.quantity<1||caravan.quantity>30||!['outbound','returning','stranded'].includes(caravan.phase)||!Number.isSafeInteger(caravan.daysRemaining)||!Number.isSafeInteger(caravan.proceeds)||caravan.proceeds<0||(caravan.phase==='stranded'?(caravan.daysRemaining!==0||caravan.proceeds!==0):(caravan.daysRemaining<1||caravan.daysRemaining>200))||(caravan.phase==='outbound'&&caravan.proceeds!==0)))return null;
 // Asset identifiers are used as keys and targets for mutations. Never silently repair
 // collisions: doing so could assign a different owner/history to an existing object.
 if(!Number.isSafeInteger(g.economy.nextAssetId)||g.economy.nextAssetId<1)return null;
 const assetIds=new Set<number>();
 for(const asset of g.economy.assets){
  if(!Number.isSafeInteger(asset.id)||asset.id<1||asset.id>=g.economy.nextAssetId||assetIds.has(asset.id))return null;
  assetIds.add(asset.id);
 }
 if(g.economy.cargo===undefined)g.economy.cargo={grain:0,linen:0,pottery:0,clay:0};
 // Only the exact old cargo shape receives the new good; malformed cargo is not repaired.
 if(g.economy.cargo && typeof g.economy.cargo==='object' && !Array.isArray(g.economy.cargo) && Object.keys(g.economy.cargo).length===3 && ['grain','linen','pottery'].every(k=>Object.hasOwn(g.economy.cargo,k)))g.economy.cargo.clay=0;
 if(!g.economy.cargo || typeof g.economy.cargo!=='object' || Array.isArray(g.economy.cargo) || Object.keys(g.economy.cargo).length!==4 || !Object.keys(tradeGoods).every(k=>Number.isInteger(g.economy.cargo[k])&&g.economy.cargo[k]>=0) || Object.values(g.economy.cargo).reduce((sum:number,n:any)=>sum+n,0)>30)return null;
 if(g.events===undefined)g.events=initialEvents();
 if(!g.events || !Array.isArray(g.events.recent) || g.events.recent.length>3 || !g.events.recent.every((id:any)=>typeof id==='string' && lifeEvents.some(e=>e.id===id)) || !(g.events.pending===null || (typeof g.events.pending?.id==='string' && Number.isInteger(g.events.pending.year) && g.events.pending.year===g.year && lifeEvents.some(e=>e.id===g.events.pending.id))) || (g.events.pending!==null && g.family.playerDeathYear!==null))return null;
 if(g.world===undefined)g.world=initialWorld(g.year,g.character.origin);
 if(g.world && g.world.lastTreatment===undefined)g.world.lastTreatment=null;
 if(g.world && g.world.currentCity===undefined)g.world.currentCity=cityForOrigin(g.character.origin);
 if(g.world && !Object.hasOwn(cities,g.world.currentCity))return null;
 for(const asset of g.economy.assets) {if(asset.level===undefined)asset.level=0; if(!Number.isInteger(asset.level)||asset.level<0||asset.level>3)return null; if(asset.cityId===undefined)asset.cityId=null; if(asset.cityId!==null&&!Object.hasOwn(cities,asset.cityId))return null; if(asset.lastHarvestYear!==undefined&&(!Number.isInteger(asset.lastHarvestYear)||asset.lastHarvestYear===0||asset.lastHarvestYear<asset.acquiredYear||asset.lastHarvestYear>g.year||asset.kind!=='field'))return null; if(asset.lastProductionYear!==undefined&&(!Number.isInteger(asset.lastProductionYear)||asset.lastProductionYear===0||asset.lastProductionYear<asset.acquiredYear||asset.lastProductionYear>g.year||asset.kind==='field'))return null;}
 if(Array.isArray(g.world?.cities))for(const city of g.world.cities){if(city && city.infrastructure===undefined)city.infrastructure={irrigation:0,market:0,shrine:0,healing:0};else if(city?.infrastructure && city.infrastructure.healing===undefined)city.infrastructure.healing=0;}
 if(Array.isArray(g.world?.cities))for(const city of g.world.cities){if(city.controller!==undefined&&!['nile','mesopotamia'].includes(city.controller))return null;if(city.marketStock!==undefined&&(!city.marketStock||typeof city.marketStock!=='object'||Array.isArray(city.marketStock)||Object.keys(city.marketStock).length!==4||!['grain','linen','pottery','clay'].every(k=>Number.isInteger(city.marketStock[k])&&city.marketStock[k]>=0&&city.marketStock[k]<=100)))return null;if(city.defenseYear!==undefined&&(!Number.isInteger(city.defenseYear)||city.defenseYear===0||city.defenseYear<g.world.initializedYear||city.defenseYear>g.year+1))return null;if(city.policy!==undefined&&!['balanced','harvest','commerce'].includes(city.policy))return null;if(city.lastPolicyYear!==undefined&&(!Number.isInteger(city.lastPolicyYear)||city.lastPolicyYear===0||city.lastPolicyYear>g.year||city.lastPolicyYear<g.world.initializedYear))return null;}
 const entryValid=(e:any)=>e && typeof e.text==='string' && typeof e.date==='string' && typeof e.category==='string' && (e.personIds===undefined || (Array.isArray(e.personIds) && e.personIds.every((id:any)=>typeof id==='string')));
 if(Array.isArray(g.world?.newspapers) && g.world.newspapers.some((p:any)=>p && p.entryIds===undefined && Array.isArray(p.entries))){
  const fingerprint=(e:any)=>JSON.stringify([e.date,e.category,e.text,e.personIds??null]);
  const ids=new Map<string,number[]>();
  for(let index=0;index<g.entries.length;index++){const e=g.entries[index];if(!entryValid(e))return null;const key=fingerprint(e);const list=ids.get(key)||[];list.push(g.entries.length-1-index);ids.set(key,list);}
  for(const paper of g.world.newspapers){
   if(paper?.entryIds!==undefined)continue;
   if(!Array.isArray(paper?.entries))return null;
   const used=new Map<string,number>();const refs:number[]=[];
   for(const entry of paper.entries){if(!entryValid(entry))return null;const key=fingerprint(entry),offset=used.get(key)||0,ref=ids.get(key)?.[offset];if(ref===undefined)return null;refs.push(ref);used.set(key,offset+1);}
   paper.entryIds=refs;delete paper.entries;
  }
 }
 if(!g.world || !Number.isInteger(g.world.initializedYear) || !Array.isArray(g.world.cities) || g.world.cities.length!==3 || !g.world.cities.every((c:any)=>c && Object.hasOwn(cities,c.id) && Number.isInteger(c.population) && c.population>=0 && c.infrastructure && ['irrigation','market','shrine','healing'].every(k=>Number.isInteger(c.infrastructure[k])&&c.infrastructure[k]>=0&&c.infrastructure[k]<=3)) || new Set(g.world.cities.map((c:any)=>c.id)).size!==3 || !Array.isArray(g.world.newspapers) || !g.world.newspapers.every((p:any)=>p && Number.isInteger(p.year) && Object.hasOwn(cities,p.cityId) && Number.isInteger(p.population) && Array.isArray(p.entryIds) && p.entryIds.every((id:any)=>Number.isInteger(id)&&id>=0&&id<g.entries.length && entryValid(g.entries[g.entries.length-1-id]) && g.entries[g.entries.length-1-id].category!=='НОВЫЙ ДЕНЬ' && g.entries[g.entries.length-1-id].date.endsWith(`· ${p.year<0?`${Math.abs(p.year)} г. до н. э.`:`${p.year} г. н. э.`}`)) && new Set(p.entryIds).size===p.entryIds.length))return null;
 const politics=g.world.politics;
 if(politics===undefined&&g.world.cities.some((city:any)=>city.controller!==undefined))return null;
 if(politics!==undefined&&(!politics||!Number.isInteger(politics.startedYear)||politics.startedYear===0||politics.startedYear>g.year||politics.startedYear<g.world.initializedYear||!Number.isInteger(politics.relation)||politics.relation<0||politics.relation>100||!Number.isInteger(politics.warYears)||politics.warYears<0||politics.warYears>3||!politics.treasury||!['nile','mesopotamia'].every(k=>Number.isSafeInteger(politics.treasury[k])&&politics.treasury[k]>=0&&politics.treasury[k]<=1000000)||!(politics.allegiance===null||(politics.allegiance?.personId===g.family.playerId&&['nile','mesopotamia'].includes(politics.allegiance?.polity)))||!(politics.lastActionYear===null||(Number.isInteger(politics.lastActionYear)&&politics.lastActionYear!==0&&politics.lastActionYear>=politics.startedYear&&politics.lastActionYear<=g.year))))return null;
 if(politics!==undefined&&((politics.forces!==undefined&&(!politics.forces||!['nile','mesopotamia'].every(k=>Number.isSafeInteger(politics.forces[k])&&politics.forces[k]>=0&&politics.forces[k]<=1000)))||(politics.lastService!==undefined&&(!politics.lastService||typeof politics.lastService.personId!=='string'||!Number.isInteger(politics.lastService.year)||politics.lastService.year===0||politics.lastService.year<politics.startedYear||politics.lastService.year>g.year))))return null;
 const epidemics=g.world.epidemics;
 if(epidemics!==undefined&&(!epidemics||!Number.isInteger(epidemics.startedYear)||epidemics.startedYear===0||epidemics.startedYear<g.world.initializedYear||epidemics.startedYear>g.year||!epidemics.outbreaks||!epidemics.lastResponse||Object.keys(epidemics.outbreaks).length!==3||Object.keys(epidemics.lastResponse).length!==3||!['nekhen','memphis','uruk'].every(k=>Number.isInteger(epidemics.outbreaks[k])&&epidemics.outbreaks[k]>=0&&epidemics.outbreaks[k]<=2&&(epidemics.lastResponse[k]===null||(Number.isInteger(epidemics.lastResponse[k])&&epidemics.lastResponse[k]!==0&&epidemics.lastResponse[k]>=epidemics.startedYear&&epidemics.lastResponse[k]<=g.year)))))return null;
 // Existing version 1 saves predate dynasty metadata and marriage records.
 if(g.family.dynasty===undefined)g.family.dynasty={name:g.character.lastName,motto:'Пусть живёт наша история',emblem:'☼',founderId:'p1'};
 if(g.family.marriages===undefined)g.family.marriages=inferMarriages(g);
 if(!g.family.dynasty || typeof g.family.dynasty.name!=='string' || typeof g.family.dynasty.motto!=='string' || typeof g.family.dynasty.emblem!=='string' || typeof g.family.dynasty.founderId!=='string' || !Array.isArray(g.family.marriages) || !g.family.marriages.every((m:any)=>m && Array.isArray(m.spouseIds) && m.spouseIds.length===2 && m.spouseIds.every((id:any)=>typeof id==='string') && (m.year===null||Number.isInteger(m.year))))return null;
 const validCharacter=(c:any)=>c && typeof c.firstName==='string' && typeof c.lastName==='string' && typeof c.origin==='string' && Number.isInteger(c.bornYear) && Number.isInteger(c.bornDay) && Number.isFinite(c.wealth) && Number.isFinite(c.education) && c.stats && ['health','happiness','intelligence','strength','energy'].every(k=>Number.isFinite(c.stats[k]) && c.stats[k]>=0 && c.stats[k]<=100);
 if(!validCharacter(g.character)||!g.entries.every((e:any)=>e && typeof e.text==='string' && typeof e.date==='string' && typeof e.category==='string' && (e.personIds===undefined || (Array.isArray(e.personIds) && e.personIds.every((id:any)=>typeof id==='string'))))||!g.family.members.every((p:any)=>p && typeof p.id==='string' && (p.currentCity===null||Object.hasOwn(cities,p.currentCity)) && validCharacter(p.character) && ['birth','adopted'].includes(p.parentage) && Array.isArray(p.parentIds) && p.parentIds.every((id:any)=>typeof id==='string') && (p.spouseId===null||typeof p.spouseId==='string') && typeof p.occupation==='string' && (p.deathYear===undefined||Number.isInteger(p.deathYear)) && (p.lastMentoredYear===undefined||(Number.isInteger(p.lastMentoredYear)&&p.lastMentoredYear!==0)) && (p.lastCareYear===undefined||(Number.isInteger(p.lastCareYear)&&p.lastCareYear!==0&&p.lastCareYear>=p.character.bornYear&&p.lastCareYear<=g.year)) && Number.isInteger(p.generation) && Number.isFinite(p.relation)))return null;
 if(!validFamilyGraph(g.family))return null;
 if(g.family.designatedHeirId!==null && (typeof g.family.designatedHeirId!=='string' || !g.family.members.some((p:any)=>p.id===g.family.designatedHeirId) || !isDescendant(g,g.family.designatedHeirId)))return null;
 if(g.social===undefined)g.social=initialSocial(g.family);
 const personIds=new Set<string>([g.family.playerId,...g.family.members.map((p:any)=>p.id)]);
 if(politics?.lastService&&!personIds.has(politics.lastService.personId))return null;
 if(caravan&&!personIds.has(caravan.sentBy))return null;
 const treatment=g.world.lastTreatment;
 if(treatment!==null && (!treatment||typeof treatment.personId!=='string'||!personIds.has(treatment.personId)||!Number.isInteger(treatment.year)||treatment.year===0||treatment.year>g.year||!Number.isInteger(treatment.day)||treatment.day<1||treatment.day>360||(treatment.year===g.year&&treatment.day>g.day)))return null;
 if(!g.social || !Array.isArray(g.social.ties) || !g.social.ties.every((t:any)=>t && typeof t.a==='string' && typeof t.b==='string' && t.a<t.b && personIds.has(t.a) && personIds.has(t.b) && Number.isInteger(t.score) && t.score>=0 && t.score<=100 && (t.lastInteraction===null || (Number.isInteger(t.lastInteraction?.year) && t.lastInteraction.year!==0 && Number.isInteger(t.lastInteraction.day) && t.lastInteraction.day>=1 && t.lastInteraction.day<=360)) && Array.isArray(t.memories) && t.memories.length<=10 && t.memories.every((m:any)=>m && Number.isInteger(m.year) && m.year!==0 && Number.isInteger(m.day) && m.day>=1 && m.day<=360 && (m.actorId===t.a||m.actorId===t.b) && Object.hasOwn(socialActions,m.action) && typeof m.text==='string')) || new Set(g.social.ties.map((t:any)=>JSON.stringify([t.a,t.b]))).size!==g.social.ties.length)return null;
 const legacyAchievements=g.achievements===undefined;
 if(legacyAchievements){const founder=g.family.playerId===g.family.dynasty.founderId?g.character:g.family.members.find((p:any)=>p.id===g.family.dynasty.founderId)?.character;g.achievements=initialAchievements(founder?.bornYear??g.year,g.world.currentCity,g.family.dynasty.founderId);}
 const a=g.achievements,knownIds=new Set(achievementDefinitions.map(d=>d.id));
 if(!a || !Number.isInteger(a.foundedYear) || a.foundedYear===0 || !Array.isArray(a.visited) || a.visited.length<1 || !a.visited.every((id:any)=>Object.hasOwn(cities,id)) || new Set(a.visited).size!==a.visited.length || !Array.isArray(a.unlocked) || !a.unlocked.every((r:any)=>r && knownIds.has(r.id) && (r.year===null||(Number.isInteger(r.year)&&r.year!==0)) && (r.personId===null||typeof r.personId==='string')) || new Set(a.unlocked.map((r:any)=>r.id)).size!==a.unlocked.length)return null;
 return (legacyAchievements?reconcileAchievements(g,true):g) as Game}catch{return null}}
export type SlotInspection = {status:'empty'|'valid'|'invalid'|'unavailable';raw?:string;game?:Game};
export function inspectSlot(slot:number):SlotInspection {try{const raw=localStorage.getItem(key(slot));if(raw===null)return {status:'empty'};const game=decodeSave(raw);return game?{status:'valid',raw,game}:{status:'invalid',raw};}catch{return {status:'unavailable'}}}
export function remove(slot:number):boolean {try{localStorage.removeItem(key(slot));return true}catch{return false}}
