// AI server for the escape room (KAN-85 / KAN-76).
// Connects the front end to the LLM using Gori's shared prompt library (prompt.js, KAN-96):
//   room prompt -> puzzle prompt -> evaluator check (regenerate if it fails) -> game
// plus the hint prompt (3 levels) and the AI Game Master chat prompt.
// Every prompt and model reply is saved in outputs/ as evidence for the weekly reports.
//
// Run:  cd backend && npm install && npm start      (needs GEMINI_API_KEY in backend/.env)

import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { checkCluesVisible } from "./visualChecks.js"; // KAN-120 visual check
import { pickVariant } from "./stageContent.js";
import { attachClues } from "./clueText.js"; // clue text fix: write the puzzle's clues onto the room objects
import {
  STAGES,
  PUZZLE_TYPES,
  buildRoomPrompt,
  buildPuzzlePrompt,
  buildEvaluatorPrompt,
  buildHintPrompt,
  buildChatbotPrompt,
  parseModelJSON,
} from "./prompt.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS || "gemini-flash-latest,gemini-3.8-flash-lite,gemini-flash-lite-latest")
  .split(",").map(m => m.trim()).filter(Boolean);
const PORT = process.env.PORT || 8787;
const OUTPUT_DIR = path.join(__dirname, "outputs");
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- LLM call (Gemini) with retry + backup models ----------
async function callModel(model, { system, user }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const t0 = Date.now();
  const res = await fetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(120000),
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature: 0.9, responseMimeType: "application/json" },
    }),
  });
  const data = await res.json();
  console.log(`  ${model}: ${res.status} after ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (!res.ok) throw new Error(data.error?.message || `API error ${res.status}`);
  return data.candidates?.[0]?.content?.parts?.map(p => p.text).join("") || "";
}

// Backup provider when every Gemini model is busy: pollinations.ai (free, no key; suggested in the module brief).
// Set BACKUP_PROVIDER=none in .env to turn it off.
const BACKUP = (process.env.BACKUP_PROVIDER || "pollinations").toLowerCase();
async function callPollinations({ system, user }) {
  const t0 = Date.now();
  const res = await fetch("https://text.pollinations.ai/openai", {
    method: "POST",
    signal: AbortSignal.timeout(120000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.POLLINATIONS_MODEL || "openai",
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: { type: "json_object" },
    }),
  });
  const text = await res.text();
  console.log(`  pollinations: ${res.status} after ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (!res.ok) throw new Error(`pollinations error ${res.status}: ${text.slice(0, 120)}`);
  try { return JSON.parse(text).choices?.[0]?.message?.content ?? text; } catch { return text; }
}

async function askJSON(prompt, label) {
  // main model three times (with growing waits, for "high demand" spikes), then the backup Gemini models
  const models = [MODEL, MODEL, MODEL, ...FALLBACK_MODELS.filter(m => m !== MODEL)];
  let lastErr;
  for (let i = 0; i < models.length; i++) {
    try {
      const text = await callModel(models[i], prompt);
      return { json: parseModelJSON(text), raw: text, model: models[i] };
    } catch (err) {
      lastErr = err;
      console.warn(`  ${label}: ${models[i]} failed – ${err.message.slice(0, 120)}`);
      if (i < models.length - 1) await sleep(i < 2 ? 3000 * (i + 1) : 1500);
    }
  }
  if (BACKUP === "pollinations") {
    try {
      console.warn(`  ${label}: all Gemini models busy – trying the backup (pollinations.ai)`);
      const text = await callPollinations(prompt);
      return { json: parseModelJSON(text), raw: text, model: "pollinations" };
    } catch (err) {
      console.warn(`  ${label}: backup failed – ${err.message.slice(0, 120)}`);
    }
  }
  throw lastErr;
}

// ---------- Sessions (one per generated room; keeps the answer on the server) ----------
const sessions = new Map();
// Live progress text for the front end (the page polls it while a room is generated).
const progress = new Map();
const setProgress = (rid, text) => { if (rid) progress.set(rid, text); };
app.get("/api/progress/:rid", (req, res) => res.json({ status: progress.get(req.params.rid) || "" }));
const publicPuzzle = p => ({ type: p.type, difficulty: p.difficulty, puzzle_text: p.puzzle_text, clue_locations: p.clue_locations, answer_format: p.answer_format });
const normalise = s => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

