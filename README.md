# RecallRogue

**Study because you want to play — not because a streak owl threatens you.**

RecallRogue is a browser-based roguelike RPG powered by **FSRS (Free Spaced Repetition Scheduler)** and **Google Gemini**. Built for **Ryze Hacks 2026** across all three hackathon themes: **AI in Education**, **Student Wellbeing and Productivity**, and **Accessible Education**.

> **Live Demo:** https://mhota2021-cloud.github.io/recall-rogue/  
> **Asset Credits:** See [CREDITS.md](./CREDITS.md) (100% CC0 1.0 character/UI packs + custom backdrop)

---

## Why RecallRogue?

Traditional flashcard apps (like Anki) are scientifically effective but feel like chores. Gamified apps (like Duolingo) rely on streak guilt, which turns missed days into anxiety and causes learners to quit.

RecallRogue flips the incentive:
1. **Intrinsic fun over guilt:** Every card or problem you answer immediately triggers a hero attack in an endlessly scaling roguelike dungeon with stacking relics, forge upgrades, and boss chests.
2. **Zero streak penalties:** A streak counter is shown, but breaking it costs no progress. Unclaimed daily **Insight Shards** (100/day cap) accumulate at **100% into an Overflow Reserve** (up to 300 shards = 3 missed days) so returning after a break feels rewarding.
3. **Incentive-compatible self-grading:** In self-graded cards, `Again`, `Hard`, `Good`, and `Easy` produce **identical combat damage and rewards**, and studying ahead of schedule gives the same reward as due cards. There is zero incentive to lie to the FSRS algorithm.

---

## Core Features

### 1. Two Distinct Study-Combat Modes
- **Flashcard Rush (Turn-Based Tempo Battle):** Answer flashcards to strike enemies through 25 answers' worth of mobs, then a stage boss (about 30 answers per stage), with combo scaling, burst gauge skills (`Eureka`, `Aegis`, `Nova`), and relic triggers. Enemies only counter-attack if they survive your strike—take your time thinking without dying to idle timers.
- **Problem Raid (Endurance Boss Battle):** Your Hero HP acts as a continuous time limit across multiple deep problems (multiple-choice, short-answer, or self-graded with a built-in scratchpad). If HP hits 0, **Last Stand** lets you finish the current problem for full defeat rewards and chests (while requiring remaining HP to unlock the next stage).
- **Infinite Inflating Stages & Forge Economy:** Stages 1–10 are tuned to be clearable in one run each when investing Gold into Weapon/Armor/Crit upgrades; Stage 11+ ramps up enemy scaling to reward farming earlier stages and stacking 12 rule-bending relics.

### 2. AI in Education (BYOK + Zero-Friction Demo Mode)
- **Notes-to-Deck Generator:** Paste lecture notes to generate mixed flashcards and deep problems with hints, explanations, and difficulty tiers via **Gemini 2.5 Flash**.
- **Socratic 1-Step Hints & Mistake Explanations:** Hints never leak the final answer (protected by programmatic answer masking).
- **No-Key Demo Mode:** Judges and students can test the full AI generation, hints, and explanations immediately with prepared sample decks—no API key required. When using your own Gemini API key, it stays strictly in `localStorage` and is excluded from JSON backups.

### 3. Student Wellbeing & Productivity
- **Streaks Without Penalties, No FOMO:** Daily capped rare currency (`Insight Shards`) with 100% Overflow Reserve up to 3 days.
- **Opt-In Pomodoro Timer:** Built-in Focus/Break timer (`25/5 min` and `50/10 min` presets) with a compact top bar only while running.

### 4. Accessible Education
- **Full Keyboard Control:** `Space` (flip/reveal), `1–4` (rate/select), `H` (hint), `R` (read aloud), `U` (burst), `P` (pause), `Esc` (close dialogs).
- **Screen & Vision Support:** Dark (antique gold & parchment), Light, and **WCAG AAA High-Contrast** mode (automatically tested across 105 token-pair contrast assertions in Vitest), readable font toggle, `100% / 115% / 130%` text scaling, and `Reduced Motion` mode.
- **Audio & Pacing:** Web Speech API text-to-speech (`en-US` / `ja-JP` auto-detection with rate control) and **0.5× Zen Timer** for Problem Raid.
- **Bilingual & Mobile-First:** Instant English / Japanese (`EN` / `JA`) switching, one-handed bottom navigation, bottom-sheet modals, and Anki CSV/TSV import + JSON backup/restore.

---

## Tools, APIs, AI Models & Assets Used

| Category | Stack / Service | Purpose |
| --- | --- | --- |
| Frontend & PWA | React 19, TypeScript (strict), Vite 8, Tailwind CSS v4, `vite-plugin-pwa` | Offline-capable installable web app |
| Spaced Repetition | `ts-fsrs` v6 | FSRS scheduling (`Again / Hard / Good / Easy`) |
| AI API & Model | Google Gemini API (`gemini-2.5-flash`) | Notes-to-card generation, Socratic hints, mistake explanations (client-side BYOK + Demo Mode) |
| Testing | Vitest (13 suites, 189 tests) | Battle balance simulation (Stages 1–10), FSRS, CSV/JSON import, WCAG contrast checks |
| Characters & UI Assets | 0x72 *16x16 DungeonTileset II* (CC0), Kenney *Tiny Dungeon* & *Fantasy UI Borders* (CC0), Lucide Icons (ISC) | Pixel-art heroes, 10 stage bosses, mobs, gatekeeper, chests, 9-slice gold borders |
| Arena Backdrop | Google Gemini (Nano Banana) | Custom dark medieval dungeon library battle backdrop |
| Development AI Tools | Google Antigravity (Gemini) & Claude Code | Architecture planning, implementation, QA review |

---

## Local Development

**Requirements:** Node.js **24.x+** (required by `ts-fsrs` v6).

```bash
npm install
npm run dev      # Start local dev server
npm test         # Run all 189 unit & contrast tests
npm run build    # Type-check and build production PWA bundle
```
