import { lessons } from "../data/workshop.js";
import { esc, fmtDate, nowISO } from "../lib/utils.js";
import { byId, outcomes, dayKey, schedule } from "../domain/study.js";
import { pixel } from "./pixels.js";
import {sprite} from "./sprites.js";
import {ticketXP} from "../domain/progression.js";

const phaseLink = id => `<button class="text-btn" data-open-phase="${id}">${esc(byId[id].title)}</button>`;
const history = rows => rows.length ? `<details class="attempts"><summary>История попыток · ${rows.length}</summary>
  ${rows.slice().reverse().map(r=>`<article><strong>${outcomes[r.outcome]} · ${fmtDate(r.ts)}</strong>
  <p>${esc(r.response || r.evidence)}</p>${r.analysis ? `<p>${esc(r.analysis)}</p>` : ""}</article>`).join("")}</details>` : "";

export function reviewPage(state,study,id) {
  const {queue,cards} = study;
  const card = cards.find(c=>c.p.id===id) || queue[0] || cards[0];
  const {p,due} = card;
  const content = lessons[p.id];
  const rows = state.reviews[p.id] || [];
  const r = card.pending ? rows.at(-1) : null;
  const shown = r?.outcome==="shown";
  const other = queue.find(c=>c!==card);
  return `<div class="study-split">
    <aside><h2>Повторение</h2><p>${queue.length ? "В очереди · "+queue.length : "На сегодня повторений нет. Можно выбрать любую карточку."}</p>
      <label>Карточка<select id="reviewPicker">${[...queue,...cards.filter(c=>!c.ready)].map(c=>`<option value="${c.p.id}" ${c===card?"selected":""}>${c.ready?"● ":""}${esc(lessons[c.p.id].term)}</option>`).join("")}</select></label>
      <div class="study-list">${queue.map(c=>`<button data-review="${c.p.id}" aria-pressed="${c===card}">${esc(c.p.title)}<small>${c.pending?"Продолжить":c.error?"Открытая ошибка":c.due || "Первая попытка"}</small></button>`).join("")}</div>
      <p>После самостоятельного ответа повтори через 1, 3, 7, 14, затем 30 дней. С подсказкой вернись завтра. После разбора попробуй снова сегодня.</p>
      <a href="#mistakes">Журнал ошибок ↗</a>
    </aside>
    <article class="workbench" data-card="${p.id}">
      <div class="eyebrow">Самопроверка · ${phaseLink(p.id)}</div>
      <h2>${esc(content.term)}</h2>
      ${due ? `<p>Повторение · ${due} ${card.error ? " · Осталась ошибка в журнале" : ""}</p>` : ""}
      <h3>${esc(content.question)}</h3>
      <label>Своё объяснение<textarea id="response" rows="4" maxlength="3000" ${shown?"readonly":""} placeholder="Предскажи результат и объясни ход рассуждений">${esc(r?.response)}</textarea></label>
      ${r?.hint ? `<p class="feedback">${esc(content.hint)}</p>` : ""}
      ${shown ? `<section class="feedback"><h3>Сверь рассуждение</h3><p>${esc(content.answer)}</p>
        <p>${esc(content.exercise)}</p></section>
        <div class="actions">
          ${r.response.trim()?`<button class="btn primary" data-grade="${r.hint?"assisted":"solo"}">${r.hint?"Решил с подсказкой":"Решил сам"}</button>
          <button class="btn" data-grade="again">Ошибка в журнал</button>`:""}
          <button class="btn" data-grade="read">Только прочитал</button>
        </div>` : `<div class="actions"><button class="btn primary" data-reveal>Сверить ответ</button>
        ${r?.hint?"":'<button class="btn" data-card-hint>Взять подсказку</button>'}</div>
        <p>Без своей попытки доступен только разбор. Самооценка ответа не меняет зачёт этапа.</p>`}
      <div id="gradeStatus" role="status"></div>
      ${other?`<button class="text-btn" data-review="${other.p.id}">Дальше · ${esc(lessons[other.p.id].term)} →</button>`:""}
      ${history(r ? rows.slice(0,-1) : rows)}
    </article>
  </div>`;
}

