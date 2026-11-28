import type {Game,Person,SocialTie} from './types';
import {link} from './social';
import {supportedWorld} from './world';

/** Annual aggregate interactions between NPC relatives, not a model of conversations or consent. */
export function npcSocialYear(g:Game,excluded:ReadonlySet<string>=new Set()):Game {
 if(!supportedWorld(g.year))return g;
 const alive=new Map(g.family.members.filter(p=>p.deathYear===undefined&&p.character.stats.health>0&&!excluded.has(p.id)).map(p=>[p.id,p]));
 const pairs=new Map<string,[Person,Person]>();
 for(const p of alive.values()){
  for(const id of [...p.parentIds,...(p.spouseId?[p.spouseId]:[])]){
   const other=alive.get(id);if(!other||other.id===p.id)continue;
   if(p.currentCity!=null&&other.currentCity!=null&&p.currentCity!==other.currentCity)continue;
   const [a,b]=p.id<other.id?[p,other]:[other,p];pairs.set(JSON.stringify([a.id,b.id]),[a,b]);
  }
 }
 let social=g.social,entries=g.entries;
 const happier=new Map<string,number>();
 for(const [a,b] of pairs.values()){
  const hash=Array.from(a.id+'|'+b.id).reduce((n,ch)=>(n*31+ch.charCodeAt(0))%997,0);
  if((g.seed+hash)%23!==0)continue;
  social=link(social,a.id,b.id,40);
  const tie=social.ties.find(t=>t.a===a.id&&t.b===b.id)!;
  const text=`${a.character.firstName} ${a.character.lastName} и ${b.character.firstName} ${b.character.lastName} самостоятельно проводят время вместе.`;
  const next:SocialTie={...tie,score:Math.min(100,tie.score+2),lastInteraction:{year:g.year,day:g.day},memories:[{year:g.year,day:g.day,actorId:a.id,action:'talk' as const,text},...tie.memories].slice(0,10)};
  social={ties:social.ties.map(t=>t.a===a.id&&t.b===b.id?next:t)};
  happier.set(a.id,(happier.get(a.id)??0)+1);happier.set(b.id,(happier.get(b.id)??0)+1);
  entries=[{date:`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`,category:'ОТНОШЕНИЯ',text,personIds:[a.id,b.id]},...entries];
 }
 if(!happier.size)return g;
 return {...g,social,entries,family:{...g.family,members:g.family.members.map(p=>happier.has(p.id)?{...p,character:{...p.character,stats:{...p.character.stats,happiness:Math.min(100,p.character.stats.happiness+happier.get(p.id)!)}}}:p)}};
}
