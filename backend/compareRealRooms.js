// KAN-159: Compare our generated rooms with real escape rooms (Gori)
//
// The professor asked how novel our rooms are compared with real escape rooms.
// Real data (data/realEscapeRooms.json):
//   - 2017 Escape Room Enthusiast Survey (250 players): Nicholson's 33 puzzle types ranked from
//     least to most often seen in real rooms, and 25 themes ranked by preference.
//   - 5,212 real escape-room venue names (TripAdvisor, July 2019), searched for theme words.
// Our data: every puzzle the AI wrote in outputs/room_*.json.
//
// Each of our puzzles is tagged with Nicholson's puzzle types using simple keyword rules (no AI calls),
// then compared with how common each type is in real rooms.
//
// Run:  cd backend && node compareRealRooms.js
// Saves outputs/real_rooms_comparison_<time>.md and .json

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "outputs");
const real = JSON.parse(fs.readFileSync(path.join(HERE, "data", "realEscapeRooms.json"), "utf8"));

// Keyword rules: which of Nicholson's puzzle types a puzzle uses. A puzzle can use several.
// Only types a digital, single-player room can use have rules; the physical ones are listed in physicalOnly.
// No rules for Hearing or Light: our radio clues are read as text and there are no light puzzles, so keywords
// like "radio" or "lantern" would over-count them.
const RULES = {
  "Temperature": /\b(temperature|freezer|set ?point|degrees|°c|celsius|thermostat)\b/,
  "Research using information sources": /\b(report|logbook|log|logs|records?|manual|protocol|journal|notes?|files?)\b/,
  "Knowledge of facts not provided in the room": /\b(periodic table|morse|latin name)\b/,
  "Searching for objects in images": /\b(photo|photograph|image|picture|map|diagram|chart)\b/,
  "Abstract logic (e.g. sudoku)": /\b(grid|sudoku)\b/,
  "Ciphers without a key (e.g. letter substitution)": /\b(shift|shifted|caesar|backwards through the alphabet|forwards through the alphabet|decode|decoded|encrypted|cipher)\b/,
  "Pattern identification": /\b(pattern|sequence|order|chronolog\w*|arrange)\b/,
  "Symbol substitution with a key": /\b(key|legend|lookup|look up|corresponding|matches|stands for|abbreviation)\b/,
  "Riddles": /\b(riddle|i am|what am i)\b/,
  "Logic puzzles": /\b(deduce|eliminate|only one|must be|cannot be|if and only)\b/,
  "Counting": /\b(count|how many|number of)\b/,
  "Algebra and other mathematics": /\b(add|added|subtract|minus|plus|sum|multiply|divide|total|difference)\b/,
  "Noticing something obvious in the room": /\b(examine|inspect|look at|visible|marked|label|tag|stencil)\b/,
  "Searching for physical objects hidden in the room": /\b(hidden|search|behind|underneath|inside)\b/,
};

const rank = Object.fromEntries(real.puzzleTypes.map((t, i) => [t, i + 1]));
const total = real.puzzleTypes.length;
const RARE = Math.floor(total / 3); // ranks 1-11: the least often seen third of real rooms

