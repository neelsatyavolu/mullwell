# Mullwell design system

Mullwell is a well you fill. Everything you study is water: it rises when you pull something out of memory and sinks as you forget. A frog floats on top. In the old fable the frog at the bottom of the well thinks the sky is as small as the circle it can see. Fill the well and it sees more.

Three words: **bright, honest, playful.**

## Principles

1. **The water is real.** The level is the share of questions you'd likely still get right tomorrow (`lib/study/well.ts`), from the same memory model that schedules reviews. A miss never raises it. There are no points, streaks, hearts or leagues, and nothing is lost for taking a day off.
2. **One next thing.** Every screen has one yellow button. If two things look equally important, one of them is wrong.
3. **Do, then read.** The student answers, guesses or recalls before the app explains.
4. **Show the evidence.** Every verdict sits next to the quote from the student's own material.
5. **Help is always one tap away.** Hints, "say it another way" and the tutor open over the work, never instead of it.
6. **The frog reacts, it doesn't perform.** It responds to what just happened. No confetti, no exclamation marks, no guilt.

## Color

Swimming-pool colors: chlorine white, pool aqua, painted navy, lane-rope yellow. Each has one job.

| Token | Light | Dark | Job |
| --- | --- | --- | --- |
| `--bg` | `#E3F3F5` | `#07202C` | Page |
| `--surface` | `#FFFFFF` | `#0F2F3D` | Cards |
| `--surface-2` | `#EDF7F8` | `#163C4C` | Insets, inputs |
| `--line` | `#C3DFE4` | `#28515F` | Borders, dividers |
| `--ink` | `#0B2B3B` | `#EAF7F8` | Text |
| `--ink-2` | `#3D5E6C` | `#A9C8D0` | Secondary text |
| `--ink-3` | `#6A8894` | `#7D9FAA` | 16px+ hints, decoration |
| `--action` | `#FFCB2E` | `#FFCB2E` | The one next thing. Text on it is `--action-ink` `#0B2B3B` |
| `--accent` | `#0A6C80` | `#74D4E3` | Links, selection, focus |
| `--accent-soft` | `#CBEAF0` | `#164A5B` | Selected states, citation chips |
| `--water`, `--water-deep` | `#35BCD0`, `#1491A8` | `#2AA5BA`, `#13738A` | Water only: wells and progress |
| `--good` / `-soft` | `#187A47` / `#D5F1DF` | `#7FDBA2` / `#12402F` | Right |
| `--warn` / `-soft` | `#8F5500` / `#FFEFC4` | `#FFCE66` / `#443612` | Partly, watch out |
| `--bad` / `-soft` | `#BC3A20` / `#FFE1DA` | `#FF9D88` / `#4B231D` | Not quite, errors |

Yellow means "press this next" and nothing else. Water blue means "what you know" and nothing else. Never put information in color alone: verdicts carry a word and an icon.

Class hues (dot, well rim and chip only): sage `#3C9A6B`, sky `#2F80C9`, clay `#DE5F3E`, plum `#AF5290`, sand `#BF850F`, slate `#5A7383`, each lifted in dark mode.

`lib/contrast.test.ts` checks text against every surface in both themes.

## Type

- **Gabarito** (500 to 800): display, headings, buttons, numbers. It was drawn for a learning platform, and *gabarito* is Portuguese for "answer key".
- **Atkinson Hyperlegible Next** (400 to 700): everything you read. Made by the Braille Institute so that letters are hard to confuse.
- **Atkinson Hyperlegible Mono**: code and keys. Math is KaTeX.

| Role | Size / line | Weight |
| --- | --- | --- |
| Display | clamp(36, 5.4vw, 60) / 1.0, -0.025em | Gabarito 800 |
| Title | 28 / 34 | Gabarito 700 |
| Heading | 20 / 26 | Gabarito 600 |
| Question | 22 / 31 | Gabarito 500 |
| Body | 17 / 27 | Atkinson 400 |
| Small | 15 / 22 | Atkinson 400 |

Sentence case everywhere, including labels. Reading text is capped at 68ch.

## Shape and depth

- 4px base. Radius: 14px controls, 22px cards, full for chips and pills.
- Things you press have a 4px lip under them and sink when pressed. Things you read are flat. Nothing else has a shadow, so depth always means "press me".
- Pool tiles (a 28px grid of thin lines) appear only on water: the well walls and the hero.
- Page gutter 16px on phones, 28px above. Widths: 760 for one task at a time, 1080 for sets and the library.
- Controls are at least 44px tall on touch screens.

## Motion

Presses are 90ms. Content arrives in 200ms. Water takes 900ms to settle, because it's the reward. The frog bobs slowly while idle, hops once on a right answer and sinks to its eyes on a miss. `prefers-reduced-motion` removes all movement; the level just changes.

## Components

- **Well** (`components/Well.tsx`). Tiled shaft, water at the level, frog afloat. Large on Today and at the end of a session, small on every set. Always has the percentage in words beside it.
- **Frog** (`components/Frog.tsx`). Moods: calm, think, happy, oops, sleepy. One per screen at most (small wells show only its eyes).
- **Door**. The three ways in on Today: Learn something new, Cram for a test, Review my notes.
- **Question card.** Question, answer, how sure, Check. A hint button sits by the answer. After checking: verdict, source quote, why.
- **Hint ladder.** Two hints on multiple choice, three otherwise, each stronger. Using one is free but the question comes back soon, and the card says so.
- **Beat.** One idea on a card, with "Simpler", "Another example", "Why?" and "Ask the tutor" beneath. "Take a guess" and "Your turn" beats are answered on the card and never graded.
- **Tutor drawer.** Slides over from the right (from the bottom on phones). The page behind stays usable.
- **Attach box** (`components/Attach.tsx`). One box for everything: type or paste, and add files or photos to the same box. Each file is a chip that says what was read from it.
- **Add your own, or have it written** (`components/class/Materials.tsx`). The same card on a unit, a test, an assignment and an empty set. The yellow button follows what the student is doing: it moves to "Add" once there's something in the box.
- **Rows.** A list of units, topics or ideas in one card with rules between them. The whole row opens, or it has one small button.
- **Due card.** A test or an assignment with a chip for the days left. The chip is stronger in the last three days and never red.
- **Drill.** One question at a time until each is recalled, used to lock in a lesson and to cram.

## Voice

Short, plain, second person. Say what happened and what to do next.

- Good: "Not quite. Water moves toward the salt, not away from it."
- Good: "You had a hint, so this one comes back later without it."
- Avoid: "Great job!!", "Unlock your potential", anything that shames a gap in studying, em dashes.

Say what the app knows and doesn't: "From your notes", "From the web", "This answer key couldn't be double-checked".

## Layout

- **Today**: the well and the one next thing, an unfinished lesson, what's coming up, classes, then the three doors. With nothing added yet, the doors come first.
- **New** (`/new`): one page per door. It asks only what changes the plan.
- **Class**: coming up, units, sets outside a unit, the three doors.
- **Unit**: practice it, its material, one topic at a time, its tests and assignments.
- **Assignment**: what it asks for, steps, what you need to know, material, instructions.
- **Set**: Learn, Practice, Cards, Notes, Source, More. The tutor button sits in the page's header, never over content.
- **Learn**: quick check, steps (beats, then a checkpoint), Lock it in, Teach it back.
- **Notes**: From memory first, then Cover and recall, then Read.
- **Test**: countdown, the plan for the hours left, Cram, Practice test, Last look.
