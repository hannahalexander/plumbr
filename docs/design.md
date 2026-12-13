# Plumbr: Call to Cart design doc

**Guiding question:** Does this free up the counter person's attention or take it?

## 1. The demo moment

- **The call:** Messy list 05, spoken as a phone call. It has two real catches, both grounded in `products.csv`, shown material first.
- **Catch 1, the material:** He asks for "2-inch drain stuff" and "glue for abs." The catalog's only 2" drain fittings are PVC (`PVC-ST-200`, `PVC-QB-200`), and it carries no ABS pipe or fittings. A plain matcher would match the PVC fittings plus the all-purpose ABS/PVC/CPVC cement (`OAT-30246`) and call the order done. The glue would bond either way, so the glue isn't the risk. The risk is that if his drain really is ABS, he leaves with fittings in the wrong material for his job, and ABS and PVC can't be joined with regular cement.
- **The line:** "That drain white or black?" "White." "Then the PVC fittings are right. Let's get you PVC cement and purple primer." (`OAT-30882`, `OAT-30755`) If he says black: "We don't carry ABS fittings, so let's not send you home with PVC ones."
- **Catch 2, the PEX:** "3/4 pex 50 ft" only comes as a 100 ft coil (`PEXA-075-W100`), and the only expansion rings are 1/2" (`PEXA-RING-050`). He'd leave with 3/4" PEX-A and nothing to connect it with.
- **The line:** "That PEX only comes in a 100-foot coil, and our rings are half-inch only. How are you connecting the 3/4?"
- **Also on screen:** a third card asks about the "half dozen 1/2 90s," which match both copper (`CU-90-050`) and SharkBite (`SB-U248LF`): "Those half-inch 90s, copper sweat or SharkBite?"
- **Why this moment:** Both catches save him a second trip. Catching mistakes builds trust and rapport, which leads to deeper troubleshooting calls later. The goal is the right materials for the job, not speed or cost savings.

## 2. Data flow

1. **Transcript turn.** In the demo, a scripted mock transcript replays as if it were a live call: each turn streams in word by word like live captions, with natural pauses between speakers.
2. **Extraction (LLM, Gemini Flash).** At the end of each contractor turn, the LLM turns the words into a structured item list: item, size, material, and quantity (or "unclear"). It also sees the current list, so corrections like "actually make it four" update an item instead of adding a new one. The LLM never picks products or prices and never decides what's wrong. Each turn's output is saved as a fixture (see Stack), and in replay the fixture lands after a short, realistic delay so flags appear mid-call just as they would live.
3. **Catalog match (plain code).** Each item is looked up in `products.csv` by category, size, and material. Every match carries a plain-language reason. No match means a flag, never a guess.
4. **Compatibility rules (plain code).** After each turn, the whole quote is re-checked against rules I write. The demo ships with two rules: (1) the customer named a material that none of the matched parts are made of, and (2) the order has PEX tubing with no rings or push fittings in the same size.
5. **Quote line.** Each line shows the customer's words, the matched product, and a reason or a flag.

**Principle:** Use an LLM only where it's necessary and a big value add. Here that's turning open-ended speech into a list. Everything else is deterministic and explainable.

## 3. Ask-now prompts

- An ask-now card appears when a rule fires or an item can't be matched with confidence.
- The card shows the customer's words, a one-line reason, and the question to ask. The counter person resolves it with one tap.
- Flags still open at hang-up go into the confirmation text as follow-up questions and stay out of the total.
- Unclear quantities ("a couple tees," "some 90s") get their own `qty?` tag, separate from any card the line waits on, and go into the confirmation text if still open.
- All ask-now cards have equal visual weight. None is ranked above another.
- One approve button sends the quote. While anything is unresolved it looks soft-disabled and shows the count of every unresolved item (ask-now cards, unclear quantities, and items not stocked), for example "Approve + send (6 open)."
- Unresolvable references such as "same as last time for the Henderson job" get a quiet line in the quote area: *Henderson's last order: needs order history (not in this demo).*

## 4. Counter screen layout (option B)

![Option B counter screen mock-up](option-b.png)

I chose option B from three low-fi mock-ups (AI sketched the options; I made the call). It puts the quote first with flags pinned at the top, keeps a slim transcript on screen, and shows a preview of the follow-up text. B lets the counter person focus on the customer: their job is to listen and build rapport, not to build the order. They only glance at the screen when a flag needs them.

## 5. Stack

- Vite, React, and TypeScript.
- LLM: Gemini Flash on the Gemini API free tier, with a key from Google AI Studio. Free-tier prompts may be used for training, which is fine because the orders are mock data.
- No backend. The catalog loads from the CSV, and a Vite dev-server proxy reads `GEMINI_API_KEY` from `.env`, so the key never reaches the browser.
- Fixtures: each turn's extraction output is saved as JSON. Replay uses the fixtures by default, so a reviewer can run the demo with no key and the e2e test is deterministic. Live mode calls Gemini and can re-record the fixtures.
- Nothing is deployed.

## 6. End-to-end test

Replay call 05 in the browser from its fixtures and check that:

- the material flag appears with the customer's words and a reason,
- tapping "white" keeps the PVC fittings and swaps the all-purpose cement for PVC cement and primer,
- the PEX flag appears for 3/4" PEX with no 3/4" rings or push fittings,
- the elbows card offers copper (`CU-90-050`) and SharkBite (`SB-U248LF`),
- the Henderson line shows in the quote area, and
- the total excludes open items.

## 7. Build order

1. Live-feeling transcript replay and LLM extraction: Gemini key, dev-server proxy, and recorded fixtures for call 05.
2. Catalog matching with reasons.
3. The two compatibility rules and the ask-now cards.
4. Quote, approve, and the confirmation text preview.
5. UI polish, only if time is left.

**Stretch goal: recorded audio.** Record call 05 as one audio clip per turn (real voices reading the script) and play each clip while its captions stream in sync, so the replay sounds like a real call. The core demo works without it.

Each step ends with a working demo.

## 8. Cut list

- Live mic input and live transcription (the demo replays a scripted call; recorded clips are a stretch goal).
- Actually sending SMS (the app shows a preview of the confirmation text).
- Persistence and accounts.
- Order history lookup (for example, "same as last time").
- More than two compatibility rules.

## 9. Assumptions (and what changes if they're wrong)

- **Contractors want a better job, not just a fast order.** They care about doing a better, more optimized job and want time on the call to troubleshoot and learn ways to do the work differently, more effectively, or more cheaply.
  - *If wrong:* TODO
- **Order history exists in production.** A real system has order history by contractor and job, so references like "same as last time" resolve automatically.
  - *If wrong:* it becomes an ask-now prompt.

## 10. Deliverables

- README
- A screen recording of 3 minutes or less (optional bonus).
