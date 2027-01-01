import { phases } from "../data/roadmap.js";
import { lessons, tickets } from "../data/workshop.js";
import { byId, dayKey, studyModel, makePlan, outcomes } from "../domain/study.js";
import { recommendedOrder } from "../domain/progress.js";
import { esc } from "../lib/utils.js";
import { pixel, desk } from "./pixels.js";
import {decorateMap,mountRpg} from "./rpg.js";
import {sprite} from "./sprites.js";
import {trackOf,checkpointXP} from "../domain/progression.js";
import { bindAttempts, reviewPage, ticketPage } from "./attempts.js";
import { options, phaseOptions, planPage, planTasks, profilePage } from "./records.js";
import { mountSearch } from "./search.js";

const el = id=>document.getElementById(id);
const section = (id,title)=>`<a href="#${id}">${title}</a>`;
const link = id=>`<button class="text-btn" data-open-phase="${id}">${esc(byId[id].title)}</button>`;

export function mountStudy(app,model,nav) {
  mountRpg(app,model);
  const root = document.querySelector(".content");
  const main = document.querySelector(".primary-navigation");
  main.innerHTML = [["roadmap","Занятие"],["overview","Сегодня"],["tree","Дерево"],["review","Повторение"],["project","Проект"],["profile","Профиль"]].map(pair=>section(...pair)).join("");
  el("nav").querySelector('[href="#overview"]').textContent = "Сегодня";
  el("nav").querySelector('[href="#noai"]').textContent = "Практика без ИИ";
  el("nav").querySelector('[href="#glossary"]').textContent = "Словарь";
  el("nav").querySelector('[href="#roadmap"]').insertAdjacentHTML("afterend",section("tree","Дерево навыков")+section("review","Карточки")+section("profile","Профиль и избранное"));
  root.insertAdjacentHTML("beforeend",`<section id="tree" class="study"></section>
    <section id="review" class="study"></section><section id="profile" class="study"></section>
    <footer id="offlineStatus"></footer>`);
  el("overview").insertAdjacentHTML("afterbegin",'<div id="plan" class="study"></div>');
  el("overview").querySelector(".hero-main h2").textContent = "По программе";
  el("todayRows").previousElementSibling.textContent = "Свои действия";
  el("project").insertAdjacentHTML("afterbegin",'<div id="tickets" class="study"></div>');
  el("mistakeTopic").insertAdjacentHTML("beforebegin",`<select id="mistakePhase" aria-label="Этап ошибки">${options([["","Выбери этап"],...phaseOptions],"")}</select>`);
  const getStudy = ()=>studyModel(app.getState(),model);
  const now = new Date();
  let month = new Date(now.getFullYear(),now.getMonth(),1), day = dayKey(now);
  let active, selected, map, node, ticket, review;
  function refresh(screen,key) {
    const state = app.getState(), study = getStudy();
    switch(screen) {
      case "overview": el("plan").innerHTML = planPage(state,model,study); break;
      case "review":
        review = key || study.queue[0]?.p.id || selected;
        el("review").innerHTML = reviewPage(state,study,review);
        break;
      case "project":
        ticket = key || study.next?.t.id || tickets.at(-1).id;
        el("tickets").innerHTML = ticketPage(study,ticket);
        break;
      case "tree": renderTree(key || selected,study); break;
      case "profile": el("profile").innerHTML = profilePage(state,model,study,month,day); break;
    }
  }
  function show(screen,id,renderMap) {
    active = screen;
    selected = id;
    map = renderMap;
    if (screen==="mistakes") el("mistakePhase").value = id;
    refresh(screen);
  }
  function open(screen,key) {
    nav.navigate(screen);
    if (key) refresh(screen,key);
    const heading = el(screen).querySelector(".workbench h2,h2");
    if (heading) {heading.tabIndex = -1;heading.focus({preventScroll:true});}
  }
  function renderTree(id,study) {
    node = id;
    const p = byId[id];
    const next = recommendedOrder[recommendedOrder.indexOf(id)+1];
    const direct = phases.filter(x=>x.deps.includes(id));
    const parallel = phases.filter(x=>x!==p && model.prereqsMet(x) && !model.checkpointValid(x.id));
    if (!el("atlas")) el("tree").innerHTML = `<div class="tree-view"><div id="atlas"></div><article class="workbench" id="branch"></article></div>`;
    const picker = document.activeElement?.id==="branchPicker";
    const hadFocus = document.activeElement?.hasAttribute("data-node");
    map(el("atlas"),id,study.status);
    decorateMap(el("atlas"),study);
    const current = el("atlas").querySelector(".selected");
    const row = ids=>ids.map(key=>`<button data-node="${key}">${model.checkpointValid(key)?"✓ ":""}${esc(byId[key].title)}</button>`).join("");
    el("atlas").insertAdjacentHTML("beforeend",`<div class="mobile-branch">
      ${p.deps.length?`<small>Обязательные этапы</small><div>${row(p.deps)}</div>↓`:""}
      <strong>${sprite(trackOf(id)[2])}${esc(p.title)}</strong>
      ${direct.length?`↓<div>${row(direct.map(x=>x.id))}</div>`:""}
    </div>`);
    const box = current.closest(".map-scroll");
    box.scrollLeft = current.offsetLeft-(box.clientWidth-current.offsetWidth)/2;
    if (!hadFocus) box.scrollTop = current.offsetTop-(box.clientHeight-current.offsetHeight)/2;
    else if (current.offsetWidth) current.focus({preventScroll:true});
    el("branch").innerHTML = `<div class="eyebrow">Дерево навыков · ${study.status(p)}</div>
      <h2>${sprite(trackOf(id)[2])}${esc(p.title)}</h2><p>${trackOf(id)[0]} · Зачёт ${checkpointXP(p)} XP</p>
      ${study.backlog.filter(x=>x.t.boss&&x.t.phase===id).map(x=>`<button class="text-btn" data-ticket="${x.t.id}">${sprite(x.t.id)}${x.done?"Победа · ":""}${esc(x.t.title)} →</button>`).join("")}
      <select id="branchPicker" aria-label="Выбрать вершину">${options(phaseOptions,id)}</select>
      <p>${esc(p.checkpoint)}</p>
      <h3>Обязательно для зачёта</h3>
      ${p.deps.map(key=>(model.checkpointValid(key)?"✓ ":"○ ")+link(key)).join(" · ") || "Можно начать сразу"}
      <p>${direct.length?"Открывает · "+direct.map(x=>link(x.id)).join(" · "):"Конечный этап ветки"}</p>
      ${next?`<p>Рекомендуемый следующий шаг · ${link(next)}</p>`:""}
      ${parallel.length?`<p>Доступно параллельно · ${parallel.map(x=>link(x.id)).join(" · ")}</p>`:""}
      <p>Стрелки показывают обязательные связи. Порядок занятий можно менять. Материалы всегда открыты.</p>
      <div class="actions"><button class="btn primary" data-open-phase="${p.id}">К занятию →</button>
      <button class="btn" data-goal="${id}">В план на сегодня</button></div>`;
    if (picker || (hadFocus && !current.offsetWidth)) el("branchPicker").focus({preventScroll:true});
  }
  function decorate(p,head,groups) {
    const l = lessons[p.id], state = app.getState();
    const t = tickets.find(x=>x.phase===p.id);
    head.querySelector(".phase-top").insertAdjacentHTML("beforeend",desk(p.id));
    head.querySelector(".phase-num").insertAdjacentHTML("afterend",`<span class="phase-xp">${model.checkpointValid(p.id)?"✓":"Зачёт"} · ${checkpointXP(p)} XP</span>`);
    const saved = state.bookmarks[p.id];
    groups.topics.insertAdjacentHTML("afterbegin",`<div class="study lesson">
      <div class="lesson-tools"><button class="text-btn" data-bookmark="${p.id}" aria-pressed="${!!saved}">${pixel("star")} Избранное</button>
      <button class="text-btn" data-goal="${p.id}">В план</button>
      <button class="text-btn" data-review="${p.id}">Карточка →</button></div>
      <details class="lesson-text"><summary>${esc(l.term)}</summary><p>${esc(l.definition)}</p><p>${esc(l.lesson)}</p>
      <p><strong>Попробуй</strong> · ${esc(l.exercise)}</p>
      <a href="#glossary">Словарь терминов →</a></details>
      <details class="notes"><summary>Моя заметка</summary><textarea rows="4" data-note="${p.id}" maxlength="6000" aria-label="Заметка к этапу ${esc(p.title)}" placeholder="Свой пример или вопрос">${esc(state.studyNotes[p.id])}</textarea></details>
      </div>`);
    groups.practice.insertAdjacentHTML("afterbegin",`<div class="study transfer"><p>${esc(l.exercise)}</p>
      <button class="text-btn" data-ticket="${t.id}">${pixel("terminal")} ${t.id} · ${esc(t.title)} →</button></div>`);
    groups.proof.insertAdjacentHTML("afterbegin",`<div class="study actions">
      <button class="text-btn" data-review="${p.id}">Проверить понимание →</button><a href="#mistakes">Записать ошибку</a>
      <a href="#profile">К профилю</a></div>`);
  }
  function savePlan(props={},tasks) {
    const state = app.getState();
    const plan = state.sessionPlan;
    Object.assign(plan,props,{day:dayKey()});
    plan.tasks = tasks || makePlan(state,model,getStudy());
    app.save();
    refresh("overview");
  }
  function follow(task) {
    switch(task.kind) {
      case "review": return open("review",task.phase);
      case "ticket": return open("project",task.target);
      case "personal": return el("todayRows").parentElement.scrollIntoView({block:"center"});
      case "mistake":
        nav.navigate("mistakes");
        el("mistakePhase").value = task.phase;
        return;
      default: nav.lesson(task.phase,task.kind,task.target);
    }
  }
  function updateTools() {
    const state = app.getState();
    root.querySelectorAll("[data-bookmark]").forEach(b=>b.setAttribute("aria-pressed",String(!!state.bookmarks[b.dataset.bookmark])));
    root.querySelectorAll("[data-note]").forEach(field=>{
      const text = state.studyNotes[field.dataset.note] || "";
      if (field.value!==text) field.value=text;
    });
    const count = getStudy().queue.length;
    main.querySelector('[href="#review"]').textContent = "Повторение"+(count?" · "+count:"");
  }
  root.addEventListener("input",({target})=>{
    if (!target.dataset.note) return;
    app.getState().studyNotes[target.dataset.note] = target.value;
    app.draft();
  });
  root.addEventListener("change",({target})=>{
    const data = target.dataset;
    if (target.id==="branchPicker") renderTree(target.value,getStudy());
    if (target.id==="reviewPicker") open("review",target.value);
    if (target.id==="ticketPicker") open("project",target.value);
    if (data.plan) {
      savePlan({[data.plan]:data.plan==="minutes"?Number(target.value):target.value});
      el("plan").querySelector(`[data-plan="${data.plan}"]`).focus();
    }
    if (data.daily!==undefined) {
      const tasks = planTasks(app.getState(),model,getStudy());
      const t = tasks[data.daily];
      t.done=target.checked;
      if (t.kind==="personal") {
        const item = app.getState().today.find(x=>x.text===t.label);
        if (item) item.done=t.done;
      }
      app.getState().sessionPlan = {...app.getState().sessionPlan,day:dayKey(),tasks};
      app.save(t.done?"Занятие · "+t.label:undefined);
      refresh("overview");
      el("plan").querySelector(`[data-daily="${data.daily}"]`).focus();
    }
  });
  root.addEventListener("click",e=>{
    const button = e.target.closest("button");
    if (!button) return;
    const data = button.dataset, state = app.getState();
    if (data.bookmark) {
      state.bookmarks[data.bookmark] = !state.bookmarks[data.bookmark];
      if (app.save()) app.toast(state.bookmarks[data.bookmark]?"Этап в избранном":"Удалено из избранного");
    }
    if (data.review) open("review",data.review);
    if (data.useReport) {
      const item = getStudy().backlog.find(x=>x.t.id===data.useReport);
      if (!item?.done) return;
      const {t,result} = item;
      nav.lesson(t.phase,"proof");
      const field = root.querySelector(`[data-evidence="${t.phase}"]`);
      const report = [t.id+" · "+t.title+" · "+outcomes[result.outcome],result.evidence,result.analysis].join("\n");
      if (!field.value.includes(report)) {
        field.value = [field.value,report].filter(Boolean).join("\n\n");
        field.dispatchEvent(new Event("input",{bubbles:true}));
        app.flush();
      }
      field.focus();
    }
    if (data.ticket) open("project",data.ticket);
    if (data.node) renderTree(data.node,getStudy());
    if (data.month || data.date) {
      if (data.month) {
        month.setMonth(month.getMonth()+Number(data.month));
        day=dayKey(month);
      } else day=data.date;
      refresh("profile");
      el("profile").querySelector(data.month?`[data-month="${data.month}"]`:`[data-date="${day}"]`).focus({preventScroll:true});
    }
    if (data.goal) { savePlan({goal:data.goal}); nav.navigate("overview"); }
    if (data.resetPlan!==undefined || data.mode) savePlan();
    if (data.personal!==undefined) {
      el("addTodayBtn").click();
      el("todayRows").querySelector(".today-row:last-child input[type=text]")?.focus();
    }
    if (button.closest(".task-list")) {
      const tasks = planTasks(state,model,getStudy());
      if (data.task!==undefined) {
        savePlan({},tasks);
        follow(tasks[data.task]);
      } else {
        if (data.raise!==undefined) {
          const i = Number(data.raise);
          [tasks[i-1],tasks[i]] = [tasks[i],tasks[i-1]];
        } else tasks.splice(Number(data.omit),1);
        savePlan({},tasks);
      }
    }
  });
  window.addEventListener("roadmap:saved",updateTools);
  el("todayRows").addEventListener("change",()=>refresh("overview"));
  el("todayRows").addEventListener("click",e=>{
    if (e.target.hasAttribute("data-today-del")) refresh("overview");
  });
  window.addEventListener("roadmap:replaced",()=>{
    updateTools();
    refresh(active,({project:ticket,review,tree:node})[active]);
  });
  let date = dayKey();
  function checkDate() {
    if (date===dayKey()) return;
    date = dayKey();
    updateTools();
    if (active==="overview" || active==="review") refresh(active,review);
  }
  window.addEventListener("focus",checkDate);
  setInterval(checkDate,60000);
  bindAttempts(app,getStudy,refresh);
  mountSearch(app,nav,open);
  updateTools();
  return {decorate,show};
}
