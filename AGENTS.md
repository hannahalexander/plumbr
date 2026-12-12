# AGENTS.md: plumbr

Agent rules for this repo. These project rules sit alongside Hannah's global rules, which still apply.

## 1. Project context
- What it is: Plumbr is Hannah's Onsemble senior SWE take-home. It turns a contractor's phone call into a draft quote: the call is transcribed and matched against products.csv, and the supply-house counter person fixes the quote and approves it in one click. Uncertain items become conversational Ask-now prompts resolved live on the call, and a confirmation text goes to the contractor. The UX concept is called "Call to Cart".
- Pitch: like other live-voice order tools, it turns a phone call into structured line items in real time. The difference is what that frees up. Instead of typing and checking inventory, the counter person can troubleshoot the problem with the contractor and become more of a collaborator and less of a salesperson.
- Owner: Hannah Alexander, personal project (GitHub hannahalexander/plumbr). Tangmo is the bot that helps with it.
- Status: a bare Vite, React, and TypeScript scaffold with one Playwright smoke test; no features yet. Current focus: the timed 2-hour MVP build.
- Hannah drafts the design doc by hand first. Agents may critique the plan and design doc but must not write or rewrite them.

### Take-home rules
- Timebox the build to about 2 hours, as a limit on scope: cut features, not correctness. A rough version that works end to end beats a polished partial. When something runs long, cut scope and log what was left out in the README's "What's rough or unfinished" section. Don't gold-plate.
- Never silently resolve ambiguity. When a product match, quantity, or size is uncertain, flag it for the counter person instead of guessing. Apply this to matching code and to generated mock transcripts.
- Treat source data as read-only. Never edit products.csv or the original sample messy-list files. Derived files (for example, mock call transcripts) live next to the originals and must keep every item and every ambiguity from their source.

### 2-hour build scope vs vision
- In scope for the 2-hour build: a replayed transcript that builds the quote, one or two Ask-now prompts resolved, one-click approve, and the confirmation text.
- Out of scope, README vision only: troubleshooting help, learning from corrections, ERP integration, outcome claims.

### Product design principles (Call to Cart)
- Guiding question for every UI or feature decision: "Does this free up the counter person's attention or take it?" If it takes attention, cut it or shrink it. Attention is the main design goal.
- Prioritize in this order: (1) only surface insights that help the counter person and the contractor, never distract; (2) selling and cross-selling are secondary; (3) speed is last.
- Show the customer's words next to the output, and link every quote line to the transcript phrase it came from.
- Give a plain reason quoting the customer, never a confidence score or percentage.
- Use one-tap fixes and a single approve button.
- Keep live help glanceable. Each flag appears once, as its Ask-now card. Keep prompts conversational, like a colleague asking, not a checklist.
- Ask open questions live on the call. A flag still open at hang-up becomes a follow-up question in the confirmation text, and the total excludes that item.
- Make the confirmation text double as a read-back, so a missing line gets caught.
- Capture decisions that are never said out loud ("same as last time"): flag and ask, never guess.
- Keep inventory in the background. Show stock only when an item is short.
- Keep the transcript as a minimized strip, always visible, there if needed.

### Coding rules
- No em dashes or en dashes anywhere.
- Never trade correctness for dev time: pick the most correct, maintainable approach.
- Conventional Commits for every message.
- No new dependency without a one-line justification in the PR description.
- Fail loud. No swallowed exceptions.
- New code: strict typing for the language in use (TypeScript strict, no any; Python type hints on public APIs). `npm run build` type-checks with tsc.

## 2. How the repo is laid out
- The app is at the repository root: index.html, src/ (React and TypeScript), vite.config.ts, and the tsconfig files.
- e2e/: Playwright tests, configured by playwright.config.ts.
- docs/: the design doc and mock-up. data/: source data.

