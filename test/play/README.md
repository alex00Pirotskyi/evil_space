# Evil Space · Coworking Tycoon

The live room and original seven-day chapter run in a browser from `web/play/`. They need no game server, account, real booking, payment, cloud save or Flutter runtime. All coins, customers and visits are fictional. No deployment workflow or home page link is changed.

## Local preview

From the repository root on Node 24, run

```sh
node tool/tycoon.cjs
```

Open [the local game](http://127.0.0.1:8080/play/). Stop the server with Ctrl+C. Pass another port as the last argument if necessary. The preview serves only this game on loopback. Keep the same browser, hostname and port when testing persistence. Opening a separate standalone HTML copy uses a different storage context.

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

The two games save separately in the browser. The community update upgrades earlier live saves in the same slot, retaining the room, work queue, ledger and visits. The live room uses IndexedDB database `evil-space-live-room`. It keeps two snapshots and checks revisions on every write. The original chapter still uses `evil-space-tycoon`. You can open the [original chapter](http://127.0.0.1:8080/play/classic.html) from Settings in the web app.

## Original chapter

1. Tap the teal door or **Salvage door**. Fit both supports by rotating each until the wide bar is at the top. Auto-fit is also available. Remove the knob, choose a finish and place the desk. The first pass earns 50k.
2. Buy a roof patch or a router. Serve visitors and fund the other repair. Use the paint roller to repaint Desk 01, choose a rug or add a palm. Decoration is free.
3. Match the window and monitor to the guests. The first two days reach 450k. Choose a five-day investment based on the opening forecast. Review cost before confirming.
4. Pick a guest and then an empty slot. Roads to the desks must stay clear. Try Hint, Undo and Auto-seat. All methods pay the same for an equivalent investment. A happy guest earns one project stamp per day.
5. Open shifts through day 7. Check guest projects with the day button and finances with the coin button. The end screen keeps your room intact. Start over requires confirmation and replaces this one game slot with a fresh week.

The first week uses seed 1729. Perfect or imperfect seating pays the same base revenue. For a third desk, expect 1,200k on day 7. With the booth expect 1,090k. With cash saved expect 1,050k. A new run changes the forecast. This is a short prototype. The original chapter remains independent of the live simulation.

## Tests

The reducer and seating tests require only Node.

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

Live browser tests cover drag and touch placement, queued work during pause, speed changes, automatic payments, repairs and reload. The tests use disposable browser contexts and a random loopback port. They check the opening, manual and automatic options, persistence, repeat commands, interrupted writes, competing tabs, storage denial, the first-week ledger and reset. They also reject unexpected requests. The preview server does not emulate the Cloudflare Worker.

To test a compiled site, use the existing Flutter toolchain. Build locally and test the emitted game directory from the project root.

```sh
dart run tool/release.dart --build-only
PLAY_ROOT=build/web node --test --test-concurrency=1 test/play/browser.cjs test/play/live-browser.cjs
```

## Notes for maintainers

- `live/sim.mjs` owns the deterministic 30 Hz simulation, pathfinding, work queue and guest routines. A single serializable state holds the simulation. The rendering code uses a separate seed.
- `live/community.mjs` manages visit needs, the sofa, projects, saved-state upgrades, demo setup and power failures. `live/host.mjs` handles the barista shift. `live/roster.mjs` renders the community controls. `live/circuit.mjs` generates and solves the power puzzle.
- `live/main.mjs` handles controls, elapsed time, audio and storage. `live/world.mjs` composes the 1536 × 1024 canvas from two backgrounds and original pixel sprites in `actors.mjs`, `props.mjs` and `weather.mjs`.
- `core/game.mjs` implements the phase transitions, cash, guest progress and deterministic forecast. A synchronized snapshot also holds the layout, edit history and decoration choices.
- `core/room.mjs` contains the eight legal anchors and generates shortest hints over legal moves. Each day is a separate seating request. Cosmetic choices, cash, guests and projects persist.
- `core/store.mjs` uses a dedicated IndexedDB database. One transaction checks the revision and writes a previous snapshot, the current state and, for the original chapter, a command receipt. A stale writer must reload. A failed transaction leaves the prior save intact. When opening storage is denied, an on-screen notice marks session-only play. Browser data can be cleared or evicted.
- `scene.mjs` draws the two environment paintings and the sprite atlas. The restored backdrop loads after the roof purchase. The DOM tray provides an alternative to scene hotspots. Effects are synthesized on demand and start muted.
- The original backgrounds and sprite atlas were created for this prototype with image generation. Bay Arcade is a custom pixel typeface for the game. The included Nunito subset is distributed under the SIL Open Font License in `web/play/art/Nunito-LICENSE.txt`.
