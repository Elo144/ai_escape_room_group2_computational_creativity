// Stage-specific story content for the AI server.
// The answer is NOT in facts, because facts become player-facing text.
//
// KAN-131: each difficulty has several puzzle variants. pickVariant() picks one
// at random for every new game, so the answer and its clues change each run.
//   Easy:   the unit name and number are both in the incident report.
//   Medium: the report names the unit, but the number is on the specimen table.
//   Hard:   a two-digit number split across two objects in the room.

// Facts that stay the same in every variant of stage 1.
const STAGE_1_SETTING = [
  "Setting: the Amazonas Research Annex canopy field station, a wooden treehouse platform high in the Amazon trees. The jungle side is open to the rain and mist, vines hang from the roof and lanterns light the platform. The exit is a plank door onto a rope bridge.",
  "Incident report ARA-0618 is pinned to a board on the wall. At 03:17 every containment lock in the station engaged at once.",
  "The report says manual override uses the unit's three-letter abbreviation (the first three letters of its name) followed by its unit number. Protocol labels contain no spaces.",
  "A handwritten note on the report, signed M. Varela, says the vines reached the door overnight.",
  "The field radio terminal repeats an automated message telling survivors to read the incident report and enter the override code on the cabinet keypad.",
  "The survivor carries a half-full flare. A maintenance key lies on the specimen table.",
  "Use exactly these five object names, in this order, and no others: 1) Incident report, 2) Generator fuse box, 3) Field radio terminal, 4) Specimen table, 5) Rope-bridge door. In the puzzle's clue locations, refer to objects by exactly these names, or to the cabinet keypad.",
];

const keypad = format =>
  `The sealed cure cabinet has a keypad that takes the override code in the format ${format}. Opening it releases the cure and the lock on the rope-bridge door.`;

// Easy: everything the player needs is in the incident report.
const easy = (id, answer, unit, number) => ({
  id,
  answer,
  facts: [
    `Dr. M. Varela reported a pressure fault after a transfer from ${unit} ${number}.`,
    keypad("XXX-0"),
  ],
});

// Medium: the report names the unit, the number is on a specimen tag.
const medium = (id, answer, unit, number) => ({
  id,
  answer,
  facts: [
    `Dr. M. Varela reported a pressure fault after a transfer from the ${unit}. The unit number is torn off the report.`,
    `A cracked specimen tag on the specimen table is stamped "${unit}, No. ${number}".`,
    keypad("XXX-0"),
  ],
});

// Hard: the unit number has two digits, found on two different objects.
const hard = (id, answer, unit, first, second) => ({
  id,
  answer,
  facts: [
    `Dr. M. Varela reported a pressure fault after a transfer from the ${unit}. The unit number on the report is smudged and unreadable.`,
    `Scratched inside the generator fuse box: "${unit} - first digit ${first}".`,
    `Between messages, the field radio terminal crackles the same number over and over: ${second}. Varela's note says this is the last digit of the unit number.`,
    keypad("XXX-00"),
  ],
});

export const STAGE_CONTENT = {
  1: {
    puzzleType: "code",
    setting: STAGE_1_SETTING,
    variants: {
      Easy: [
        easy("easy-bio", "BIO-7", "Biological Unit", 7),
        easy("easy-vir", "VIR-3", "Virology Unit", 3),
        easy("easy-tox", "TOX-5", "Toxicology Unit", 5),
        easy("easy-gen", "GEN-2", "Genetics Unit", 2),
        easy("easy-myc", "MYC-4", "Mycology Unit", 4),
      ],
      Medium: [
        medium("medium-pat", "PAT-6", "Pathology Unit", 6),
        medium("medium-ser", "SER-8", "Serum Unit", 8),
        medium("medium-ent", "ENT-9", "Entomology Unit", 9),
        medium("medium-hem", "HEM-1", "Hematology Unit", 1),
        medium("medium-neu", "NEU-4", "Neurology Unit", 4),
      ],
      Hard: [
        hard("hard-myc", "MYC-14", "Mycology Unit", 1, 4),
        hard("hard-vir", "VIR-23", "Virology Unit", 2, 3),
        hard("hard-tox", "TOX-31", "Toxicology Unit", 3, 1),
        hard("hard-par", "PAR-12", "Parasitology Unit", 1, 2),
        hard("hard-spo", "SPO-27", "Spore Unit", 2, 7),
      ],
    },
  },
};

// Remembers the last variant used for each stage + difficulty, so the same
// puzzle never comes up twice in a row (resets when the server restarts).
const lastPicked = {};

// Pick a random variant for this stage and difficulty.
// Returns { answer, puzzleType, facts, variantId }, or {} if the stage has no fixed content.
export function pickVariant(stage, difficulty = "Medium") {
  const content = STAGE_CONTENT[stage];
  if (!content) return {};
  const level = content.variants[difficulty] ? difficulty : "Medium";
  const key = `${stage}-${level}`;
  const options = content.variants[level].filter(v => v.id !== lastPicked[key]);
  const variant = options[Math.floor(Math.random() * options.length)];
  lastPicked[key] = variant.id;
  return {
    answer: variant.answer,
    puzzleType: content.puzzleType,
    facts: [...content.setting, ...variant.facts],
    setting: content.setting, // KAN-132: shared facts only, for extra puzzles (no variant answer clues)
    variantId: variant.id,
  };
}