## 3. Terminology
| Term | Meaning |
| ---- | ------- |
| Plumbr | The product name, and the repo name (hannahalexander/plumbr). |
| Call to Cart | The name of the UX concept behind Plumbr. |
| Contractor | The customer who phones the supply house and places the order. |
| Counter person | The supply-house staff member who takes the call, fixes the draft quote, and approves it. |
| Draft quote | The quote Plumbr builds from the call, which the counter person fixes and approves. |
| Quote line | One line item on the draft quote, linked to the transcript phrase it came from. A flagged line carries only a ⚑ marker. |
| products.csv | The product catalog that call items are matched against. Read-only source data. |
| SKU | A product entry in products.csv. Every item on the quote, including any swapped item, must exist in products.csv. |
| Ask now / Ask-now card | A conversational prompt for an uncertain item, resolved live on the call. Each flag appears once, as its Ask-now card. |
| Flag (⚑) | An item Plumbr is uncertain about (product match, quantity, size, or an unspoken decision) and raises for the counter person instead of guessing. |
| Confirmation text | The text sent to the contractor after approval. It doubles as a read-back, and a flag still open at hang-up becomes a follow-up question in it. |
| Transcript strip | The minimized, always-visible view of the call transcript. |
| Messy list | A sample input list from the assignment. The originals are read-only source data. |
| Mock call transcript | A phone-call transcript derived from a sample messy list, kept next to its original. |
| Canals | A comparable live-voice order tool, referenced in the pitch as leading with time saved. |

## 4. How important components work
- TODO: describe the 3 to 5 components an agent most often touches, how data flows between them, and any invariants that must not break, once the app exists.
- Invariants from the design principles that any implementation must keep:
  - Never guess an uncertain match, quantity, or size. Flag it for the counter person.
  - An item left open at hang-up is excluded from the total and becomes a follow-up question in the confirmation text.
  - Never modify products.csv or the original sample messy-list files.

## 5. How to do end-to-end testing
- E2E tests come first; unit tests only where e2e cannot reach.
- Install: `npm install`, then `npx playwright install chromium` once.
- Run like a user: `npm run dev`.
- E2E tests: `npm run test:e2e` (starts its own dev server on port 5180).
- Type-check and build: `npm run build`. No lint command is configured.
- Until the MVP's e2e tests cover it, the end-to-end check for the MVP is the demo flow: replay a transcript and watch it build the quote, resolve one or two Ask-now prompts, approve in one click, and see the confirmation text.
- To reproduce a bug, reproduce it end to end, the way a user would hit it. Hannah's local e2e-bug-repro skill describes her workflow for this.

## PRs and pushing
- Every PR description starts with Risk: N/5 and short reasons. No Co-Authored-By trailers or "Generated with" lines, and commits are authored by Hannah. The no-mistakes attestation note on PRs is fine in this repo.
- Push with `git push no-mistakes <branch>`: the gate runs Codex review, tests, and lint, then opens the PR. If the PR body lacks the Risk line, add it from pr-risk.
- Hannah's local setup (reviewers cloning the repo don't need any of it): the no-mistakes gate (Codex review, tests, lint, then the PR), and the pr-risk-score skill, which runs ~/bin/pr-risk.

### Review
- Never merge unreviewed.
- Reviews run locally before the branch is pushed. In Hannah's local setup, codex-review reviews the branch against its base, and gh pr create runs it automatically and asks before pushing; nothing is posted to GitHub unless codex-review --post is used. UI changes get a separate review by a different model through her local ux-review.
- The model that wrote the code never reviews it.
- One unit of work per session/<name> branch.
- Before merging, check the visual diff and run tests locally or in CI.
- For high-stakes changes, the other agent audits: Codex authored, Claude audits, and the reverse.

## Parallel sessions
- Every session that may run alongside another (for example, agents running in parallel with herdr) works in its own git worktree under .worktrees/<name> on branch session/<name>.
- Never stage, commit, or switch branches from the shared repo root while another session is active.
- Never commit .worktrees/.
