import test from "node:test";
import assert from "node:assert/strict";
import { lessons, tickets } from "../src/data/workshop.js";
import { phases } from "../src/data/roadmap.js";
import { createProgressModel } from "../src/domain/progress.js";
import { dayKey, studyModel, schedule, makePlan, accepted, taskComplete } from "../src/domain/study.js";
import { migrate, validateImport } from "../src/state/schema.js";
import { merge } from "../src/cloud/merge.js";
import { progression } from "../src/domain/progression.js";

const empty = () => migrate({schemaVersion:3});
const attempt = (outcome,day=1)=>({
  outcome,ts:new Date(2027,0,day,12).toISOString(),response:"Объяснение",hint:outcome==="assisted",
});
function pass(state,p) {
  p.topics.forEach((_,i)=>state.mastery[p.id+":m:"+i]=3);
  p.practice.forEach((_,i)=>state.practice[p.id+":p:"+i]=true);
  state.checkpoint[p.id]={passed:true,tasks:p.test.map(()=>true)};
  state.evidence[p.id]="git abc · mvn test";
}

test("migration, nested attempts and drafts validate without discarding historical fields",()=>{
  const s=migrate({schemaVersion:2,checks:{"p1:t:1":true},legacy:42});
  assert.equal(s.mastery["p1:m:1"],3);
  assert.equal(s.legacy,42);
  assert.deepEqual(s.reviews,{});
  for (const data of [
    {sessionPlan:{minutes:-30}}, {sessionPlan:{tasks:[{phase:"p0"}]}},
    {studyNotes:{p1:[]}}, {bookmarks:{p0:"false"}},
    {reviews:{p5:[{...attempt("solo"),hint:true}]}},
    {workLog:{B02:[{outcome:"solo",checks:null}]}},
  ]) assert.throws(()=>validateImport({...s,...data}));
});

test("review adapts to past attempts, does not reward reading, repeated same-day answers or drafts",()=>{
  const rows = [attempt("read")];
  assert.equal(schedule(rows).streak,0);
  rows.push(attempt("solo"),attempt("solo"),attempt("draft",2));
  assert.equal(schedule(rows).due,"2027-01-02");
  rows.push(attempt("solo",2));
  assert.equal(schedule(rows).due,"2027-01-05");
  rows.push(attempt("assisted",5));
  assert.equal(schedule(rows).due,"2027-01-06");
  rows.push(attempt("again",6));
  assert.equal(schedule(rows).due,"2027-01-06");
  const s=empty(), model=createProgressModel(()=>s);
  s.reviews.p0=rows;
  pass(s,phases[0]);
  const study=studyModel(s,model,"2027-01-06");
  assert.equal(study.status(phases[0]),"Требуется повторение");
  assert.equal(model.checkpointValid("p0"),true);
});

test("goal follows prerequisites and mode, bounded missed reviews fit a fresh time budget",()=>{
  const s=empty(), model=createProgressModel(()=>s);
  s.sessionPlan.goal="p5";
  assert.equal(model.findNext().id,"p0");
  pass(s,phases[0]);
  assert.equal(model.findNext().id,"p5");
  for (const p of phases) s.reviews[p.id]=[attempt("again")];
  s.today.push({text:"Проверить пул соединений",done:false});
  const study=studyModel(s,model,"2027-02-28");
  for(const minutes of [15,45,90]) {
    s.sessionPlan.minutes=minutes;
    const tasks=makePlan(s,model,study);
    assert.equal(tasks.reduce((a,t)=>a+t.minutes,0),minutes);
    assert.ok(tasks.length<=6);
    assert.ok(tasks.filter(t=>t.kind==="review").length<=2);
    assert.equal(tasks[0].kind,"personal");
    assert.ok(!taskComplete(tasks[0],s,model,dayKey()));
    validateImport({...s,sessionPlan:{...s.sessionPlan,tasks}});
  }
  s.today[0].done=true;
  s.sessionPlan.priority="project";
  assert.equal(makePlan(s,model,study)[0].kind,"ticket");
  s.reviews={};s.mastery={};s.practice={};s.sessionPlan={};s.mode="accelerated";
  assert.equal(makePlan(s,model,studyModel(s,model))[0].kind,"ticket");
});

test("ticket chain and bosses require actual criteria, evidence, reasoning and dependencies",()=>{
  const s=empty(), model=createProgressModel(()=>s);
  assert.equal(new Set(tickets.map(t=>t.id)).size,17);
  assert.equal(tickets.filter(t=>t.boss).length,4);
  const result={ts:new Date().toISOString(),evidence:"commit abc",analysis:"Проверил границы",checks:[true,true,true],hints:0,outcome:"solo"};
  assert.deepEqual(new Set(Object.keys(lessons)),new Set(phases.map(p=>p.id)));
  for (const p of phases) pass(s,p);
  for (const t of tickets) {
    const study=studyModel(s,model);
    assert.equal(study.next.t,t);
    assert.ok(study.next.open);
    assert.equal(study.backlog.filter(x=>x.open && !x.done).length,1);
    assert.ok(!accepted(t,{...result,checks:[true]}));
    assert.ok(!accepted(t,{...result,evidence:" "}));
    assert.equal(accepted(t,{...result,hints:1,outcome:"assisted"}),!t.boss);
    if (t.boss) assert.ok(t.skills.length>=3);
    s.workLog[t.id]=[result];
  }
  assert.equal(studyModel(s,model).next,undefined);
  const full=progression(s,model);
  assert.equal(full.rank,5);
  assert.equal(full.entries.filter(x=>x.id==="release").length,1);
  s.workLog.B04.push(result);
  assert.equal(progression(s,model).xp,full.xp);
  s.evidence.p0="";
  assert.equal(progression(s,model).rank,0);
  assert.ok(progression(s,model).xp<full.xp);
  assert.equal(studyModel(s,model).next.t.id,"T02");
  assert.equal(studyModel(s,model).next.open,false);
  validateImport(s);
});

test("XP uses unique outcomes, ignores passive actions and restores old checkpoints",()=>{
  const s=empty(), model=createProgressModel(()=>s);
  s.today=[{text:"Build",done:true}];
  s.reviews.p0=[attempt("read"),attempt("assisted")];
  s.practice["p0:p:0"]=true;
  assert.equal(progression(s,model).xp,0);
  s.reviews.p0.push(attempt("solo"),attempt("solo",2));
  s.mistakes=Array(5).fill({phase:"p0",text:"Error",fix:"Updated",verify:"Test passed",resolved:true});
  assert.equal(progression(s,model).xp,45);
  pass(s,phases[0]);
  assert.equal(progression(migrate(s),model).xp,145);
  assert.equal(progression(s,model).level,2);
  assert.equal(progression(s,model).rank,0);
});

test("only identified additions to an intact activity log can merge automatically",()=>{
  const a={id:"a",text:"A",ts:"2027-01-01"}, b={id:"b",text:"B",ts:"2027-01-02"};
  const base={activity:[{text:"Legacy"}]}, local={activity:[a,...base.activity]}, remote={activity:[b,...base.activity]};
  const conflicts=[];
  assert.deepEqual(merge(base,local,remote,"local","",conflicts).activity,[b,a,...base.activity]);
  assert.deepEqual(conflicts,[]);
  merge(base,{activity:[a]},remote,"local","",conflicts);
  assert.deepEqual(conflicts,["activity"]);
  const other=[];
  merge({reviews:{}},{reviews:{p0:[attempt("solo")]}},{reviews:{p0:[attempt("read")]}},"local","",other);
  assert.deepEqual(other,["reviews.p0"]);
});
