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
3. Walk with W A S D or the arrow keys, drag to look around, and click objects to read their clues. Click an item in your inventory to look at it close up.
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

## The chatbot utilisation (Eloise)

I contributed to several aspects of the escape room game, including the storytelling, chatbot, React website and confetti celebration. 
Indeed, I worked on the chatbot. The prompt allows it to answer player's questions, and provide general advices during the game, in the escape room. I also contributed to the confetti celebration, which appears at the end of the room when players successfully complete it, making the experience more interactive. The game's struture is based on a React application, which a generated in this format. So, the frontend is code with TypeScript XML and the backend uses javascritpt.

Another important part of my contribution was the development of the React application as a website. The project is organised into a frontend and a backend, with the code hosted on GitHub. The frontend is developed using React and TypeScript (TSX), while the backend uses JavaScript.

Firstly, we worked on the storytelling as a team. So, I helped to develop the narrative and atmosphere of the escape room to make the experience more engaging for players.

To test my implementation and make sure that the game room is working correctly, I used terminal commands to run and check both parts of the application: npm commands for the backend, and pnpm commands for the frontend.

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

## The 3D rooms, story and visuals (Angela)

I built the 3D world: both rooms, the journey between them, the story, and how the settings change what you see.

### What I built
- **The Brazil and Antarctica 3D rooms:** a rainforest treehouse lab and a frozen research station. Each has its own version of the five clue objects, the cure cabinet or cryo vault, and a painted backdrop outside the window.
- **A cluttered lab to search:** about 160 pieces of scenery and 12 decoy places in Brazil (100 and 10 in Antarctica), so the real clues are hidden among them. 39 small items can be picked up, but the bag only holds 10.
- **Close-up view of items:** click an item in the inventory to turn it in 3D and read the writing on the front and back. Real items carry the AI's clue text from the object they came from.
- **Walking:** W A S D or the arrow keys, with furniture and walls blocking the way, and the controls shown on screen.
- **The bush plane:** a cockpit between the two rooms. You pour in the jet fuel and type in the coordinates, or go back to the lab, which costs 30 seconds.
- **The ending:** the cure synthesiser in Antarctica, then a video call from Dr Okafor, a survivor waiting at a field hospital. She says "Congratulations!" out loud before the congratulations card.
- **Story:** the news intro, the mission briefings and the Story tab. Four short videos (news, briefing, flight, arrival) play with spoken captions, and "Read instead" shows the same story as text.
- **Settings change the room:** mood changes the colour and light (Tense, Eerie, Hopeful, Dark humour), chaos changes how often the room is disturbed, and Easy has half the clutter and decoys.
- **Consequences of time:** at 5 minutes left the lights flicker, at 2 the generator dies and the room goes dark red, and at 1 zombies are banging at the door.
- **How to play screenshots:** 8 screenshots of the current game in the How to play pop-up.
- **Antarctica puzzles:** the cryo vault code variants for each difficulty, in `backend/stageContent.js`.

### Where the code is
- `public/room.html`: the rooms, scenery and items, close-up view, walking, cockpit, synthesiser, settings look, time consequences, video call and videos.
- `backend/stageContent.js`: the Antarctica puzzle variants.
- `public/video/`: the four story videos, made from our own 3D scenes. `public/img/howto/`: the How to play screenshots.

### What I would improve
- Put Dr Okafor on a tablet in the lab during the game, giving hints, not only at the end.
- Add animated zombies outside the window instead of only sounds and shaking.
- Test walking and the 3D view on slower laptops.
