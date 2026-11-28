import type {Family} from './types';

/** Checks identity, allocation and known ancestry. Unknown historical references are preserved. */
export function validFamilyGraph(family:Family):boolean {
 if(!Number.isSafeInteger(family.nextId)||family.nextId<1)return false;
 const nodes=[{id:family.playerId,parentIds:family.parentIds},...family.members];
 const ids=new Set<string>();
 for(const person of nodes){
  if(typeof person.id!=='string'||!person.id||ids.has(person.id)||!Array.isArray(person.parentIds))return false;
  ids.add(person.id);
  const generated=/^p([1-9]\d*)$/.exec(person.id);
  if(generated){const number=Number(generated[1]);if(!Number.isSafeInteger(number)||number>=family.nextId)return false;}
  if(person.parentIds.some(id=>typeof id!=='string'||!id||id===person.id)||new Set(person.parentIds).size!==person.parentIds.length)return false;
 }
 // Kahn's algorithm avoids recursion on very long dynasties. External parents are not invented or dropped.
 const children=new Map<string,string[]>(),indegree=new Map(nodes.map(p=>[p.id,0]));
 for(const person of nodes)for(const parent of person.parentIds){if(!ids.has(parent))continue;const list=children.get(parent)||[];list.push(person.id);children.set(parent,list);indegree.set(person.id,indegree.get(person.id)!+1);}
 const queue=nodes.filter(p=>indegree.get(p.id)===0).map(p=>p.id);let visited=0;
 for(let i=0;i<queue.length;i++){const id=queue[i];visited++;for(const child of children.get(id)||[]){const next=indegree.get(child)!-1;indegree.set(child,next);if(next===0)queue.push(child);}}
 return visited===nodes.length;
}
