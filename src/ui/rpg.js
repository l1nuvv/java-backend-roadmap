import {phases} from "../data/roadmap.js";
import {progression,ranks,trackOf} from "../domain/progression.js";
import {esc,fmtDate} from "../lib/utils.js";
import {sprite} from "./sprites.js";

const symbols=["book","java","web","data","gear","cup"];
const date=ts=>ts?esc(fmtDate(ts)):"Дата не записана";
function meter(game) {
  return `<div class="xp-meter"><span>Ур. ${game.level}</span><progress value="${game.into}" max="${game.need}" aria-label="Опыт до следующего уровня"></progress><b>${game.into} / ${game.need} XP</b></div>`;
}
function header(g) {
  return `<a href="#profile" class="player">${sprite("hero",g.rank)}
    <div><strong>${ranks[g.rank][0]}</strong><small>${g.xp} XP всего</small></div>
    ${meter(g)}</a><a href="#profile" class="loot">${sprite("cup")} ${g.awards.filter(a=>a.unlocked).length}/${g.awards.length} <span>наград</span></a>`;
}
export function character(state,model,study) {
  const g=progression(state,model,study);
  return `<section class="character">
    <div class="portrait">${sprite("hero",g.rank)}<div>${sprite(symbols[g.rank])} Ранг ${g.rank+1} / ${ranks.length}</div></div>
    <div class="bio"><div class="eyebrow">Профиль персонажа · ${g.xp} XP</div>
    <h2>${ranks[g.rank][0]}</h2>${meter(g)}
    <p>${ranks[g.rank+1]?"Следующий ранг · "+ranks[g.rank+1][0]+" / "+ranks[g.rank+1][1]:"Получен высший игровой ранг"}</p>
    <div class="path-ranks">${ranks.map(([name],i)=>`<span class="${i<=g.rank?"earned":""}">${sprite(symbols[i])}${name}</span>`).join("")}</div>
    </div>
  </section>
  <details class="xp-log"><summary>История опыта и правила · ${g.entries.length} результатов</summary>
    <p>Первый самостоятельный ответ по этапу даёт 20 XP, первое проверенное исправление по этапу или в общем журнале даёт 25 XP. Зачёт приносит 100–180 XP. Тикеты дают 50–90 XP, с подсказкой половину. Боссы дают 200–350 XP только за самостоятельную сдачу. Релиз приносит ещё 300 XP.</p>
    <p>Каждый уровень требует на 25 XP больше предыдущего. Ранги идут по порядку и требуют зачётов и испытаний. Опыт отражает действующие результаты. При отмене зачёта связанные баллы снимаются до восстановления. Игровой ранг не оценивает готовность к найму.</p>
    ${ranks.slice(1).map(([name,rule])=>`<div><b>${name}</b> ${rule}</div>`).join("")}
    <h3>Зачтено</h3>${g.entries.map(e=>`<div class="xp-row">${sprite(e.icon)}<span>${esc(e.label)}<small>${date(e.ts)}</small></span><b>+${e.xp} XP</b></div>`).join("")||"Пока нет результатов. Начни с самостоятельной карточки."}
  </details>
  <details class="awards" open><summary>Коллекция наград · ${g.awards.filter(a=>a.unlocked).length} из ${g.awards.length}</summary>
    ${[...new Set(g.awards.map(a=>a.category))].map(category=>`<h3>${category}</h3><div class="trophies">${g.awards.filter(a=>a.category===category).map(a=>`<div class="${a.unlocked?"earned":""}">${sprite(a.icon)}<div><strong>${esc(a.label)}</strong><small>${esc(a.reason)}</small><small>${a.unlocked?"Получено · "+date(a.ts):a.count+" / "+a.total}</small></div></div>`).join("")}</div>`).join("")}
  </details>`;
}

