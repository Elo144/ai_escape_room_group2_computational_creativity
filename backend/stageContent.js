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


// KAN-110: stage 4, Antarctica. The cryo vault code is the freezer set point (without the minus sign)
// followed by the number of the last ice core logged, e.g. -80 °C and Core 17 give 80-17.
const STAGE_4_SETTING = [
  "Setting: the Vostok Deep Lab, a research station half buried under the Antarctic ice. The walls are insulated metal panels covered in frost, icicles hang from the ceiling and a blizzard howls past the window. The station runs on emergency power. The only way out is a heavy airlock door.",
  "The cold stabiliser (cure part 2) is sealed in the cryo vault. The cure synthesiser against the wall combines both cure parts into the cure. Its maintenance panel opens with a maintenance key.",
  "The survivor carries the fungal enzyme (cure part 1) from Brazil.",
  "The expedition logbook, signed K. Ivanova, states the vault protocol: the code is the sample freezer's set temperature without the minus sign, then a dash, then the number of the last ice core logged.",
  "Use exactly these five object names, in this order, and no others: 1) Expedition logbook, 2) Emergency power panel, 3) Satellite terminal, 4) Sample freezer, 5) Airlock door. In the puzzle's clue locations, refer to objects by exactly these names, or to the vault keypad.",
];

const vaultKeypad = `The cryo vault has a keypad that takes the code in the format 00-00. Opening it releases the cold stabiliser.`;

// Easy: the logbook gives the rule, the set point and the core number.
const iceEasy = (id, answer, temp, core) => ({
  id,
  answer,
  facts: [
    `Ivanova's last logbook entry notes the sample freezer set point of minus ${temp} degrees and that the last ice core logged was Core ${core}.`,
    vaultKeypad,
  ],
});

// Medium: the logbook gives the rule and the core number; the set point is on the freezer.
const iceMedium = (id, answer, temp, core) => ({
  id,
  answer,
  facts: [
    `The logbook says the last ice core logged was Core ${core}. The page with the freezer settings has been torn out.`,
    `A frosted sticker on the sample freezer lid reads "Set point: minus ${temp} degrees".`,
    vaultKeypad,
  ],
});

// Hard: the set point is on the power panel and the core number comes from the satellite terminal.
const iceHard = (id, answer, temp, core) => ({
  id,
  answer,
  facts: [
    "The logbook's last entries are smeared with frost: the set point and the core number cannot be read.",
    `A label on the emergency power panel reads "Freezer circuit, held at minus ${temp} degrees".`,
    `The satellite terminal shows the last message sent before the uplink failed: "Core ${core} logged and stored".`,
    vaultKeypad,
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
  4: {
    puzzleType: "code",
    setting: STAGE_4_SETTING,
    variants: {
      Easy: [
        iceEasy("ice-easy-1", "80-17", 80, 17),
        iceEasy("ice-easy-2", "70-23", 70, 23),
        iceEasy("ice-easy-3", "85-31", 85, 31),
        iceEasy("ice-easy-4", "75-12", 75, 12),
        iceEasy("ice-easy-5", "90-46", 90, 46),
      ],
      Medium: [
        iceMedium("ice-medium-1", "80-29", 80, 29),
        iceMedium("ice-medium-2", "70-14", 70, 14),
        iceMedium("ice-medium-3", "85-36", 85, 36),
        iceMedium("ice-medium-4", "75-41", 75, 41),
        iceMedium("ice-medium-5", "90-18", 90, 18),
      ],
      Hard: [
        iceHard("ice-hard-1", "86-27", 86, 27),
        iceHard("ice-hard-2", "72-53", 72, 53),
        iceHard("ice-hard-3", "78-34", 78, 34),
        iceHard("ice-hard-4", "84-19", 84, 19),
        iceHard("ice-hard-5", "68-42", 68, 42),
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