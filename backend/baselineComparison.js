// KAN-133: Baseline comparison – our full system vs a simple prompt with no evaluator.
//
// For each run, one room is generated, then a puzzle is made for that SAME room in two ways:
//   BASELINE – one short, plain prompt. No prompt library rules, no fixed facts/variants, no evaluator loop.
//   FULL     – the game's real pipeline: puzzle prompt library + stage variants + clue text
//              + evaluator + visual check, with up to 3 attempts (same logic as server.js).
// Both are then scored by the SAME evaluator, visual check and clue text check.
//
// Run:  cd backend && node baselineComparison.js        (6 runs)
//       cd backend && node baselineComparison.js 4      (choose the number of runs)
// Results are saved to outputs/baseline_comparison_<time>.json and .md (for the report and video).

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { STAGES, PUZZLE_TYPES, buildRoomPrompt, buildPuzzlePrompt, buildEvaluatorPrompt } from "./prompt.js";
import { pickVariant } from "./stageContent.js";
import { attachClues } from "./clueText.js";
import { checkCluesVisible } from "./visualChecks.js";

const OUTPUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "outputs");

// The game's two rooms, cycled across all three difficulties.
const PLAN = [
  { stage: 1, difficulty: "Easy" }, { stage: 4, difficulty: "Easy" },
  { stage: 1, difficulty: "Medium" }, { stage: 4, difficulty: "Medium" },
  { stage: 1, difficulty: "Hard" }, { stage: 4, difficulty: "Hard" },
];

// The baseline: what you would get by just asking an AI for a puzzle.
function buildBaselinePrompt(room) {
  return {
    system: "You write puzzles for escape room games. Reply with JSON only.",
    user: `Write an escape room puzzle for this room.\n\nROOM:\n${JSON.stringify(room, null, 2)}\n\nReply with JSON: {"type": "string", "difficulty": "string", "puzzle_text": "string", "clue_locations": ["string"], "clues": [{"object": "string", "text": "string"}], "answer": "string", "answer_format": "string"}`,
  };
}

// Score one puzzle against the room with the same checks the game uses.
async function judge(ask, room, puzzle, settings) {
  const attached = attachClues(room, puzzle);
  const { json: evaluation } = await ask(buildEvaluatorPrompt({ puzzle, room: attached.room, settings }), "evaluator");
  const visual = checkCluesVisible(attached.room, puzzle);
  const scores = evaluation.scores || {};
  const total = ["logical", "solvable", "difficulty", "on_theme"].reduce((a, k) => a + (Number(scores[k]) || 0), 0);
  return {
    scores, total, evaluatorPass: Boolean(evaluation.pass), visualPass: visual.pass, cluePass: attached.check.pass,
    playable: Boolean(evaluation.pass) && visual.pass && attached.check.pass,
    reason: evaluation.reason, clueCheck: attached.check.reason, visualCheck: visual.reason,
  };
}

// The full system: same loop as server.js (up to 3 attempts, feeding fixes back, keep the best).
async function fullSystem(ask, room, stageContent, facts, settings) {
  let feedback = [], best = null, attempts = 0;
  for (let attempt = 1; attempt <= 3; attempt++) {
    attempts = attempt;
    const type = stageContent.puzzleType || PUZZLE_TYPES[Math.floor(Math.random() * PUZZLE_TYPES.length)];
    const { json: puzzle } = await ask(buildPuzzlePrompt({ room, puzzleType: type, answer: stageContent.answer, facts: [...facts, ...feedback], settings }), "puzzle");
    const result = await judge(ask, room, puzzle, settings);
    const rank = (result.visualPass && result.cluePass ? 100 : 0) + (result.evaluatorPass ? 50 : 0) + result.total;
    if (!best || rank > best.rank) best = { rank, puzzle, result };
    if (result.playable) break;
    feedback = [`Evaluator feedback on the previous puzzle (fix this): ${result.reason}`];
    if (!result.visualPass) feedback.push(`Visual check failed (fix this): ${result.visualCheck}`);
    if (!result.cluePass) feedback.push(`Clue text check failed (fix this): ${result.clueCheck}`);
  }
  return { puzzle: best.puzzle, ...best.result, attempts };
}

