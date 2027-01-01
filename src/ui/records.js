import { phases } from "../data/roadmap.js";
import { byId, dayKey, makePlan, outcomes, taskComplete } from "../domain/study.js";
import { esc, fmtDate } from "../lib/utils.js";
import { character } from "./rpg.js";

export const options = (entries,current) => entries.map(([id,label])=>`<option value="${id}" ${current===id?"selected":""}>${esc(label)}</option>`).join("");
export const phaseOptions = phases.map(p=>[p.id,p.title]);
const types = {review:"Карточка",ticket:"Проект",practice:"Практика",topics:"Изучение",proof:"Зачёт",personal:"Моё действие",mistake:"Разбор"};
export function planTasks(state,model,study) {
  const plan = state.sessionPlan;
  return plan.day===study.day && plan.tasks ? plan.tasks : makePlan(state,model,study);
}
export function planPage(state,model,study) {
  const {goal="",minutes=45,priority="balanced"} = state.sessionPlan;
  const tasks = planTasks(state,model,study);
  const p = byId[model.findNext().id];
  const done = t=>taskComplete(t,state,model,study.day);
  return `<div class="plan-head"><div><div class="eyebrow">${new Date().toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"})}</div>
    <h2>План на сегодня</h2></div><strong>${tasks.filter(t=>!done(t)).reduce((s,t)=>s+t.minutes,0)} мин осталось по плану</strong></div>
    <div class="plan-settings">
      <label>Цель<select data-plan="goal">${options([["","По программе"],...phaseOptions],goal)}</select></label>
      <label>Занятие<select data-plan="minutes">${options([[15,"Короткое · 15 мин"],[45,"Обычное · 45 мин"],[90,"Углублённое · 90 мин"]],minutes)}</select></label>
      <label>Сначала<select data-plan="priority">${options([["balanced","По ситуации"],["practice","Практика"],["project","Проект"],["review","Повторение"]],priority)}</select></label>
    </div>
    <p>${goal && model.checkpointValid(goal)?"Цель зачтена. Следующий этап":goal && goal!==p.id?"Для выбранной цели сначала нужен этап":"Текущий этап"} · <button class="text-btn" data-open-phase="${p.id}">${esc(p.title)}</button>
    · ${state.mode==="accelerated"?"Ускоренный режим":"Основной режим"}</p>
    <ol class="task-list">${tasks.map((t,i)=>`<li>
      <input type="checkbox" data-daily="${i}" aria-label="Выполнено сегодня · ${esc(t.label)}" ${done(t)?"checked":""} ${done({...t,done:false})?"disabled":""}>
      <button data-task="${i}"><small>${types[t.kind]} · ${esc(byId[t.phase].title)}</small>${esc(t.label)}</button>
      <span>${t.minutes} мин</span>
      <button data-raise="${i}" aria-label="Поднять пункт ${i+1}" ${i?"":"disabled"}>↑</button>
      <button data-omit="${i}" aria-label="Убрать пункт ${i+1} на сегодня">×</button></li>`).join("")}</ol>
    ${!tasks.length?'<p>План пуст. Собери его заново или добавь своё действие ниже.</p>':""}
    <div class="actions"><button class="btn" data-reset-plan>Составить заново</button>
    <button class="text-btn" data-personal>Добавить своё действие ↓</button></div>
    <p>Галочки отмечают только занятие. Зачёт зависит от практики и проверки. Завтра план обновится без накопления долга.</p>`;
}

function activityDays(state) {
  const days = new Map();
  function add(date,text) {
    if (!days.has(date)) days.set(date,[]);
    days.get(date).push(text);
  }
  for (const r of state.activity) {
    if (!r.ts || isNaN(Date.parse(r.ts)) || !r.text) continue;
    if (!r.auto || /^(Самооценка|Настройка|Практика|Checkpoint|Самопроверка|[TB]\d{2} ·|Исправлена ошибка|Записана ошибка|Занятие)/.test(r.text))
      add(dayKey(new Date(r.ts)),r.text);
  }
  for (const r of state.noai) if (r.date) add(r.date,"Без ИИ · "+(r.topic || r.minutes+" мин"));
  for (const p of phases) {
    const cp = state.checkpoint[p.id];
    if (cp?.ts && typeof cp.ts==="string" && !isNaN(Date.parse(cp.ts))) {
      const key = dayKey(new Date(cp.ts));
      if (!days.get(key)?.some(text=>text.startsWith("Checkpoint "+p.id+" ")))
        add(key, "Зачёт · "+p.title+(cp.passed?" · сдан":" · попытка"));
    }
  }
  return days;
}

