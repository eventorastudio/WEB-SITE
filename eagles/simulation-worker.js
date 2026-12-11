import { simulateSync, seededRandom } from "./engine.js";

self.onmessage = ({data}) => {
  const plan = data.plan || [50000];
  let total = 0, successes = 0, divisionWins = 0;
  const random = seededRandom(data.seed || 1);
  for (const target of plan) {
    const batch = Math.max(0, target - total);
    if (!batch) continue;
    const result = simulateSync(data.snapshot, batch, random);
    total += batch; successes += result.successes; divisionWins += result.divisionWins;
    const playoffs = successes / total;
    self.postMessage({type:"progress",trials:total,successes,divisionWins,playoffs,target});
    if (target === 50000 && playoffs >= .05) break;
    if (target === 250000 && playoffs >= .01) break;
  }
  const playoffs = successes / Math.max(1,total), division = divisionWins / Math.max(1,total);
  self.postMessage({type:"done",trials:total,successes,divisionWins,playoffs,division,wildcard:Math.max(0,playoffs-division)});
};
