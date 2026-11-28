# Interface design

ResonTune keeps its own React, TypeScript, routing, player, catalog, and API architecture. The interface refresh brings the useful visual direction of the local `new-resontune-consept` reference into those existing components rather than shipping a second, independent music application.

## Direction

- AMOLED-first dark surfaces with a restrained rose accent and a cool blue support color.
- A matching light palette remains available through the existing theme setting.
- Inter variable is bundled locally so the interface does not depend on a font CDN.
- Artwork stays central: featured releases, cover-led shelves, and a persistent player.
- Navigation is grouped around listening, personal music, and contribution.
- Home shortcuts point to real ResonTune destinations; they do not fabricate catalog recommendations.
- Translucent surfaces are limited to navigation/player chrome. Content cards use solid surfaces.
- Material 3 Expressive motion uses native View Transitions for route/shared-element changes and Anime.js 4 for staggered page reveals and spring-based press feedback. The two layers have separate jobs to avoid double-animation.
- Reduced-motion preferences bypass Anime.js choreography and keep route transitions immediate.

## Architecture boundary

The reference project, [Vinyl](https://github.com/ZakiMisuchaAndefi/Vinyl), has a separate HTML/JavaScript/Electron stack, provider adapters, and a GPL-3.0-or-later license. Those runtime files are not imported into ResonTune. ResonTune continues to enforce its own catalog provenance, rights checks, API boundaries, and local-file privacy model.

## Font attribution

Inter variable font:

- Copyright (c) 2016 The Inter Project Authors
- Project: https://github.com/rsms/inter
- License: SIL Open Font License 1.1
- Font file: `public/fonts/InterVariable.woff2`
- Full license: `public/fonts/LICENSE-Inter.txt`

The root project remains MIT-licensed. The bundled font remains under its own OFL-1.1 license.
