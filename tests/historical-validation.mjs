import { buildRecords, rankConference, validateSchedule } from "../eagles/engine.js";

const EXPECTED_NFC = {
  2021:["GB","TB","DAL","LAR","ARI","SF","PHI"],
  2022:["PHI","SF","MIN","TB","DAL","NYG","SEA"],
  2023:["SF","DAL","DET","TB","PHI","LAR","GB"],
  2024:["DET","PHI","TB","LAR","MIN","WAS","GB"],
  2025:["SEA","CHI","PHI","CAR","LAR","SF","GB"]
};
function parseCsvLine(line){const out=[];let value="",quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&line[i+1]==='"'){value+='"';i++;}else if(c==='"')quoted=!quoted;else if(c===','&&!quoted){out.push(value);value=""}else value+=c}out.push(value);return out}
function toGame(row,idx){const hasScore=row[idx.away_score]!==""&&row[idx.home_score]!=="";return {id:row[idx.game_id],date:new Date(`${row[idx.gameday]}T${row[idx.gametime]||"12:00"}:00Z`).toISOString(),week:Number(row[idx.week]),away:{abbr:row[idx.away_team],score:hasScore?Number(row[idx.away_score]):0},home:{abbr:row[idx.home_team],score:hasScore?Number(row[idx.home_score]):0},status:{completed:hasScore,state:hasScore?"post":"pre"}}}
const csv=await (await fetch("https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv")).text();const lines=csv.split(/\r?\n/).filter(Boolean),headers=parseCsvLine(lines.shift()),idx=Object.fromEntries(headers.map((h,i)=>[h,i]));
const report=[];
for(const season of Object.keys(EXPECTED_NFC).map(Number)){
  const games=lines.map(line=>parseCsvLine(line)).filter(row=>Number(row[idx.season])===season&&row[idx.game_type]==="REG").map(row=>toGame(row,idx)).sort((a,b)=>new Date(a.date)-new Date(b.date));
  const rawValidation=validateSchedule(games),validation={...rawValidation,valid:rawValidation.valid&&(rawValidation.complete||season===2022),noContestGames:season===2022&&games.length===271?1:0},records=buildRecords(games),ranking=rankConference(records),actual=ranking.slice(0,7).map(x=>x.team),expected=EXPECTED_NFC[season],missing=expected.filter(x=>!actual.includes(x)),unexpected=actual.filter(x=>!expected.includes(x));
  const checkpoints=[14,15,16,17,18].map(week=>{const partial=games.filter(g=>g.week<=week),partialRanking=rankConference(buildRecords(partial));return {week,games:partial.length,phiRank:partialRanking.findIndex(x=>x.team==="PHI")+1,phiPlayoff:Boolean(partialRanking.find(x=>x.team==="PHI")?.playoff)}});
  report.push({season,games:games.length,teams:Object.keys(records).length,validation,actual,expected,missing,unexpected,checkpoints});
}
console.log(JSON.stringify({source:"nflverse nfldata games.csv",report},null,2));
