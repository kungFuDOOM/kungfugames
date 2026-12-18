Rebuild the **KungFuGames** website in this directory (/workspace/kungfugames) FROM SCRATCH as a jaw-dropping, Awwwards-level, next-gen console dashboard (think PS5 home screen meets a premium arcade). The current card grid UI is considered far too basic: SCRAP IT COMPLETELY. No card grid, no filter pills, no search bar.

Keep the existing Vite + TypeScript setup, `base: './'` (relative asset paths must work at https://kungfudoom.github.io/kungfugames/), output to `dist/`, and the existing GitHub Actions workflow in .github/workflows/deploy.yml. Delete src/components/pokeJamDemo.ts and every canvas mini-demo / `mode: 'canvas'` remnant. Every game, including Poké Jam, must be the REAL live game in an iframe.

HARD RULES
1. Brand: **KungFuGames** by **KungFuDOOM** (https://github.com/kungFuDOOM). Never mention any real name, personal email, or any other GitHub account. Never include Hushbell/comfy, DriveGP, or pokejam-shot-sim.
2. ZERO em dashes or en dashes (U+2014 or U+2013) anywhere in visible copy, titles, or code strings that render.
3. Exactly these 11 games, in this order, with these exact titles, live URLs, repos, genres, accent colors and one-line taglines:

| # | Title | Live URL | Repo | Genre | Accent | Tagline |
|---|---|---|---|---|---|---|
| 01 | Poké Jam | https://pokejam.xyz/ | https://github.com/kungFuDOOM/PokeBasketball | Sports & Arcade | #facc15 | Draft five Pokémon and play full-court 5-on-5 arcade basketball. |
| 02 | Gauntlet Legends Remake | https://gauntletlegends.xyz/ | https://github.com/kungFuDOOM/gauntlet-legends-remake | Action RPG | #f97316 | Battle through torch-lit 3D dungeons in this arcade classic remake. |
| 03 | SECOND HAND | https://kungfudoom.github.io/second-hand/ | https://github.com/kungFuDOOM/second-hand | Sci-Fi FPS | #38bdf8 | A military sci-fi FPS built around an instant time-shift mechanic. |
| 04 | BITCOIN vs THE SINGULARITY | https://playbvs.xyz/ | https://github.com/kungFuDOOM/bitcoin-singularity | Co-op FPS | #f59e0b | Solo or four-player co-op FPS against ten waves of Singularity machines. |
| 05 | NIGHTLOOM | https://kungfudoom.github.io/nightloom/ | https://github.com/kungFuDOOM/nightloom | Open World Action | #fbbf24 | Rope-swing through a painted city at night on threads of amber silk. |
| 06 | Mall of the Dead | https://kungfudoom.github.io/zombies/ | https://github.com/kungFuDOOM/zombies | 90s Zombie Arcade | #dc2626 | Retro 90s co-op mall zombie arcade with timed choices that matter. |
| 07 | BELOW THE LINE | https://kungfudoom.github.io/below-the-line/ | https://github.com/kungFuDOOM/below-the-line | Survival Horror | #06b6d4 | Third-person cave-diving survival horror in deep underwater caverns. |
| 08 | Harambe: Jungle Brawl | https://playharambe.fun/ | https://github.com/kungFuDOOM/harambe-escape | Arcade Brawler | #22c55e | Retro side-scrolling beat em up: escape the zoo and brawl to the jungle. |
| 09 | Scaper | https://kungfudoom.github.io/scapr/ | https://github.com/kungFuDOOM/scapr | Browser MMO-Lite | #10b981 | Chop, mine and fish for XP in a stylized low-poly city at dusk. |
| 10 | TITLE TBD (Honr) | https://kungfudoom.github.io/honr/ | https://github.com/kungFuDOOM/honr | Melee Dueler | #f43f5e | Directional melee duels: lock on, match stances, parry and break guard. |
| 11 | Birds with Guns | https://birds-with-guns.vercel.app/ | https://github.com/kungFuDOOM/birds-with-guns | Top-Down Shooter | #fb923c | Fast top-down shooter: you are the hawk, and the birds brought guns. |

DESIGN / FEATURES
A. **Full-bleed live stage**: 100vw x 100vh. The selected game's real live build runs edge to edge behind everything, inside ONE <iframe> (keep at most one or two iframes alive at a time to avoid WebGL context exhaustion; preload the next neighbor only if cheap). The iframe must have:
   - `referrerPolicy = 'strict-origin-when-cross-origin'` (Poké Jam only allows embedding from https://kungfudoom.github.io when it receives that origin as the referrer)
   - `sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-orientation-lock"` (never allow-top-navigation)
   - `allow="autoplay; fullscreen; gamepad; pointer-lock"`
   In browse mode the iframe has pointer-events: none so navigation works; a cinematic vignette / gradient overlay (dark at the left and bottom, subtle film grain) keeps the HUD readable while the live game is clearly visible and running.
   Show an elegant loading state (per-game accent shimmer) until the iframe loads.

B. **WebGL / GLSL ambient layer**: a full-screen WebGL canvas (pointer-events none, above the iframe but below HUD, or blended) rendering a subtle reactive per-game colored light field / aurora / scanline glow using custom GLSL, tinted by the selected game's accent. When switching games, play a short cinematic GLSL transition (glitch-warp / chromatic slice / light sweep in the new accent color) over the stage while the iframe swaps. Respect prefers-reduced-motion. Fall back gracefully if WebGL is unavailable (CSS gradient).

C. **Web Audio console sounds**: synthesized (no audio files) subtle navigation tick on game switch, soft whoosh on transitions, click on Play. A clean Sound toggle in the header (default OFF or ON is fine, remember preference in localStorage; never autoplay audio before a user gesture).

D. **Console HUD**:
   - Top bar: bold KUNGFUGAMES wordmark (must fully fit on 360-390px phones), small "by KungFuDOOM" + GitHub link, Sound toggle.
   - Left / lower-left hero block for the selected game: big index like "03 / 11", oversized expressive game title typography (display font such as Syne / Space Grotesk / Bebas-like, with a character-by-character reveal animation on switch), genre tag chip in the accent color, one-line tagline, and controls.
   - Buttons: **"PLAY RIGHT HERE"** (primary, accent filled, glowing) and **"OPEN FULLSCREEN"** (opens the live URL in a new tab, rel="noopener noreferrer"), plus a small GitHub source link.
   - PLAY RIGHT HERE smoothly animates the HUD and dock away (slide/fade), removes the vignette, enables pointer-events on the iframe and focuses it, handing full mouse/keyboard/touch control to the live full-screen game. Show a sleek tiny floating "MENU" pill (top corner, semi-transparent, with ESC hint) that returns to the console HUD. ESC key also returns.
   - Small keyboard hints row on desktop (arrows to browse, Enter to play, Esc for menu).

E. **PS5 / Switch-style bottom game dock**: horizontal carousel of all 11 games as tactile tiles. Each tile has custom procedural artwork/emblem (inline SVG or canvas generated per game: distinct geometric emblem + accent gradient + subtle pattern, no external images, no broken images) and the game title. Hover gives 3D tilt (perspective transform following pointer). Active tile is scaled up with a glowing accent ring/underline. Clicking a tile selects it. Controls: Left/Right arrow keys, mouse wheel over the dock (debounced), touch swipe on mobile (with momentum/snap), and Gamepad API (d-pad / left stick left-right to switch, A / button 0 to Play Right Here, B / button 1 to return to menu). Selected tile scrolls into center smoothly. Keep the dock compact on mobile.

F. **Responsive**: flawless at desktop 1440x900 and iPhone 390x844 and 360px wide. No horizontal overflow. On mobile use dvh units, safe-area insets, and keep title + buttons visible above the dock.

G. Zero console errors from our own code, zero dead links. Accessible: buttons are real buttons, tiles are keyboard focusable, aria labels.

When done: run `npm install` and `npm run build` and make sure it succeeds. Then serve dist locally and, if you can, sanity check. Finally grep the source and dist for em/en dashes and remove any.