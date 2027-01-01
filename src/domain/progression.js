import {phases} from "../data/roadmap.js";
import {studyModel} from "./study.js";

export const tracks = [
  ["Среда и поставка",["p0","p11"],"gear"],
  ["Язык Java",["p1","p2","p3","p4"],"java"],
  ["Данные",["p5","p6","p9"],"data"],
  ["Веб и API",["p7","p8"],"web"],
  ["Качество кода",["p10","p12"],"shield"],
];
export const ranks = [
  ["Новичок","Начало пути",[]],
  ["Разработчик Java","Окружение и основы Java",["p0","p1"]],
  ["Разработчик API","Консольный релиз, HTTP и Spring",["B01","p7","p8"]],
  ["Инженер сервисов","Контракт API, хранение и тесты",["B02","p9","p10"]],
  ["Инженер релиза","Назначение задач, CI и чужой код",["B03","p11","p12"]],
  ["Самостоятельный инженер","Все зачёты и выпуск проекта",["release",...phases.map(p=>p.id)]],
];
export const trackOf = id=>tracks.find(([,ids])=>ids.includes(id));
export const checkpointXP = p=>p.id==="p0"?100: p.deps.length>1?180:130;
export function ticketXP(t) {
  const n=Number(t.id.slice(1));
  return t.boss ? 150+n*50 : 50+10*Math.floor((n-1)/3);
}
export function progression(state,model,study=studyModel(state,model)) {
  const entries=[];
  const add=(id,label,xp,ts,icon)=>entries.push({id,label,xp,ts:typeof ts==="string"?ts:"",icon});
  const awards=[];
  function award(category,label,icon,events,total,reason) {
    const ordered=events.slice().sort((a,b)=>a.ts.localeCompare(b.ts));
    awards.push({category,label,icon,count:Math.min(total,events.length),total,reason,
      unlocked:events.length>=total,ts:ordered[total-1]?.ts});
  }
  const opened=phases.filter(model.prereqsMet).map(p=>p.id);
  for(const p of phases) {
    if(model.checkpointValid(p.id)) add(p.id,p.title+" · зачёт",checkpointXP(p),state.checkpoint[p.id].ts,trackOf(p.id)[2]);
    const first=state.reviews[p.id]?.find(r=>r.outcome==="solo" && r.response.trim() && !r.hint);
    if(first) add("quiz-"+p.id,p.title+" · самостоятельный ответ",20,first.ts,"book");
  }
  const fixed=new Set();
  for(const row of [...state.mistakes].reverse()) {
    const key=row.phase||"general";
    if(fixed.has(key)||!row.resolved||!row.fix?.trim()||!row.verify?.trim()||!row.text?.trim()) continue;
    fixed.add(key);
    add("fix-"+key,"Исправление · "+(phases.find(p=>p.id===key)?.title||"Общий журнал"),25,row.resolvedAt,"gear");
  }
  const done=study.backlog.filter(x=>x.done);
  for(const {t,result} of done) {
    const solo=result.outcome==="solo";
    add(t.id,t.id+" · "+t.title+(solo?"":" · с помощью"),ticketXP(t)*(solo?1:.5),result.ts,t.boss?t.id:"terminal");
  }
  if(done.length===study.backlog.length) add("release","Task Tracker · релиз",300,done.at(-1).result.ts,"cup");
  entries.sort((a,b)=>b.ts.localeCompare(a.ts));
  const has=id=>entries.some(e=>e.id===id);
  const soloIds=done.filter(x=>!x.t.boss && x.result.outcome==="solo").map(x=>x.t.id);
  award("Практика","Первый самостоятельный тикет","terminal",entries.filter(e=>soloIds.includes(e.id)),1,"Сдай тикет без подсказок");
  award("Практика","Исправление с проверкой","gear",entries.filter(e=>e.id.startsWith("fix-")),1,"Опиши исправление и тест в журнале");
  award("Практика","Аргументированный ответ","book",entries.filter(e=>e.id.startsWith("quiz-")),3,"Ответь самостоятельно по трём этапам");
  for(const [label,ids,icon] of tracks)
    award("Специализации",label,icon,entries.filter(e=>ids.includes(e.id)),ids.length,"Зачёты · "+phases.filter(p=>ids.includes(p.id)).map(p=>p.title).join(", "));
  for(const {t} of study.backlog.filter(x=>x.t.boss))
    award("Боссы",t.title.split(" · ").at(-1),t.id,entries.filter(e=>e.id===t.id),1,"Самостоятельно пройди "+t.id);
  award("Проект","Task Tracker · релиз","cup",entries.filter(e=>/^[TB]\d/.test(e.id)),study.backlog.length,"Пройди всю цепочку проекта");
  for (const p of phases)
    award("Зачёты",p.title,trackOf(p.id)[2],entries.filter(e=>e.id===p.id),1,p.checkpoint);
  let rank=0;
  while(ranks[rank+1]?.[2].every(has)) rank++;
  const xp=entries.reduce((sum,e)=>sum+e.xp,0);
  let level=1,into=xp;
  while(into>=100+25*(level-1)) {into-=100+25*(level-1);level++;}
  return {rank,level,xp,into,need:100+25*(level-1),entries,awards,opened};
}
