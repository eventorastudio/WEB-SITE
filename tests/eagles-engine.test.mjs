import test from "node:test";
import assert from "node:assert/strict";
import { blankRecords, applyGame, buildRecords, findMathematicalScenario, rankConference, selectTiebreakWinner, validateSchedule, adaptivePlan, wilson, summarizeLive, simulateSync, seededRandom } from "../eagles/engine.js";

const game=(id,away,home,awayScore=0,homeScore=0,completed=true)=>({id,date:new Date(Date.UTC(2026,0,1+Number(id))).toISOString(),away:{abbr:away,score:awayScore},home:{abbr:home,score:homeScore},status:{state:completed?"post":"in",completed}});

test("valida 272 juegos únicos y detecta duplicados",()=>{
  const games=Array.from({length:272},(_,i)=>game(String(i),"PHI","DAL",i%2,0));
  const result=validateSchedule(games);assert.equal(result.valid,true);assert.equal(result.complete,true);assert.equal(result.unique,272);
  const duplicate=validateSchedule([...games.slice(0,271),games[0]]);assert.equal(duplicate.valid,false);assert.match(duplicate.errors.join(" "),/Duplicado/);
});

test("un partido en vivo no altera el récord oficial",()=>{
  const records=buildRecords([game("1","DAL","PHI",21,7,false)]);assert.equal(records.PHI.wins,0);assert.equal(records.PHI.losses,0);
});

test("aplica head-to-head antes del resto en un empate divisional",()=>{
  const records=blankRecords();applyGame(records,game("1","DAL","PHI",10,24),"H");const result=selectTiebreakWinner(["PHI","DAL"],records,"division");assert.equal(result.winner,"PHI");
});

test("rankConference separa campeones divisionales y tres wild cards",()=>{
  const records=blankRecords();for(const [team,wins] of [["PHI",12],["DET",11],["TB",10],["SF",9],["DAL",8],["GB",8],["SEA",7],["MIN",7]])records[team].wins=wins;
  const ranked=rankConference(records);assert.equal(ranked.filter(x=>x.playoff).length,7);assert.equal(ranked[0].divisionLeader,true);
});

test("demuestra supervivencia con búsqueda exhaustiva",()=>{
  const records=blankRecords();records.PHI.wins=10;const result=findMathematicalScenario({records,remaining:[]});assert.equal(result.status,"alive");assert.equal(result.exact,true);
});

test("no declara eliminación cuando el espacio no es concluyente",()=>{
  const records=blankRecords();const remaining=Array.from({length:13},(_,i)=>game(String(i),i%2?"DAL":"PHI",i%2?"PHI":"DAL",0,0,false));const result=findMathematicalScenario({records,remaining});assert.notEqual(result.status,"eliminated");
});

test("plan adaptativo e intervalo de Wilson son deterministas",()=>{
  assert.deepEqual(adaptivePlan(.2,20),[50000]);assert.deepEqual(adaptivePlan(.03,20),[50000,250000]);assert.deepEqual(adaptivePlan(.005,10),[50000,250000,1000000]);
  const interval=wilson(0,50000);assert.equal(interval[0],0);assert.equal(interval[1]>0,true);
});

test("distingue pregame, vivo, final, overtime, postponed y suspended",()=>{
  const games=[game("1","PHI","DAL",0,0,false),game("2","PHI","NYG",14,10,false),game("3","PHI","WAS",24,20,true),game("4","PHI","SF",27,27,false),game("5","PHI","TB",0,0,false),game("6","PHI","CAR",0,0,false)];
  games[0].status.state="pre";games[1].status.state="in";games[2].status.state="post";games[3].status.state="post";games[4].status.state="postponed";games[5].status.state="suspended";
  assert.equal(summarizeLive(games).length,1);const records=buildRecords(games);assert.equal(records.PHI.wins,1);assert.equal(records.PHI.losses,0);
});

test("la simulación es reproducible con la misma semilla",()=>{
  const records=blankRecords();records.PHI.wins=8;const snapshot={records,remaining:[game("1","PHI","DAL",0,0,false),game("2","NYG","PHI",0,0,false)]};const a=simulateSync(snapshot,50,seededRandom(42)),b=simulateSync(snapshot,50,seededRandom(42));assert.deepEqual(a,b);
});
