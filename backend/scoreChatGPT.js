// KAN-160: Score a room made by ChatGPT with OUR criteria (Gori)
//
// The professor asked: what do you get if you just ask ChatGPT for an escape room with a simple prompt?
// Prompt used (chatgpt.com, logged out, private window, 9 Dec 2026):
//   "Make me an escape room set in an abandoned jungle research lab in Brazil, during a zombie outbreak.
//    Include the room description, objects, one puzzle, the clues and the answer."
// The reply is copied below into our room/puzzle format, then scored with the SAME checks as
// baselineComparison.js: the evaluator (logical, solvable, difficulty, on theme), the clue text check,
// the visual check, and the creativity scorer (novelty, value, surprise).
//
// Run:  cd backend && node scoreChatGPT.js      (about 2 AI calls)
// Saves outputs/chatgpt_comparison_<time>.json and .md

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { buildEvaluatorPrompt, buildCreativityPrompt } from "./prompt.js";
import { attachClues } from "./clueText.js";
import { checkCluesVisible } from "./visualChecks.js";
import { askJSON } from "./llm.js";

const OUTPUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "outputs");
const settings = { difficulty: "Medium", chaos: "Medium", timeLimit: "25", mood: "Tense" }; // ChatGPT labelled its room Medium

// ---------- ChatGPT's room (logged out) ----------
const room = {
  title: "The Last Experiment",
  story_intro: "You wake up inside an abandoned biological research laboratory somewhere deep in the Brazilian Amazon. Something is scratching at the laboratory doors.",
  room_description: "The air is thick with humidity, mould and the smell of something rotten. Vines have crept through broken windows, wrapping around overturned desks and shattered equipment. Emergency lights flicker red. The research team has disappeared. Blood stains the walls, computer monitors are smashed, and several glass containment chambers have been broken open. A heavy security door has a keypad: ENTER 4-DIGIT ACCESS CODE. A computer warning reads: \"The cure must survive. The truth is hidden in the order of our experiments.\"",
  objective: "Escape the research lab before the infected break through the doors.",
  objects: [
    { name: "Researcher's desk", description: "An overturned desk containing scattered experiment reports, a broken pen and a handwritten note." },
    { name: "Laboratory computer", description: "An old computer displaying incomplete research records and a warning about the infected." },
    { name: "Four specimen jars", description: "Four labelled jars containing different coloured liquids: red, blue, green and yellow." },
    { name: "Filing cabinet", description: "Contains old experiment files, photographs of infected test subjects and a partially torn research log." },
    { name: "Security exit door", description: "A locked metal door with a four-digit keypad. The only way out." },
  ],
};

const puzzle = {
  type: "code",
  difficulty: "Medium",
  puzzle_text: "The Four Experiments: discover the four-digit code for the security door by investigating four research experiments.",
  clue_locations: ["Researcher's desk", "Filing cabinet", "Laboratory computer", "Four specimen jars"],
  clues: [
    { object: "Researcher's desk", text: "Dr. Almeida's final note: \"Four experiments. Four samples. Four failures. The cure was almost within our reach. Remember: the order matters. Follow the numbers assigned to the experiments, not the colours of the samples.\"" },
    { object: "Filing cabinet", text: "Experiment 1 – Blood Analysis – red sample. Experiment 2 – Neural Testing – blue sample. Experiment 3 – Antidote Trials – green sample. Experiment 4 – Cellular Mutation – yellow sample." },
    { object: "Laboratory computer", text: "Laboratory security protocol: \"The access code is based on the experiment sequence. Each specimen jar contains a number. Match the specimen to its experiment report, then enter the numbers in experiment order.\"" },
    { object: "Four specimen jars", text: "Waterproof labels inside the jars: red 7, blue 2, green 9, yellow 4." },
  ],
  answer: "7294",
  answer_format: "4 digits",
  solution_steps: ["Read the experiment order in the filing cabinet", "Read each jar's number", "Enter the numbers in experiment order: 7, 2, 9, 4"],
};

// ChatGPT's earlier reply (logged in) – used only for the novelty check. It gave the same puzzle idea and the same answer.
const earlierChatGPT = {
  type: "code",
  puzzle_text: "The Missing Access Code: find the four-digit code from the scientist's notebook and the research identification chart.",
  clues: [
    { object: "Scientist's notebook", text: "The correct sequence begins with the colour of blood, followed by the colour of the ocean. The forest comes third, and sunlight finishes the sequence." },
    { object: "Research identification chart", text: "Red 7, Blue 2, Green 9, Yellow 4." },
  ],
  answer: "7294",
};

// ---------- Score it ----------
const attached = attachClues(room, puzzle);
const { json: evaluation } = await askJSON(buildEvaluatorPrompt({ puzzle, room: attached.room, settings }), "evaluator");
const visual = checkCluesVisible(attached.room, puzzle);
const scores = evaluation.scores || {};
const total = ["logical", "solvable", "difficulty", "on_theme"].reduce((a, k) => a + (Number(scores[k]) || 0), 0);

const strip = p => ({ type: p.type, puzzle_text: p.puzzle_text, clues: p.clues, answer: p.answer });
const { json: creative } = await askJSON(buildCreativityPrompt({
  item: strip(puzzle), itemType: "puzzle", settings, previousItems: [strip(earlierChatGPT)],
}), "creativity");

const result = {
  prompt: "Make me an escape room set in an abandoned jungle research lab in Brazil, during a zombie outbreak. Include the room description, objects, one puzzle, the clues and the answer.",
  room, puzzle, scores, total, evaluatorPass: Boolean(evaluation.pass), reason: evaluation.reason,
  clueCheck: attached.check, visualCheck: { pass: visual.pass, reason: visual.reason }, creativity: creative,
};

const c = creative || {};
const md = `# ChatGPT room vs our criteria (KAN-160)

Prompt (chatgpt.com, logged out): "${result.prompt}"

| Measure | ChatGPT |
|---|---|
| Logical | ${scores.logical ?? "-"} |
| Solvable | ${scores.solvable ?? "-"} |
| Difficulty | ${scores.difficulty ?? "-"} |
| On theme | ${scores.on_theme ?? "-"} |
| Total (/20) | ${total} |
| Evaluator pass | ${result.evaluatorPass ? "yes" : "no"} |
| Clue text check | ${attached.check.pass ? "pass" : "fail"} |
| Visual check | ${visual.pass ? "pass" : "fail"} |
| Novelty | ${c.scores?.novelty ?? c.novelty ?? "-"} |
| Value | ${c.scores?.value ?? c.value ?? "-"} |
| Surprise | ${c.scores?.surprise ?? c.surprise ?? "-"} |

Evaluator: ${evaluation.reason || ""}

Note: asked twice, ChatGPT gave the same puzzle idea (four coloured samples mapped to numbers) and the same answer, 7294, both times.
Our full system (outputs/baseline_comparison_2026-12-06T19-22-12-596Z.md): total 19.50, playable 100%, novelty 2.17, value 3.33, surprise 1.67.
`;

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
fs.writeFileSync(path.join(OUTPUT_DIR, `chatgpt_comparison_${stamp}.json`), JSON.stringify(result, null, 2));
fs.writeFileSync(path.join(OUTPUT_DIR, `chatgpt_comparison_${stamp}.md`), md);
console.log(md);
console.log(`Saved outputs/chatgpt_comparison_${stamp}.md`);
