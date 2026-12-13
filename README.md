# Plumbr

Plumbr turns a contractor's phone call into a draft quote that the supply-house counter person fixes and approves in one click. That frees them to troubleshoot the job with the contractor instead of typing the order.

## What I built and why I picked it

My own take combining two of the suggested ideas, *Messy list to cart* (messy input becomes matched products the counter person can confirm and fix) and *Text to quote* (a draft quote approved in one click, with uncertain items flagged and a reply drafted back), using a phone call as the input, since that's how contractors already order. The pitch: instead of typing and checking inventory, the counter person can really troubleshoot the problem with the contractor and get the job done quickly and efficiently. They become more of a collaborator and less of a salesperson. That makes attention the main design goal: tools like Canals lead with time saved, while I judge every screen by how little of the counter person's attention it takes, asking of each decision, does this free up their attention or take it?

Designing against prompt fatigue: live-call assist tools get tuned out when they show too many prompts, so Call to Cart only asks about what it can't resolve, shows each flag once as a short question the counter person can say out loud, gives a plain reason in the customer's own words instead of a confidence score, resolves it in one tap, and turns anything still open at hang-up into a follow-up question in the confirmation text instead of holding up the quote.

## Decisions that needed a human

### The item contract between extraction and matching
Extraction and matching were built in parallel by two agents, so the shape of an extracted item had to be fixed before either started. I worked through the contract in collaboration with an AI coaching assistant: I framed the questions, we compared options against real extraction output from call 05, and I chose these answers.

- Corrections mid-call: update the same item by a stable id, because each card stands for one thing the customer wants, and a new item per correction would mean duplicate cards and double-ordering.
- Who owns ambiguity: both. Extraction flags what the customer left unclear, and matching flags catalog ties, because only matching knows that two products fit "1/2 inch 90" (CU-90-050 and SB-U248LF).
- Uncertainty: per field, because each Ask-now card asks about one thing, and matching can still use the known size while the material is open.
- Normalization: the customer's raw words plus a value normalized by plain code, null when unclear, because the model normalized inconsistently ("2-inch" and "1/2" in the same output), and "couple" should become a question, not a guess.
- Provenance: turn number plus the customer's exact words, because cards can quote the customer, and code can reject any value that isn't in the quote.
- Left out on purpose: SKUs, match results, prices, model confidence scores, and customer details, because they belong to later steps or, for confidence, aren't calibrated.
- Heard vs confirmed: what the customer says pre-fills a card, but only the counter person's tap resolves it, because the counter person stays in control and a mishearing costs a wrong part.
- "Same as last time": a note on the call shown as a "check by hand" card, not an item, because there's no order history in this MVP.

### Model choice
gemini-3.8-flash with thinking off: median 25.8 s for a two-turn request over 3 runs, and 2.7 to 24.3 s per turn when recording. gemini-3.5-flash-lite took 0.9 s but guessed a quantity in 1 of 3 runs, and I won't trade correctness for speed. The demo replays recorded fixtures, so latency only affects recording. Live use needs a faster model. Flash-Lite is the candidate, but it needs a stronger guard than the quote check, which works per turn and wouldn't catch a value borrowed from another item in the same sentence.

## How to run it

You need Node.js 20.19 or later (or 22.12 or later) and npm.

```sh
npm install
npm run dev
```

