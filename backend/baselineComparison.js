// KAN-133: Baseline comparison – our full system vs a simple prompt with no evaluator.
//
// For each run, one room is generated, then a puzzle is made for that SAME room in two ways:
//   BASELINE – one short, plain prompt. No prompt library rules, no fixed facts/variants, no evaluator loop.
//   FULL     – the game's real pipeline: puzzle prompt library + stage variants + clue text
//              + evaluator + visual check, with up to 3 attempts (same logic as server.js).
// Both are then scored by the SAME evaluator, visual check and clue text check,
// and by the creativity scorer (novelty, value, surprise – KAN-114).
// It also tests an EXTRA lock (lock 2): the full system's fully AI-invented lock vs the baseline
// asked for a second puzzle, because lock 1 is built from the fixed variants. The full system's puzzle is
// also compared head-to-head with the baseline, and each method is checked for repetition across runs.
//
// Run:  cd backend && node baselineComparison.js        (6 runs)
//       cd backend && node baselineComparison.js 4      (choose the number of runs)
// Results are saved to outputs/baseline_comparison_<time>.json and .md (for the report and video).

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { STAGES, PUZZLE_TYPES, buildRoomPrompt, buildPuzzlePrompt, buildEvaluatorPrompt, buildCreativityPrompt } from "./prompt.js";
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
function buildBaselinePrompt(room, existing) {
  const second = existing ? ` This room already has a puzzle with the answer "${existing.answer}". Write a second, different puzzle with a different answer.` : "";
  return {
    system: "You write puzzles for escape room games. Reply with JSON only.",
    user: `Write an escape room puzzle for this room.${second}\n\nROOM:\n${JSON.stringify(room, null, 2)}\n\nReply with JSON: {"type": "string", "difficulty": "string", "puzzle_text": "string", "clue_locations": ["string"], "clues": [{"object": "string", "text": "string"}], "answer": "string", "answer_format": "string"}`,
  };
}

// Score one puzzle against the room with the same checks the game uses.
async function judge(ask, room, puzzle, settings, label = "") {
  const attached = attachClues(room, puzzle, { label });
  const { json: evaluation } = await ask(buildEvaluatorPrompt({ puzzle, room: attached.room, settings }), "evaluator");
  const visual = checkCluesVisible(attached.room, puzzle);
  const scores = evaluation.scores || {};
  const total = ["logical", "solvable", "difficulty", "on_theme"].reduce((a, k) => a + (Number(scores[k]) || 0), 0);
  return {
    scores, total, evaluatorPass: Boolean(evaluation.pass), visualPass: visual.pass, cluePass: attached.check.pass,
    playable: Boolean(evaluation.pass) && visual.pass && attached.check.pass,
    reason: evaluation.reason, clueCheck: attached.check.reason, visualCheck: visual.reason,
    roomAfter: attached.room, // the room with this puzzle's clues written on, for the next lock
  };
}

// Creativity score (Boden novelty/surprise, Ritchie value). previousItems = this method's earlier puzzles,
// so repeating itself across runs lowers novelty. baseline (optional) gives a better/worse/similar verdict.
async function creativity(ask, puzzle, settings, previousItems, baseline) {
  const strip = p => ({ type: p?.type, puzzle_text: p?.puzzle_text, clues: p?.clues, answer: p?.answer });
  const { json } = await ask(buildCreativityPrompt({
    item: strip(puzzle), itemType: "puzzle", settings,
    previousItems: previousItems.length ? previousItems.map(strip) : undefined,
    baseline: baseline ? strip(baseline) : undefined,
  }), "creativity");
  return json;
}

