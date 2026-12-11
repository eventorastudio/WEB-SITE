const SEASON = 2026;
const STORAGE_KEY = "eventora.eagles.snapshot.v1";
const HISTORY_KEY = "eventora.eagles.history.v1";
const ESPN_URL = "https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard";
const NFC = new Set(["ARI","ATL","CAR","CHI","DAL","DET","GB","LAR","MIN","NO","NYG","PHI","SF","SEA","TB","WAS"]);
const TEAMS = {
  ARI:["Arizona","NFC West"], ATL:["Atlanta","NFC South"], BAL:["Baltimore","AFC North"], BUF:["Buffalo","AFC East"], CAR:["Carolina","NFC South"], CHI:["Chicago","NFC North"], CIN:["Cincinnati","AFC North"], CLE:["Cleveland","AFC North"], DAL:["Dallas","NFC East"], DEN:["Denver","AFC West"], DET:["Detroit","NFC North"], GB:["Green Bay","NFC North"], HOU:["Houston","AFC South"], IND:["Indianapolis","AFC South"], JAX:["Jacksonville","AFC South"], KC:["Kansas City","AFC West"], LAC:["LA Chargers","AFC West"], LAR:["LA Rams","NFC West"], LV:["Las Vegas","AFC West"], MIA:["Miami","AFC East"], MIN:["Minnesota","NFC North"], NE:["New England","AFC East"], NO:["New Orleans","NFC South"], NYG:["NY Giants","NFC East"], NYJ:["NY Jets","AFC East"], PHI:["Philadelphia","NFC East"], PIT:["Pittsburgh","AFC North"], SEA:["Seattle","NFC West"], SF:["San Francisco","NFC West"], TB:["Tampa Bay","NFC South"], TEN:["Tennessee","AFC South"], WAS:["Washington","NFC East"]
};
const $ = (id) => document.getElementById(id);
let state = { snapshot:null, history:[], simulator:{} };

function nowLocal(){ return new Intl.DateTimeFormat("es-MX",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Monterrey"}).format(new Date()); }
function pct(n){ if(n == null || Number.isNaN(n)) return "—"; return n < .0001 && n > 0 ? "<0.01%" : `${(n*100).toFixed(n < .01 ? 2 : 1)}%`; }
function signedPct(n){ return n == null ? "—" : `${n >= 0 ? "+" : ""}${(n*100).toFixed(1)} pp`; }
function clamp(n,min,max){ return Math.min(max,Math.max(min,n)); }
function teamName(abbr){ return TEAMS[abbr]?.[0] || abbr; }
function division(abbr){ return TEAMS[abbr]?.[1] || "NFC"; }
function normalizeAbbr(abbr){ return ({WSH:"WAS",JAC:"JAX"}[abbr]||abbr); }
function recordText(r){ return `${r.wins}-${r.losses}-${r.ties}`; }
function esc(s){ return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[c])); }