export function mountRpg(app,model) {
  const hud=document.createElement("div");
  hud.className="hud";
  document.querySelector(".topbar").after(hud);
  hud.innerHTML='<div class="hud-inner"></div><button class="fx-switch" aria-label="Эффекты наград"></button>';
  const toggle=hud.lastElementChild;
  const toast=document.createElement("div");
  toast.className="reward";
  toast.setAttribute("role","status");
  document.body.append(toast);
  const syncMotion=()=>{
    document.body.classList.toggle("quiet",!!app.getState().quietEffects);
    toggle.textContent=app.getState().quietEffects?"Эффекты выкл":"Эффекты вкл";
    toggle.setAttribute("aria-pressed",String(!app.getState().quietEffects));
  };
  toggle.onclick=()=>{
    app.getState().quietEffects=!app.getState().quietEffects;
    syncMotion();
    app.save();
  };
  let last,timeout;
  function update(local) {
    const game=progression(app.getState(),model);
    const previous=last;
    last=game;
    syncMotion();
    if(previous && previous.xp===game.xp && previous.rank===game.rank &&
       JSON.stringify(previous.awards)===JSON.stringify(game.awards)) return;
    hud.firstElementChild.innerHTML=header(game);
    if(!previous || !local || game.xp<=previous.xp) return;
    const gained=game.entries.filter(e=>!previous.entries.some(old=>old.id===e.id));
    const boss=gained.find(e=>/^B/.test(e.id));
    const unlocked=game.opened.filter(id=>!previous.opened.includes(id));
    const awards=game.awards.filter((a,i)=>a.unlocked&&!previous.awards[i].unlocked);
    const headline=boss?"Босс побеждён":game.rank>previous.rank?"Новый ранг":game.level>previous.level?"Новый уровень":awards.length?"Новая награда":"Результат зачтён";
    const lines=[
      game.rank>previous.rank?ranks[game.rank][0]:"",
      game.level>previous.level?"Уровень "+game.level:"",
      unlocked.length?"Открыто · "+unlocked.map(id=>phases.find(p=>p.id===id).title).join(", "):"",
      ...awards.map(a=>"Награда · "+a.label),
    ];
    if(unlocked.length) requestAnimationFrame(()=>requestAnimationFrame(()=>{
      for(const id of unlocked) document.querySelector(`.session-phases [data-open-phase="${id}"]`)?.classList.add("unlock");
    }));
    toast.className="reward";
    toast.innerHTML=`${sprite(boss?.id||awards[0]?.icon||gained[0]?.icon||"cup")}
      <div><b>${headline} · +${game.xp-previous.xp} XP</b>
      <div>${esc(gained[0]?.label)}</div>${lines.filter(Boolean).map(x=>`<small>${esc(x)}</small>`).join("")}</div>`;
    void toast.offsetWidth;
    toast.classList.add("visible",boss?"victory":lines.some(Boolean)?"major":"minor");
    clearTimeout(timeout);
    timeout=setTimeout(()=>toast.className="reward",boss?5200:3400);
  }
  update(false);
  window.addEventListener("roadmap:saved",e=>update(e.detail?.local));
}

export function decorateMap(host,study) {
  for (const node of host.querySelectorAll("[data-node]")) {
    const id=node.dataset.node;
    const [label,,icon]=trackOf(id);
    node.querySelector(".node-number").innerHTML=sprite(icon);
    node.title=label;
    const boss=study.backlog.find(x=>x.t.phase===id&&x.t.boss);
    if (boss) node.insertAdjacentHTML("beforeend",`<i class="map-boss ${boss.done?"earned":""}" title="${boss.done?"Победа":"Испытание"} · ${boss.t.id}">${sprite(boss.t.id)}${boss.done?"✓":boss.t.id}</i>`);
  }
  host.querySelectorAll(".dependency-edge").forEach(edge=>{
    if(host.querySelector(`[data-node="${edge.dataset.from}"].done`)) edge.classList.add("traced");
  });
}