// The full system: same loop as server.js (up to 3 attempts, feeding fixes back, keep the best).
async function fullSystem(ask, room, { puzzleType, answer, facts, settings, label = "", usedAnswers = [], usedTypes = [] }) {
  let feedback = [], best = null, attempts = 0;
  const norm = a => String(a ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  for (let attempt = 1; attempt <= 3; attempt++) {
    attempts = attempt;
    const pool = PUZZLE_TYPES.filter(t => !usedTypes.includes(t));
    const type = puzzleType || (pool.length ? pool : PUZZLE_TYPES)[Math.floor(Math.random() * (pool.length || PUZZLE_TYPES.length))];
    const { json: puzzle } = await ask(buildPuzzlePrompt({ room, puzzleType: type, answer, facts: [...facts, ...feedback], settings }), "puzzle");
    const result = await judge(ask, room, puzzle, settings, label);
    const repeated = usedAnswers.some(a => norm(a) === norm(puzzle.answer));
    if (repeated) { result.playable = false; result.reason = `answer repeats an earlier lock`; }
    const rank = (result.visualPass && result.cluePass ? 100 : 0) + (result.evaluatorPass ? 50 : 0) + (repeated ? -200 : 0) + result.total;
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
  const earlier = { baseline: [], full: [], baselineExtra: [], fullExtra: [] }; // earlier puzzles, for the repetition check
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
      const full = await fullSystem(ask, room, { puzzleType: stageContent.puzzleType, answer: stageContent.answer, facts, settings, label: "Lock 1:" });

      // Extra lock: the full system's lock 2 is invented by the AI (same prompt rules as server.js),
      // and the baseline is simply asked for a second, different puzzle.
      console.log("  extra lock: baseline…");
      const baseRoom2 = attachClues(room, basePuzzle).room;
      const { json: basePuzzle2 } = await ask(buildBaselinePrompt(baseRoom2, basePuzzle), "baseline puzzle");
      const baselineExtra = { puzzle: basePuzzle2, ...(await judge(ask, baseRoom2, basePuzzle2, settings)), attempts: 1 };
      console.log("  extra lock: full system…");
      const extraFacts = [
        `This room has 2 locks on the cabinet, opened in order. This puzzle is lock 2 of 2: a separate mechanism with its own answer. Earlier lock: ${full.puzzle.type}, answer "${full.puzzle.answer}".`,
        `Never use the answer "${full.puzzle.answer}". Do not reuse the unit names, codes or numbers from the earlier lock; invent new, self-contained clue information for this lock only.`,
        'Your clue texts will be shown to the player starting with "Lock 2:", and clues starting with another lock number belong to other locks.',
        "Use a different kind of reasoning from the earlier lock, and put your clues mainly on objects the earlier lock did not use.",
      ];
      const fullExtra = await fullSystem(ask, full.roomAfter, {
        facts: [...(stageContent.setting || []), ...extraFacts], settings, label: "Lock 2:",
        usedAnswers: [full.puzzle.answer], usedTypes: [full.puzzle.type],
      });

      console.log("  creativity…");
      baseline.creativity = await creativity(ask, baseline.puzzle, settings, earlier.baseline);
      full.creativity = await creativity(ask, full.puzzle, settings, earlier.full, baseline.puzzle);
      baselineExtra.creativity = await creativity(ask, baselineExtra.puzzle, settings, [...earlier.baselineExtra, baseline.puzzle]);
      fullExtra.creativity = await creativity(ask, fullExtra.puzzle, settings, [...earlier.fullExtra, full.puzzle], baselineExtra.puzzle);
      earlier.baseline.push(baseline.puzzle); earlier.full.push(full.puzzle);
      earlier.baselineExtra.push(baselineExtra.puzzle); earlier.fullExtra.push(fullExtra.puzzle);
      for (const x of [baseline, full, baselineExtra, fullExtra]) delete x.roomAfter; // keep the saved file small
      console.log(`  creativity lock 1: baseline ${baseline.creativity?.overall} | full ${full.creativity?.overall} (${full.creativity?.comparison})`);
      console.log(`  creativity extra lock: baseline ${baselineExtra.creativity?.overall} | full ${fullExtra.creativity?.overall} (${fullExtra.creativity?.comparison})`);

      console.log(`  baseline: total ${baseline.total}/20, playable ${baseline.playable} | full: total ${full.total}/20, playable ${full.playable} (${full.attempts} attempt(s))`);
      results.push({ run: i + 1, place: STAGES[stage].place, difficulty, variant: stageContent.variantId || null, room: room.title, baseline, full, baselineExtra, fullExtra });
    } catch (err) {
      console.warn(`  run ${i + 1} skipped – ${err.message}`);
    }
  }
  return results;
}

