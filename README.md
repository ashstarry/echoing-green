# Koyoi · 今宵

**This town does whatever you say.** A paper town inside a music box: type anything, and the whole town drops everything to answer it in its own way.

Public website: https://koyoi.fun/

## What is here

- The opening film plays by itself and settles onto the live town; the town is then simulated in your browser.
- One sentence makes one request to a small gateway that chooses, from a finite list of things this town can really do, what fits your words. Weather, light, residents, the tram, the lantern tree, fireworks, the far sea and the little theatre can all answer. Different sentences get different answers.
- Designed for desktop and iPad in landscape. English is the default language; sound is on by default (browsers may need your first click or keypress).

The frontend is a static site on GitHub Pages; Cloudflare provides the domain and DNS. Saves stay in your browser.

## Run locally

Serve this directory with any static HTTP server. No build step is required for this public snapshot. GitHub Pages serves the main branch root.

## Editable source and project history

See [development/](development/README.md) for editable code, API source, tests and authoring history up to checkpoint 70. The site at the repository root is the built snapshot of checkpoint 67 (Koyoi 2.0); the assets used by the older checkpoints are in the history before this release.

## Sources and credits

- Koyoi is 今宵 in Japanese: https://kotobank.jp/word/今宵-505038
- Three.js and its decoder libraries retain their bundled license notices under `vendor/`.
- Background music: the owner-provided **灯火未眠 B — game loop**, played at its original speed and pitch.
- Town models, the music box, the opening film, scene design and behavior logic are project assets. No license grant is implied for these assets.

## License

The source code in this repository (JavaScript, HTML, CSS, scripts, tests and the gateway) is released under the [MIT License](LICENSE).

The MIT License does not cover the creative assets: the town and character models, textures and painted plates, the music box, the opening and showcase films, the music and sound, images and the Koyoi name and logo. All rights to these are reserved. Third-party libraries under `vendor/` keep their own licenses.

## Security

Never add API keys, private configuration, raw API logs or research archives. `src/deployment-config.mjs` may contain only a public gateway URL. The provider key belongs in the gateway host's secret store.
