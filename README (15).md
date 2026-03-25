# 🃏 Texas Hold'em Poker

A fully-featured, browser-based Texas Hold'em Poker game built with React. Play against 3 AI opponents with distinct personalities, pot odds calculation, positional awareness, and bluffing behavior.

![React](https://img.shields.io/badge/React-18+-61DAFB?logo=react&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)
![Platform](https://img.shields.io/badge/Platform-Browser-orange)

---

## ✨ Features

### Gameplay
- **Full Texas Hold'em rules** — Pre-flop → Flop → Turn → River → Showdown
- **Complete hand evaluation** — Royal Flush down to High Card with proper kicker comparison
- **Betting system** — Check, Call, Raise (slider + quick-bet buttons), Fold, All-In
- **Quick-bet shortcuts** — 50%, 75%, Pot, 150% of pot
- **Blind structure** — Small Blind 25 / Big Blind 50
- **Proper round tracking** — Round-closer logic ensures all players get to act

### AI Opponents

| Player | Style | Description |
|--------|-------|-------------|
| 🐉 Drake | Tight-Aggressive | Plays few hands but bets hard. Rarely bluffs (12%). |
| 🔥 Blaze | Loose-Aggressive | Plays many hands aggressively. Frequent bluffer (25%). |
| 🧊 Frost | Tight-Passive | Very selective and cautious. Almost never bluffs (5%). |

Each AI uses:
- **Preflop hand strength** evaluation (suited, connected, pair bonuses)
- **Pot odds** calculation for call/fold decisions
- **Positional awareness** (late position bonus)
- **Bluffing** with per-profile frequency
- **Opponent count** adjustment factor

### Interface
- Casino-style dark table with felt texture
- Color-coded suits (♠ white, ♥ red, ♦ blue, ♣ green)
- Active player highlighting with gold glow
- Real-time action log
- Stage indicator (Pre-flop / Flop / Turn / River)
- Dealer button tracking

---

## 🚀 Quick Start

### Option 1: Vite (Recommended)

```bash
npm create vite@latest poker -- --template react
cd poker
npm install
```

Replace `src/App.jsx` with `poker_en.jsx` (English) or `poker.jsx` (Vietnamese), then:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

### Option 2: Create React App

```bash
npx create-react-app poker
cd poker
```

Replace `src/App.jsx` with the game file, then:

```bash
npm start
```

---

## 📁 Project Structure

```
├── poker_en.jsx    # English version (single-file React component)
├── poker.jsx       # Vietnamese version
└── README.md
```

The entire game is a **single React component** with zero external dependencies beyond React itself. No additional packages required.

---

## 🏗️ Architecture

### State Management

All game state lives in a single `useRef` object to avoid stale closures in timer callbacks — a common pitfall with `useState` in games that use `setTimeout` for AI turns.

```
useRef({
  pls,        // player array
  deck,       // remaining cards
  comm,       // community cards
  pot,        // current pot
  stage,      // preflop | flop | turn | river
  cp,         // current player index
  closer,     // round-closer index (KEY for correct betting rounds)
  acted,      // Set of players who acted this round
  ...
})
```

### Round-Closer Logic

The betting round system uses a `closer` pointer:

1. **Post-flop**: The first player to act becomes the initial `closer`
2. **Pre-flop**: Big Blind is the `closer` (BB acts last)
3. **On raise**: `closer` resets to the raiser; `acted` set clears
4. **Round ends** when: `nextPlayer === closer` AND `closer` has already acted

This correctly handles all edge cases including re-raises and ensures every player gets their turn.

### Hand Evaluation

- Generates all C(7,5) = 21 five-card combinations from 7 available cards
- Scores each combination (flush, straight, pair detection, etc.)
- Compares by rank first, then kicker values
- Handles ace-low straight (A-2-3-4-5)

### AI Decision Engine

```
Effective Strength = Hand Strength + Position Bonus + Bluff Boost

if (toCall === 0):
  strong hand + aggressive profile → RAISE
  else → CHECK

if (effectiveStrength > potOdds + threshold):
  very strong + aggressive → RAISE
  else → CALL

marginal hand → sometimes CALL (personality-dependent)
else → FOLD
```

---

## 🎮 How to Play

1. Click **DEAL** to start a new hand
2. Wait for AI players to act (they think for 0.7–1.3 seconds)
3. When it's your turn, choose an action:
   - **CHECK** — pass (when no bet to match)
   - **CALL** — match the current bet
   - **RAISE** — increase the bet (use slider or quick-bet buttons)
   - **ALL-IN** — bet all your chips
   - **FOLD** — surrender your hand
4. Best 5-card hand at showdown wins the pot
5. Game continues until you or all AI opponents run out of chips

---

## 🔧 Customization

### Adjust Starting Chips & Blinds

```javascript
const STARTING_CHIPS = 5000;  // change starting stack
const SB = 25;                // small blind
const BB = 50;                // big blind
```

### Tune AI Behavior

```javascript
const AI_PROFILES = [
  { name: "Drake", bluffFreq: 0.12, aggression: 0.7 },   // tight-aggressive
  { name: "Blaze", bluffFreq: 0.25, aggression: 0.85 },  // loose-aggressive
  { name: "Frost", bluffFreq: 0.05, aggression: 0.35 },   // tight-passive
];
```

- `bluffFreq` (0–1): How often the AI bluffs post-flop
- `aggression` (0–1): Probability of raising vs. calling with a strong hand

### Add More Players

The game supports 4 players by default. To add more, extend `mkPlayers()` and add seat positions in the `Seat` component.

---

## 📝 Known Limitations

- No side pot calculation (simplified all-in handling)
- No tournament mode or increasing blinds
- AI doesn't track opponent betting patterns across hands
- No card animation or sound effects

---

## 🤝 Contributing

Contributions are welcome! Some ideas for improvement:

- [ ] Side pot calculation for multi-way all-ins
- [ ] Blind level progression (tournament mode)
- [ ] AI opponent modeling (tracking player tendencies)
- [ ] Hand history review
- [ ] Card deal / flip animations
- [ ] Sound effects
- [ ] Mobile-responsive layout
- [ ] Multiplayer via WebSocket

---

## 📄 License

MIT License — free for personal and commercial use.