function save(name, record) {
  const file = `${name}_${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  fs.writeFileSync(path.join(OUTPUT_DIR, file), JSON.stringify(record, null, 2));
  return file;
}

// KAN-132: objects (of the 5 shown in the 3D room) that no earlier lock has put a clue on
const unusedObjects = (room, puzzles) => {
  const used = new Set(puzzles.flatMap(p => (p.puzzle.clues || []).map(c => String(c.object).toLowerCase())));
  return (room.objects || []).slice(0, 5).map(o => o.name).filter(n => !used.has(String(n).toLowerCase()));
};

// KAN-132: number of puzzles per room for each difficulty
const PUZZLES_PER_DIFFICULTY = { Easy: 1, Medium: 2, Hard: 3 };

// One puzzle: generate -> write clues onto objects -> evaluator + visual check, up to 3 attempts, keep the best.
async function makePuzzle({ room, puzzleType, answer, facts, settings, rid, log, n, count, usedAnswers = [], usedTypes = [] }) {
  const label = count > 1 ? `puzzle ${n}/${count}` : "puzzle";
  let feedback = [], best = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const freshTypes = PUZZLE_TYPES.filter(t => !usedTypes.includes(t)); // vary the puzzle types within a room
    const pool = freshTypes.length ? freshTypes : PUZZLE_TYPES;
    const type = puzzleType || pool[Math.floor(Math.random() * pool.length)];
    setProgress(rid, attempt === 1 ? `The AI is writing ${count > 1 ? `puzzle ${n} of ${count}` : "the puzzle"}…` : `Regenerating ${label} – it failed the check (attempt ${attempt} of 3)…`);
    const puzzlePrompt = buildPuzzlePrompt({ room, puzzleType: type, answer, facts: [...facts, ...feedback], settings });
    console.log(`  ${label} attempt ${attempt}: generating...`);
    const pRes = await askJSON(puzzlePrompt, "puzzle");
    const puzzle = pRes.json;
    // Clue text fix: add each clue's text to its object, then test the puzzle against what the player will actually see
    const attached = attachClues(room, puzzle, { label: count > 1 ? `Lock ${n}:` : "" });
    console.log(`  clue text: ${attached.check.pass ? "PASS" : "FAIL"} – ${attached.check.reason}`);
    setProgress(rid, `Evaluator checking ${count > 1 ? `puzzle ${n} of ${count}` : "the puzzle"}…`);
    const evalPrompt = buildEvaluatorPrompt({ puzzle, room: attached.room, settings });
    const eRes = await askJSON(evalPrompt, "evaluator");
    const evaluation = eRes.json;
    log.steps.push({ step: `${label} attempt ${attempt}`, model: pRes.model, prompt: puzzlePrompt, output: puzzle },
                   { step: `evaluator ${label} attempt ${attempt}`, model: eRes.model, prompt: evalPrompt, output: evaluation });
    console.log(`  ${label} (${type}): evaluator ${evaluation.pass ? "PASS" : "FAIL"} ${JSON.stringify(evaluation.scores)}`);
    // KAN-120: are all the clues on objects the player can actually see in the 3D room?
    const visual = checkCluesVisible(attached.room, puzzle);
    evaluation.visual = visual;
    evaluation.clueText = attached.check;
    log.steps.push({ step: `visual check ${label} attempt ${attempt}`, output: visual }, { step: `clue text check ${label} attempt ${attempt}`, output: attached.check });
    console.log(`  visual check: ${visual.pass ? "PASS" : "FAIL"} – ${visual.reason}`);
    // KAN-132: an extra puzzle must not reuse an earlier puzzle's answer
    const repeated = usedAnswers.some(a => normalise(a) === normalise(puzzle.answer));
    if (repeated) console.log(`  ${label}: answer repeats an earlier puzzle – trying again`);
    // Keep the best attempt: a puzzle the player can actually solve beats a higher-scoring one they can't
    const total = Object.values(evaluation.scores || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    const rank = (visual.pass && attached.check.pass ? 100 : 0) + (evaluation.pass ? 50 : 0) + (repeated ? -200 : 0) + total;
    if (!best || rank > best.rank) best = { rank, puzzle, evaluation, room: attached.room };
    if (evaluation.pass && visual.pass && attached.check.pass && !repeated) break;
    feedback = [`Evaluator feedback on the previous puzzle (fix this): ${evaluation.fix || evaluation.reason}`];
    if (!visual.pass) feedback.push(`Visual check failed (fix this): ${visual.reason} ${visual.fix}`);
    if (!attached.check.pass) feedback.push(`Clue text check failed (fix this): ${attached.check.reason} ${attached.check.fix}`);
    if (repeated) feedback.push(`The answer "${puzzle.answer}" is already used by an earlier puzzle in this room. Choose a different answer.`);
  }
  return { puzzle: best.puzzle, evaluation: best.evaluation, room: best.room };
}

// ---------- POST /api/room : generate a room + evaluated puzzle ----------
app.post("/api/room", async (req, res) => {
  if (!API_KEY) return res.status(500).json({ error: "No GEMINI_API_KEY found. Add it to backend/.env and restart the server." });
  const stage = STAGES[req.body.stage] ? Number(req.body.stage) : 2;
  const rid = req.body.rid;
  const settings = {
    difficulty: req.body.difficulty || "Medium",
    chaos: req.body.chaos || "Medium",
    timeLimit: req.body.timeLimit || "25",
    mood: req.body.mood || "Tense",
  };
  const stageContent = pickVariant(stage, settings.difficulty); // KAN-131: random puzzle variant each run
  const facts = [...(stageContent.facts || []), ...(req.body.facts || [])];
  const log = { settings, stage: STAGES[stage], variant: stageContent.variantId, steps: [] };
  console.log(`\nGenerating stage ${stage} (${STAGES[stage].place}) – ${settings.difficulty}/${settings.chaos}/${settings.timeLimit}${stageContent.variantId ? ` – variant ${stageContent.variantId}` : ""}`);

  try {
        setProgress(rid, "The AI is designing the room…");
    // 1. Room (KAN-97)
    const roomPrompt = buildRoomPrompt({ stage, roomNumber: 1, totalRooms: 1, facts, playerMemory: [], settings });
    const roomRes = await askJSON(roomPrompt, "room");
    const room = roomRes.json;
    log.steps.push({ step: "room", model: roomRes.model, prompt: roomPrompt, output: room });
    console.log(`  room: "${room.title}" with ${room.objects?.length ?? 0} objects`);

    // 2. Puzzles (KAN-98) + 3. Evaluator (KAN-99), one after another.
    // KAN-132: harder difficulty = more puzzles in the room (Easy 1, Medium 2, Hard 3).
    const count = PUZZLES_PER_DIFFICULTY[settings.difficulty] || 1;
    let currentRoom = room;
    const puzzles = [];
    for (let n = 1; n <= count; n++) {
      // Puzzle 1 uses the stage's fixed answer/variant; extra puzzles are new and must not repeat earlier ones.
      const isFirst = n === 1;
      const earlier = puzzles.map(p => `Puzzle ${puzzles.indexOf(p) + 1}: ${p.puzzle.type}, answer "${p.puzzle.answer}", clues on ${(p.puzzle.clues || []).map(c => c.object).join(", ")}`);
      const extraFacts = isFirst ? [] : [
        `This room has ${count} locks on the sealed cure cabinet, opened in order. This puzzle is lock ${n} of ${count}: a separate mechanism with its own answer, not the override keypad code. Earlier locks: ${earlier.join("; ")}.`,
        `Never use these answers: ${puzzles.map(p => `"${p.puzzle.answer}"`).join(", ")}. Do not reuse the unit names, codes or numbers from earlier locks; invent new, self-contained clue information for this lock only.`,
        `Your clue texts will be shown to the player starting with "Lock ${n}:", and clues starting with another lock number belong to other locks.`,
        `Use a different kind of reasoning from the earlier locks (not another "unit/sector name + two digits" code), and put your clues mainly on objects the earlier locks did not use: ${unusedObjects(currentRoom, puzzles).join(", ") || "any object"}.`,
      ];
      const made = await makePuzzle({
        room: currentRoom, settings, rid, log, n, count,
        puzzleType: isFirst ? stageContent.puzzleType : null,
        answer: isFirst ? stageContent.answer : undefined,
        // Extra locks only get the shared setting, not the variant's answer clues (otherwise they copy lock 1's code)
        facts: isFirst ? facts : [...(stageContent.setting || []), ...(req.body.facts || []), ...extraFacts],
        usedTypes: puzzles.map(p => p.puzzle.type),
        usedAnswers: puzzles.map(p => p.puzzle.answer),
      });
      puzzles.push(made);
      currentRoom = made.room; // later puzzles see the clue text earlier puzzles added
    }
    const finalRoom = currentRoom;
    const { puzzle, evaluation } = puzzles[0];

    setProgress(rid, "Room ready.");
    if (rid) setTimeout(() => progress.delete(rid), 60000);
    const id = crypto.randomUUID();
    // s.puzzle / s.evaluation always point at the CURRENT puzzle, so hints and chat keep working unchanged.
    sessions.set(id, { room: finalRoom, puzzles, current: 0, puzzle, settings, evaluation, stage, wrong: [], history: [] });
    log.file = save("room", log);
    console.log(`  saved outputs/${log.file}`);
    // For testing and recording the demo: set SHOW_ANSWERS=1 in backend/.env to print each lock's answer in the terminal (never sent to the player).
    if (process.env.SHOW_ANSWERS === "1") console.log(`  answers: ${puzzles.map((p, i) => `lock ${i + 1} = ${p.puzzle.answer}`).join(", ")}`);
    res.json({ id, stage: STAGES[stage], room: finalRoom, puzzle: publicPuzzle(puzzle), evaluation, puzzleCount: puzzles.length, settings });
  } catch (err) {
    console.error("Generation failed:", err.message);
    res.status(502).json({ error: `The AI could not generate a room: ${err.message}` });
  }
});

// ---------- POST /api/check : check an answer on the server ----------
app.post("/api/check", (req, res) => {
  const s = sessions.get(req.body.id);
  if (!s) return res.status(404).json({ error: "Room not found. Generate a new room." });
  const correct = normalise(req.body.answer) === normalise(s.puzzle.answer);
  if (!correct && req.body.answer) s.wrong.push(String(req.body.answer));
  // KAN-132: rooms can have several puzzles; a correct answer moves on to the next one
  const total = s.puzzles?.length || 1;
  if (correct && s.puzzles && s.current < total - 1) {
    s.current++;
    s.puzzle = s.puzzles[s.current].puzzle;
    s.evaluation = s.puzzles[s.current].evaluation;
    return res.json({ correct, wrongAttempts: s.wrong.length, solved: s.current, total, next: publicPuzzle(s.puzzle), nextEvaluation: s.evaluation });
  }
  res.json({ correct, wrongAttempts: s.wrong.length, solved: correct ? total : s.current || 0, total });
});

// ---------- POST /api/hint : 3-level hints (KAN-100) ----------
app.post("/api/hint", async (req, res) => {
  const s = sessions.get(req.body.id);
  if (!s) return res.status(404).json({ error: "Room not found." });
  try {
    const prompt = buildHintPrompt({ puzzle: s.puzzle, level: req.body.level || 1, wrongAttempts: s.wrong, settings: s.settings });
    const { json } = await askJSON(prompt, "hint");
    save("hint", { level: req.body.level, prompt, output: json });
    res.json(json);
  } catch (err) { res.status(502).json({ error: err.message }); }
});

// ---------- POST /api/chat : AI Game Master (KAN-101) ----------
app.post("/api/chat", async (req, res) => {
  const s = sessions.get(req.body.id);
  if (!s) return res.status(404).json({ error: "Room not found." });
  try {
    const prompt = buildChatbotPrompt({ room: s.room, puzzle: s.puzzle, playerMemory: { wrongAttempts: s.wrong }, history: s.history.slice(-10), playerMessage: req.body.message, settings: s.settings });
    const { json } = await askJSON(prompt, "chat");
    s.history.push({ player: req.body.message, gameMaster: json.reply });
    save("chat", { prompt, output: json });
    res.json(json);
  } catch (err) { res.status(502).json({ error: err.message }); }
});

// ---------- POST /api/evaluate : run the evaluator on a given room + puzzle (used by the React game, KAN-118) ----------
app.post("/api/evaluate", async (req, res) => {
  if (!API_KEY) return res.status(500).json({ error: "No GEMINI_API_KEY found." });
  const { room, puzzle } = req.body || {};
  if (!room || !puzzle) return res.status(400).json({ error: "Send { room, puzzle }." });
  try {
    const settings = { difficulty: "Medium", chaos: "Medium", timeLimit: "25", mood: "Tense" };
    const prompt = buildEvaluatorPrompt({ puzzle, room, settings });
    const { json } = await askJSON(prompt, "evaluate");
    save("evaluate", { prompt, output: json });
    res.json(json);
  } catch (err) { res.status(502).json({ error: err.message }); }
});
// ---------- POST /api/rating : player rating of a puzzle, saved next to the evaluator's scores (KAN-119) ----------
app.post("/api/rating", (req, res) => {
  const s = sessions.get(req.body.id);
  if (!s) return res.status(404).json({ error: "Room not found." });
  const rate = v => { const n = Number(v); return Number.isFinite(n) ? Math.min(5, Math.max(1, Math.round(n))) : null; };
  const fair = rate(req.body.fair), fun = rate(req.body.fun);
  if (!fair || !fun) return res.status(400).json({ error: "Send fair and fun ratings from 1 to 5." });
  const record = {
    stage: s.stage,
    room: s.room?.title,
    puzzleType: s.puzzle?.type,
    difficulty: s.settings?.difficulty,
    evaluation: s.evaluation ? { pass: s.evaluation.pass, scores: s.evaluation.scores, visual: s.evaluation.visual?.pass } : null,
    ratings: { fair, fun },
    outcome: req.body.outcome === "escaped" ? "escaped" : "failed",
    hintsUsed: Number(req.body.hints) || 0,
    wrongAnswers: s.wrong.length,
    seconds: Number(req.body.seconds) || 0,
    at: new Date().toISOString(),
  };
  save("rating", record);
  res.json({ ok: true });
});
app.listen(PORT, () => {
  console.log(`AI server running at http://localhost:${PORT}  (model: ${MODEL})`);
  if (!API_KEY) console.warn("Warning: GEMINI_API_KEY is not set in backend/.env");
});