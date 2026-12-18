import type { GameEntry, GameId } from '../data/games';

/**
 * Generates bespoke procedural inline SVG artwork for each of the 11 dock tiles.
 * Every emblem uses unique SVG IDs scoped to the game ID so multiple tiles never collide.
 */
export function renderTileArtwork(game: GameEntry): string {
  const uid = game.id;
  const accent = game.accent;

  const layers: Record<GameId, string> = {
    'poke-jam': `
      <g opacity="0.22" stroke="${accent}" stroke-width="1">
        <rect x="14" y="14" width="212" height="122" rx="8" fill="none"/>
        <circle cx="120" cy="75" r="46" fill="none" stroke-dasharray="4 4"/>
        <path d="M14 40 C58 40 58 110 14 110" fill="none"/>
        <path d="M226 40 C182 40 182 110 226 110" fill="none"/>
      </g>
      <g transform="translate(120 66)">
        <circle r="34" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2.4"/>
        <path d="M-33 0 H33" stroke="${accent}" stroke-width="3.2"/>
        <path d="M-24 -23 C-10 -8 -10 8 -24 23" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.72"/>
        <path d="M24 -23 C10 -8 10 8 24 23" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.72"/>
        <circle r="10" fill="#090b12" stroke="${accent}" stroke-width="2.8"/>
        <circle r="4.2" fill="${accent}"/>
        <path d="M-46 -18 L-38 -14 M46 18 L38 14 M-44 20 L-36 16" stroke="${accent}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
      </g>
    `,
    'gauntlet-legends': `
      <g opacity="0.2" stroke="${accent}" stroke-width="1">
        <path d="M32 135 V56 C32 22 208 22 208 56 V135" fill="none"/>
        <path d="M52 135 V60 C52 34 188 34 188 60 V135" fill="none" stroke-dasharray="3 5"/>
        <path d="M18 118 H222" opacity="0.6"/>
      </g>
      <g transform="translate(120 68)">
        <polygon points="0,-38 28,-12 22,28 0,36 -22,28 -28,-12" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2"/>
        <path d="M-34 26 L34 -26 M34 26 L-34 -26" stroke="${accent}" stroke-width="2.2" stroke-linecap="round" opacity="0.7"/>
        <path d="M0 -24 C10 -12 14 2 0 18 C-14 2 -10 -12 0 -24 Z" fill="${accent}" opacity="0.92"/>
        <path d="M0 -10 C5 -2 6 6 0 13 C-6 6 -5 -2 0 -10 Z" fill="#090b12"/>
        <circle cx="-42" cy="-14" r="2.2" fill="${accent}" opacity="0.7"/>
        <circle cx="42" cy="-14" r="2.2" fill="${accent}" opacity="0.7"/>
      </g>
    `,
    'second-hand': `
      <g opacity="0.22" stroke="${accent}" stroke-width="1">
        <circle cx="120" cy="68" r="56" fill="none" stroke-dasharray="2 6"/>
        <circle cx="120" cy="68" r="44" fill="none" stroke-dasharray="18 8"/>
        <line x1="20" y1="68" x2="220" y2="68" stroke-dasharray="6 6"/>
        <line x1="120" y1="10" x2="120" y2="128" stroke-dasharray="6 6"/>
      </g>
      <g transform="translate(120 68)">
        <circle r="33" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2.2"/>
        <path d="M-24 -24 L-16 -16 M24 -24 L16 -16 M-24 24 L-16 16 M24 24 L16 16" stroke="${accent}" stroke-width="2"/>
        <path d="M0 0 L0 -23" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M0 0 L22 -11" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M-40 -6 L-28 -6 M28 6 L40 6" stroke="${accent}" stroke-width="2.2" stroke-linecap="round"/>
        <circle r="4.5" fill="${accent}"/>
      </g>
    `,
    'bitcoin-singularity': `
      <g opacity="0.22" stroke="${accent}" stroke-width="1">
        <polygon points="120,10 176,39 176,97 120,126 64,97 64,39" fill="none"/>
        <path d="M24 34 H58 L70 46 M216 34 H182 L170 46 M24 102 H58 L70 90 M216 102 H182 L170 90" fill="none"/>
        <circle cx="24" cy="34" r="2.5" fill="${accent}"/>
        <circle cx="216" cy="34" r="2.5" fill="${accent}"/>
        <circle cx="24" cy="102" r="2.5" fill="${accent}"/>
        <circle cx="216" cy="102" r="2.5" fill="${accent}"/>
      </g>
      <g transform="translate(120 68)">
        <polygon points="0,-36 31,-18 31,18 0,36 -31,18 -31,-18" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2.2"/>
        <path d="M-8 -18 V18 M-2 -23 V-18 M4 -23 V-18 M-2 18 V23 M4 18 V23" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M-8 -16 H4 C12 -16 14 -10 14 -6 C14 -2 10 0 5 0 H-8 H6 C14 0 16 6 16 10 C16 15 12 17 4 17 H-8" fill="none" stroke="${accent}" stroke-width="2.8" stroke-linejoin="round"/>
      </g>
    `,
    'nightloom': `
      <g opacity="0.28" fill="${accent}">
        <rect x="24" y="88" width="18" height="58" opacity="0.4"/>
        <rect x="48" y="64" width="22" height="82" opacity="0.55"/>
        <rect x="76" y="78" width="16" height="68" opacity="0.35"/>
        <rect x="148" y="72" width="20" height="74" opacity="0.4"/>
        <rect x="174" y="56" width="24" height="90" opacity="0.55"/>
        <rect x="204" y="82" width="16" height="64" opacity="0.35"/>
      </g>
      <g>
        <path d="M10 22 Q105 112 230 34" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M18 46 Q116 118 228 62" fill="none" stroke="${accent}" stroke-width="1.3" opacity="0.55"/>
        <path d="M126 30 A20 20 0 1 0 148 52 A15 15 0 1 1 126 30 Z" fill="${accent}" opacity="0.92"/>
        <circle cx="114" cy="79" r="5" fill="#ffffff"/>
        <circle cx="114" cy="79" r="11" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.7"/>
      </g>
    `,
    'mall-of-the-dead': `
      <g opacity="0.22" stroke="${accent}" stroke-width="1.2">
        <line x1="0" y1="26" x2="240" y2="26"/>
        <line x1="0" y1="42" x2="240" y2="42" stroke-dasharray="14 6"/>
        <line x1="0" y1="104" x2="240" y2="104"/>
        <path d="M26 124 V38 H214 V124" fill="none"/>
      </g>
      <g transform="translate(120 68)">
        <polygon points="-38,-22 38,-22 46,22 -46,22" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2.2"/>
        <path d="M-24 -10 L-10 10 M-10 -10 L-24 10" stroke="${accent}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M24 -10 L10 10 M10 -10 L24 10" stroke="${accent}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M-12 28 L-6 14 L0 28 L6 14 L12 28" fill="none" stroke="${accent}" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="0" cy="-2" r="5" fill="${accent}"/>
      </g>
    `,
    'below-the-line': `
      <g opacity="0.24" stroke="${accent}" stroke-width="1.2" fill="none">
        <path d="M10 24 Q60 12 120 24 T230 24"/>
        <path d="M10 38 Q60 26 120 38 T230 38" opacity="0.6"/>
        <circle cx="120" cy="78" r="50" stroke-dasharray="3 7"/>
        <circle cx="120" cy="78" r="34" stroke-dasharray="8 6"/>
      </g>
      <g transform="translate(120 74)">
        <path d="M0 -34 L42 30 H-42 Z" fill="url(#glow-${uid})" opacity="0.85"/>
        <circle cy="-12" r="17" fill="#070d14" stroke="${accent}" stroke-width="2.4"/>
        <rect x="-11" y="-17" width="22" height="10" rx="5" fill="${accent}" opacity="0.9"/>
        <path d="M-32 24 L-16 8 L0 22 L18 6 L34 24" fill="none" stroke="${accent}" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="24" cy="-22" r="2.6" fill="${accent}" opacity="0.8"/>
        <circle cx="30" cy="-31" r="1.8" fill="${accent}" opacity="0.55"/>
      </g>
    `,
    'harambe-jungle-brawl': `
      <g opacity="0.24" stroke="${accent}" stroke-width="1.3" fill="none">
        <path d="M20 120 C24 72 52 40 94 26"/>
        <path d="M220 120 C216 72 188 40 146 26"/>
        <path d="M36 92 L62 78 M46 66 L74 58 M204 92 L178 78 M194 66 L166 58"/>
      </g>
      <g transform="translate(120 68)">
        <polygon points="-28,-24 -12,-34 0,-22 12,-34 28,-24 34,8 18,30 -18,30 -34,8" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M-18 -4 H-6 M6 -4 H18" stroke="${accent}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M-16 14 H16" stroke="${accent}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M-10 14 V21 M0 14 V22 M10 14 V21" stroke="${accent}" stroke-width="2"/>
        <polygon points="0,-42 5,-35 -5,-35" fill="${accent}"/>
      </g>
    `,
    'scaper': `
      <g opacity="0.22" stroke="${accent}" stroke-width="1.1" fill="none">
        <polygon points="18,118 68,74 118,118"/>
        <polygon points="122,118 172,68 222,118"/>
        <path d="M16 126 Q72 118 120 126 T224 126"/>
      </g>
      <g transform="translate(120 68)">
        <polygon points="0,-38 28,2 -28,2" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2.2" stroke-linejoin="round"/>
        <polygon points="0,-16 34,20 -34,20" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="-5" y="20" width="10" height="14" rx="2" fill="${accent}"/>
        <path d="M-20 -26 L20 14" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
        <path d="M16 -26 L26 -16" stroke="${accent}" stroke-width="2.6" stroke-linecap="round"/>
      </g>
    `,
    'title-tbd-honr': `
      <g opacity="0.22" stroke="${accent}" stroke-width="1.2" fill="none">
        <polygon points="120,16 168,98 72,98"/>
        <circle cx="120" cy="70" r="46" stroke-dasharray="10 6"/>
      </g>
      <g transform="translate(120 68)">
        <path d="M0 -34 L28 -18 V8 C28 24 14 34 0 38 C-14 34 -28 24 -28 8 V-18 Z" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2.2"/>
        <path d="M-36 -28 L36 28" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M36 -28 L-36 28" stroke="${accent}" stroke-width="2.5" stroke-linecap="round"/>
        <polygon points="0,-12 10,6 -10,6" fill="${accent}"/>
      </g>
    `,
    'birds-with-guns': `
      <g opacity="0.22" stroke="${accent}" stroke-width="1.2" fill="none">
        <circle cx="120" cy="68" r="46"/>
        <line x1="58" y1="68" x2="82" y2="68"/>
        <line x1="158" y1="68" x2="182" y2="68"/>
        <line x1="120" y1="14" x2="120" y2="32"/>
        <line x1="120" y1="104" x2="120" y2="122"/>
      </g>
      <g transform="translate(120 68)">
        <path d="M-44 -14 L-12 -6 L0 -26 L12 -6 L44 -14 L20 12 L0 30 L-20 12 Z" fill="url(#glow-${uid})" stroke="${accent}" stroke-width="2.3" stroke-linejoin="round"/>
        <polygon points="0,-8 8,4 0,14 -8,4" fill="${accent}"/>
        <path d="M22 -24 L38 -32 M26 -18 L42 -22 M28 -12 L40 -12" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
      </g>
    `,
  };

  return `
    <svg class="tile-art-svg" viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="bg-${uid}" cx="50%" cy="42%" r="72%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.30"/>
          <stop offset="58%" stop-color="${accent}" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="#07090f" stop-opacity="0.96"/>
        </radialGradient>
        <radialGradient id="glow-${uid}" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="${accent}" stop-opacity="0.03"/>
        </radialGradient>
        <pattern id="grid-${uid}" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0 H0 V20" fill="none" stroke="${accent}" stroke-opacity="0.08" stroke-width="0.7"/>
        </pattern>
      </defs>
      <rect width="240" height="150" fill="#080a11"/>
      <rect width="240" height="150" fill="url(#grid-${uid})"/>
      <rect width="240" height="150" fill="url(#bg-${uid})"/>
      ${layers[game.id]}
    </svg>
  `;
}
