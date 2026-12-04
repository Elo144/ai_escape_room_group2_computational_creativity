/**
 * Example prompt printer for the zombie-apocalypse escape room.
 *
 * Run from the repository root with:
 *   node backend/printPrompts.js
 *
 * Prints all eleven prompts (the six original prompts plus five evaluators)
 * so they can be copied into an AI playground for manual testing.
 */

import {
  STAGES,
  buildRoomPrompt,
  buildPuzzlePrompt,
  buildEvaluatorPrompt,
  buildHintPrompt,
  buildChatbotPrompt,
  buildImagePrompt,
  buildRoomEvaluatorPrompt,
  buildHintEvaluatorPrompt,
  buildChatEvaluatorPrompt,
  buildEndingEvaluatorPrompt,
  buildCreativityPrompt,
} from "./prompt.js";

// --------------------------------------------------
// Shared example settings and Stage 1 data
// --------------------------------------------------

const settings = {
  difficulty: "Medium",
  chaos: "Medium",
  mood: "Tense",
  timeLimit: "25",
};

const stage = STAGES[1];

const facts = [
  "Incident report ARA-0618-7: at 03:17 all containment doors in the lower annex locked.",
  "Dr. Varela reported a pressure fault after transfer from Biological Unit 7.",
  "Protocol labels contain no spaces.",
];

const room = {
  title: "Bio-Containment Wing",
  room_description:
    "An overgrown research corridor in the Amazonas Research Annex. Vines trail over a sealed access terminal.",
  objective:
    "Restore access to the sealed terminal and leave the containment wing.",
  objects: [
    {
      name: "Access terminal B-07",
      description: "A sealed terminal with a small identifier display.",
    },
    {
      name: "Incident report",
      description: "A printed incident report, damp at the edges.",
    },
    {
      name: "Maintenance key",
      description: "A worn key on a hook beside the terminal.",
    },
  ],
  chaos_event: {
    trigger: "When the player first interacts with the terminal.",
    description:
      "A warning light flickers and something rattles behind a sealed door.",
  },
  endings: {
    escaped:
      "The terminal releases the access lock. You slip into the next corridor as the warning light fades.",
    failed:
      "The timer expires. The containment doors remain sealed, and the corridor falls silent.",
  },
};

const playerMemory = [
  "The player inspected the access terminal.",
  "The player has not opened the maintenance panel.",
];

const history = [
  {
    role: "player",
    content: "I checked the report.",
  },
  {
    role: "assistant",
    content: "I saw you pause at the transfer note.",
  },
];

const puzzle = {
  type: "code",
  difficulty: "Medium",
  puzzle_text:
    "The terminal requests the protocol identifier linked to the pressure fault. Cross-reference the incident report with the terminal label.",
  clue_locations: [
    "Incident report: the transfer from Biological Unit 7.",
    "Access terminal: label B-07.",
    "Incident report: protocol labels contain no spaces.",
  ],
  answer: "BIO-7",
  answer_format: "Letters and a hyphen; no spaces.",
  solution_steps: [
    "Find the biological unit named in the incident report.",
    "Use the protocol-label convention and terminal context to identify the code.",
  ],
};

// --------------------------------------------------
// Original prompts: KAN-97 to KAN-102
// --------------------------------------------------

const roomPrompt = buildRoomPrompt({
  stage,
  roomNumber: 1,
  totalRooms: 4,
  facts,
  playerMemory,
  settings,
});

const puzzlePrompt = buildPuzzlePrompt({
  room,
  puzzleType: "code",
  answer: "BIO-7",
  facts,
  settings,
});

const evaluatorPrompt = buildEvaluatorPrompt({
  puzzle,
  room,
  settings,
});

const hintPrompt = buildHintPrompt({
  puzzle,
  level: 2,
  wrongAttempts: ["BIO7", "UNIT7"],
  settings,
});

