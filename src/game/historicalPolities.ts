/** Approximate historical reference intervals, not simulated governments or city ownership. */
export type HistoricalPolity = {
 id:string; name:string; kind:'государство'|'городские государства'|'историческая область';
 from:number; to:number; region:string; description:string; source:{title:string;url:string};
};
export const historicalPolities:readonly HistoricalPolity[]=[
 {id:'egypt',name:'Древний Египет',kind:'историческая область',from:-3000,to:-1001,region:'Долина Нила',description:'Египетские государства и области на протяжении эпохи. Власть и степень объединения менялись; это не непрерывное единое государство.',source:{title:'Britannica: Ancient Egypt',url:'https://www.britannica.com/place/ancient-Egypt'}},
 {id:'sumer',name:'Ранние города Шумера',kind:'городские государства',from:-3000,to:-2335,region:'Южная Месопотамия',description:'Независимые и соперничающие городские центры, в том числе Ур, Урук и Лагаш. После появления Аккада города не исчезли; граница здесь лишь ограничивает данную справочную карточку.',source:{title:'Britannica: Sumer',url:'https://www.britannica.com/place/Sumer'}},
 {id:'akkad',name:'Аккадское государство',kind:'государство',from:-2334,to:-2154,region:'Месопотамия',description:'Династия, связанная с Саргоном Аккадским; её власть расширялась и менялась. Датировка условна, границы не показаны.',source:{title:'Britannica: Sargon',url:'https://www.britannica.com/biography/Sargon'}},
 {id:'ur3',name:'Государство III династии Ура',kind:'государство',from:-2112,to:-2004,region:'Южная Месопотамия',description:'Династия Ура при Ур-Намму и его преемниках. Датировка приблизительна и зависит от используемой хронологии.',source:{title:'Britannica: Ur-Nammu',url:'https://www.britannica.com/biography/Ur-Nammu'}},
 {id:'elam',name:'Элам',kind:'историческая область',from:-3000,to:-1001,region:'Юго-запад Иранского нагорья',description:'Области и государства Элама, связанные с Сузами. Политическая независимость и власть менялись; карточка не утверждает непрерывного существования единого царства.',source:{title:'Britannica: Elam',url:'https://www.britannica.com/place/Elam'}},
 {id:'byblos',name:'Библ и побережье Леванта',kind:'историческая область',from:-3000,to:-1001,region:'Восточное Средиземноморье',description:'Библ — древнее прибрежное поселение с длительными торговыми связями. Это справка о местности, а не непрерывное независимое государство.',source:{title:'UNESCO: Byblos',url:'https://whc.unesco.org/en/list/295/'}},
 {id:'indus',name:'Городская цивилизация Инда',kind:'историческая область',from:-2500,to:-1700,region:'Долина Инда',description:'Приблизительный период городской цивилизации, в которую входил Мохенджо-Даро. Политическое устройство и точные границы не реконструированы; карточка не утверждает существование единого государства.',source:{title:'Britannica: Mohenjo-daro',url:'https://kids.britannica.com/students/article/Mohenjo-daro/601116'}}
];
/** Empty outside the explicitly supported era. Inclusive boundaries, with no year zero. */
export function politiesAt(year:number):readonly HistoricalPolity[] {
 if(!Number.isInteger(year)||year< -3000||year> -1001)return [];
 return historicalPolities.filter(p=>p.from<=year&&year<=p.to);
}
