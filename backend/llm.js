// Shared Gemini caller for backend scripts (KAN-133).
// Same models, retries and backup as server.js, so scripts behave like the game.
// (server.js still has its own copy; it could import this later.)

import "dotenv/config";
import { parseModelJSON } from "./prompt.js";

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS || "gemini-flash-latest,gemini-3.8-flash-lite,gemini-flash-lite-latest")
  .split(",").map(m => m.trim()).filter(Boolean);
const BACKUP = (process.env.BACKUP_PROVIDER || "pollinations").toLowerCase();

const sleep = ms => new Promise(r => setTimeout(r, ms));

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
  console.log(`    ${model}: ${res.status} after ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (!res.ok) throw new Error(data.error?.message || `API error ${res.status}`);
  return data.candidates?.[0]?.content?.parts?.map(p => p.text).join("") || "";
}

async function callPollinations({ system, user }) {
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
  if (!res.ok) throw new Error(`pollinations error ${res.status}`);
  try { return JSON.parse(text).choices?.[0]?.message?.content ?? text; } catch { return text; }
}

export async function askJSON(prompt, label) {
  const models = [MODEL, MODEL, MODEL, ...FALLBACK_MODELS.filter(m => m !== MODEL)];
  let lastErr;
  for (let i = 0; i < models.length; i++) {
    try {
      const text = await callModel(models[i], prompt);
      return { json: parseModelJSON(text), raw: text, model: models[i] };
    } catch (err) {
      lastErr = err;
      console.warn(`    ${label}: ${models[i]} failed – ${err.message.slice(0, 100)}`);
      if (i < models.length - 1) await sleep(i < 2 ? 3000 * (i + 1) : 1500);
    }
  }
  if (BACKUP === "pollinations") {
    try {
      const text = await callPollinations(prompt);
      return { json: parseModelJSON(text), raw: text, model: "pollinations" };
    } catch (err) {
      console.warn(`    ${label}: backup failed – ${err.message.slice(0, 100)}`);
    }
  }
  throw lastErr;
}

export const hasKey = () => Boolean(API_KEY);