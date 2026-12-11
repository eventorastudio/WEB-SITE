export const ENGINE_VERSION = "2.0.0";
export const SEASON = 2026;
export const NFC = new Set(["ARI","ATL","CAR","CHI","DAL","DET","GB","LAR","MIN","NO","NYG","PHI","SF","SEA","TB","WAS"]);
export const TEAMS = {
  ARI:["Arizona","NFC West"], ATL:["Atlanta","NFC South"], BAL:["Baltimore","AFC North"], BUF:["Buffalo","AFC East"], CAR:["Carolina","NFC South"], CHI:["Chicago","NFC North"], CIN:["Cincinnati","AFC North"], CLE:["Cleveland","AFC North"], DAL:["Dallas","NFC East"], DEN:["Denver","AFC West"], DET:["Detroit","NFC North"], GB:["Green Bay","NFC North"], HOU:["Houston","AFC South"], IND:["Indianapolis","AFC South"], JAX:["Jacksonville","AFC South"], KC:["Kansas City","AFC West"], LAC:["LA Chargers","AFC West"], LAR:["LA Rams","NFC West"], LV:["Las Vegas","AFC West"], MIA:["Miami","AFC East"], MIN:["Minnesota","NFC North"], NE:["New England","AFC East"], NO:["New Orleans","NFC South"], NYG:["NY Giants","NFC East"], NYJ:["NY Jets","AFC East"], PHI:["Philadelphia","NFC East"], PIT:["Pittsburgh","AFC North"], SEA:["Seattle","NFC West"], SF:["San Francisco","NFC West"], TB:["Tampa Bay","NFC South"], TEN:["Tennessee","AFC South"], WAS:["Washington","NFC East"]
};
export const DIVISIONS = ["NFC East","NFC North","NFC South","NFC West"];
export const normalizeTeam = (abbr) => ({WSH:"WAS",JAC:"JAX",LA:"LAR"}[abbr] || abbr);
export const teamName = (abbr) => TEAMS[abbr]?.[0] || abbr;
export const division = (abbr) => TEAMS[abbr]?.[1] || "";
export const isNfc = (abbr) => NFC.has(abbr);
export function seededRandom(seed=1){let value=(seed>>>0)||1;return ()=>{value=(value*1664525+1013904223)>>>0;return value/4294967296}}
const pct = (wins,losses,ties) => (wins + ties * .5) / Math.max(1,wins + losses + ties);
const sameSet = (a,b) => a.length === b.length && a.every(x=>b.includes(x));
const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
const gamesOf = record => [...(record?.games||[]),...(record?.futureGames||[])];

