# Medicinsk svenska

A calm, static study application for Finnish medical students practising medical Swedish. It offers bidirectional flashcards, Finnish-to-Swedish clinical phrase recall, a Swedish-only anatomical description exercise, and a structured Swedish anamnesis exercise. The learner-facing app has no backend, accounts, analytics, advertising, external runtime APIs, or cloud progress.

## Scope

V1 is designed only for medical students. It contains eight general decks: Anatomia (136 cards from the supplied exam list), Sairaudet ja vaivat (125), Ensiapu (56), Lääkkeet ja lääkitys (49), Osastot (18), Vastaanotto ja anamneesi (26), Tutkimukset ja hoito (49), and Laboratoriokokeet (45). The 504 general flashcards are accompanied by a six-topic exam collection, 166 clinical phrases in six categories, 51 Swedish descriptions of anatomy and physiology, and one structured anamnesis case (Rintakipu: 39 questions across eight sections). It has no nursing mode, audio, AI, social features, or spaced-repetition algorithm.

Exercise sessions and long-term progress are stored only in the current browser. They are not tied to an account or synchronized between devices.

## Arkisanasto

`/arkisanasto/` adds an independent collection of 500 common Swedish words in 20 topic decks of 25 cards. It is an independently curated everyday vocabulary, not a claim about an exact corpus top 500. The header offers **Arkisanasto** on desktop and phones. The medical and exam collections retain their existing IDs, content and routes.

`content/everyday-vocabulary.json` holds stable lexical IDs, Finnish cues, Swedish headwords, articles, noun classes 1–5, verb classes I–IV and supplementary forms. Swedish answers show the article, word and class together (for example `en bok 3`, `läsa II`). Adjectives retain explicit forms; indeclinable and plural-only words and mass nouns do not receive invented classes. Parenthetical Finnish hints distinguish meanings. Content validation checks exactly 500 distinct Swedish entries, topic membership, unique IDs and grammar-field consistency. Keep IDs stable when correcting wording.