Then open the URL that Vite prints (by default http://localhost:5173). Click **Replay call** to replay call 05. The captions stream in and the extracted items appear after each contractor turn. Answer the Ask-now cards, approve the quote, and the confirmation text appears. Click **Replay call** again to start over.

Replay uses the recordings in `data/fixtures/`, so it needs no API key. To call Gemini instead, put `GEMINI_API_KEY=...` in `.env` and open the URL with `?live` added. To record the turns again (for example after a prompt change), delete the recordings, run `npm run record`, and check every turn with the review table before committing.

To type-check and build:

```sh
npm run build
```

To run the end-to-end test, install the Playwright browser once, then run the tests. They start their own dev server on port 5180.

```sh
npx playwright install chromium
npm run test:e2e
```

## Assumptions

| Assumption | Why | What changes if I'm wrong |
| --- | --- | --- |
Contractors order by calling the counter and want to troubleshoot the job with the counter person on the call |	It's how contractors already order, so Plumbr fits the habit instead of asking them to change it | If most orders come by text or email, the input becomes a message instead of a call. Extraction and matching stay the same, but the live Ask-now cards matter less and the confirmation text matters more.
| The counter person is the only user. The contractor never sees the app | The counter person is the one splitting attention during the call | If contractors used it too, I'd need a contractor-facing view and a different tone for the questions |
| Calls arrive as text transcripts. Speech-to-text is out of scope | It let me focus on extraction and matching | Real transcription adds mishearings, a new source of ambiguity the cards would have to handle |
| A wrong part costs more than a question, so anything unclear becomes a question, never a guess | A mis-ordered fitting means a second trip for the contractor | If speed mattered more than accuracy, matching could auto-pick the top match and only flag ties |
| products.csv is the full catalog. An unrecognized part gets its own card, and a known part we don't stock is marked "Not stocked" and listed in the confirmation text. Nothing is substituted | Substituting silently would hide a real decision from the counter person | If special orders are common, unstocked and unknown items need a special-order path, not just a note |
| "Done" means an approved quote plus a confirmation text, not a placed order | That's the part that takes the counter person's attention on the call | If done means a placed order, the next step is wiring approval into the ordering system |

## Questions I would have asked

- How does the counter person hear the call today: handset, headset, or speaker? That decides how Plumbr gets the audio.
- Is there an order history per contractor? It would turn "same as last time" from a check-by-hand card into a real lookup.
- Should the confirmation text go to the contractor automatically after approval, or does the counter person send it?

## What's rough or unfinished

- The UI is deliberately minimal, with layout only. I spent the time on extraction and matching being right, and the design mock-up is the target.
- A full live replay against Gemini hasn't run yet because the free-tier daily quota ran out. The demo replays recorded, hand-checked turns.

## What I'd do next

- Add order history so "same as last time" can resolve to a real past order, and flag compatibility problems like ABS cement on a PVC job.
- Move live calls to a faster model or a paid key, with a guard stronger than the per-turn quote check.

## How I built this

- I drafted the design and the design principles myself, and used AI as a coach and a builder rather than letting it set the direction. The repo-level rules my agents follow are in [AGENTS.md](AGENTS.md).
- Claude Code writes most of the code.
- Codex reviews that code locally before every push, through my local pre-push review gate, which also runs the tests and lint. That way the model that wrote the code never reviews it.
- End-to-end tests come first, and I add unit tests only where end-to-end tests can't reach. I reproduce bugs end to end, the way a user would hit them.
- Every PR opens with a risk score from 1 to 5 and the reasons behind it.
- Two agents built extraction and matching in parallel, each in its own git worktree, working to the item contract (see Decisions that needed a human).
- Every push goes through no-mistakes, a local gate where Codex reviews the code, runs the tests and lint, and opens the PR.
- A review table sets each recorded extraction value next to the customer's exact words, so the recordings can be checked before they're committed.
- I spent about 4 hours, more than the suggested two, mostly on the item contract and checking that extraction never guesses. I chose correctness over finishing inside the time box.

## Where AI helped, and where I didn't trust it

### Where AI helped

- Building extraction and matching in parallel, which saved time on the build.
- Measuring models side by side, which is how I caught Flash-Lite guessing a quantity.
- Coaching me through the item contract, where I made the final calls.

### Where I didn't trust it

- **Extracted values.** Every value must appear in the customer's own words for the turn it came from, or code rejects it. A review table sets each recorded value next to those words so it can be checked by hand.
- **Guessing.** When the customer was vague ("couple", "some"), the value stays empty and becomes a question for the counter person, never a model guess.
- **Self-review.** The model that wrote the code never reviews it.