// Creativity overall: the judge's own figure, or the average of its three scores if it left that out.
// A run the judge didn't score is skipped (not counted as 0).
const overallOf = r => {
  const o = Number(r.creativity?.overall); if (o > 0) return o;
  const sc = ["novelty", "value", "surprise"].map(k => Number(r.creativity?.scores?.[k])).filter(v => v > 0);
  return sc.length === 3 ? Math.round(10 * sc.reduce((a, b) => a + b) / 3) / 10 : null;
};
const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pct = (a, key) => `${Math.round(100 * mean(a.map(r => (r[key] ? 1 : 0))))}%`;

export function summarise(results) {
  const side = key => {
    const rows = results.map(r => r[key]).filter(Boolean);
    const avg = k => mean(rows.map(r => Number(r.scores?.[k]) || 0)).toFixed(2);
    return {
      logical: avg("logical"), solvable: avg("solvable"), difficulty: avg("difficulty"), on_theme: avg("on_theme"),
      total: mean(rows.map(r => r.total)).toFixed(2), evaluatorPass: pct(rows, "evaluatorPass"),
      cluePass: pct(rows, "cluePass"), visualPass: pct(rows, "visualPass"), playable: pct(rows, "playable"),
      novelty: mean(rows.map(r => Number(r.creativity?.scores?.novelty)).filter(v => v > 0)).toFixed(2),
      value: mean(rows.map(r => Number(r.creativity?.scores?.value)).filter(v => v > 0)).toFixed(2),
      surprise: mean(rows.map(r => Number(r.creativity?.scores?.surprise)).filter(v => v > 0)).toFixed(2),
      creativity: mean(rows.map(overallOf).filter(v => v !== null)).toFixed(2),
      distinctAnswers: new Set(rows.map(r => String(r.puzzle?.answer ?? "").toUpperCase())).size,
      n: rows.length,
    };
  };
  const table = (title, note, b, f, fullKey) => {
    const verdicts = results.map(r => r[fullKey]?.creativity?.comparison).filter(Boolean);
    const count = v => verdicts.filter(x => x === v).length;
    return [
      `## ${title}`, "", note, "",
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
      `| Novelty (avg /5) | ${b.novelty} | ${f.novelty} |`,
      `| Value (avg /5) | ${b.value} | ${f.value} |`,
      `| Surprise (avg /5) | ${b.surprise} | ${f.surprise} |`,
      `| **Creativity overall (avg /5)** | **${b.creativity}** | **${f.creativity}** |`,
      `| Different answers across runs | ${b.distinctAnswers} of ${b.n} | ${f.distinctAnswers} of ${f.n} |`,
      "",
      `Head-to-head (creativity judge, full system vs baseline on the same room): better ${count("better")}, similar ${count("similar")}, worse ${count("worse")}.`,
      "",
    ];
  };
  const b = side("baseline"), f = side("full");
  const hasExtra = results.some(r => r.fullExtra);
  const bx = side("baselineExtra"), fx = side("fullExtra");
  const cell = x => x ? `${x.total}/20, ${x.playable ? "playable" : "NOT playable"}, creativity ${overallOf(x) ?? "-"}` : "-";
  const md = [
    `# KAN-133: Baseline comparison (${results.length} runs)`,
    "",
    "Same room for both methods in every run, scored by the same evaluator and checks.",
    "",
    ...table("Lock 1 (built from the fixed puzzle variants)", "The full system builds lock 1 around a fixed variant answer, so this mostly tests fairness and quality.", b, f, "full"),
    ...(hasExtra ? table("Extra lock (invented by the AI)", "Lock 2 on Medium/Hard: the full system invents it from scratch; the baseline is asked for a second, different puzzle.", bx, fx, "fullExtra") : []),
    "## Per run",
    "",
    "| Run | Room | Difficulty | Lock 1: baseline | Lock 1: full system | Extra lock: baseline | Extra lock: full system | Extra lock: full vs baseline |",
    "|---|---|---|---|---|---|---|---|",
    ...results.map(r => `| ${r.run} | ${r.place}${r.variant ? ` (${r.variant})` : ""} | ${r.difficulty} | ${cell(r.baseline)} | ${cell(r.full)} | ${cell(r.baselineExtra)} | ${cell(r.fullExtra)} | ${r.fullExtra?.creativity?.comparison ?? "-"} |`),
  ].join("\n");
  return { baseline: b, full: f, baselineExtra: hasExtra ? bx : null, fullExtra: hasExtra ? fx : null, markdown: md };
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