export function profilePage(state,model,study,month,day) {
  const accepted = study.backlog.filter(x=>x.done);
  const solo = accepted.filter(x=>x.result.outcome==="solo");
  const passed = phases.filter(p=>model.checkpointValid(p.id));
  const days = activityDays(state);
  const count = new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const entries = days.get(day) || [];
  const saved = phases.filter(p=>state.bookmarks[p.id] || state.studyNotes[p.id]?.trim());
  return `${character(state,model,study)}<div class="study-split profile">
    <aside><div class="eyebrow">История занятий</div>
    <div class="month"><button aria-label="Предыдущий месяц" data-month="-1">‹</button>
      ${month.toLocaleDateString("ru-RU",{month:"long",year:"numeric"})}
      <button aria-label="Следующий месяц" data-month="1">›</button></div>
    <div class="calendar">${["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(x=>`<span>${x}</span>`).join("")}
      ${Array.from({length:count},(_,i)=>{
        const date = new Date(month.getFullYear(),month.getMonth(),i+1);
        const key = dayKey(date);
        return `<button style="grid-column:${(date.getDay()+6)%7+1}" data-date="${key}" aria-label="${key}, записей ${days.get(key)?.length || 0}" class="${days.has(key)?"recorded":""}" aria-pressed="${key===day}">${i+1}</button>`;
      }).join("")}</div>
      <h3>${day}</h3><div class="calendar-log">${entries.length?entries.map(x=>`<p>${esc(x)}</p>`).join(""):"<p>Нет записей за этот день.</p>"}</div>
      <a href="#mistakes">Открыть журнал ↗</a>
      <h3>Избранное и заметки</h3>
      ${saved.map(p=>`<button class="text-btn" data-open-phase="${p.id}">${state.bookmarks[p.id]?"★ ":""}${esc(p.title)}</button><p>${esc(state.studyNotes[p.id])}</p>`).join("") || "<p>Сохрани этап или добавь заметку на занятии.</p>"}
    </aside>
    <article class="workbench">
      <div class="eyebrow">Java Backend · ${passed.length} из ${phases.length} зачётов</div>
      <h2>Профиль разработчика</h2>
      <p>По самоотчётам принято задач · ${accepted.length}. Самостоятельно · ${solo.length}. С подсказкой · ${accepted.length-solo.length}.</p>
      <h3>Навыки и пробелы</h3><p>Самооценка тем и выполнение практики показаны отдельно. Зачёт подтверждает заполнение критериев и наличие отчёта. Внешний код платформа не запускает.</p>
      ${phases.map(p=>`<div class="skill-line"><button data-open-phase="${p.id}" class="text-btn">${esc(p.title)}</button>
        <span>${study.status(p)}</span><small>Темы ${Math.round(model.phaseKnowledge(p)*p.topics.length)}/${p.topics.length} · Практика ${Math.round(model.phasePractice(p)*p.practice.length)}/${p.practice.length}</small>
        ${study.cards.find(c=>c.p===p).ready?`<button data-review="${p.id}" class="text-btn">Повторить →</button>`:""}
        ${model.checkpointValid(p.id)?`<details><summary>Зачёт · ${fmtDate(state.checkpoint[p.id].ts)}</summary><p>${esc(state.evidence[p.id])}</p></details>`:""}
        </div>`).join("")}
      <h3>Портфолио · Task Tracker</h3>
      ${accepted.map(({t,result})=>`<details><summary>${t.id} · ${esc(t.title)}</summary><p>${outcomes[result.outcome]} · ${fmtDate(result.ts)}</p><p>${esc(result.evidence)}</p><button class="text-btn" data-ticket="${t.id}">Открыть отчёт</button></details>`).join("") || '<a href="#project">Перейти к первому тикету →</a>'}
      <div class="actions"><a href="#career">Карьера</a><a href="#coverage">Сопоставить с вакансией</a><a href="#exam">Экзамен без ИИ</a></div>
    </article></div>`;
}