const chatbotPrompt = buildChatbotPrompt({
  room,
  puzzle,
  playerMemory,
  history,
  playerMessage: "Just tell me the code!",
  settings,
});

const imagePrompt = buildImagePrompt({
  room,
  stage,
});

// --------------------------------------------------
// New evaluators: KAN-113
// --------------------------------------------------

const roomEvaluatorPrompt = buildRoomEvaluatorPrompt({
  room,
  stage,
  facts,
  settings,
});

// This deliberately uses the AI Game Master's watchful first-person voice.
// The hint evaluator should flag its voice as unsuitable for the Field Guide.
const hintEvaluatorPrompt = buildHintEvaluatorPrompt({
  puzzle,
  level: 2,
  hint:
    "I'm watching how you approach this lock. I noticed you stopped at the incident report; look closely at what it says about the transfer.",
  previousHints: [
    "The terminal rejects words. Look for a short identifier hidden in the incident report.",
  ],
  settings,
});

const chatEvaluatorPrompt = buildChatEvaluatorPrompt({
  room,
  puzzle,
  playerMessage: "Just tell me the code!",
  reply:
    "I won't hand you the code. I've seen you study the report; consult the AI Field Guide if you need a nudge.",
  playerMemory,
  history,
  settings,
});

const endingEvaluatorPrompt = buildEndingEvaluatorPrompt({
  room,
  ending:
    "The terminal releases the access lock. You slip through the doorway and into the next corridor as the warning light fades behind you.",
  outcome: "escaped",
  playerMemory,
  settings,
});

// The baseline is intentionally simpler and less tailored than the generated
// room, to demonstrate the optional system-versus-baseline comparison.
const baselineRoom = {
  title: "Abandoned Laboratory",
  room_description:
    "A dark laboratory contains a locked door, a keypad and a desk. The player must find a code to leave.",
  objective: "Find the code and unlock the door.",
  objects: [
    {
      name: "Keypad",
      description: "A keypad beside the locked door.",
    },
    {
      name: "Desk",
      description: "A desk with papers on it.",
    },
    {
      name: "Door",
      description: "A locked exit door.",
    },
  ],
};

const creativityPrompt = buildCreativityPrompt({
  item: room,
  itemType: "room",
  baseline: baselineRoom,
  previousItems: [
    "Manhattan Quarantine Zone: Security Control – restore power using a maintenance log and control console; answer blue-sector.",
  ],
  settings,
});

// --------------------------------------------------
// Print all eleven prompts
// --------------------------------------------------

const prompts = [
  ["KAN-97 ROOM PROMPT", roomPrompt],
  ["KAN-98 PUZZLE PROMPT", puzzlePrompt],
  ["KAN-99 PUZZLE EVALUATOR PROMPT", evaluatorPrompt],
  ["KAN-100 HINT PROMPT", hintPrompt],
  ["KAN-101 CHATBOT PROMPT", chatbotPrompt],
  ["KAN-102 IMAGE PROMPT (no LLM call)", imagePrompt],
  ["KAN-113 ROOM EVALUATOR PROMPT", roomEvaluatorPrompt],
  ["KAN-113 HINT EVALUATOR PROMPT", hintEvaluatorPrompt],
  ["KAN-113 CHAT EVALUATOR PROMPT", chatEvaluatorPrompt],
  ["KAN-113 ENDING EVALUATOR PROMPT", endingEvaluatorPrompt],
  ["KAN-114 CREATIVITY EVALUATOR PROMPT", creativityPrompt],
];

for (const [title, prompt] of prompts) {
  console.log(
    `\n${"=".repeat(80)}\n${title}\n${"=".repeat(80)}`,
  );

  if (typeof prompt === "string") {
    // The image prompt is a plain text string and does not call an LLM.
    console.log(prompt);
  } else {
    // LLM prompts contain separate system and user messages.
    console.log("SYSTEM:\n");
    console.log(prompt.system);
    console.log("\nUSER:\n");
    console.log(prompt.user);
  }
}
