# Plumbr

Plumbr turns a contractor's phone call into a draft quote that the supply-house counter person fixes and approves in one click. That frees them to troubleshoot the job with the contractor instead of typing the order.

## Demo

<!-- Screen recording, up to 3 minutes -->

_TODO: link to a screen recording (3 min max)_

## What I built and why I picked it

My own take combining two of the suggested ideas, *Messy list to cart* (messy input becomes matched products the counter person can confirm and fix) and *Text to quote* (a draft quote approved in one click, with uncertain items flagged and a reply drafted back), using a phone call as the input, since that's how contractors already order. The pitch: instead of typing and checking inventory, the counter person can really troubleshoot the problem with the contractor and get the job done quickly and efficiently. They become more of a collaborator and less of a salesperson. That makes attention the main design goal: tools like Canals lead with time saved, while I judge every screen by how little of the counter person's attention it takes, asking of each decision, does this free up their attention or take it?

Designing against prompt fatigue: live-call assist tools get tuned out when they show too many prompts, so Call to Cart only asks about what it can't resolve, shows each flag once as a short question the counter person can say out loud, gives a plain reason in the customer's own words instead of a confidence score, resolves it in one tap, and turns anything still open at hang-up into a follow-up question in the confirmation text instead of holding up the quote.

## How to run it

You need Node.js 20.19 or later (or 22.12 or later) and npm.

```sh
npm install
npm run dev
```

Then open the URL that Vite prints (by default http://localhost:5173). For now the app is a bare scaffold that shows the Plumbr heading.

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

<!-- What I assumed about the user, the data, and what 'done' means, and every call I made where the brief was silent. For each one, say what would change if I turned out to be wrong. -->

| Assumption | Why | What changes if I'm wrong |
| --- | --- | --- |
| _TODO_ | _TODO_ | _TODO_ |

## Questions I would have asked

<!-- Questions I would have asked, if I'd had the chance. -->

_TODO_

## What's rough or unfinished

<!-- What's rough or unfinished. -->

_TODO_

## What I'd do next

<!-- What I'd do next. -->

_TODO_

## How I built this

- I drafted the design and the design principles myself, and used AI as a coach and a builder rather than letting it set the direction. The repo-level rules my agents follow are in [AGENTS.md](AGENTS.md).
- Claude Code writes most of the code.
- Codex reviews that code locally before every push, through my local pre-push review gate, which also runs the tests and lint. That way the model that wrote the code never reviews it.
- UI changes get a separate review by a different model.
- End-to-end tests come first, and I add unit tests only where end-to-end tests can't reach. I reproduce bugs end to end, the way a user would hit them.
- Every PR opens with a risk score from 1 to 5 and the reasons behind it.

## Where AI helped, and where I didn't trust it

<!-- Where AI helped, and where I didn't trust it. -->

### Where AI helped

_TODO_

### Where I didn't trust it

- _TODO: **Mock call transcripts.** Plan: use AI to turn the sample messy lists into mock phone-call transcripts, then check each one against its source file so every item and ambiguity survives and it stays messy. Keep the originals next to the transcripts for comparison._

_TODO_