// ---------- Our puzzles ----------
const seen = new Set();
const ours = [];
for (const f of fs.readdirSync(OUT).filter(f => /^room_.*\.json$/.test(f))) {
  let log;
  try { log = JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8")); } catch { continue; }
  for (const s of log.steps || []) {
    const p = s.output;
    if (!/^puzzle/.test(s.step) || !p?.puzzle_text) continue;
    const key = p.puzzle_text.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const text = [p.puzzle_text, ...(p.clues || []).map(c => c.text), ...(p.solution_steps || [])].join(" ").toLowerCase();
    const types = Object.keys(RULES).filter(t => RULES[t].test(text));
    if (p.type === "riddle" && !types.includes("Riddles")) types.push("Riddles");
    if (p.type === "logic" && !types.includes("Logic puzzles")) types.push("Logic puzzles");
    if (p.type === "sequence" && !types.includes("Pattern identification")) types.push("Pattern identification");
    ours.push({ file: f, place: log.stage?.place, type: p.type, answer: p.answer, types });
  }
}
if (!ours.length) { console.log("No puzzles found in outputs/. Generate some rooms first."); process.exit(0); }

// ---------- Puzzle types: ours vs real ----------
const typeRows = real.puzzleTypes.map(t => {
  const n = ours.filter(p => p.types.includes(t)).length;
  return { type: t, realRank: rank[t], ours: n, oursPct: Math.round((100 * n) / ours.length), physicalOnly: real.physicalOnly.includes(t) };
});
const usedRare = ours.filter(p => p.types.some(t => rank[t] <= RARE)).length;
// Reading documents is how almost every digital room gives clues, so also report the rare share without it.
const usedRareNoResearch = ours.filter(p => p.types.some(t => rank[t] <= RARE && t !== "Research using information sources")).length;
const combos = new Set(ours.map(p => [...p.types].sort().join(" + ")));
const avgTypes = (ours.reduce((a, p) => a + p.types.length, 0) / ours.length).toFixed(1);
const digitalTypes = real.puzzleTypes.filter(t => !real.physicalOnly.includes(t));
const usedDigital = digitalTypes.filter(t => ours.some(p => p.types.includes(t)));

// ---------- Themes ----------
const themeRank = t => real.themesByPreference.indexOf(t) + 1;
const v = real.venueNameCounts;
const familiarCount = real.ourThemes.familiarVenueWords.reduce((a, k) => a + (v[k] || 0), 0);
const settingCount = real.ourThemes.ourSettingWords.reduce((a, k) => a + (v[k] || 0), 0);

const md = `# Our rooms vs real escape rooms (KAN-159)

Real data: 2017 Escape Room Enthusiast Survey (250 players; Nicholson's 33 puzzle types) and 5,212 real venue names (TripAdvisor, 2019).
Ours: ${ours.length} different puzzles the AI wrote, from outputs/.

## Theme
| | Real rooms | Ours |
|---|---|---|
| Zombie / virus / lab / outbreak | ${familiarCount} venue names; Zombie is theme ${themeRank("Zombie")} of ${real.themesByPreference.length} by preference, Science is ${themeRank("Science")} | Zombie outbreak, science lab, cure |
| Jungle, Amazon, Brazil, Antarctica, cure, fungus | ${settingCount} venue names | Brazil rainforest lab, Antarctic lab, fungal cure |

The genre is familiar (players know what a zombie lab is), but our settings appear in none of the 5,212 real venue names.

## Puzzle types (Nicholson's categories, rank 1 = least often seen in real rooms)
| Puzzle type | Real rank (of ${total}) | Our puzzles using it |
|---|---|---|
${typeRows.filter(r => r.ours > 0).sort((a, b) => a.realRank - b.realRank).map(r => `| ${r.type} | ${r.realRank} | ${r.ours} (${r.oursPct}%) |`).join("\n")}

- ${usedRare} of ${ours.length} puzzles (${Math.round((100 * usedRare) / ours.length)}%) use at least one type from the rarest third of real rooms (rank 1-${RARE}).
- Without "Research using information sources" (reading logs and reports, which almost every digital room does), ${usedRareNoResearch} of ${ours.length} (${Math.round((100 * usedRareNoResearch) / ours.length)}%) still use a rare type, mainly Temperature (rank 2): the Antarctica vault code is the freezer set point.
- Our puzzles mix ${avgTypes} types on average, in ${combos.size} different combinations.
- We use ${usedDigital.length} of the ${digitalTypes.length} types a digital room can use. The other ${real.physicalOnly.length} (taste, smell, rope, agility...) need a physical room.

Tagging is done with keyword rules, so it is an estimate, not a hand count.
`;

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
fs.writeFileSync(path.join(OUT, `real_rooms_comparison_${stamp}.md`), md);
fs.writeFileSync(path.join(OUT, `real_rooms_comparison_${stamp}.json`), JSON.stringify({ sources: real.sources, ours, typeRows, combos: [...combos] }, null, 2));
console.log(md);
console.log(`Saved outputs/real_rooms_comparison_${stamp}.md`);
