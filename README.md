# Koyoi · 今宵

A living, cut-paper miniature town. Current scene: Borrowed Wind Town / 借风町.

Public website: https://koyoi.fun/ . The frontend stays on GitHub Pages; Cloudflare provides the domain and DNS. New visitors begin with the default town, with browser-local saves on this domain.

Spoken feelings now affect the streets as well as the residents. Folded pennants open for celebrations, steam rises from food counters, and spring petals drift across the terrace and square. See [tested spoken wishes](verification/spoken-wishes/).

Neighbors in the square turn to an actual conversation partner, speaking and listening in turns. Quiet wishes by the pond can reach one resident, and a local breeze can loosen folded blossoms from the lantern tree.

Companionship, comfort and joy can each use several suitable performances. The town remembers eight recent performances and completed paper-note exchanges, and can return a kindness later. A new two-person walk uses the existing paths, gait and greeting gestures. See [living variations](verification/living-variations/) for examples and verification.

English is the first-visit default. Music is enabled by default; browser autoplay rules may require your first click or keypress. Language and sound choices are saved locally.

The town simulates life in your browser and pauses when you leave. Snow, rain, fireworks and market gatherings are short events with arrivals, a main scene, and a gentle closing. Self-propelled boat trips are retired. The fox has slender articulated paper legs, trots across open ground, then raises its front paws and nuzzles near a neighbor. A nearby neighbor can make room for a local greeting. Tram gifts are collected from a visible luggage tray and passed to a neighbor. Local protagonists are followed by a small breeze of folded cherry petals, with subtle warm fill. Street paper lamps brighten one by one at a gentle pace. Children and the fox listen beside the guitarist; paper lamps are physically taken from stands and returned. See [the complete interaction verification](verification/) for all tested wishes. New atmosphere-only language was tested in [the free-text verification](verification/vibes/), including real Jev calls and bounded local responses. One user-triggered interaction runs at a time. Input and activity choices stay locked until it finishes. Activities continue while their visible response progresses and wind down when that response settles or stalls; there is no fixed 15-second cutoff. Tram greetings appear only when the tram and traveler are ready. Sparse event sounds accompany selected fireworks, market opening and closing; the master sound switch controls both music and effects. Use weather buttons, the Town journal and selectable actions to explore. Free-text wishes use a separately hosted secure Jev proxy; no provider credentials are included in this repository or in GitHub Pages.

## Run locally

Serve this directory with any static HTTP server. No build step is required for this public snapshot. GitHub Pages serves the main branch root.

## Sources and credits

- Koyoi means 今宵 / tonight in Japanese: https://kotobank.jp/word/今宵-505038
- Three.js and its decoder libraries retain their bundled license notices under `vendor/`.
- Default background music: the user-provided **灯火未眠 B — game loop**, played at its original speed and pitch.
- Town models, scene design, behavior logic and original soft chiptune arrangements are project assets. No license grant is implied for these assets.

## Security

Never add API keys, private configuration, raw API logs or research archives. `src/deployment-config.mjs` may contain only a public proxy URL. The provider key belongs in the proxy host’s secret storage, never in frontend environment variables or repository files.

## Editable source and project history

See [development/](development/README.md) for current editable code, API source, tests and authoring history.
