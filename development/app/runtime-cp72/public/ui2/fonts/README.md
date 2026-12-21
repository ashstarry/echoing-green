# Fonts (self-hosted; never loaded from the network)

All files are WOFF2, Latin subset, licensed under the SIL Open Font License 1.1 (full text in `OFL.txt`).
Declared in `src/ui2/type.css`. They live under `public/ui2/` because the dev server (`server.mjs`) and the static
build (`scripts/build.mjs`) already serve and copy that folder.

| file | family | copyright holder | used for |
|---|---|---|---|
| CormorantGaramond.woff2 (variable 300–700) | Cormorant Garamond | Copyright 2015 The Cormorant Project Authors (github.com/CatharsisFonts/Cormorant) | wordmark, loading promise (default) — preloaded |
| CormorantGaramond-Italic.woff2 | Cormorant Garamond Italic | Copyright 2015 The Cormorant Project Authors (github.com/CatharsisFonts/Cormorant) | loading page second line (default) — preloaded |
| EBGaramond.woff2 (variable 400–600) | EB Garamond | Copyright 2017 The EB Garamond Project Authors (github.com/octaviopardo/EBGaramond12) | tape, reply slip, pill, drawer, phone card (default) |
| EBGaramond-Italic.woff2 (variable 400–600) | EB Garamond Italic | Copyright 2017 The EB Garamond Project Authors (github.com/octaviopardo/EBGaramond12) | tape placeholder, notes (default; also `?type=2`) |
| Fraunces.woff2 (variable) | Fraunces | Copyright 2020 The Fraunces Project Authors (github.com/undercasetype/Fraunces) | `?type=2` only |
| ShipporiMincho-Medium.woff2 / -SemiBold.woff2 | Shippori Mincho | Copyright 2020 The Shippori Mincho Project Authors (github.com/fontdasu/ShipporiMincho) | `?type=3` only |
| CormorantInfant-Italic.woff2 | Cormorant Infant Italic | Copyright 2015 The Cormorant Project Authors (github.com/CatharsisFonts/Cormorant) | `?type=3` italic voice |

Weight: default direction 153,672 bytes (the four Cormorant/EB Garamond files); whole folder 354,094 bytes of fonts.
Files of a direction are fetched only when that direction is chosen.