export async function runComparison(ask, runs = 6) {
  const results = [];
  for (let i = 0; i < runs; i++) {
    const { stage, difficulty } = PLAN[i % PLAN.length];
    const settings = { difficulty, chaos: "Medium", timeLimit: "25", mood: "Tense" };
    const stageContent = pickVariant(stage, difficulty);
    const facts = stageContent.facts || [];
    console.log(`\nRun ${i + 1}/${runs}: ${STAGES[stage].place} – ${difficulty}${stageContent.variantId ? ` (variant ${stageContent.variantId})` : ""}`);
    try {
      const { json: room } = await ask(buildRoomPrompt({ stage, roomNumber: 1, totalRooms: 1, facts, playerMemory: [], settings }), "room");

      console.log("  baseline…");
      const { json: basePuzzle } = await ask(buildBaselinePrompt(room), "baseline puzzle");
      const baseline = { puzzle: basePuzzle, ...(await judge(ask, room, basePuzzle, settings)), attempts: 1 };

      console.log("  full system…");
      const full = await fullSystem(ask, room, stageContent, facts, settings);

      console.log(`  baseline: total ${baseline.total}/20, playable ${baseline.playable} | full: total ${full.total}/20, playable ${full.playable} (${full.attempts} attempt(s))`);
      results.push({ run: i + 1, place: STAGES[stage].place, difficulty, variant: stageContent.variantId || null, room: room.title, baseline, full });
    } catch (err) {
      console.warn(`  run ${i + 1} skipped – ${err.message}`);
    }
  }
  return results;
}

const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pct = (a, key) => `${Math.round(100 * mean(a.map(r => (r[key] ? 1 : 0))))}%`;

export function summarise(results) {
  const side = key => {
    const rows = results.map(r => r[key]);
    const avg = k => mean(rows.map(r => Number(r.scores?.[k]) || 0)).toFixed(2);
    return {
      logical: avg("logical"), solvable: avg("solvable"), difficulty: avg("difficulty"), on_theme: avg("on_theme"),
      total: mean(rows.map(r => r.total)).toFixed(2), evaluatorPass: pct(rows, "evaluatorPass"),
      cluePass: pct(rows, "cluePass"), visualPass: pct(rows, "visualPass"), playable: pct(rows, "playable"),
    };
  };
  const b = side("baseline"), f = side("full");
  const md = [
    `# KAN-133: Baseline comparison (${results.length} runs)`,
    "",
    "Same room for both methods in every run, scored by the same evaluator and checks.",
    "",
    "| Measure | Baseline (simple prompt, no evaluator) | Full system |",
    "|---|---|---|",
    `| Logical (avg /5) | ${b.logical} | ${f.logical} |`,
    `| Solvable (avg /5) | ${b.solvable} | ${f.solvable} |`,
    `| Difficulty (avg /5) | ${b.difficulty} | ${f.difficulty} |`,
    `| On theme (avg /5) | ${b.on_theme} | ${f.on_theme} |`,
    `| **Total (avg /20)** | **${b.total}** | **${f.total}** |`,
    `| Evaluator pass rate | ${b.evaluatorPass} | ${f.evaluatorPass} |`,
    `| Clues written on objects | ${b.cluePass} | ${f.cluePass} |`,
    `| Clues on visible objects | ${b.visualPass} | ${f.visualPass} |`,
    `| **Fully playable** (all 3 checks) | **${b.playable}** | **${f.playable}** |`,
    "",
    "## Per run",
    "",
    "| Run | Room | Difficulty | Baseline total | Baseline playable | Full total | Full playable | Full attempts |",
    "|---|---|---|---|---|---|---|---|",
    ...results.map(r => `| ${r.run} | ${r.place}${r.variant ? ` (${r.variant})` : ""} | ${r.difficulty} | ${r.baseline.total}/20 | ${r.baseline.playable ? "Yes" : "No"} | ${r.full.total}/20 | ${r.full.playable ? "Yes" : "No"} | ${r.full.attempts} |`),
  ].join("\n");
  return { baseline: b, full: f, markdown: md };
}

// ---------- Run from the command line ----------
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { askJSON, hasKey } = await import("./llm.js");
  if (!hasKey()) { console.error("GEMINI_API_KEY is not set in backend/.env"); process.exit(1); }
  const runs = Number(process.argv[2]) || 6;
  const results = await runComparison(askJSON, runs);
  if (!results.length) { console.error("\nNo runs finished (the AI may be over quota). Try again later."); process.exit(1); }
  const summary = summarise(results);
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  fs.writeFileSync(path.join(OUTPUT_DIR, `baseline_comparison_${stamp}.json`), JSON.stringify({ summary, results }, null, 2));
  fs.writeFileSync(path.join(OUTPUT_DIR, `baseline_comparison_${stamp}.md`), summary.markdown);
  console.log("\n" + summary.markdown);
  console.log(`\nSaved outputs/baseline_comparison_${stamp}.json and .md`);
}