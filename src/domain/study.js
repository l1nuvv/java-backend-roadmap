import { phases } from "../data/roadmap.js";
import { lessons, tickets } from "../data/workshop.js";

export const byId = Object.fromEntries(phases.map(p => [p.id, p]));
export function dayKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
}
export const outcomes = {
  solo: "Самостоятельно", assisted: "С подсказкой", read: "Разбор прочитан",
  again: "Нужна ещё попытка", failed: "На доработке", draft: "В работе", shown: "Сверка ответа",
};

export function schedule(rows = []) {
  let streak = 0, due = "", last;
  for (const r of rows) {
    if (["draft","shown"].includes(r.outcome)) continue;
    const date = new Date(r.ts);
    // Repeating immediately after seeing a solution cannot extend the interval.
    if (r.outcome === "solo" && dayKey(date) < due) continue;
    streak = r.outcome === "solo" ? streak + 1 : 0;
    const interval = streak ? [1,3,7,14,30][Math.min(streak-1,4)] : r.outcome === "assisted" ? 1 : 0;
    date.setDate(date.getDate()+interval);
    due = dayKey(date);
    last = r;
  }
  return { due, last, streak };
}

export function accepted(ticket, row) {
  return !!row && (row.outcome === "solo" || (row.outcome === "assisted" && !ticket.boss)) &&
    !!row.evidence.trim() && !!row.analysis.trim() &&
    ticket.criteria.every((_, i) => row.checks[i] === true) &&
    (row.outcome !== "solo" || row.hints === 0);
}

export function studyModel(state, model, day = dayKey()) {
  const cards = phases.map(p => {
    const rows = state.reviews[p.id] || [];
    const {due,last,streak} = schedule(rows);
    const pending = ["draft","shown"].includes(rows.at(-1)?.outcome);
    const error = state.mistakes.some(m => m.phase === p.id && !m.resolved);
    const ready = due ? due <= day : !!(model.phaseKnowledge(p) || model.phasePractice(p));
    return {p, due, last, streak, pending, error, ready: ready || pending || error};
  });
  const queue = cards.filter(c=>c.ready).sort((a,b)=>
    Number(b.pending)-Number(a.pending) || Number(b.error)-Number(a.error) ||
    (a.due || day).localeCompare(b.due || day) || a.streak-b.streak);
  function status(p) {
    const c = cards.find(c=>c.p.id === p.id);
    if (c.error || (c.due && c.ready)) return "Требуется повторение";
    if (model.checkpointValid(p.id)) return "Освоение подтверждено";
    if (model.phaseKnowledge(p) === 1)
      return model.phasePractice(p) === 0 ? "Теория изучена" :
        model.phasePractice(p) < 1 ? "Требуется практика" : "Нужна проверка";
    if (state.checkpoint[p.id]?.passed === false || c.last?.outcome === "assisted") return "Требуется практика";
    if (state.phaseStatus[p.id] === "doing" || model.phasePractice(p) || c.last || c.pending ||
      backlog.some(item=>item.t.phase===p.id && item.rows.length) ||
      p.topics.some((_,i) => state.mastery[p.id+":m:"+i])) return "Изучается";
    return "Не изучен";
  }
  let previous = null;
  const backlog = tickets.map(t => {
    const rows = state.workLog[t.id] || [];
    const result = rows.findLast(row => accepted(t,row));
    const missing = [...new Set(t.skills.flatMap(id=>byId[id].deps))].filter(id=>!model.checkpointValid(id));
    const open = !previous && !missing.length;
    const item = {t, rows, result, missing, previous, open, done: !!result && open};
    if (!item.done && !previous) previous = t.id;
    return item;
  });
  return {cards, queue, status, backlog, next:backlog.find(item=>!item.done), day};
}

export function makePlan(state, model, study) {
  const {minutes = 45, priority = "balanced"} = state.sessionPlan;
  const p = byId[model.findNext().id];
  const items = [];
  function add(kind,phase,label,target="") {
    items.push({kind,phase,label,target,minutes:0,done:false});
  }
  const pending = state.today.find(item => !item.done && item.text?.trim());
  const topic = p.topics.findIndex((_,i)=>!model.topicReady(p,i));
  const practice = p.practice.findIndex((_,i)=>!state.practice[p.id+":p:"+i]);
  const ticket = study.next;
  const reviews = study.queue.slice(0, minutes === 90 || priority === "review" && minutes > 15 ? 2 : 1);
  if (!reviews.length && !study.cards.find(c=>c.p===p).due) reviews.push({p});
  for (const card of reviews)
    add("review",card.p.id, "Самопроверка · "+lessons[card.p.id].term);
  if (study.queue[0]?.error) add("mistake",study.queue[0].p.id,"Исправить ошибку · "+study.queue[0].p.title);
  if (topic >= 0) add("topics",p.id,p.topics[topic],p.id+":m:"+topic);
  if (practice >= 0) add("practice",p.id,p.practice[practice],p.id+":p:"+practice);
  if (topic < 0 && practice < 0 && !model.checkpointValid(p.id)) add("proof",p.id,p.checkpoint);
  if (ticket?.open) add("ticket",ticket.t.phase,ticket.t.id+" · "+ticket.t.title,ticket.t.id);
  if (pending || state.next15.trim()) add("personal",p.id,pending?.text || state.next15);
  if (!items.length) add("practice",p.id,lessons[p.id].exercise);
  const order = ["topics","practice","proof","review","ticket","personal","mistake"];
  if (state.mode === "accelerated") order.unshift("ticket");
  if (study.queue.length) order.unshift("review");
  if (pending) order.unshift("personal");
  if (ticket?.rows.at(-1)?.outcome === "draft") order.unshift("ticket");
  if (study.queue[0]?.error) order.unshift("mistake");
  if (priority !== "balanced") order.unshift(priority === "project" ? "ticket" : priority);
  items.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind));
  const tasks = items.slice(0,minutes===15?3:minutes===45?4:6);
  const weight = t => ["practice","ticket","proof"].includes(t.kind) ? 3 : t.kind === "review" ? 1 : 2;
  const total = tasks.reduce((sum,t)=>sum+weight(t),0);
  let remaining = minutes;
  tasks.forEach((t,i) => {
    t.minutes = i===tasks.length-1 ? remaining : Math.max(1,Math.floor(minutes*weight(t)/total));
    remaining -= t.minutes;
  });
  return tasks;
}

export function taskComplete(task,state,model,day) {
  if (task.done) return true;
  switch (task.kind) {
    case "topics": return state.mastery[task.target] >= 3;
    case "practice": return !!state.practice[task.target];
    case "proof": return model.checkpointValid(task.phase);
    case "personal": return state.today.some(row=>row.text===task.label && row.done);
    case "mistake": return !state.mistakes.some(m=>m.phase===task.phase && !m.resolved);
    case "review": return state.reviews[task.phase]?.some(r=>r.outcome==="solo" && dayKey(new Date(r.ts))===day);
    case "ticket": {
      const ticket = tickets.find(t=>t.id===task.target);
      return ticket && state.workLog[ticket.id]?.some(r=>accepted(ticket,r));
    }
  }
}
