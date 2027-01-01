import { phases, resources, days } from "../data/roadmap.js";
import { lessons, tickets } from "../data/workshop.js";
import { esc } from "../lib/utils.js";

export function mountSearch(app,nav,open) {
  const input = document.getElementById("searchInput");
  const section = document.createElement("div");
  section.id = "matches";
  section.hidden = true;
  document.querySelector(".content").prepend(section);
  input.placeholder = "Темы, задания, термины…  /";
  input.setAttribute("aria-controls",section.id);
  const glossary = document.querySelector("#glossary .pills");
  const terms = [...glossary.querySelectorAll("[title]")].map(el=>[el.textContent.trim(),el.title]);
  for (const [id,l] of Object.entries(lessons)) terms.push([l.term,l.definition,id]);
  document.querySelector("#glossary .section-head p").textContent = "Раскрой термин или найди его через поиск.";
  glossary.className = "terms";
  glossary.innerHTML = terms.map(([term,definition,id])=>`<details><summary>${esc(term)}</summary><p>${esc(definition)}</p>
    ${id?`<button class="text-btn" data-open-phase="${id}">К занятию →</button>`:""}</details>`).join("");
  const index = [];
  const add = (type,title,go,more="") => index.push({type,title,go,hay:(title+" "+more).toLowerCase()});
  function jump(id,el) {
    nav.navigate(id);
    if (!el) return;
    if (el.matches("details")) el.open = true;
    el.tabIndex = -1;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:"center"});
  }
  phases.forEach(p=>{
    add("Этап",p.title,()=>nav.lesson(p.id),lessons[p.id].lesson);
    p.topics.forEach((topic,i)=>add("Тема",topic,()=>nav.lesson(p.id,"topics",p.id+":m:"+i)));
    p.practice.forEach((task,i)=>add("Практика",task,()=>nav.lesson(p.id,"practice",p.id+":p:"+i)));
    p.test.forEach(task=>add("Зачёт",task,()=>nav.lesson(p.id,"proof")));
    add("Карточка",lessons[p.id].question,()=>open("review",p.id));
  });
  terms.forEach(([name,desc],i)=>add("Словарь",name,()=>jump("glossary",glossary.children[i]),desc));
  tickets.forEach(t=>add("Проект",t.id+" · "+t.title,()=>open("project",t.id),[t.goal,...t.criteria].join(" ")));
  resources.forEach((r,i)=>add("Материал",r.name,()=>jump("resources",document.querySelectorAll("#resources .resource")[i]),[r.desc,...r.items].join(" ")));
  days.forEach((d,i)=>add("Первые 14 дней",d[1],()=>jump("days14",document.querySelectorAll("#days14 .day")[i]),d.join(" ")));
  document.querySelectorAll("#nav a").forEach(a=>{
    const id = a.hash.slice(1);
    add("Перейти",a.textContent.trim(),()=>nav.navigate(id));
  });
  document.querySelectorAll(".content>section.searchable").forEach(el=>{
    if (!["roadmap","glossary","project","days14","resources","mistakes","noai"].includes(el.id))
      add("Раздел",el.querySelector("h2")?.textContent || el.id,()=>jump(el.id),el.textContent);
  });
  let results = [];
  input.addEventListener("input",()=>{
    const q = input.value.trim().toLowerCase();
    section.hidden = !q;
    document.body.classList.toggle("finding",!!q);
    if (!q) { section.replaceChildren(); return; }
    const state = app.getState();
    const dynamic = phases.filter(p=>state.studyNotes[p.id]).map(p=>({
      title:state.studyNotes[p.id],type:"Заметка · "+p.title,hay:state.studyNotes[p.id].toLowerCase(),
      go:()=>{nav.lesson(p.id);const el=document.querySelector(`[data-note="${p.id}"]`);el.closest("details").open=true;el.focus();}
    }));
    state.mistakes.forEach((m,i)=>dynamic.push({title:m.text,type:"Ошибка",hay:[m.topic,m.text,m.fix].join(" ").toLowerCase(),go:()=>jump("mistakes",document.querySelectorAll("#mistakeList .list-item")[i])}));
    results = [...index,...dynamic].filter(x=>x.hay.includes(q)).sort((a,b)=>Number(!a.title?.toLowerCase().includes(q))-Number(!b.title?.toLowerCase().includes(q)));
    section.innerHTML = `<h2 role="status">${results.length?"Результаты · "+results.length:"Совпадений нет"}</h2>
      <button class="text-btn" data-clear>Закрыть поиск · Esc</button>
      ${results.map((r,i)=>`<button data-hit="${i}"><small>${esc(r.type)}</small>${esc(r.title)}</button>`).join("")}`;
  });
  function clear() {
    input.value = "";
    input.dispatchEvent(new Event("input"));
    input.focus();
  }
  section.addEventListener("click",event=>{
    const hit = event.target.closest("[data-hit]");
    if (hit) {const entry=results[hit.dataset.hit];clear();entry.go();}
    if (event.target.closest("[data-clear]")) clear();
  });
  document.addEventListener("keydown",event=>{
    if (section.hidden) return;
    if (event.key==="Escape") clear();
    if (event.target===input && ["Enter","ArrowDown"].includes(event.key)) {
      event.preventDefault();
      section.querySelector("[data-hit]")?.focus();
    }
  });
}
