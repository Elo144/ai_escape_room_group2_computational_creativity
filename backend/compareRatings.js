// KAN-119: compare player ratings with the AI evaluator's scores.
// Run:  cd backend && node compareRatings.js
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "outputs");
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const rows = fs.readdirSync(dir)
  .filter(f => f.startsWith("rating_"))
  .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")))
  .filter(r => r.evaluation?.scores && r.ratings?.fair && r.ratings?.fun);

if (!rows.length) { console.log("No ratings with evaluator scores yet."); process.exit(0); }

const aiFairOf = s => (s.logical + s.solvable) / 2;   // change here if the team maps differently
const aiFunOf = s => (s.on_theme + s.difficulty) / 2; // change here if the team maps differently

const lines = ["| # | Stage | Outcome | Player fair | AI fair | Player fun | AI fun |", "|---|---|---|---|---|---|---|"];
const fairDiff = [], funDiff = [];
rows.forEach((r, i) => {
  const aiFair = aiFairOf(r.evaluation.scores), aiFun = aiFunOf(r.evaluation.scores);
  fairDiff.push(Math.abs(r.ratings.fair - aiFair));
  funDiff.push(Math.abs(r.ratings.fun - aiFun));
  lines.push(`| ${i + 1} | ${r.stage ?? "?"} | ${r.outcome} | ${r.ratings.fair} | ${aiFair.toFixed(1)} | ${r.ratings.fun} | ${aiFun.toFixed(1)} |`);
});
const agree = d => `${d.filter(x => x <= 1).length} of ${d.length} within 1 point`;
console.log(lines.join("\n"));
console.log(`\nFairness: mean absolute difference ${mean(fairDiff).toFixed(2)} (${agree(fairDiff)})`);
console.log(`Fun: mean absolute difference ${mean(funDiff).toFixed(2)} (${agree(funDiff)})`);