The pedagogical class convention follows [HAMK's noun grammar](https://www3.hamk.fi/bud/kielioppi/substantiivit/0-substantiivit.htm) and [Opetushallitus's verb grammar](https://www.oph.fi/sites/default/files/documents/var_salong_grammatik_verbit.pdf). Irregular noun paradigms were cross-checked against [Fokus classroom grammar](https://peda.net/punkalaidun/lukio/oppiaineet/ruotsi/fokus-kurs-6/grammatik/set) and Svenska Akademien, including [huvud](https://svenska.se/?q=huvud). Sources inform grammar verification; no source word-list selection or ordering was imported. The retained `huvud 5` convention agrees with the medical cards; its supplementary note shows the common exceptional plural `huvuden, huvudena`.

Practice reuses the exam flashcard engine: either direction, 10/25/50/all cards, all topics or one deck, **En osannut**, **Vaikeimmat sanat**, scoped review resets, retries and reload persistence. New rounds reuse the exam rule: approximately 75% from outside the preceding round and 25% from that round when available. Choosing all reshuffles the entire eligible pool. Review membership is filtered to everyday IDs. Practice uses `medicinsk-svenska.everyday-session.v1`, so it cannot replace medical or exam practice.

`/arkisanasto/koe/harjoitus/` reuses the 50-question written exam, with 25 questions in each direction and all 20 topics represented in each half. It has independent storage at `medicinsk-svenska.everyday-test.v1`. `ExamTestExercise.astro` is shared with the existing exam; grading, class partial credit, answer editing and results behave identically. In Finnish answers the explanatory parentheses are optional.

## Requirements and commands

- Node.js 20 or newer
- npm

```sh
npm ci
npm run dev
npm run validate:content
npm run audit:assets
npm run check
npm test
npm run test:e2e
npm run build
npm run preview
```

`npm run build` audits the Nordic assets, validates content, builds the static site, and audits emitted copy and media. Playwright is intentionally separate from the production build because it requires an installed browser.

## Architecture

- `src/pages/` – static Astro routes (`/`, `/kortit`, `/kortit/harjoitus`, `/fraasit`, `/fraasit/harjoitus`, `/kuvailu`, `/kuvailu/harjoitus`, `/tilanteet`, `/tilanteet/harjoitus`)
- `src/lib/` – framework-free, independently tested session and answer logic
- `src/scripts/` – minimal browser TypeScript for active exercises
- `src/styles/` – repository-owned responsive CSS; no external font or asset request
- `src/assets/nordic-v1/` – 35 retained brand, rarity, achievement, league, and deck SVGs
- `src/assets/visual-fix-v4/` – 13 retained Visual Fix V4 reward, category, and background assets
- `src/assets/rewards-kruunu-kilpi/` – the local HUD, standard, golden, and legendary reward SVG family
- `src/lib/nordic-asset-inventory.ts` and `src/lib/nordic-assets.ts` – exact typed inventory and Vite-managed local asset URLs
- `src/lib/visual-fix-asset-inventory.ts` and `src/lib/visual-fix-assets.ts` – exact retained V4 paths and static Vite URL imports
- `src/lib/standard-box-v5-asset-inventory.ts` and `src/lib/reward-box-assets.ts` – exact V5 paths and kind/size-aware reward resolution
- `src/types/content.ts` – explicit application content and client-payload types
- `content/` – version-controlled curated learning data
- `scripts/validate-content.ts` – deployment-blocking content validation
- `tests/` – Vitest unit tests and Playwright browser/accessibility tests

Published content is filtered at build time and mapped to explicit client payloads. Publication status and maintenance-only fields are never sent to the browser. There is no server state.

### Nordic Asset Pack V1

`src/assets/nordic-v1/` retains 35 production SVGs: five brand assets, four rarity frames, twelve achievement badges, six league shields, and eight deck icons. `src/assets/visual-fix-v4/` retains thirteen production assets: two genuine golden/legendary reward SVGs, seven anatomical category SVGs, and four local WebP backgrounds. `src/assets/standard-box-v5/` contains exactly three transparent standard-box PNGs for HUD, card, and hero use. Package previews, reference sheets, and source archives are excluded. The typed inventories expose Vite-managed hashed same-origin URLs, and `npm run audit:assets` verifies counts, mapping completeness, PNG alpha channels, WebP policy, and SVG safety. The audit is part of `npm run build`.

The supplied brand mark is used in the application header and favicon. Finnish and Swedish cross tiles provide compact shared-language identity. Language corners are text-free decorative images: Finnish content uses `language-corner-fi.svg`, Swedish content uses `language-corner-sv.svg`, and actual language remains expressed with `lang="fi"` or `lang="sv"`. Active exercises must never add visible `Suomi`, `Svenska`, `Suomeksi`, or `Ruotsiksi` labels.

Kruunu & Kilpi maps the compact standard size to `reward-hud.svg`, larger standard contexts to `reward-standard.svg`, and golden and legendary contexts to their matching shield SVG at every size. Reward artwork is never composed with a separate seal, badge, medallion, flag overlay, or cross primitive. The seven description category IDs map one-to-one to `cells`, `skeleton`, `neuro`, `cardio`, `blood`, `digestion`, and `hormones`, rendered directly without another icon tile.

Backgrounds use `home-dark.webp` on `/`, `rewards-dark.webp` on rewards and season surfaces, `shell-light.webp` on setup and progress routes, and `study-light.webp` on active, waiting, and completion exercise states. They render at normal opacity with `background-size: cover`; readable content remains on its own surface. The four WebP backgrounds are the only allowed raster assets; the HUD, standard, golden, and legendary Kruunu & Kilpi reward visuals are local SVGs. HUD chips keep icon, label, primary value, and optional secondary value in separate elements; phones use a two-by-two grid and wider screens use four columns.

Achievement IDs map one-to-one to the twelve same-named SVGs. Stored league tiers map as `Pronssi → bronze`, `Hopea → silver`, `Kulta → gold`, `Platina → platinum`, `Timantti → diamond`, and `Konsultti → master`, while visible Swedish labels remain unchanged. Deck IDs map as `anatomi → anatomy`, `sjukdomar → diseases`, `forsta-hjalpen → first-aid`, `mediciner → medicines`, `avdelningar → departments`, `vastaanotto-anamneesi → anamnesis`, `tutkimukset-hoito → examinations`, and `laboratoriokokeet → laboratory`.

To replace one asset safely, preserve its filename, format, dimensions or viewBox, paths, gradients, filters, title, and transparency. Update the relevant typed inventory and static import, keep decorative images at `alt=""` plus `aria-hidden="true"` when adjacent HTML names them, and run `npm run audit:assets`, unit tests, the production build, and Playwright. Do not inline, recolour, rasterize an SVG, convert a background away from WebP, or add previews or archives to production assets.

Styles are split into `tokens.css`, `base.css`, `shell.css`, `components.css`, `exercises.css`, `metagame.css`, `rewards.css`, `season.css`, `responsive.css`, and `nordic-assets.css`. `src/lib/visuals.ts` retains generic UI icons only for actions and navigation not covered by the pack, plus validated display and cosmetic tokens.

Phones use a compact brand bar and a safe-area-aware six-item bottom navigation. Active exercise routes omit all global chrome. Themes affect the shell palette and major surfaces, card styles affect study-card pattern and geometry, progress frames affect passport framing, and titles remain limited to metagame surfaces. Reduced-motion preferences and `Lugnt läge` retain colour and layout while suppressing anticipation and celebration motion.

Visual regression work uses the Playwright matrix at 320 × 568, 390 × 844, 768 × 1024, and 1440 × 900. Review home, each setup and active exercise state, the daily sheet, passport, badges, rewards, shop, collection, season route, league shields, dialogs, calm mode, and reduced motion; functional and accessibility assertions remain the acceptance gate rather than screenshots alone.

### Flashcard session persistence

The card-count selector remembers the last chosen 10, 25, 50, or all cards in browser UI preferences. General and exam flashcards share this preference, which is restored on return visits and reload before their start links are updated. The initial default is 25 only when no valid previous selection is saved.

Each compact deck row is one complete link, so its name, card count, empty space, and `Aloita` affordance all start the configured exercise. Starting an exercise creates a unique session URL and stores one versioned active session in `localStorage`. The stored state includes the originally selected card IDs, queues, mastery and attempt state, the session start time, and absolute retry timestamps. Reloading or backgrounding therefore does not resample cards, reset elapsed time, or reset the two-minute retry countdown. Durations use `MM:SS` below one hour and `H:MM:SS` thereafter.

General and exam flashcard practice repeat the oldest pending card at the next card transition when its two-minute timer expires, five cards are awaiting retry, or the unseen queue is exhausted, whichever happens first. A failed retry returns to the back of the queue; while five missed cards remain unmastered, retries take priority over new cards. The limits live in `RETRY_DELAY_MS` and `MAX_PENDING_RETRIES` in `src/lib/session.ts`.

Stored state is accepted only when its schema version, URL configuration, deck ownership, card references, typed values, counters, timestamps, and mutually exclusive card states are valid against the current static content. Missing stored state is recreated from a valid URL; malformed or incompatible URLs fail closed. This persistence is intentionally limited to the active flashcard exercise; it is not spaced-repetition history.

Completion shows first-attempt successes, every `En osannut` action, and elapsed time. `Uusi kierros` retains mode, deck, direction, and requested amount while creating a new identifier, start time, sample, order, and empty progress state.

### Description exercise sessions

The description setup offers seven anatomical and physiological categories plus `Kaikki aiheet`, with 10, 25, 50, or all unique exercises. Each complete category row is one keyboard-accessible link. A typed, versioned description session stores its selected shuffled IDs, current position, draft, resolved feedback, results, selection configuration, round, and absolute start time in the browser. Refreshing or backgrounding preserves the question and the `MM:SS` or `H:MM:SS` elapsed timer.

Answer matching is deterministic: it accepts the canonical Swedish answer, explicitly stored grammatical forms, and an optional correct indefinite article with the canonical lemma. It does not guess synonyms or approximate spellings. Completion reports correct answers, errors, and elapsed time. Missed and revealed items can start an immediate, separately persisted retry round; `Uusi kierros` instead resamples the retained category or all-topics configuration with a new identifier and timestamp.

Description URLs validate mode, category, amount, round, and session identifier against local state and current category membership. Invalid initial configurations and unrestorable retry links fail closed. Randomness and time are injectable or controllable in tests.

### Clinical phrase sessions

`Vastaanottofraasit` provides Taustatiedot, Oireet ja vointi, Hoito ja lääkitys, Anamneesi, Status, and Epikriisi categories plus all-phrase practice. Sessions select 10, 25, or all unique phrases. The Finnish cue is recalled actively in Swedish, revealed by tapping the complete card, and self-assessed with `En osannut` or `Osasin`; there is no automatic language scoring.

The typed phrase session persists its exact shuffled selection, current item, reveal and mastery state, attempts, absolute start time, and absolute five-minute retry times under its own browser-storage key. The waiting countdown resumes automatically when a missed phrase is due. A new round retains category and amount while creating a new identifier, timestamp, selection, and empty learning state. Phrase URLs and restored category membership are validated independently of flashcards and descriptions. The shared duration formatter, shuffle seam, controlled clocks, and single retry-delay constant keep timing deterministic in tests.

### Anamnesis sessions

`Kliiniset tilanteet` presents one complete, structured anamnesis at a time (V1 ships one case, Rintakipu — chest pain), organized into eight fixed sections (nykyinen vaiva, liitännäisoireet, aiemmat sairaudet ja toimenpiteet, lääkitys ja allergiat, sukuanamneesi, tupakka/alkoholi/päihteet, sosiaalinen anamneesi ja elintavat, perustiedot) covering 39 questions in total. The section sequence is fixed and always shown, never shuffled: the ordering is itself part of what the learner is meant to internalize.

For each item the learner reads one Swedish patient line, types their own Swedish question for `Mitä kysyt potilaalta?`, and reveals one or more Swedish model questions to compare against. The typed answer is never automatically graded — several phrasings can be equally correct — so the learner self-assesses with `Osasin` or `En osannut` before continuing. A section boundary crossing moves focus to the section indicator so screen reader users notice the structural change, not just the next question.

The typed session persists its case, current item position, in-progress draft answer, reveal/self-assessment state for the current item, and every finished item's self-assessment under its own browser-storage key. A stored session that fails validation (unknown case, tampered shape, or a leftover session from the retired multiple-choice experience) is treated as recoverable, not fatal: it is discarded and a fresh session starts automatically rather than dead-ending the learner. Each finished item counts as one unique item toward XP, the daily goal, and quest variety through the same `session-started` / `item-completed` / `session-completed` / `active-study` events as the other exercises, using the `clinical` exercise mode — it does not use, and is not used by, the flashcard retry/mastery or Smart Review word-stats engine. Completion reports how many items were known versus not and elapsed time; `Uusi kierros` restarts the same case with a new identifier and empty progress state.

The content model (`AnamnesisCase` → `AnamnesisSection` → `AnamnesisItem`) is deliberately generic so additional cases (for example vatsakipu, hengenahdistus, kuume, päänsärky) can reuse the same engine; only Rintakipu ships in V1.

## Content workflow

### Exam vocabulary

`/tentti` groups the six supplied exam lists into one 518-card collection: Anatomia (136), Sairaudet ja vaivat (138), Sydänsairaudet (47), Anamneesi (70), Tutkiminen (49), and Epikriisi (78). Links on the home and flashcard pages open the collection. Learners can shuffle all topics or one topic, choose either language direction, and select 10, 25, 50, or all cards.

After completing a normal exam practice round, **Uusi kierros** samples about 75% cards absent from the immediately preceding round and 25% from that round, within the same topic or all-topics pool. The new-card count rounds to the nearest whole card (10 cards: 8 new + 2 repeated; 25: 19 + 6; 50: 38 + 12), and the combined selection is shuffled. If either group is too small, the other fills the requested count without duplicates. **Kaikki** still includes the entire pool. Reloading preserves the selected round; starting again from setup uses the usual random selection. General flashcards and the separate review modes retain their existing selection rules.

The **En osannut** entry revisits missed exam cards using saved word statistics, respecting the selected language direction and card count. Each new round randomly samples the requested number from the entire eligible review pool; reloading retains the current selection. Only current exam cards are included; removed cards and unrelated general vocabulary are excluded. A correct first attempt in a practice round immediately removes a card from review; a correct retry after a miss keeps it for the next round. Attempt and error history remain intact, and a later miss adds the card back. This also applies to general vocabulary review. Existing records retain their previous five-correct-answer cutoff until first-attempt outcomes are recorded. A cleared review shows an empty-list message instead of restarting mastered cards, and its completed summary survives reload.

The separate **Vaikeimmat sanat** exam deck includes cards with at least three recorded misses. A card remains until three consecutive practice rounds are correct on their first attempt, including successes in other flashcard modes. A miss resets this streak and returns a previously cleared card to the deck; successful retries do not advance it. The persistent `firstAttemptCorrectStreak` counter is independent of the single-success **En osannut** rule. Existing miss counts are reused, while old records start with zero verified first-attempt successes. Each round samples the selected amount randomly from eligible current exam cards, and the exercise shows each card's progress toward three successes. The thresholds live in `src/lib/vocabulary-stats.ts`.

Each exam review deck has its own **Tyhjennä pakka** button with confirmation, disabled when the deck is empty. Clearing **En osannut** sets `reviewClearedAt`; a later miss returns the card. Clearing **Vaikeimmat sanat** records each current exam card's miss count in `difficultResetIncorrect`, so entry requires three new misses after that reset. The two resets leave the other review pool and recorded attempts, errors, mastery streaks, and progress intact. A reset also discards a saved exam round in that same review mode, including an open copy in another tab. Other saved practice modes are retained. Counts update immediately and after reload; a failed save reports an error rather than claiming the deck was cleared.

`content/exam-vocabulary.json` contains the curated entries and original source filenames. Anatomy has Swedish in `term`; the other sources have Swedish in `definition`. Phrases and repetitions across topics are retained, with selected synonym cards removed. Missing noun classes (1–5) and verb classes (I–IV) are completed where supported by the other lists or checked inflections; matching single-word terms use consistent classes across topics. Preserve the original inflection information and class markers, including existing phrase classes. Add new class markers only to individual words (ignoring the noun article), not to multiword answers. Treat synonyms separately. Do not add class markers to entries presented only in the plural; preserve their original plural forms and endings. Do not add a redundant class to a word whose full inflection is already supplied, or invent a new plural paradigm to replace a class marker. These cards use self-assessment. The general Anatomia deck uses the same 136 cards, including the grammar corrections, and always starts card practice; other general decks retain their current content. Removed source positions remain reserved in `src/lib/exam-content.ts`, keeping saved progress attached to the same words.

Grammar curation follows the five-class scheme in [HAMK's Swedish noun guide](https://www3.hamk.fi/bud/kielioppi/substantiivit/0-substantiivit.htm), with dictionary inflections checked for exceptions, for example [finger](https://frageladan.isof.se/faqs/31329), [ovarium](https://www.synonymer.se/sv-syn/ovarium), [cancer](https://www.synonymer.se/sv-syn/cancer), and [andnöd](https://www.synonymer.se/sv-syn/andn%C3%B6d). Do not infer a class solely from gender or the last letters: words without an ordinary plural, such as `andnöd`, `hosta` and `vila`, retain their singular notation; adjectives and fixed expressions do not receive noun classes. Latin plurals and ambiguous mixed paradigms retain explicit inflections when one class would be misleading. Update the curated-entry digests and check answer-key parsing when changing synonym notation.

The shared flashcard engine handles reveal, retries, summaries, and reload persistence. Exam sessions use their own browser key, `medicinsk-svenska.exam-session.v1`, so exam and general sessions do not overwrite each other. Source validation checks the six lists, language orientation, counts, and entry structure; import integrity tests compare each curated list against its reviewed digest and check class consistency across topics.

`Tee tentti` opens a separate written exam at `/tentti/koe/harjoitus/`: 25 Finnish-to-Swedish questions followed by 25 Swedish-to-Finnish questions. Both sections include all six source lists. Overlapping source meanings are grouped before sampling, so no term repeats across the 50 questions. Answers, the exact selection, position, start time, and submission time persist under `medicinsk-svenska.exam-test.v1`; a refresh resumes the same exam without replacing either practice session.

Swedish answers require the article and noun or verb class whenever provided by the curated lists, including reviewed additions (for example `ett huvud 5` or `lindra I`). Missing classes are not invented at runtime. Answer keys convert source suffix notation to the same article-first format and accept explicitly listed synonyms and optional stem letters. Matching ignores case, whitespace and final sentence punctuation, while retaining spelling, accents, articles and class requirements. Finnish synonyms are accepted individually. Shared-word alternatives have explicit expansions. Each question is worth two points: Swedish terms with a listed class earn one point for the term including its article and one independent point for the class; Finnish translations and Swedish terms without a listed class earn two points for the term. Classes from different synonyms cannot be combined into a fully correct answer. The learner can edit earlier answers before submitting; grading happens only on submission, with separate /50 scores and a /100 total, accepted answers, component points, and an errors-only review that includes partial answers. Blank answers score zero. Submitted exams remain read-only and a new exam creates a fresh selection and identifier.

### Add a deck

1. Add its typed metadata to `content/decks.json` with a unique lowercase ID and `published` status.
2. Add cards that use that exact `deckId`.
3. Run `npm run validate:content` and all tests.

### Add a flashcard

Add an object to `content/flashcards.json` with a unique ID, one Finnish lexical item, one canonical Swedish lexical item, a publication status, and one of the closed `partOfSpeech` values. Store `en` or `ett` in `article`, never in `sv`. Optional grammar belongs in `inflection`, not in the term. The `laboratoriokokeet` deck may also contain concise lab-preparation phrases when they are canonical study expressions.

The canonical-term rule is strict: no slash-separated alternatives, synonym lists, multiple meanings, phrases, definitions, or examples. Hyphenated and closed compounds count as one lexical item. Omit an entry when its canonical mapping cannot be established confidently.

Flashcards are curated for physician-relevant study. Outside `laboratoriokokeet`, every curated Finnish and Swedish side must be one lexical item. Uniqueness is global and bidirectional within curated content: a normalized term maps to exactly one term in the other language. The imported exam anatomy list follows the source-preservation rules above.

### Add a description

Add a Swedish object to `content/descriptions.json` and assign exactly one published `categoryId` from `content/description-categories.json`. The prompt and canonical answer must be Swedish. `acceptedInflections` may contain only grammatical forms of that same answer, never synonyms. Keep descriptions concise, natural, medically correct, and unambiguous. Category records contain only a stable ID, Finnish name, and publication status; keep every published category non-empty.

### Add a clinical phrase

Add one complete natural Finnish cue and one canonical Swedish phrase to `content/phrases.json`, assigned to a published category from `content/phrase-categories.json`. Full phrases are maintained separately from one-word flashcards. Do not add alternatives, placeholders, incomplete fragments, explanations, or duplicate normalized cues. Keep every phrase category non-empty and run content validation before committing.

### Add an anamnesis case

Add an object to `content/anamnesis-cases.json` with a unique lowercase ID, a Finnish name, and exactly eight sections in the fixed required order (see `requiredAnamnesisSections` in `scripts/validate-content.ts`), each with its own required item count. Every item needs a sequential `<caseId>-NN` ID, one natural Swedish patient line, and one to three Swedish model questions (either alternative phrasings of the same question, or — as with the closing `perustiedot` item — a few closely related questions bundled under one patient answer).

Keep dialogue natural Finland-Swedish clinical register (`ni`, not `du`); slash-separated alternatives, semicolons, placeholder text, and duplicate model questions within an item are rejected. This content is intentionally exact and reviewed as a unit, not grown incrementally — `tests/unit/anamnesis-content.test.ts` locks the full required text for the shipped case. Run content validation and all tests before committing.

## Tests and accessibility

Vitest covers directions, duration formatting, deterministic unique session and new-round selection, delayed phrase recall, summary statistics, typed transitions, URL matching, strict deck- and category-aware stored-session validation, answer normalisation, articles and inflections, malformed content, and — for the anamnesis case specifically — exact section/item ordering and required content, free-text draft persistence, reveal and self-assessment transitions, and stored-session validation including tampered/unknown-case rejection. Playwright uses controlled clocks and randomness for elapsed timing and stable selections, and covers full-row activation, focus transitions, refresh-stable sessions and drafts, retries, new rounds, invalid URLs, all session sizes, mobile control sizing, responsive overflow, visual QA, and serious/critical axe violations, including a full 39-item anamnesis walkthrough across all eight sections, its reveal/self-assessment states, section-change focus, and shared progress/motion/sound event integration.

## Local progress model

Progress uses the versioned browser key `medicinsk-svenska.progress.v1`; active exercise sessions remain in their original separate keys. There is no account, backend, telemetry, payment, advertising, or real-money currency.

Learning setup, answers, and exercise controls remain Finnish. The metagame is Swedish-first: the global HUD, progress, rewards, season, league, achievements, cosmetics, shop, notifications, and completion rewards use Swedish. Daily and weekly quests use Swedish primary text with a separately marked Finnish helper. The document language remains Finnish, while Swedish metagame nodes use `lang="sv"` and Finnish helpers use `lang="fi"`.

The mobile homepage is a compact launcher rather than a dashboard. After the global header and four-item HUD it contains one full-width daily launcher followed immediately by the four Finnish practice actions. The persistent HUD shows level with XP, streak, credits, and unopened rewards on non-active routes; rewards link directly to opening and receive restrained emphasis when available. Season and league detail stay on their existing pages.

Daily detail appears once in an accessible modal bottom sheet on phones and a centred dialog on larger screens. It contains the compact daily goal, three bilingual quest rows with progress and rewards, rerolls, and the all-three bonus. An eligible incomplete day opens automatically only on `/`, at most once after dismissal per local date, and never in calm mode or over another modal. The launcher always reopens it manually. Dismissal is stored separately from the economy in `medicinsk-svenska.ui.v1`, fails safely when corrupt, and becomes eligible again on the next local date.

Incomplete quest rows start study directly. Stored sessions are validated against current static content before flashcards, phrases, or descriptions are resumed; otherwise the resolver creates the smallest valid session required by that quest. Generic, active-time, variety, retry, and session-completion quests select an appropriate last-used or unused mode without changing quest, retry, reward, or session-size semantics. Calm mode suppresses automatic opening and HUD pulse while leaving the launcher, progress, credits, boxes, and manual dialog fully available.

Visible progress copy is derived in `src/lib/progress/copy.ts` from stable quest semantics, achievement IDs, cosmetic IDs, reward structures, notification kinds, and stored internal league values. Economy functions return semantic values instead of display sentences. Loading existing V1 progress normalizes legacy notification and session-summary strings without resetting the storage key or changing XP, credits, boxes, pity, inventory, claimed quests, streaks, seasons, leagues, event IDs, or active exercise storage. This is a copy migration only; economy rules and probabilities are unchanged.

All exercise modes emit semantic `session-started`, `item-completed`, `session-completed`, and `active-study` events into one reducer. Session/item event IDs prevent replay after reload, duplicate input, or cross-tab reconciliation. Storage retains at most 10,000 recent event IDs, about 400 daily summaries, 100 openings, 12 seasons, and 104 settled weeks while lifetime totals remain intact.

The first completion of each unique item per local day gives 2 XP regardless of correctness. The cumulative level threshold is `25 × (level − 1) × (level + 2)`: levels 2–6 require 100, 250, 450, 700, and 1,000 total XP. The first level-up costs 100 XP and each later step costs 50 XP more, slowing early progression. A level describes practice volume, not proficiency. Every new level gives 10 credits, every fifth gives a capsule, and every tenth substitutes a golden capsule. Existing XP and earned rewards are preserved; displayed levels are recalculated using the new thresholds, and previously rewarded levels are not rewarded again.

The daily goal is 5, 10, 20, or 30 unique items (default 10). Its first completion gives a standard capsule, 10 credits, and 20 season points. Streaks use goal-qualified local days. Up to two streak freezes are consumed automatically; one unprotected missed day can be rescued immediately the next day with 20 unique items, at most once per 30 days.

The deterministic daily quests are: 10 unique items; either 10 flashcards, 5 phrases, or 5 descriptions; and either 5 active minutes, two modes, three mastered retries, or two sessions. Weekly quests are five study days, 100 unique items, and all three modes. One free daily reroll is followed by token rerolls. Persisted labels are ignored when rendering.

Active study time is separate from session wall time. It requires a visible unresolved exercise, interaction within 90 seconds, and ownership of a renewable local tab lease. Absolute timestamps are flushed in bounded intervals and on visibility/page exit.

Credits can only be earned locally and used in the deterministic four-offer daily shop. The cosmetic catalog has four defaults and 36 earnable items: 16 common, 10 rare, 7 epic, and 3 legendary, across themes, card styles, progress frames, and titles. Cosmetics have no learning advantage.

Published standard-capsule probabilities are Common 65%, Rare 25%, Epic 8%, and Legendary 2%. Golden guarantees at least Rare; Legendary guarantees Legendary. Pity guarantees Rare by opening 4, Epic by 12, and Legendary by 40. An unowned cosmetic of the rolled rarity or higher is selected before credit conversion. Capsule outcome and pity are persisted before reveal.

The free season is a 28-day, 30-step track using epoch 2026-08-17. The first 25 unique items per day, goals, and quests grant points. Stored internal league tiers retain their V1 values for compatibility and are displayed as Brons, Silver, Guld, Platina, Diamant, and Mästare. The personal weekly league has no opponents and moves at most one tier per settlement. Comeback rules grant a 10-item 1.5× boost after 2–6 days, a golden box plus 20-item 2× boost after 7–29 days, or a persistent three-stage legendary-box chain after 30 days.

Calm mode removes anticipation and urgency without changing rules. Export creates a versioned JSON envelope. Import validates schema, dates, inventory, capsules, pity, seasons, and cosmetic IDs before confirmed replacement. Reset restores progress defaults without deleting active exercise sessions. Time and random selection are isolated behind deterministic test seams.

## Deployment

The existing Cloudflare Workers Static Assets integration deploys repository changes from GitHub. `wrangler.jsonc` retains the application name `medicinsk-svenska` and serves `./dist`; there is deliberately no Worker `main` entry point and no GitHub deployment workflow.

Content changes follow the same route as code: commit to GitHub, verify in CI, and let the existing Cloudflare integration deploy the generated static assets.
