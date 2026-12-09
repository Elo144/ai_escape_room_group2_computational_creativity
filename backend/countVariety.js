/**
 * KAN-157: "Hundreds of ways to play" (Gori)
 *
 * Counts how varied the game is, in two ways:
 *   1. The possibility space from the code (settings x variants x puzzle types).
 *   2. What the AI actually made: distinct rooms, objects, puzzles, answers,
 *      clues and chaos events across every saved room log in outputs/.
 *
 * Run from backend/:
 *   npm run variety               -> count the logs we already have (no AI calls)
 *   npm run variety -- 10         -> first generate 10 new rooms with random settings
 *                                    (the server must be running: npm start), then count
 *
 * Writes outputs/variety_<time>.md and .json.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { STAGE_CONTENT } from "./stageContent.js";
import { STAGES, PUZZLE_TYPES } from "./prompt.js";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "outputs");
const SERVER = `http://localhost:${process.env.PORT || 8787}`;

// Same choices as the stage-select screen in src/App.tsx.
const SETTINGS = {
  difficulty: ["Easy", "Medium", "Hard"],
  timeLimit: ["20", "25", "30", "40", "Unlimited"],
  chaos: ["Low", "Medium", "High"],
  mood: ["Tense", "Eerie", "Hopeful", "Dark humour"],
};
const LOCKS = { Easy: 1, Medium: 2, Hard: 3 }; // same as PUZZLES_PER_DIFFICULTY in server.js
const pick = a => a[Math.floor(Math.random() * a.length)];
const norm = s => String(s ?? "").toLowerCase().replace(/\s+/g, " ").trim();

// ---------- 1. Possibility space from the code ----------
function possibilitySpace() {
  const playable = Object.keys(STAGE_CONTENT).map(Number);
  const other = SETTINGS.timeLimit.length * SETTINGS.chaos.length * SETTINGS.mood.length; // 60
  const rows = [];
  let perStageTotal = 0;
  for (const d of SETTINGS.difficulty) {
    const variants = STAGE_CONTENT[playable[0]].variants[d].length; // 5
    // Lock 1 is a fixed variant; each extra lock picks a puzzle type not used yet in the room.
    let typeCombos = 1;
    for (let k = 1; k < LOCKS[d]; k++) typeCombos *= PUZZLE_TYPES.length - k;
    const structures = variants * typeCombos;
    perStageTotal += structures * other;
    rows.push({ difficulty: d, locks: LOCKS[d], variants, extraLockTypeCombos: typeCombos, puzzleStructures: structures });
  }
  return {
    playableStages: playable.map(s => STAGES[s].place),
    settingCombos: SETTINGS.difficulty.length * other,
    otherSettingCombos: other,
    rows,
    perStage: perStageTotal,
    total: perStageTotal * playable.length,
  };
}

// ---------- 2. Optionally generate new rooms through the running server ----------
async function generate(n) {
  for (let i = 1; i <= n; i++) {
    const body = {
      stage: pick(Object.keys(STAGE_CONTENT).map(Number)),
      difficulty: pick(SETTINGS.difficulty),
      timeLimit: pick(SETTINGS.timeLimit),
      chaos: pick(SETTINGS.chaos),
      mood: pick(SETTINGS.mood),
    };
    process.stdout.write(`Room ${i}/${n}: ${STAGES[body.stage].place} ${body.difficulty}/${body.chaos}/${body.mood} ... `);
    try {
      const r = await fetch(`${SERVER}/api/room`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      console.log(r.ok ? "saved" : `failed (${r.status})`);
      if (r.status === 429 || r.status === 402) { console.log("Out of AI quota, stopping early."); break; }
    } catch (e) {
      console.log(`failed: ${e.message}. Is the server running (npm start)?`);
      break;
    }
  }
}

// ---------- 3. Count what the AI actually made ----------
function countLogs() {
  const files = fs.readdirSync(OUT).filter(f => /^room_.*\.json$/.test(f));
  const sets = { titles: new Set(), objectNames: new Set(), objectSets: new Set(), puzzles: new Set(), answers: new Set(),
                 types: new Set(), clues: new Set(), chaosEvents: new Set(), intros: new Set(), variants: new Set(), settings: new Set() };
  let rooms = 0, puzzles = 0;
  for (const f of files) {
    let log;
    try { log = JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8")); } catch { continue; }
    const roomStep = log.steps?.find(s => s.step === "room");
    const room = roomStep?.output;
    if (!room?.objects) continue;
    rooms++;
    sets.titles.add(norm(room.title));
    sets.intros.add(norm(room.story_intro));
    sets.chaosEvents.add(norm(room.chaos_event?.description || room.chaos_event?.event || JSON.stringify(room.chaos_event)));
    room.objects.forEach(o => sets.objectNames.add(norm(o.name)));
    sets.objectSets.add(room.objects.map(o => norm(o.name)).sort().join("|"));
    if (log.variant) sets.variants.add(log.variant);
    sets.settings.add(Object.values(log.settings || {}).join("/"));
    // Every puzzle attempt the AI wrote (passed or not) shows how many different puzzles it can make.
    for (const s of log.steps.filter(s => /^puzzle/.test(s.step) && s.output?.puzzle_text)) {
      puzzles++;
      sets.puzzles.add(norm(s.output.puzzle_text));
      sets.answers.add(norm(s.output.answer));
      sets.types.add(norm(s.output.type));
      (s.output.clues || []).forEach(c => sets.clues.add(norm(c.text)));
    }
  }
  return { files: files.length, rooms, puzzles, distinct: Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v.size])) };
}

// ---------- Report ----------
const n = Number(process.argv[2] || 0);
if (n > 0) await generate(n);
const space = possibilitySpace();
const seen = countLogs();

const md = `# Ways to play (KAN-157)

## Possibility space (from the code)
Playable stages: ${space.playableStages.join(", ")}. Settings: ${SETTINGS.difficulty.length} difficulties x ${SETTINGS.timeLimit.length} time limits x ${SETTINGS.chaos.length} chaos levels x ${SETTINGS.mood.length} moods = **${space.settingCombos} setting combinations**.

| Difficulty | Locks | Fixed lock-1 variants | Extra-lock puzzle type combos | Puzzle structures |
|---|---|---|---|---|
${space.rows.map(r => `| ${r.difficulty} | ${r.locks} | ${r.variants} | ${r.extraLockTypeCombos} | ${r.puzzleStructures} |`).join("\n")}

Puzzle structures x ${space.otherSettingCombos} other setting combos = **${space.perStage.toLocaleString()} per stage**, **${space.total.toLocaleString()} across both stages**.
This is before counting anything the AI writes. Every room, object, clue, story and extra-lock answer is newly generated each time, so the real number is far higher.

## What the AI actually generated (saved logs)
${seen.rooms} rooms and ${seen.puzzles} puzzle attempts in outputs/.

| Thing | Distinct |
|---|---|
| Room titles | ${seen.distinct.titles} |
| Story intros | ${seen.distinct.intros} |
| Object sets (rooms with a different set of objects) | ${seen.distinct.objectSets} |
| Object names | ${seen.distinct.objectNames} |
| Chaos events | ${seen.distinct.chaosEvents} |
| Puzzles (puzzle text) | ${seen.distinct.puzzles} |
| Answers | ${seen.distinct.answers} |
| Puzzle types | ${seen.distinct.types} |
| Clue texts | ${seen.distinct.clues} |
| Variants used | ${seen.distinct.variants} |
| Setting combinations used | ${seen.distinct.settings} |
`;

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
fs.writeFileSync(path.join(OUT, `variety_${stamp}.md`), md);
fs.writeFileSync(path.join(OUT, `variety_${stamp}.json`), JSON.stringify({ space, seen }, null, 2));
console.log(md);
console.log(`Saved outputs/variety_${stamp}.md`);
