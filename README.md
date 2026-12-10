# AI Escape Room

A single-player zombie-outbreak escape game where an AI builds every room. You travel from a jungle lab in Brazil to a research base in Antarctica to put together the cure. Each time you play, the AI writes a new room, new puzzles and new clues, and an AI Game Master reacts to what you do.

Made by Group 2 for CO3104 Computational Creativity at the University of Leicester.

## What you need

- [Node.js](https://nodejs.org/) (version 20 or newer)
- [pnpm](https://pnpm.io/) (`npm install -g pnpm`)
- A free Gemini API key from https://aistudio.google.com/apikey

## How to install and run it

1. Download the project and open the folder in a terminal.
2. Set up your key: in the `backend` folder, copy `.env.example` to a new file called `.env` and paste your key after `GEMINI_API_KEY=`. Never commit `.env` (it is already in `.gitignore`).
3. Start the AI server:
   ```bash
   cd backend
   npm install
   npm start
   ```
   Leave it running. It says `AI server running at http://localhost:8787` when ready.
4. In a second terminal, from the main folder, start the game:
   ```bash
   pnpm install
   pnpm dev
   ```
5. Open the link it shows (usually http://localhost:3000).

Building a room takes about 30 seconds to 2 minutes, because the AI writes and checks every puzzle. If the free daily limit on the key runs out, the game shows an error when building a room. It resets the next day.

## Models and APIs

- **Google Gemini** (`gemini-3.8-flash`, falling back to other Gemini models when busy) writes the rooms, puzzles, hints, Game Master replies and evaluation scores.
- **pollinations.ai** (free, no key) is a backup if every Gemini model is busy.
- The 3D room uses **three.js**. The front end is **React 19**, **TypeScript** and **Vite**.

No API keys are stored in the code. The key is only read from `backend/.env`.

## How to play

1. Press Play and pick a stage. Brazil is open first; finishing it unlocks Antarctica.
2. Choose the difficulty (Easy has 1 lock, Medium 2, Hard 3), time limit, chaos level and the Game Master's mood.
3. Look around the 3D room and click objects to read their clues.
4. Work out the code and enter it on the cure cabinet. Ask the Game Master or open a hint if you get stuck (each hint costs a minute).
5. Escape before the timer runs out to collect the cure part and move on.

## Project structure

```text
src/App.tsx          Menus, stage select, settings and results screens
public/room.html     The 3D game room
backend/server.js    AI server: builds rooms, checks answers, hints and Game Master chat
backend/prompt.js    All the AI prompts
backend/outputs/     Saved logs of every room the AI made, and evaluation results
```

## How the AI works and how we tested it (Gori)

### What the AI does

When you start a stage, the AI builds a new room: the story intro, the room description, the objects you can click, and the puzzle. Easy rooms have one lock, Medium two and Hard three.

Before the room is shown, a second AI checks each puzzle. It makes sure the puzzle makes sense, can be solved, matches the difficulty and fits the story. We also check that every clue is written on an object you can actually see. If a puzzle fails, the AI is told why and tries again, up to three times.

All the prompts are in `backend/prompt.js`. Every room's prompts and scores are saved in `backend/outputs`.

While testing, you can add `SHOW_ANSWERS=1` to `backend/.env` to see each lock's answer in the server terminal. Players never see it.

### Checking the results yourself

Run these in the `backend` folder. Each one saves a short report in `backend/outputs`.

- `npm run compare` compares our full system with just asking the AI for a puzzle (uses a lot of the daily limit).
- `npm run variety` counts how many different ways the game can be played.
- `node compareRealRooms.js` compares our puzzles with real escape rooms (no AI needed).
- `node scoreChatGPT.js` scores an escape room ChatGPT made, using our checks.

What we found:

- Our full system made playable puzzles 100% of the time, compared with 83% from a simple prompt. It also scored higher overall (19.5 vs 18 out of 20).
- There are 15,600 possible game setups before the AI writes anything. 18 test rooms gave 40 different puzzles and 104 different clues.
- Zombie labs are a common escape room theme, but our jungle and Antarctica settings appear in none of 5,212 real escape room businesses.
- ChatGPT, asked twice, gave the same puzzle and the same answer both times.

## The game flow, Brazil stage and results (Alice)

I built the Brazil stage and the way a game moves from the start screen to the ending.

### What I built
- **Start screen and tutorial:** the rooftop start screen and the How to play pop-up.
- **Brazil stage (Verdant Protocol):** a treehouse research station where the player searches the room, reads the incident report, cracks the override code and takes Cure part 1.
- **Inventory with a purpose for every item:** each pickup is either needed or does something to the room. Unneeded items cause an effect instead of a time penalty: darkness, alarm, fog, blur, camera shake, a lost bag slot, fire, a teleport or a cold storm. Easy mode only uses fire, lost slot, blur and map effects, and Hard stacks effects.
- **Consequences in Antarctica:** the decoy Diesel canister ends the game, three wrong coordinates lock the cockpit, and wrong stabiliser vials use up limited chances.
- **Items carry between rooms:** cure parts, the maintenance key and the flare come with the player to Antarctica. The plane uses up the jet fuel and flight coordinates.
- **Endings and results:** a helicopter ending for success, a Mission Failed ending, and one results page showing both rounds together. After a game over the ending scene plays by itself.
- **Settings and sound:** atmospheric audio, text size, and sound effects for the power cut, alarm, static, wind and shaking, plus an automated voice.
- **Evaluator display and player rating:** the evaluator's scores are shown in the game, and players rate each puzzle for fairness and fun so we can compare the ratings with the AI evaluator.

### Where the code is
- `public/room.html`: the 3D room, inventory, effects, sounds and the end card.
- `src/App.tsx`: the start screen, settings, results page and ending flow.
- `src/StartScreen.tsx`, `src/EndingScene.tsx`, `src/sound.ts`: start screen, ending scenes and sound.

### What I would improve
- Let the game's memory of the player's mistakes change later puzzles, not just the text.
- Test with more players and compare their ratings with the evaluator's scores.
