import type {Person} from './types';

type GraphNode={person:Person;x:number;y:number;role:'parent'|'focus'|'spouse'|'child'};
type GraphLink={from:string;to:string;kind:'birth'|'adopted'|'marriage'};
/** A bounded, focus-centred view: only direct parents, spouses and children are shown. */
export function familyGraph(person:Person,parents:Person[],spouses:Person[],children:Person[]) {
 const width=Math.max(520,Math.max(parents.length,spouses.length+1,children.length)*170);
 const position=(items:Person[],y:number,role:GraphNode['role']):GraphNode[]=>items.map((p,i)=>({person:p,x:(i+1)*width/(items.length+1),y,role}));
 const nodes=[...position(parents,35,'parent'),...position([person,...spouses],135,'focus').map((node,i)=>({...node,role:i===0?'focus' as const:'spouse' as const})),...position(children,235,'child')];
 const links:GraphLink[]=[...parents.map(p=>({from:p.id,to:person.id,kind:person.parentage})),...spouses.map(p=>({from:person.id,to:p.id,kind:'marriage' as const})),...children.map(p=>({from:person.id,to:p.id,kind:p.parentage}))];
 return {width,height:300,nodes,links};
}