export function blankRecords(){ return Object.fromEntries(Object.keys(TEAMS).map(team=>[team,{team,wins:0,losses:0,ties:0,divWins:0,divLosses:0,divTies:0,confWins:0,confLosses:0,confTies:0,pointsFor:0,pointsAgainst:0,touchdownsFor:0,touchdownsAgainst:0,opponents:[],games:[]}])) }
export function validateSchedule(games){
  const ids=new Set(), errors=[];
  for(const game of games){
    if(ids.has(game.id)) errors.push(`Duplicado: ${game.id}`); ids.add(game.id);
    const a=normalizeTeam(game.away?.abbr),h=normalizeTeam(game.home?.abbr);
    if(!TEAMS[a]||!TEAMS[h]||a===h) errors.push(`Equipos inválidos: ${game.id}`);
    if(Number.isNaN(new Date(game.date).getTime())) errors.push(`Fecha inválida: ${game.id}`);
  }
  const dates=games.map(g=>new Date(g.date).getTime()).filter(Number.isFinite);
  for(let i=1;i<dates.length;i++) if(dates[i]<dates[i-1]) errors.push("Calendario fuera de orden");
  return {valid:errors.length===0,errors,count:games.length,expected:272,complete:games.length===272,unique:ids.size};
}
function addScore(r,forPoints,againstPoints){ r.pointsFor+=forPoints; r.pointsAgainst+=againstPoints; }
export function applyGame(records,g,outcome,options={}){
  const away=normalizeTeam(g.away.abbr),home=normalizeTeam(g.home.abbr); if(!records[away]||!records[home])return;
  const ar=records[away],hr=records[home],sameDiv=division(away)===division(home),bothNfc=isNfc(away)&&isNfc(home);
  const aScore=Number(g.away.score)||0,hScore=Number(g.home.score)||0;
  ar.games.push({opponent:home,for:aScore,against:hScore,result:outcome,division:sameDiv,conference:bothNfc}); hr.games.push({opponent:away,for:hScore,against:aScore,result:outcome==="A"?"L":outcome==="H"?"W":"T",division:sameDiv,conference:bothNfc});
  ar.opponents.push(home);hr.opponents.push(away);addScore(ar,aScore,hScore);addScore(hr,hScore,aScore);
  if(outcome==="A"){ar.wins++;hr.losses++;if(sameDiv){ar.divWins++;hr.divLosses++}if(bothNfc){ar.confWins++;hr.confLosses++}}
  else if(outcome==="H"){hr.wins++;ar.losses++;if(sameDiv){hr.divWins++;ar.divLosses++}if(bothNfc){hr.confWins++;ar.confLosses++}}
  else {ar.ties++;hr.ties++;if(sameDiv){ar.divTies++;hr.divTies++}if(bothNfc){ar.confTies++;hr.confTies++}}
}
export function outcomeForGame(g){ return g.away.score===g.home.score?"T":g.away.score>g.home.score?"A":"H"; }
export function buildRecords(games){ const records=blankRecords(); games.filter(g=>g.status?.completed).forEach(g=>applyGame(records,g,outcomeForGame(g))); return records; }
function gamesBetween(records,teams){ return gamesOf(records[teams[0]]).filter(game=>teams.includes(game.opponent)); }
function recordInGames(team,records,games){ let w=0,l=0,t=0; for(const g of games){if(g.result==="W")w++;else if(g.result==="L")l++;else t++;} return pct(w,l,t); }
function directRecord(team,others,records){ return recordInGames(team,records,gamesOf(records[team]).filter(g=>others.includes(g.opponent))); }
function commonPct(team,others,records,minGames=0){
  const games=gamesOf(records[team]), otherSets=others.map(other=>new Set(gamesOf(records[other]).map(g=>g.opponent))), common=[...new Set(games.map(g=>g.opponent))].filter(op=>op!==team&&!others.includes(op)&&otherSets.every(set=>set.has(op)));
  const played=games.filter(g=>common.includes(g.opponent)); if(common.length<minGames||played.length<minGames)return null; return recordInGames(team,records,played);
}
function confPct(r){return pct(r.confWins,r.confLosses,r.confTies)}
function divPct(r){return pct(r.divWins,r.divLosses,r.divTies)}
function strength(team,records,which){ const games=gamesOf(records[team]), opponents=games.map(g=>g.opponent); const eligible=which==="victory"?games.filter(g=>g.result==="W").map(g=>g.opponent):opponents; if(!eligible.length)return 0; return eligible.reduce((s,op)=>{const r=records[op];return s+(r?pct(r.wins,r.losses,r.ties):0)},0)/eligible.length; }
function netPoints(team,records,commonOnly=false,others=[]){ const opponents=commonOnly?new Set(others.flatMap(other=>gamesOf(records[other]).map(g=>g.opponent))):null; const games=gamesOf(records[team]).filter(g=>!commonOnly||opponents.has(g.opponent)); return games.reduce((s,g)=>s+(g.for-g.against),0); }
function rankValue(records,conference,forPoints){ const teams=Object.values(records).filter(r=>conference?isNfc(r.team):true).sort((a,b)=>forPoints?(b.pointsFor-a.pointsFor):(a.pointsAgainst-b.pointsAgainst)); const ranks=new Map(); let rank=1;teams.forEach((r,i)=>{if(i&&((forPoints?r.pointsFor:r.pointsAgainst)!==(forPoints?teams[i-1].pointsFor:teams[i-1].pointsAgainst)))rank=i+1;ranks.set(r.team,rank)});return ranks; }
function combinedRank(team,records,conference){const pf=rankValue(records,conference,true),pa=rankValue(records,conference,false);return (pf.get(team)||99)+(pa.get(team)||99)}
function criteriaFor(team,candidates,records,mode){
  const others=candidates.filter(x=>x!==team),r=records[team];
  const head=others.length?directRecord(team,others,records):0;
  const common=commonPct(team,others,records,mode==="wildcard"?4:0);
  const keys=[head,mode==="division"?divPct(r):confPct(r),common??-1,strength(team,records,"victory"),strength(team,records,"schedule"),-combinedRank(team,records,mode==="wildcard"),-combinedRank(team,records,false),netPoints(team,records,common!==null,others),netPoints(team,records,false),r.touchdownsFor-r.touchdownsAgainst];
  return keys;
}
function compareByCriteria(a,b,candidates,records,mode){ const ka=criteriaFor(a,candidates,records,mode),kb=criteriaFor(b,candidates,records,mode);for(let i=0;i<ka.length;i++)if(ka[i]!==kb[i])return kb[i]-ka[i];return 0; }
export function selectTiebreakWinner(candidates,records,mode){
  if(candidates.length<2)return {winner:candidates[0],coinToss:false,steps:[]};
  let remaining=[...candidates],steps=[],coinToss=false;
  while(remaining.length>1){
    let eliminated=false;
    for(let step=0;step<10;step++){
      const values=remaining.map(team=>criteriaFor(team,remaining,records,mode)[step]);
      const best=Math.max(...values),bestTeams=remaining.filter((_,i)=>values[i]===best);
      steps.push({step:step+1,teams:[...remaining],bestTeams:[...bestTeams]});
      if(bestTeams.length===1){remaining=bestTeams;eliminated=true;break;}
    }
    if(!eliminated){coinToss=true;remaining=[...remaining].sort();break;}
  }
  return {winner:remaining[0],coinToss,steps};
}
function sortByRecord(a,b){return pct(b.wins,b.losses,b.ties)-pct(a.wins,a.losses,a.ties)||b.wins-a.wins||a.team.localeCompare(b.team)}
function wildcardWinner(candidates,records){
  if(candidates.length<2)return {winner:candidates[0],coinToss:false};
  const groups=new Map();candidates.forEach(team=>{const key=division(team);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(team)});
  const representatives=[...groups.values()].map(group=>group.length>1?selectTiebreakWinner(group,records,"division").winner:group[0]);
  return selectTiebreakWinner(representatives,records,"wildcard");
}
export function rankConference(records){
  const divisionWinners=DIVISIONS.map(div=>{const candidates=Object.values(records).filter(r=>division(r.team)===div);const top=candidates.sort(sortByRecord)[0];const tied=candidates.filter(r=>pct(r.wins,r.losses,r.ties)===pct(top.wins,top.losses,top.ties));return tied.length>1?selectTiebreakWinner(tied.map(r=>r.team),records,"division").winner:top.team;});
  const leaders=divisionWinners.sort((a,b)=>{const diff=sortByRecord(records[a],records[b]);return diff||compareByCriteria(a,b,divisionWinners,records,"wildcard")});
  const rest=Object.values(records).filter(r=>isNfc(r.team)&&!divisionWinners.includes(r.team)).map(r=>r.team);
  const wildcards=[];let pool=rest;while(pool.length&&wildcards.length<3){const topRecord=Math.max(...pool.map(t=>pct(records[t].wins,records[t].losses,records[t].ties)));const tied=pool.filter(t=>pct(records[t].wins,records[t].losses,records[t].ties)===topRecord);const result=tied.length>1?wildcardWinner(tied,records).winner:tied[0];wildcards.push(result);pool=pool.filter(t=>t!==result)}
  const ordered=[...leaders,...wildcards,...pool].map(team=>records[team]); return ordered.map((r,i)=>({...r,seed:i+1,playoff:i<7,divisionLeader:divisionWinners.includes(r.team)}));
}
export function winProbability(records,g){const a=records[normalizeTeam(g.away.abbr)],h=records[normalizeTeam(g.home.abbr)];if(!a||!h)return .5;const rating=r=>r.wins-r.losses+(r.pointsFor-r.pointsAgainst)/100;return clamp(.5+(rating(h)-rating(a))*.035+.045,.12,.88)}
export function liveProbability(g){
  const situation=g.situation||{}; const supplied=Number(g.winProbability ?? situation.winProbability ?? situation.homeWinProbability); if(Number.isFinite(supplied)&&supplied>=0&&supplied<=1)return supplied;
  const margin=(Number(g.home?.score)||0)-(Number(g.away?.score)||0),period=Number(g.status?.period)||0,clock=g.status?.clock||"";const minutes=clock?clock.split(":").reduce((a,v)=>a*60+Number(v),0)/60:0;const remaining=clamp((4-period)*12+minutes,1,60);return clamp(.5+margin*.018*(60/remaining),.03,.97);
}
export function summarizeLive(games){return games.filter(g=>g.status?.state==="in").map(g=>({...g,liveWinProbability:liveProbability(g)}));}
function cloneRecords(records){return JSON.parse(JSON.stringify(records));}
export function applyLiveAsFinal(records,liveGames){const next=cloneRecords(records);liveGames.forEach(g=>applyGame(next,g,outcomeForGame(g)));return next}
export function maxPossibleAlive(snapshot){const phi=snapshot.records.PHI;const remaining=snapshot.remaining.filter(g=>g.home.abbr==="PHI"||g.away.abbr==="PHI");const maxWins=phi.wins+remaining.length;const current=rankConference(snapshot.records);const cutoff=current[6]?.wins??0;return {maxWins,cutoff,provablyImpossible:maxWins<cutoff};}
function allOutcomes(n){if(n===0)return [[]];const tail=allOutcomes(n-1);return ["A","H","T"].flatMap(outcome=>tail.map(path=>[outcome,...path]));}
function qualifies(records){return rankConference(records).some((r,i)=>r.team==="PHI"&&i<7)}
function greedyWitness(snapshot){
  const games=snapshot.remaining, choices=new Map(games.map(g=>[g.id,g.home.abbr==="PHI"?"H":g.away.abbr==="PHI"?"A":"T"]));
  const evaluate=()=>{const records=cloneRecords(snapshot.records);for(const game of games)applyGame(records,game,choices.get(game.id));return {records,ranking:rankConference(records)}};
  for(let pass=0;pass<2;pass++){
    for(const game of games.filter(g=>g.home.abbr!=="PHI"&&g.away.abbr!=="PHI")){
      let best=choices.get(game.id),bestScore=Infinity;
      for(const outcome of ["A","H","T"]){choices.set(game.id,outcome);const result=evaluate(),phiRank=result.ranking.findIndex(r=>r.team==="PHI");const score=(phiRank<7?0:100)+(phiRank<0?99:phiRank);if(score<bestScore){bestScore=score;best=outcome}}
      choices.set(game.id,best);
      if(evaluate().ranking.findIndex(r=>r.team==="PHI")<7)break;
    }
    const result=evaluate();if(result.ranking.findIndex(r=>r.team==="PHI")<7)return games.map(game=>({game,outcome:choices.get(game.id)}));
  }
  return null;
}
export function findMathematicalScenario(snapshot){
  const games=snapshot.remaining, upper=maxPossibleAlive(snapshot); if(upper.provablyImpossible)return {status:"eliminated",exact:true,witness:null,reason:`Incluso ganando todos sus partidos, Philadelphia alcanza como máximo ${upper.maxWins} victorias frente a un corte actual de ${upper.cutoff}.`};
  if(games.length<=12){const outcomes=allOutcomes(games.length);for(const path of outcomes){const records=cloneRecords(snapshot.records);games.forEach((g,i)=>applyGame(records,g,path[i]));if(qualifies(records))return {status:"alive",exact:true,witness:games.map((g,i)=>({game:g,outcome:path[i]})),reason:"Se encontró una combinación válida mediante búsqueda exhaustiva."};}return {status:"eliminated",exact:true,witness:null,reason:"Se evaluaron exhaustivamente todas las combinaciones restantes."};}
  const witness=greedyWitness(snapshot);if(witness){const records=cloneRecords(snapshot.records);witness.forEach(({game,outcome})=>applyGame(records,game,outcome));if(qualifies(records))return {status:"alive",exact:false,witness,reason:"Se encontró y verificó una combinación válida; el espacio total de combinaciones es demasiado grande para probar exhaustivamente en el navegador."};}return {status:"unverified",exact:false,witness:null,reason:"La búsqueda no encontró un testigo verificable y no es concluyente."};
}
export function adaptivePlan(initial=.05,remainingCount=0,mobile=false){if(mobile)return initial<.05?[50000,250000]:[50000];if(initial<.01&&remainingCount<=20)return [50000,250000,1000000];if(initial<.05)return [50000,250000];return [50000]}
export function wilson(successes,trials,z=1.96){if(!trials)return [0,1];const p=successes/trials,den=1+z*z/trials,center=(p+z*z/(2*trials))/den,half=z*Math.sqrt((p*(1-p)+z*z/(4*trials))/trials)/den;return [clamp(center-half,0,1),clamp(center+half,0,1)]}
function applySimulatedGame(records,g,outcome){const away=normalizeTeam(g.away.abbr),home=normalizeTeam(g.home.abbr),ar=records[away],hr=records[home];if(!ar||!hr)return;const sameDiv=division(away)===division(home),bothNfc=isNfc(away)&&isNfc(home),aScore=Number(g.away.score)||0,hScore=Number(g.home.score)||0;const add=(record,opponent,forPoints,againstPoints,result)=>{record.futureGames.push({opponent,for:forPoints,against:againstPoints,result,common:false});record.opponents.push(opponent);record.pointsFor+=forPoints;record.pointsAgainst+=againstPoints};if(outcome==="A"){ar.wins++;hr.losses++;if(sameDiv){ar.divWins++;hr.divLosses++}if(bothNfc){ar.confWins++;hr.confLosses++}add(ar,home,aScore,hScore,"W");add(hr,away,hScore,aScore,"L")}else if(outcome==="H"){hr.wins++;ar.losses++;if(sameDiv){hr.divWins++;ar.divLosses++}if(bothNfc){hr.confWins++;ar.confLosses++}add(ar,home,aScore,hScore,"L");add(hr,away,hScore,aScore,"W")}else{ar.ties++;hr.ties++;if(sameDiv){ar.divTies++;hr.divTies++}if(bothNfc){ar.confTies++;hr.confTies++}add(ar,home,aScore,hScore,"T");add(hr,away,hScore,aScore,"T")}}
export function simulateSync(snapshot,iterations,random=Math.random){const games=snapshot.remaining.map(g=>({...g,p:Number.isFinite(g.p)?g.p:(Number.isFinite(g.liveWinProbability)?g.liveWinProbability:winProbability(snapshot.records,g))}));let successes=0,divisionWins=0;for(let i=0;i<iterations;i++){const records=Object.fromEntries(Object.entries(snapshot.records).map(([team,r])=>[team,{...r,futureGames:[],games:r.games||[],opponents:[...(r.opponents||[])]}]));for(const g of games){const x=random(),p=g.p;applySimulatedGame(records,g,x<p?"H":x<p+.008?"T":"A")}const ranked=rankConference(records),phi=ranked.find(r=>r.team==="PHI");if(phi?.playoff){successes++;if(phi.divisionLeader)divisionWins++}}return {successes,divisionWins,trials:iterations,playoffs:successes/iterations,division:divisionWins/iterations,wildcard:Math.max(0,successes-divisionWins)/iterations,interval:wilson(successes,iterations)};}
