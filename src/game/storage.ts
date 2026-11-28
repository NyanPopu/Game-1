import type {Game} from './types';
import {initialFamily} from './family';
import {inferMarriages} from './genealogy';
import {initialEconomy, careers, assets} from './economy';
const key=(slot:number)=>`dynasty.save.${slot}`;
export function hasSave(slot:number):boolean {try{return localStorage.getItem(key(slot))!==null}catch{return false}}
export function save(slot:number,game:Game):boolean {try{localStorage.setItem(key(slot),JSON.stringify({version:1,savedAt:new Date().toISOString(),game})); return true}catch{return false}}
export function load(slot:number):Game|null {try{const raw=localStorage.getItem(key(slot)); if(!raw)return null; const data=JSON.parse(raw); const g=data.game; if(data.version!==1||g?.version!==1||!Number.isInteger(g.year)||g.year===0||!Number.isInteger(g.seed)||!Number.isInteger(g.actionsToday)||!Number.isInteger(g.day)||g.day<1||g.day>360||typeof g.character?.firstName!=='string'||!g.character?.stats||!Array.isArray(g.entries))return null;
 // Version 1 saves created before the family module are migrated on load.
 if(g.family===undefined)g.family=initialFamily(g.character);
 if(typeof g.family.playerId!=='string'||!Array.isArray(g.family.members)||!Array.isArray(g.family.parentIds)||!Number.isInteger(g.family.nextId)||!Number.isInteger(g.family.generation)||!(g.family.spouseId===null||typeof g.family.spouseId==='string')||!(g.family.lastBirthYear===null||Number.isInteger(g.family.lastBirthYear))||!(g.family.playerDeathYear===null||Number.isInteger(g.family.playerDeathYear)))return null;
 if(g.economy===undefined)g.economy=initialEconomy();
 if(!g.economy || !(g.economy.career===null || Object.hasOwn(careers,g.economy.career)) || !Number.isInteger(g.economy.experience) || g.economy.experience<0 || !Number.isInteger(g.economy.nextAssetId) || !Array.isArray(g.economy.assets) || !g.economy.assets.every((a:any)=>a && Number.isInteger(a.id) && Object.hasOwn(assets,a.kind) && Number.isInteger(a.acquiredYear)) || !(g.economy.lastWorkYear===null||Number.isInteger(g.economy.lastWorkYear)) || !(g.economy.lastWorkDay===null||Number.isInteger(g.economy.lastWorkDay)))return null;
 // Existing version 1 saves predate dynasty metadata and marriage records.
 if(g.family.dynasty===undefined)g.family.dynasty={name:g.character.lastName,motto:'Пусть живёт наша история',emblem:'☼',founderId:'p1'};
 if(g.family.marriages===undefined)g.family.marriages=inferMarriages(g);
 if(!g.family.dynasty || typeof g.family.dynasty.name!=='string' || typeof g.family.dynasty.motto!=='string' || typeof g.family.dynasty.emblem!=='string' || typeof g.family.dynasty.founderId!=='string' || !Array.isArray(g.family.marriages) || !g.family.marriages.every((m:any)=>m && Array.isArray(m.spouseIds) && m.spouseIds.length===2 && m.spouseIds.every((id:any)=>typeof id==='string') && (m.year===null||Number.isInteger(m.year))))return null;
 const validCharacter=(c:any)=>c && typeof c.firstName==='string' && typeof c.lastName==='string' && typeof c.origin==='string' && Number.isInteger(c.bornYear) && Number.isInteger(c.bornDay) && Number.isFinite(c.wealth) && Number.isFinite(c.education) && c.stats && ['health','happiness','intelligence','strength','energy'].every(k=>Number.isFinite(c.stats[k]) && c.stats[k]>=0 && c.stats[k]<=100);
 if(!validCharacter(g.character)||!g.entries.every((e:any)=>e && typeof e.text==='string' && typeof e.date==='string' && typeof e.category==='string' && (e.personIds===undefined || (Array.isArray(e.personIds) && e.personIds.every((id:any)=>typeof id==='string'))))||!g.family.members.every((p:any)=>p && typeof p.id==='string' && validCharacter(p.character) && Array.isArray(p.parentIds) && p.parentIds.every((id:any)=>typeof id==='string') && (p.spouseId===null||typeof p.spouseId==='string') && typeof p.occupation==='string' && (p.deathYear===undefined||Number.isInteger(p.deathYear)) && Number.isInteger(p.generation) && Number.isFinite(p.relation)))return null;
 return g as Game}catch{return null}}
export function remove(slot:number){localStorage.removeItem(key(slot))}