function blankRecords(){ return Object.fromEntries(Object.keys(TEAMS).map(t=>[t,{team:t,wins:0,losses:0,ties:0,divWins:0,divLosses:0,divTies:0,confWins:0,confLosses:0,confTies:0,pointsFor:0,pointsAgainst:0,games:0}])); }
function parseEvent(event){
  const comp=event.competitions?.[0]; if(!comp) return null;
  const teams={}; for(const c of comp.competitors||[]){ const abbr=normalizeAbbr(c.team?.abbreviation); if(abbr) teams[c.homeAway]={abbr,name:c.team.displayName||teamName(abbr),score:Number(c.score)||0,logo:c.team.logo||c.team.logos?.[0]?.href||""}; }
  if(!teams.home||!teams.away) return null;
  const status=event.status?.type||{};
  return {id:event.id,date:event.date,season:SEASON,week:event.week?.number||null,away:teams.away,home:teams.home,status:{state:status.state||"pre",completed:Boolean(status.completed),description:status.shortDetail||status.detail||status.description||"Programado",period:event.status?.period||0,clock:event.status?.displayClock||""},odds:comp.odds?.[0]||null};
}
async function fetchJson(url){ const r=await fetch(url,{headers:{Accept:"application/json"}}); if(!r.ok) throw new Error(`${r.status} ${r.statusText}`); return r.json(); }
async function fetchSeason(){
  const urls=Array.from({length:18},(_,i)=>`${ESPN_URL}?limit=100&dates=${SEASON}&seasontype=2&week=${i+1}`);
  try {
    const responses=await Promise.all(urls.map(fetchJson));
    const map=new Map(); responses.flatMap(x=>x.events||[]).forEach(e=>{const parsed=parseEvent(e);if(parsed)map.set(parsed.id,parsed);});
    if(map.size) return [...map.values()].sort((a,b)=>new Date(a.date)-new Date(b.date));
  } catch (error) { console.warn("ESPN no disponible; se intenta nflverse",error); }
  return fetchNflverse();
}
function parseCsvLine(line){const out=[];let value="",quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&line[i+1]==='"'){value+='"';i++;}else if(c==='"'){quoted=!quoted;}else if(c===','&&!quoted){out.push(value);value="";}else value+=c;}out.push(value);return out;}
async function fetchNflverse(){
  const response=await fetch("https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"); if(!response.ok)throw new Error("ESPN y nflverse no están disponibles");
  const lines=(await response.text()).split(/\r?\n/).filter(Boolean),headers=parseCsvLine(lines.shift()),idx=Object.fromEntries(headers.map((h,i)=>[h,i])),games=[];
  for(const line of lines){const c=parseCsvLine(line);if(Number(c[idx.season])!==SEASON||c[idx.game_type]!=="REG")continue;const hasScore=c[idx.away_score]!==""&&c[idx.home_score]!=="";const away=c[idx.away_team],home=c[idx.home_team];games.push({id:c[idx.game_id],date:new Date(`${c[idx.gameday]}T${c[idx.gametime]||"12:00"}:00Z`).toISOString(),season:SEASON,week:Number(c[idx.week])||null,away:{abbr:away,name:teamName(away),score:hasScore?Number(c[idx.away_score]):0},home:{abbr:home,name:teamName(home),score:hasScore?Number(c[idx.home_score]):0},status:{state:hasScore?"post":"pre",completed:hasScore,description:hasScore?"Final":"Programado",period:0,clock:""}});}
  if(!games.length)throw new Error("No hay juegos 2026 en nflverse"); return games;
}
function applyGame(records,g,forced){
  const a=g.away.abbr,h=g.home.abbr; if(!records[a]||!records[h]) return;
  const outcome=forced || (g.away.score===g.home.score?"T":g.away.score>g.home.score?"A":"H");
  const ar=records[a],hr=records[h]; ar.games++;hr.games++;
  const sameDiv=division(a)===division(h), bothNfc=NFC.has(a)&&NFC.has(h);
  if(outcome==="A"){ar.wins++;hr.losses++;ar.pointsFor+=g.away.score;ar.pointsAgainst+=g.home.score;hr.pointsFor+=g.home.score;hr.pointsAgainst+=g.away.score; if(sameDiv){ar.divWins++;hr.divLosses++;} if(bothNfc){ar.confWins++;hr.confLosses++;}}
  else if(outcome==="H"){hr.wins++;ar.losses++;ar.pointsFor+=g.away.score;ar.pointsAgainst+=g.home.score;hr.pointsFor+=g.home.score;hr.pointsAgainst+=g.away.score; if(sameDiv){hr.divWins++;ar.divLosses++;} if(bothNfc){hr.confWins++;ar.confLosses++;}}
  else {ar.ties++;hr.ties++;ar.pointsFor+=g.away.score;ar.pointsAgainst+=g.home.score;hr.pointsFor+=g.home.score;hr.pointsAgainst+=g.away.score; if(sameDiv){ar.divTies++;hr.divTies++;} if(bothNfc){ar.confTies++;hr.confTies++;}}
}
function sortKey(r){ return [r.wins+r.ties/2, (r.divWins+r.divTies/2)/(r.divWins+r.divLosses+r.divTies||1), (r.confWins+r.confTies/2)/(r.confWins+r.confLosses+r.confTies||1), r.pointsFor-r.pointsAgainst]; }
function compare(a,b){ const ka=sortKey(a),kb=sortKey(b); for(let i=0;i<ka.length;i++)if(ka[i]!==kb[i])return kb[i]-ka[i]; return a.team.localeCompare(b.team); }
function rankNfc(records){
  const nfc=Object.values(records).filter(r=>NFC.has(r.team));
  const leaders=["NFC East","NFC North","NFC South","NFC West"].map(div=>nfc.filter(r=>division(r.team)===div).sort(compare)[0]).filter(Boolean).sort(compare);
  const leaderIds=new Set(leaders.map(r=>r.team));
  return [...leaders,...nfc.filter(r=>!leaderIds.has(r.team)).sort(compare)];
}
function buildSnapshot(games){
  const completed=games.filter(g=>g.status.completed); const live=games.filter(g=>g.status.state==="in"); const upcoming=games.filter(g=>!g.status.completed&&g.status.state!=="in");
  const records=blankRecords(); completed.forEach(g=>applyGame(records,g));
  const nfc=rankNfc(records), phi=records.PHI, phiRank=nfc.findIndex(x=>x.team==="PHI");
  const remaining=games.filter(g=>!g.status.completed&&g.status.state!=="in");
  const eaglesRemaining=remaining.filter(g=>g.home.abbr==="PHI"||g.away.abbr==="PHI");
  const futureWins=phi.wins+eaglesRemaining.length, currentCutoff=nfc[6]?.wins??0;
  const mathematicallyAlive=futureWins>=currentCutoff;
  const modelGames=remaining.map(g=>({id:g.id,home:g.home.abbr,away:g.away.abbr,p:winProbability(records,g)}));
  return {season:SEASON,updatedAt:new Date().toISOString(),localUpdatedAt:nowLocal(),games,completed,live,remaining,records,nfc,phiRank,mathematicallyAlive,mathStatus:mathematicallyAlive?"Continúa vivo":"Eliminado matemáticamente",eaglesRemaining,modelGames,source:"ESPN scoreboard"};
}
function winProbability(records,g){ const a=records[g.away.abbr],h=records[g.home.abbr]; if(!a||!h)return .5; const rating=r=>r.wins-r.losses+(r.pointsFor-r.pointsAgainst)/100; return clamp(.5+(rating(h)-rating(a))*.035+.045,.12,.88); }
function runSimulation(snapshot){
  return new Promise((resolve,reject)=>{ const workerCode=`self.onmessage=({data})=>{const N=data.iterations,base=data.base,games=data.games,nfc=data.nfc,divs=data.divs;let p=0,d=0;for(let i=0;i<N;i++){const r={};for(const [t,v] of Object.entries(base))r[t]={...v};for(const g of games){const x=Math.random();const out=x<g.p?'H':x<g.p+.008?'T':'A';const h=r[g.home],a=r[g.away];if(out==='H'){h.wins++;a.losses++;}else if(out==='A'){a.wins++;h.losses++;}else{h.ties++;a.ties++;}}const vals=Object.values(r).filter(x=>nfc.includes(x.team));const key=x=>[x.wins+x.ties/2,(x.confWins||0)/(x.confLosses+x.confWins||1),x.pointsFor-x.pointsAgainst];vals.sort((a,b)=>{const A=key(a),B=key(b);for(let j=0;j<A.length;j++)if(A[j]!==B[j])return B[j]-A[j];return a.team.localeCompare(b.team)});const leaders=divs.map(d=>vals.filter(x=>x.div===d).sort((a,b)=>b.wins-a.wins)[0]).filter(Boolean);const ids=new Set(leaders.map(x=>x.team));const seeds=[...leaders.sort((a,b)=>b.wins-a.wins),...vals.filter(x=>!ids.has(x.team))];const idx=seeds.findIndex(x=>x.team==='PHI');if(idx>=0&&idx<7){p++;if(ids.has('PHI'))d++;}}self.postMessage({playoffs:p/N,division:d/N,wildcard:Math.max(0,p/N-d/N)});}`;
    const blob=new Blob([workerCode],{type:"text/javascript"}),worker=new Worker(URL.createObjectURL(blob)); worker.onmessage=e=>{worker.terminate();resolve(e.data)};worker.onerror=e=>{worker.terminate();reject(e.error||new Error("Worker error"))}; worker.postMessage({iterations:50000,base:Object.fromEntries(Object.entries(snapshot.records).map(([k,r])=>[k,{...r,div:division(k),confWins:r.confWins,confLosses:r.confLosses}])),games:snapshot.modelGames,nfc:[...NFC],divs:["NFC East","NFC North","NFC South","NFC West"]}); });
}
function formatGame(g){ const d=new Date(g.date);return `${d.toLocaleDateString("es-MX",{weekday:"short",day:"numeric",month:"short"})} · ${d.toLocaleTimeString("es-MX",{hour:"numeric",minute:"2-digit"})}`; }
function render(snapshot,simulation){
  const phi=snapshot.records.PHI; const prior=state.history.at(-1); const value=simulation?.playoffs??null; $("playoffProbability").textContent=pct(value);$("probabilityDelta").textContent=prior?signedPct(value-prior.playoffs):"Nueva captura";$("divisionProbability").textContent=pct(simulation?.division);$("wildCardProbability").textContent=pct(simulation?.wildcard);$("mathStatus").textContent=snapshot.mathStatus;$("recordLabel").textContent=recordText(phi);$("bestRecord").textContent=`${phi.wins+snapshot.eaglesRemaining.length}-${phi.losses}`;$("worstRecord").textContent=`${phi.wins}-${phi.losses+snapshot.eaglesRemaining.length}`;$("recordRank").textContent=`NFC #${snapshot.phiRank+1}`;$("divisionRank").textContent=`${rankNfc(snapshot.records).filter(r=>division(r.team)==="NFC East").findIndex(r=>r.team==="PHI")+1}º NFC Este`;$("snapshotLabel").textContent=`Actualizado ${snapshot.localUpdatedAt}`;$("connectionLabel").textContent=`Fuente conectada · ${snapshot.games.length} juegos`;$("standingsMeta").textContent=`${snapshot.completed.length} finalizados · ${snapshot.live.length} en vivo`;
  const gauge=$("gauge");gauge.style.setProperty("--progress",value?`${Math.max(value*100,1)}%`:"0%"); const pill=$("statusPill");pill.textContent=snapshot.mathStatus.toUpperCase();pill.className=`status-pill ${snapshot.mathStatus.includes("Eliminado")?"status-out":snapshot.live.length?"status-risk":"status-live"}`;
  $("liveGames").innerHTML=snapshot.live.length?snapshot.live.map(g=>`<div class="live-game"><div class="live-team away">${esc(g.away.name)}</div><div class="live-score">${g.away.score} — ${g.home.score}</div><div class="live-team">${esc(g.home.name)}</div><div class="live-status">${esc(g.status.description)} · ${esc(g.status.clock||"Tiempo en juego")}</div></div>`).join(""):"<div class='empty-state'>No hay partidos en curso en esta captura.</div>";
  $("standingsBody").innerHTML=snapshot.nfc.map((r,i)=>`<tr class="${r.team==="PHI"?"highlight":""} ${i<7?"playoff":""}"><td>${i+1}</td><td><div class="team-cell"><span class="team-dot ${r.team==="PHI"?"eagles":""}"></span>${esc(teamName(r.team))}<span class="badge-text">${r.team}</span></div></td><td>${recordText(r)}</td><td>${r.divWins}-${r.divLosses}</td><td>${r.confWins}-${r.confLosses}</td><td>${i<7?"PLAYOFF":r.wins+snapshot.remaining.filter(g=>g.away.abbr===r.team||g.home.abbr===r.team).length<snapshot.nfc[6].wins?"ELIMINADO":"EN CARRERA"}</td></tr>`).join("");
  const relevant=snapshot.remaining.filter(g=>NFC.has(g.away.abbr)||NFC.has(g.home.abbr)).slice(0,6);$("supportList").innerHTML=relevant.length?relevant.map(g=>{const phiGame=g.home.abbr==="PHI"||g.away.abbr==="PHI";const support=phiGame?"Philadelphia debe ganar":`${teamName(g.away.abbr)} conviene sobre ${teamName(g.home.abbr)}`;return `<div class="support-item"><span class="impact-dot ${phiGame?"critical":"good"}"></span><div><div class="item-title">${esc(support)}</div><div class="item-detail">${esc(formatGame(g))} · ${esc(g.away.abbr)} vs ${esc(g.home.abbr)}</div></div></div>`}).join(""):"<div class='empty-state'>No hay partidos futuros identificados.</div>";
  const liveRisk=snapshot.live.length?"<div class='elimination-item'><span class='impact-dot critical'></span><div><div class='item-title'>ELIMINACIÓN PROVISIONAL — LOS RESULTADOS TODAVÍA PUEDEN CAMBIAR</div><div class='item-detail'>Hay partidos en curso; no se contabilizan como resultados definitivos.</div></div></div>":"";$("eliminationContent").innerHTML=liveRisk+`<div class="elimination-item"><span class="impact-dot ${snapshot.mathematicallyAlive?"good":"critical"}"></span><div><div class="item-title">${snapshot.mathStatus}</div><div class="item-detail">Máximo proyectado de Philadelphia: ${phi.wins+snapshot.eaglesRemaining.length} victorias. La viabilidad usa una cota matemática conservadora.</div></div></div>`;
  renderHistory(); renderSimulator(snapshot);
}
function renderHistory(){ const chart=$("historyChart"); if(!state.history.length){chart.innerHTML="<div class='empty-state'>Actualiza una vez para comenzar el historial.</div>";return} chart.innerHTML=state.history.slice(-16).map((x,i)=>`<div class="history-bar" style="height:${Math.max(4,x.playoffs*100)}%" title="${pct(x.playoffs)}"><span>${pct(x.playoffs)}</span></div>`).join(""); }
function renderSimulator(snapshot){ const games=snapshot.eaglesRemaining; if(!games.length){$("simulatorList").innerHTML="<div class='empty-state'>No quedan partidos de Philadelphia en el calendario consultado.</div>";updateSimResult(snapshot);return} $("simulatorList").innerHTML=games.map(g=>{const val=state.simulator[g.id]||"?";return `<div class="sim-row"><div class="sim-matchup">${esc(g.away.abbr)} @ ${esc(g.home.abbr)}<small>${esc(formatGame(g))}</small></div><div class="sim-controls">${[["H","Casa"],["A","Visita"],["T","Empate"],["?","?"]].map(([k,l])=>`<button data-sim="${g.id}" data-value="${k}" class="${val===k?"active":""}">${l}</button>`).join("")}</div></div>`}).join(""); document.querySelectorAll("[data-sim]").forEach(b=>b.addEventListener("click",()=>{state.simulator[b.dataset.sim]=b.dataset.value;renderSimulator(snapshot)}));updateSimResult(snapshot); }
function updateSimResult(snapshot){ const r={...snapshot.records.PHI}; Object.entries(state.simulator).forEach(([id,v])=>{const g=snapshot.eaglesRemaining.find(x=>x.id===id);if(!g||v==="?")return;if(v==="T")r.ties++;else if((v==="H"&&g.home.abbr==="PHI")||(v==="A"&&g.away.abbr==="PHI"))r.wins++;else r.losses++;});$("simResult").innerHTML=`<span>Escenario proyectado · Philadelphia</span><strong>${recordText(r)} · ${r.wins>=10?"En posición fuerte":"Aún depende de resultados"}</strong>`; }
async function refresh(){ const btn=$("refreshButton");btn.disabled=true;$("notice").hidden=true;$("connectionLabel").textContent="Consultando ESPN…";try{const games=await fetchSeason();const snapshot=buildSnapshot(games);const simulation=await runSimulation(snapshot);snapshot.simulation=simulation;const entry={at:snapshot.updatedAt,playoffs:simulation.playoffs,record:recordText(snapshot.records.PHI),math:snapshot.mathStatus};state.snapshot=snapshot;state.history=[...state.history,entry].slice(-30);localStorage.setItem(STORAGE_KEY,JSON.stringify(snapshot));localStorage.setItem(HISTORY_KEY,JSON.stringify(state.history));render(snapshot,simulation);$("notice").hidden=true;}catch(err){console.error(err);$("connectionLabel").textContent="Fuente no disponible";$("notice").textContent="No se pudo actualizar la captura. Se conserva la última consulta válida y no se muestran probabilidades inventadas.";$("notice").hidden=false;}finally{btn.disabled=false;}}
function hydrate(){ try{state.history=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");if(saved){state.snapshot=saved;render(saved,saved.simulation);$("notice").textContent="Mostrando la última captura guardada localmente. Presiona actualizar para consultar una nueva.";$("notice").hidden=false;}}catch(e){console.warn(e)} }
$("refreshButton").addEventListener("click",refresh);$("resetSimulator").addEventListener("click",()=>{state.simulator={};if(state.snapshot)renderSimulator(state.snapshot)});setInterval(()=>{$("clockLabel").textContent=nowLocal();if(state.snapshot){const mins=Math.floor((Date.now()-new Date(state.snapshot.updatedAt))/60000);$("elapsedLabel").textContent=`hace ${mins<1?"menos de 1 minuto":`${mins} min`}`;}},1000);$("clockLabel").textContent=nowLocal();hydrate();
