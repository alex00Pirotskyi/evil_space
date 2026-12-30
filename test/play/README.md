# Evil Space · Coworking Tycoon

The live room and original seven-day chapter run in a browser from `web/play/`. They need no game server, account, real booking, payment, cloud save or Flutter runtime. All coins, customers and visits are fictional. No deployment workflow or home page link is changed.

## Local preview

From the repository root on Node 24, run

```sh
node tool/tycoon.cjs
```

Open [the local game](http://127.0.0.1:8080/play/). Stop the server with Ctrl+C. Pass another port as the last argument if necessary. The preview serves only this game on loopback. Keep the same browser, hostname and port when testing persistence. Opening a separate standalone HTML copy uses a different storage context.

## Explore all three floors

Open [the Tower demo](http://127.0.0.1:8080/play/#tower) or use **Settings → Explore three floors**. Start with 980k in Signal Loft. This furnished preview pauses the real game. **Exit demo** takes you back. The two demos and the live game use the same controls.

- Press 1, 2 or 3, use the floor buttons on a wide screen, or choose **Tower → Floors**. Each floor has its own building queue, furniture, staff, community and cat. All open floors keep running together. Cash, the league and power outages are shared.
- Tap the mixing console, fruit trees or arcade cabinet. **Tower → Games** lists playable stations across floors. The tower clock pauses during a game. Each station pays for the first completed round of each game day. Practice can improve a high score without paying again.
- Try **Tower → Festival → Gather everyone**. Light a lantern by tapping a regular. **Group photo** creates a local PNG of the whole cast. **Preview lanterns** switches the garden lighting. Both are free to preview in this demo.
- Use **Style** to choose a finish, rug, wall panels or a neon sign. Each floor can have its own sign. Press P or use **Style → Postcard** to capture the current room, with or without the frame. No photo is uploaded.

### From the wreck to the rooftop

| Milestone | Requirements | What changes |
| --- | --- | --- |
| Desk 01 | Salvage the old door for free | Linh arrives, gets to work and pays 50k. |
| Brass inlay | Restore Desk 01’s trim in the optional workshop | Earn 35k once. The brass trim stays on the original desk. |
| Signal Loft | Repair the roof, install two seats, sell five café passes and save 650k | Open the studio with a desk, podcast mixer, four piles of debris and three new regulars. |
| Sky Garden | Record an episode, sell six loft passes and save 1,450k | Unlock the rooftop orchard and its three regulars. |
| Lantern festival | Open all floors, finish On air, Orchard and Bay Run, launch three projects across the building and save 3,500k | Gather the cast for a rooftop celebration and keep the night lighting option. The simulation continues afterward. |

Open a locked floor in **Tower** to see a checklist and confirm the purchase. Included workstations can be moved. They cannot be sold. Use **Move** on activity stations since tapping one normally starts its game.

### Games inside the game

| Activity | How to play | Payout in game currency |
| --- | --- | --- |
| Brass inlay | Swap or drag door panels. Tap to turn a panel. Connect the brass line from bolt to bolt. | 35k once |
| Coffee | Stop the pour in the green zone or serve a quick cup. | 15k or 35k added to the guest’s pass |
| Power repair | Turn wire tiles and connect the battery to the router. | 45k or 65k per outage |
| On air | Adjust Bao and Vy’s levels using touch, A/D and J/L. Cut scooter noise with Space. | 60–160k |
| Orchard | Trace a nine-step route through eight fruit trees to the requested stall. Hint and Undo are available. | 30–150k |
| Bay Run | Collect coins and avoid traffic on a scooter. Tap lanes or use A/D or the arrow keys. P pauses the ride. | 15–65k |

### Collect the nine photos

Open **Tower → Album** and pick a regular. Each friend gives you four hearts for three happy visits, one fulfilled request and two projects with their neighbors. A project counts for both collaborators. Tap the gold button to jump to the right floor and see the next request or meetup. Four hearts reveal a personal note and a 1200 × 840 pixel-art photo of the friends and their cat. **Download PNG** saves a local copy. The album counts milestones earned before this update, too.

To see the art in a temporary preview, choose **Settings → Explore three floors → Tower → Album**, pick a portrait and select **Preview photo**.

### Run the business

Tap the coin balance. **Passes** changes the offer for new arrivals on this floor. Guests already inside keep their quoted terms. Express shortens work and reduces the price by 10k. Day pass keeps the base terms. Club takes longer. It earns an extra 45k if the guest’s seat suits them and they have a coffee, lunch or conversation. Otherwise the guest gets 15k back. **Notes** explains the last twelve visits and walkouts. **Report** keeps today and up to seven prior days of cash flow, including wages, purchases, refunds and prizes.

**Guests → Requests** lets you take a commission from one regular per floor. Meet both conditions in the same visit to earn 100k and unlock that guest’s signature rug for every floor. High scores persist between visits. You can switch or cancel a request. A pinned desk follows the furniture when you move it and gives the guest first choice on future visits. If it’s the only free seat, other visitors can still use it.

| Floor | Regulars | Barista | One shift | Seven shifts |
| --- | --- | --- | --- | --- |
| Bay Café | Linh, Mai, Max | An · 15k cups | 65k | 390k |
| Signal Loft | Bao, Vy, Kai | Lan · 25k cups | 90k | 540k |
| Sky Garden | Nina, Minh, Sol | Rio · 12k cups | 55k | 330k |

Build a coffee bar and choose **Guests → Staff**. A local community project unlocks a prepaid seven-shift contract at the price of six shifts. There is no automatic renewal.

**Tower → Cup** shows the weekly contest against two simulated neighborhood clubs. Choose a focus before the first checkout. Later changes apply tomorrow. First place, including a tie, pays 220k and puts a trophy in the building. The next week starts automatically.

## Try the community update

Start the local preview, then open [a furnished demo room](http://127.0.0.1:8080/play/#demo) or use **Settings → Try a busy room**. The temporary room starts with 280k and two guests who are one conversation away from launching their first project. Tap **Exit demo** to resume your own room. Reloading the demo resets the preview. Demo purchases, projects and earnings never write to your live save.

1. Open **Guests → Staff** to hire An. The one-time 65k wage covers 120 simulated seconds. An arrives from the street and walks to the coffee bar. Five paid 15k cups cover the wage. The manual coffee minigame pauses the room while you pour.
2. Watch Linh and Mai meet on the sofa. Tap the sofa or open **Guests → Projects** to plan a meetup, change your choice or let guests choose. Desks stay reserved during breaks. Three conversations between the same pair launch a project, with a one-time 120k payout. At most one meetup can be planned ahead.
3. Tap portraits to inspect food and energy. Either dropping below 30 slows work. A snack stand sells 20k lunches automatically, added to the pass at checkout. Coffee, meals and sofa breaks help guests finish sooner.
4. After about 24 seconds of demo time the lights dim. Tap **Fix power** to rotate wire tiles between a battery and a router. Every solution earns 45k, or 65k for matching the target. Hint highlights a useful turn. The puzzle pauses time. Closing it returns to the room, and reopening starts the same board over. Ignored outages end after 45 simulated seconds, with no bonus.

## Live room

The default route at [play](http://127.0.0.1:8080/play/) is a real-time sandbox. Start with zero cash. Drag the teal door under the back window, or tap the door then a highlighted spot. Alex collects and rebuilds the door. Linh walks in, works and pays 50k automatically.

- Tap debris to salvage 10k, water to mop a leak for 26 game seconds, or empty floor to send Alex there. Queue up to six jobs. Canceling the queue refunds unfinished purchases.
- The 50k roof patch permanently fixes both leaks. Weather continues outside. Additional seats, greenery, Wi-Fi and a quiet booth change how guests choose seats and how much they pay.
- Use **Guests** to check preferences, seat people and track gifts. Three happy visits from one regular unlock their wall decoration. Guests can get up and take a break at the coffee bar. Tap the bar and stop the pour in the green zone for a bigger tip.
- Drag furniture to move it. Select **Move** then an unoccupied purchase to sell it for half price, rounded down. Desk 01 stays in the room. Change the rug or desk finish in **Style** for free.
- Use pause to plan and the speed button to cycle 1×, 2× and 4×. A day lasts two minutes at normal speed. The clock stops in hidden tabs, in settings and in the ledger. The room keeps going across days. The speaker enables rain and action sounds.
- Use arrow keys with the room focused, then Enter to issue orders. Escape cancels a selection. Drag open floor to pan when zoomed in.

The two games save separately in the browser. The Tower update upgrades earlier schema 2 and 3 live saves in the same slot, retaining the room, work queue, ledger and visits. The new cash-flow reports start at migration. The old app cannot open the new multi-floor format. The live room uses IndexedDB database `evil-space-live-room`. It keeps two snapshots and checks revisions on every write. The original chapter still uses `evil-space-tycoon`. You can open the [original chapter](http://127.0.0.1:8080/play/classic.html) from Settings in the web app.

## Original chapter

1. Tap the teal door or **Salvage door**. Fit both supports by rotating each until the wide bar is at the top. Auto-fit is also available. Remove the knob, choose a finish and place the desk. The first pass earns 50k.
2. Buy a roof patch or a router. Serve visitors and fund the other repair. Use the paint roller to repaint Desk 01, choose a rug or add a palm. Decoration is free.
3. Match the window and monitor to the guests. The first two days reach 450k. Choose a five-day investment based on the opening forecast. Review cost before confirming.
4. Pick a guest and then an empty slot. Roads to the desks must stay clear. Try Hint, Undo and Auto-seat. All methods pay the same for an equivalent investment. A happy guest earns one project stamp per day.
5. Open shifts through day 7. Check guest projects with the day button and finances with the coin button. The end screen keeps your room intact. Start over requires confirmation and replaces this one game slot with a fresh week.

The first week uses seed 1729. Perfect or imperfect seating pays the same base revenue. For a third desk, expect 1,200k on day 7. With the booth expect 1,090k. With cash saved expect 1,050k. A new run changes the forecast. This is a short prototype. The original chapter remains independent of the live simulation.

## Optional single-file build

The local preview above needs only Node. For a portable HTML copy of the live game, install the bundler in a temporary directory and choose a new filename. The packer never overwrites an existing file.

```sh
DEPS=$(mktemp -d)
npm install --prefix "$DEPS" --no-audit --no-fund --save-exact esbuild@0.28.2
NODE_PATH="$DEPS/node_modules" node tool/tycoon-pack.cjs Coworking-Tycoon-Tower.html
```

The pack contains the live game, both temporary demos, local artwork and fonts. The separate original chapter is available in the web preview. Direct file storage depends on the browser. Use the regular local preview at the same address for the most predictable save behavior.

## Tests

The simulation, finance, request, expansion, career and mini-game tests require only Node.

```sh
node --test test/play/*.test.mjs
```

The browser tests use Chromium and Playwright Core as in the existing web CI. For example, on Linux or macOS from the repository root, with Chrome or Chromium installed, run

```sh
DEPS=$(mktemp -d)
npm install --prefix "$DEPS" --no-audit --no-fund playwright-core@1.58.2
export NODE_PATH="$DEPS/node_modules"
export CHROME_PATH="$(command -v google-chrome || command -v chromium || printf '%s' '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')"
node --test --test-concurrency=1 test/play/*.cjs
```

Live browser tests cover drag and touch placement, queued work during pause, speed changes, automatic payments, repairs and reload. The tests use disposable browser contexts and a random loopback port. They check the opening, manual and automatic options, persistence, repeat commands, interrupted writes, competing tabs, storage denial, the first-week ledger and reset. They also reject unexpected requests. Tower browser tests also check temporary demo isolation, touch and keyboard inputs, guest requests, custom signs, the festival, activity rewards, practice, and a downloaded PNG. The preview server does not emulate the Cloudflare Worker.

To test a compiled site, use the existing Flutter toolchain. Build locally and test the emitted game directory from the project root.

```sh
dart run tool/release.dart --build-only
PLAY_ROOT=build/web node --test --test-concurrency=1 test/play/*.cjs
```

## Notes for maintainers

- `live/sim.mjs` owns the deterministic 30 Hz simulation, pathfinding, work queue and guest routines. A single serializable state holds the simulation. The rendering code uses a separate seed.
- `live/community.mjs` manages visit needs, the sofa, projects, saved-state upgrades, demo setup and power failures. `live/host.mjs` handles the barista shift. `live/roster.mjs` renders the community controls. `live/circuit.mjs` generates and solves the power puzzle.
- `live/album.mjs` derives each album page from existing gifts, requests and completed projects. `live/souvenir.mjs` draws the nine souvenir cards with the existing character sprites.
- `live/tower.mjs` owns the schema 4 save, floor progression, shared stepping, activity tickets and festival. `live/district.mjs` defines floor and cast data. Each room references the same account. The old single-floor schema is migrated once on load.
- `live/finance.mjs`, `live/wishes.mjs`, `live/layout.mjs` and `live/league.mjs` handle pricing, cash flow, guest commissions, seating preferences and the weekly standings. The score and receipt logic is independent of rendering.
- `live/workshop.mjs`, `live/studio.mjs`, `live/orchard.mjs` and `live/arcade.mjs` pair deterministic game rules with a mount function that returns cleanup. Close, cancel and result screens release their animation frames and listeners.
- `live/main.mjs` handles controls, elapsed time, audio and storage. `live/world.mjs` composes the 1536 × 1024 canvas from five backgrounds and original pixel sprites in `actors.mjs`, `props.mjs` and `weather.mjs`.
- `core/game.mjs` implements the phase transitions, cash, guest progress and deterministic forecast. A synchronized snapshot also holds the layout, edit history and decoration choices.
- `core/room.mjs` contains the eight legal anchors and generates shortest hints over legal moves. Each day is a separate seating request. Cosmetic choices, cash, guests and projects persist.
- `core/store.mjs` uses a dedicated IndexedDB database. One transaction checks the revision and writes a previous snapshot, the current state and, for the original chapter, a command receipt. A stale writer must reload. A failed transaction leaves the prior save intact. When opening storage is denied, an on-screen notice marks session-only play. Browser data can be cleared or evicted.
- `scene.mjs` draws the two environment paintings and the sprite atlas. The restored backdrop loads after the roof purchase. The DOM tray provides an alternative to scene hotspots. Effects are synthesized on demand and start muted.
- The original backgrounds and sprite atlas were created for this prototype with image generation. Bay Arcade is a custom pixel typeface for the game. The included Nunito subset is distributed under the SIL Open Font License in `web/play/art/Nunito-LICENSE.txt`.

## Compare pass prices

Run `node test/play/balance.mjs 14` for a reproducible comparison across five prebuilt layouts and three offers. Replace 14 with the number of game days to measure. Each run starts with a new queue and reloads a save every morning. The table shows daily passes, visitors who left without a seat, the happy share of checkouts, receipts, wages and net service income. It excludes construction, competition awards, project fees and mini-game prizes from the comparison. These are simulation outputs, not forecasts for the real coworking business.
