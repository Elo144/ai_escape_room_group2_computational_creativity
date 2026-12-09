/**
 * Clue text fix (Gori)
 *
 * The room (objects + descriptions) is generated BEFORE the puzzle, so the
 * puzzle's clues were never written onto the objects. Players clicked the
 * object and the clue wasn't there, so the code could only be found with hints.
 *
 * attachClues() takes the puzzle's `clues` ([{ object, text }]) and adds each
 * text to the matching object's description, so the player reads it when they
 * click that object. It also reports any clue that can't be placed, so the
 * server can reject the puzzle and try again.
 */

import { leaksAnswer } from "./prompt.js";

// The 3D room shows the room's first 5 objects (see visualChecks.js / room.html).
const SCENE_SLOTS = 5;
const KEYPAD = ["sealed cure cabinet", "cure cabinet", "cabinet", "keypad"];

const norm = s => String(s ?? "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

// KAN-156: skip a clue the description already says in other words.
// Before, only an exact repeat was skipped, so the Brazil specimen table showed
// the same clue twice (once from the room, once from the puzzle).
const STOP = new Set(["the","a","an","of","on","in","to","is","are","and","or","it","its","this","that","with","for","at","by","from","be","has","have"]);
const words = s => norm(s).split(" ").filter(w => w && !STOP.has(w));
function alreadySaid(desc, text) {
  const d = norm(desc);
  if (d.includes(norm(text))) return true;
  const have = new Set(words(desc));
  const w = words(text);
  if (!w.length) return true;
  return w.filter(x => have.has(x)).length / w.length >= 0.7; // 70%+ of the clue's words are already there
}

// Exact name first, then "one name contains the other" (e.g. "the logbook" vs "Logbook").
function findObject(objects, name) {
  const n = norm(name);
  if (!n) return -1;
  const exact = objects.findIndex(o => norm(o.name) === n);
  if (exact !== -1) return exact;
  return objects.findIndex(o => {
    const o2 = norm(o.name);
    return o2 && (o2.includes(n) || n.includes(o2));
  });
}

export function attachClues(room, puzzle, { slots = SCENE_SLOTS, label = "" } = {}) {
  // Work on a copy so a failed attempt never changes the original room.
  const objects = (room?.objects || []).map(o => ({ ...o }));
  const visible = objects.slice(0, slots);
  const clues = Array.isArray(puzzle?.clues) ? puzzle.clues : [];
  const problems = [];

  for (const clue of clues) {
    const text = String(clue?.text ?? "").trim().replace(/^lock\s*\d+\s*:\s*/i, ""); // the AI sometimes adds its own "Lock 2:" label
    if (!text) { problems.push(`the clue for "${clue?.object}" has no text`); continue; }
    if (leaksAnswer(text, puzzle?.answer)) { problems.push(`the clue on "${clue?.object}" gives away the whole answer`); continue; }
    if (KEYPAD.some(k => norm(clue?.object).includes(k))) continue; // the keypad isn't a clue object
    const i = findObject(visible, clue?.object);
    if (i === -1) { problems.push(`"${clue?.object}" is not one of the objects in the room`); continue; }
    const desc = String(visible[i].description ?? "").trim();
    const shown = label ? `${label} ${text}` : text; // KAN-132: "Lock 2:" tells the player which lock a clue is for
    if (!alreadySaid(desc, text)) visible[i].description = desc ? `${desc} ${shown}` : shown;
  }

  // Every place the puzzle tells the player to look must have clue text on it.
  for (const loc of puzzle?.clue_locations || []) {
    if (KEYPAD.some(k => norm(loc).includes(k))) continue;
    const hasText = clues.some(c => String(c?.text ?? "").trim() && (norm(c.object) === norm(loc) || findObject([{ name: c.object }], loc) === 0));
    if (!hasText) problems.push(`"${loc}" is listed as a clue location but no clue text was written for it`);
  }
  if (!clues.length) problems.push("the puzzle wrote no clue text, so nothing in the room tells the player the answer");

  const pass = problems.length === 0;
  return {
    room: { ...room, objects },
    check: {
      pass,
      placed: clues.length,
      reason: pass ? "Every clue's text is written on an object the player can click." : `Clue text problems: ${problems.join("; ")}.`,
      fix: pass ? "" : `Only use these objects for clues: ${visible.map(o => `"${o.name}"`).join(", ")}. Give every clue_location an entry in clues with the real information the player needs.`,
    },
  };
}