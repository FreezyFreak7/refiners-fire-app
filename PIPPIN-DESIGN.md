# Pippin design guideline

Derived from a read of Duolingo's shipped web CSS/JS (Dec 2026) plus two research passes. Duolingo is a **reference for craft, not a palette to copy**. Pippin keeps its own colours, fonts and voice.

Status tags: **[V]** verified in Duolingo's code, **[NV]** not verified (could not be read), **[P]** Pippin decision.

## 1. What Duolingo actually does

| Area | Finding | Tag |
|---|---|---|
| Gradients | Standard UI is flat. Gradients only on paid-plan screens and shimmer effects. | V |
| Buttons | 4px hard lip (`0 4px 0` shadow, darker shade of the face), press = `translateY(4px)` and lip to 0, hover `brightness(1.1)` over 0.2s, disabled = flat grey, no lip. Label bold, uppercase, 0.04em tracking. | V |
| Radii | Buttons 12px, cards 16px, popovers 5px. | V |
| Cards | 2px border on three sides, 4px on the bottom. | V |
| Shadows | No soft/blurred shadows. Depth comes only from the hard bottom edge. | V |
| Progress bar | Fully rounded pill, track in light grey, faint "shine" stripe (about 30% height, 0.2 opacity), fill width animates 0.4s. | V |
| Motion | Common duration 0.3s. A slide-up with overshoot (0.2s, `cubic-bezier(.35,1.8,.35,.83)`) exists; it may be the feedback sheet, unconfirmed. | V / NV |
| Reduced motion | Done with a JS-set attribute on `<html>`; decorative loops and scale keyframes are dropped. | V |
| Type tokens | Headings 700; body 400 at 1.25rem/1.75rem; labels uppercase 0.04em. | V |
| Which typeface where | Feather / Duolingo Sans / DIN Next. Font files are not in the public bundles. | NV |
| Lesson screen, feedback-sheet colours, sound, haptics, hearts/XP visuals | Not readable without a logged-in session. | NV |
| Official brand guidelines | design.duolingo.com redirects to a blog hub; nothing usable. | NV |
| Characters | Per-answer reaction animations, run-of-correct-answers interstitials, Rive-animated characters (official blog). No timings published. | V |

## 2. Pippin tokens (already in `src/index.css`)

Keep: cream page `#fffcf5`, ink `#453a32`, leaf green `#43be6c` (edge `#2f9e54`), sky `#48b8f0`, oat borders `#d3c5a8` / `#e4d9c4`, Fredoka for headings and controls, Nunito for prose.

Contrast checked (WCAG ratio):

| Pair | Ratio |
|---|---|
| Pippin ink on leaf green button | 4.63 |
| Pippin ink on cream | 10.76 |
| Duolingo white on its green | 2.09 (fails) |
| Duolingo white on its blue | 2.44 (fails) |

So **do not switch to white labels on green or blue.** Pippin's dark label is the better choice.

## 3. Rules

1. **No gradients.** Flat fills only. (Done in this branch.)
2. **Depth = a hard bottom edge.** No blurred shadows. `.plate` 2px, `.opt` 4px, `.btn-primary` 5px.
3. **Press feel.** Face moves down by the lip height, lip collapses. Hover `brightness(1.04)` to `1.1` over 0.15 to 0.2s.
4. **Radii.** Buttons 14px, option cards 16px, panels 16 to 24px. Pill for progress bars.
5. **State colour = whole-card tint** (correct green, wrong red-orange, selected sky). Never colour only the text.
6. **Disabled = flat oat, no lip.**
7. **Labels.** Sentence case in Pippin (a deliberate difference from Duolingo's uppercase).
8. **Motion.** Default 0.15 to 0.3s. Honour `prefers-reduced-motion` on every new animation.
9. **Feedback copy.** Short, warm, never scolding. After a miss say what the right answer is and highlight the mistake (already the Pippin behaviour).
10. **Keyboard first.** Enter advances everywhere; focus ring always visible (already done).
11. **Name.** The game is written `pippin`, all lowercase, in the wordmark and as the product name (Noah, 2026-12-14). The app code still says "Refiner's Fire" until PR 2.
12. **No serif.** Verse and question text use Nunito (bold), never a serif face. Fredoka is for headings and controls.
14. **Growing garden.** The scenery around each path step shows its state: done = fruiting tree, blooms, berries; next up = sapling and buds; locked = bare soil with seed mounds. Flat colours only. Mock: board 1 of the roadmap canvas.
13. **Path steps** show a title, the reference and a one-line description, then a state (done, next up, opens after X). Tapping the next step opens the three practice types: Fill the Blank, Verse Builder, Name the Reference.

## 4. Implemented (this branch)

- Pill progress bar: `ProgressPill` in `src/components/ui/Pippin.tsx`, styles `.progress-track` / `.progress-fill` in `src/index.css`. Used in solo quiz and class quizzes.
- Bottom feedback sheet: `FeedbackSheet` (same file). Slides up 0.2s with overshoot, flat green or red, 4px top edge, Continue button inside, Enter works. Used in solo quiz, live rooms and class quizzes. Correct answers still auto-advance after 1.5s in solo.
- Correct-answer icon pop (0.3s). All new motion is off under `prefers-reduced-motion`.
- Gradients removed. Leftover dark-theme grays, green/red tints and soft `shadow-xl/2xl` classes mapped to the light palette or removed.
- Not done: character reaction animation (no mascot art yet), sound.

## 5. Is it a good fit? (judgment, not measured)

**Good fit:**
- Quiz-per-screen flow, big tappable options, one primary action, instant right/wrong feedback. This matches memorization practice and is already how Pippin works.
- Flat, rounded, high-contrast look reads well on phones and projectors, which matters for class use.
- Keyboard and reduced-motion support are compatible.

**Take with care:**
- Duolingo's tone is playful and sometimes sarcastic. Scripture needs a warmer, more reverent voice. Use encouragement, not mockery.
- Streak pressure, hearts and loss-framing are retention mechanics. They may not suit a teaching tool; the project docs do not say whether Noah wants them. Ask before adding.
- Do not copy Duolingo's colours, mascot or exact type. Pippin's cream and leaf palette is already distinct and passes contrast better.

**Unknown:** how Pippin's players react. This comparison is about design craft only, not user testing.