export function ticketPage(study,id) {
  const {backlog,next} = study;
  const item = backlog.find(row=>row.t.id===id) || next || backlog.at(-1);
  const {t,rows,open,previous,missing,result,done} = item;
  const last = rows.at(-1);
  const draft = last?.outcome==="draft" ? last : null;
  const guided = (draft?.hints || 0)>0;
  return `<div class="study-split">
    <aside><div class="eyebrow">Task Tracker API</div><h2>Очередь задач</h2>
    <p>Принято по самопроверке · ${backlog.filter(x=>x.done).length} из ${backlog.length}</p>
    <select aria-label="Тикет проекта" id="ticketPicker">${backlog.map(x=>`<option value="${x.t.id}" ${x===item?"selected":""}>${x.done?"✓ ":""}${x.t.id} · ${esc(x.t.title)}</option>`).join("")}</select>
    <div class="study-list">${backlog.map(x=>`<button data-ticket="${x.t.id}" aria-pressed="${x===item}"><span>${x.done?"✓":x.t.boss?pixel("boss"):x.t.id}</span>${esc(x.t.title)}</button>`).join("")}</div></aside>
    <article class="workbench" data-case="${t.id}">
      ${t.boss?`<div class="challenge ${done?"won":""}">${sprite(t.id)}
        <div><b>${done?"Победа · ":t.id+" / "}${["Страж терминала","Шлюз","Ядро транзакций","Хранитель релиза"][Number(t.id.slice(1))-1]}</b>
        <div>${done?"Самостоятельная сдача":!open?"Подготовка":guided?"Тренировка":"Испытание"} · ${ticketXP(t)} XP</div>
        <progress aria-label="Критерии испытания" max="${t.criteria.length}" value="${(draft||result)?.checks.filter(Boolean).length||0}"></progress>
        <small>Реализация → Приёмка → Разбор</small></div></div>`:""}
      <div class="eyebrow">${pixel(t.boss?"boss":"terminal")} ${t.id} · ${t.skills.map(phaseLink).join(" / ")}</div>
      <h2>${esc(t.title)}</h2>${t.boss?"":`<p class="ticket-xp">${done?ticketXP(t)*(result.outcome==="solo"?1:.5)+" XP получено":ticketXP(t)+" XP самостоятельно · "+ticketXP(t)/2+" XP с помощью"}</p>`}<p>${esc(t.context)}</p>
      <h3>${esc(t.goal)}</h3><p>${esc(t.constraints)}</p>
      ${t.boss?"<p>Для победы пройди все проверки самостоятельно. После подсказок доступна тренировочная попытка.</p>":""}
      ${!open ? `<div class="feedback">Для приёмки сначала пройди
        ${previous?`<button class="text-btn" data-ticket="${previous}">${previous}</button>`:""}
        ${missing.length?" · Нужны зачёты "+missing.map(phaseLink).join(", "):""}</div>` : ""}
      <h3>Критерии приёмки</h3>
      ${t.criteria.map((c,i)=>`<label class="criterion"><input type="checkbox" data-criterion="${i}" ${!open||done?"disabled":""} ${(draft || result)?.checks[i]?"checked":""}>${esc(c)}</label>`).join("")}
      <p><strong>Результат</strong> · ${esc(t.result)}</p>
      ${done ? `<div class="feedback">${pixel("cup")} ${t.boss?"Испытание пройдено":"Принято"} · ${outcomes[result.outcome]}<p>${esc(result.evidence)}</p><p>${esc(result.analysis)}</p></div>
        <div class="actions"><button class="btn" data-use-report="${t.id}">Добавить отчёт к зачёту →</button>
        ${next?`<button class="btn primary" data-ticket="${next.t.id}">Следующая задача · ${next.t.id} →</button>`:'<a href="#profile">Портфолио в профиле →</a>'}</div>` :
        open ? `<label>Коммит, команда и фактический результат<textarea id="artifact" maxlength="3000">${esc(draft?.evidence)}</textarea></label>
        <label>Какое решение принял и почему? Что пошло не так?<textarea id="analysis" maxlength="3000">${esc(draft?.analysis)}</textarea></label>
        <p>Код запускаешь у себя. Здесь сохраняются критерии и твой отчёт, без автоматической проверки репозитория.</p>
        ${t.hints.slice(0,draft?.hints || 0).map(h=>`<p class="feedback">${esc(h)}</p>`).join("")}
        <div class="actions">
        <button class="btn primary" data-submit-case>${guided?"Завершить с подсказкой":"Подтвердить самостоятельно"}</button>
        ${(draft?.hints||0)<t.hints.length?`<button class="btn" data-case-hint>Подсказка ${(draft?.hints||0)+1}/2</button>`:""}
        <button class="btn" data-fail-case>Записать ошибку и повторить</button></div>
        <p role="alert" id="caseError"></p>`:""}
      ${last && rows.some(r=>r.outcome!=="draft")?`<div class="feedback"><strong>Разбор · ${outcomes[rows.findLast(r=>r.outcome!=="draft").outcome]}</strong>
        <p>${esc(t.debrief)}</p>${!done?'<a href="#mistakes">Проверить ошибки перед новой попыткой</a>':""}</div>`:""}
      ${history(draft ? rows.slice(0,-1) : rows)}
    </article>
  </div>`;
}

export function bindAttempts(app, getStudy, refresh) {
  const root = document.querySelector(".content");
  function cardDraft(id) {
    const list = app.getState().reviews[id] ??= [];
    if (!["draft","shown"].includes(list.at(-1)?.outcome))
      list.push({ts:nowISO(),response:"",hint:false,outcome:"draft"});
    return list.at(-1);
  }
  function ticketDraft(t) {
    const list = app.getState().workLog[t.id] ??= [];
    if (list.at(-1)?.outcome!=="draft")
      list.push({ts:nowISO(),evidence:"",analysis:"",hints:0,checks:t.criteria.map(()=>false),outcome:"draft"});
    return list.at(-1);
  }
  root.addEventListener("input",({target})=>{
    const id = target.closest("[data-card]")?.dataset.card;
    const key = target.closest("[data-case]")?.dataset.case;
    if (id && target.id==="response") cardDraft(id).response = target.value;
    else if (key && target.matches("#artifact,#analysis,[data-criterion]")) {
      const item = getStudy().backlog.find(x=>x.t.id===key);
      if (!item.open || item.done) return;
      const draft = ticketDraft(item.t);
      if (target.id) draft[target.id==="artifact"?"evidence":"analysis"] = target.value;
      else {
        draft.checks[target.dataset.criterion] = target.checked;
        const bar=root.querySelector(".challenge progress");
        if (bar) bar.value=draft.checks.filter(Boolean).length;
      }
    } else return;
    app.draft();
  });
  root.addEventListener("click",({target})=>{
    const button = target.closest("button");
    if (!button) return;
    const id = button.closest("[data-card]")?.dataset.card;
    const key = button.closest("[data-case]")?.dataset.case;
    const state = app.getState();
    if (id && button.matches("[data-card-hint],[data-reveal],[data-grade]")) {
      const row = cardDraft(id);
      if (button.hasAttribute("data-card-hint")) row.hint = true;
      else if (button.hasAttribute("data-reveal")) row.outcome = "shown";
      else {
        row.ts = nowISO();
        row.outcome = button.dataset.grade;
        if (row.outcome==="again") state.mistakes.unshift({phase:id,topic:lessons[id].term,date:dayKey(),text:row.response,verify:lessons[id].exercise});
        app.save("Самопроверка · "+lessons[id].term+" · "+outcomes[row.outcome]);
        refresh("review", id);
        const status = document.getElementById("gradeStatus");
        status.textContent = outcomes[row.outcome]+" · Повторение "+schedule(state.reviews[id]).due;
        status.tabIndex = -1;
        status.focus();
        return;
      }
      app.save();
      refresh("review",id);
      document.querySelector(row.outcome==="shown"?"[data-grade]":"#response")?.focus();
    }
    if (key && button.matches("[data-case-hint],[data-submit-case],[data-fail-case]")) {
      const {t,open,done} = getStudy().backlog.find(x=>x.t.id===key);
      if (!open || done) return;
      const row = ticketDraft(t);
      if (button.hasAttribute("data-case-hint")) {
        row.hints++;
        app.save();
      } else {
        const failed = button.hasAttribute("data-fail-case");
        if (!row.analysis.trim() || (!failed && (!row.evidence.trim() || !row.checks.every(Boolean)))) {
          document.getElementById("caseError").textContent = failed ? "Опиши затруднение в поле решения." : "Проверь все критерии, запиши результат и обоснуй решение.";
          return;
        }
        row.outcome = failed ? "failed" : row.hints ? "assisted" : "solo";
        row.ts = nowISO();
        if (failed) state.mistakes.unshift({phase:t.phase,topic:t.id+" · "+t.title,date:dayKey(),text:row.analysis,verify:t.result});
        app.save(t.id+" · "+t.title+" · "+outcomes[row.outcome]);
      }
      refresh("project",key);
      if (document.querySelector(".challenge.won")) {
        document.querySelector(".challenge").scrollIntoView({block:"center"});
        return;
      }
      const feedback = document.querySelector("[data-case] .feedback");
      if (feedback) {
        feedback.tabIndex = -1;
        feedback.focus({preventScroll:true});
        feedback.scrollIntoView({block:"center"});
      }
    }
  });
}
