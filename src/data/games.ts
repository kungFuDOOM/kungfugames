export type GameId =
  | 'poke-jam'
  | 'gauntlet-legends'
  | 'second-hand'
  | 'bitcoin-singularity'
  | 'mall-of-the-dead'
  | 'below-the-line'
  | 'harambe-jungle-brawl'
  | 'scaper'
  | 'title-tbd-honr'
  | 'birds-with-guns'
  | 'neon-breaker';

export interface GameEntry {
  id: GameId;
  index: string;
  title: string;
  liveUrl: string;
  repoUrl: string;
  cover: string;
  genre: string;
  kicker: string;
  accent: string;
  accentRgb: string;
  accentSecondary: string;
  accentSecondaryRgb: string;
  accentVec3: [number, number, number];
  accentInk: string;
  tagline: string;
  landscapePreferred?: boolean;
  artFocus?: string;
}

export const GITHUB_ORG_URL = 'https://github.com/kungFuDOOM';

export const GAMES: readonly GameEntry[] = [
  {
    id: 'poke-jam',
    index: '01',
    title: 'Poké Jam',
    liveUrl: 'https://pokejam.xyz/',
    repoUrl: 'https://github.com/kungFuDOOM/PokeBasketball',
    cover: './assets/games/poke-jam.jpg',
    genre: 'Sports & Arcade',
    kicker: '5V5 ARCADE HOOPS',
    accent: '#facc15',
    accentRgb: '250, 204, 21',
    accentSecondary: '#ef4444',
    accentSecondaryRgb: '239, 68, 68',
    accentVec3: [250 / 255, 204 / 255, 21 / 255],
    accentInk: '#07080d',
    tagline: 'Draft five Pokémon and run full-court 5-on-5 arcade basketball.',
    artFocus: '50% 35%',
  },
  {
    id: 'gauntlet-legends',
    index: '02',
    title: 'Gauntlet Legends Remake',
    liveUrl: 'https://gauntletlegends.xyz/',
    repoUrl: 'https://github.com/kungFuDOOM/gauntlet-legends-remake',
    cover: './assets/games/gauntlet-legends.jpg',
    genre: 'Action RPG',
    kicker: '3D DUNGEON CLASSIC',
    accent: '#f97316',
    accentRgb: '249, 115, 22',
    accentSecondary: '#eab308',
    accentSecondaryRgb: '234, 179, 8',
    accentVec3: [249 / 255, 115 / 255, 22 / 255],
    accentInk: '#07080d',
    tagline: 'Battle through torch-lit 3D dungeons in this arcade classic remake.',
    landscapePreferred: true,
    artFocus: '50% 42%',
  },
  {
    id: 'second-hand',
    index: '03',
    title: 'SECOND HAND',
    liveUrl: 'https://kungfudoom.github.io/second-hand/',
    repoUrl: 'https://github.com/kungFuDOOM/second-hand',
    cover: './assets/games/second-hand.jpg',
    genre: 'Sci-Fi FPS',
    kicker: 'TIME-SHIFT COMBAT',
    accent: '#38bdf8',
    accentRgb: '56, 189, 248',
    accentSecondary: '#f59e0b',
    accentSecondaryRgb: '245, 158, 11',
    accentVec3: [56 / 255, 189 / 255, 248 / 255],
    accentInk: '#05080f',
    tagline: 'A military sci-fi FPS built around an instant time-shift mechanic.',
    artFocus: '55% 48%',
  },
  {
    id: 'bitcoin-singularity',
    index: '04',
    title: 'BITCOIN vs THE SINGULARITY',
    liveUrl: 'https://playbvs.xyz/',
    repoUrl: 'https://github.com/kungFuDOOM/bitcoin-singularity',
    cover: './assets/games/bitcoin-singularity.jpg',
    genre: 'Co-op FPS',
    kicker: '4P WAVE SURVIVAL',
    accent: '#f59e0b',
    accentRgb: '245, 158, 11',
    accentSecondary: '#ef4444',
    accentSecondaryRgb: '239, 68, 68',
    accentVec3: [245 / 255, 158 / 255, 11 / 255],
    accentInk: '#07080d',
    tagline: 'Solo or four-player co-op FPS against ten waves of Singularity machines.',
    landscapePreferred: true,
    artFocus: '50% 38%',
  },
  {
    id: 'mall-of-the-dead',
    index: '05',
    title: 'Mall of the Dead',
    liveUrl: 'https://kungfudoom.github.io/zombies/',
    repoUrl: 'https://github.com/kungFuDOOM/zombies',
    cover: './assets/games/mall-of-the-dead.jpg',
    genre: '90s Zombie Arcade',
    kicker: 'NEON MALL CO-OP',
    accent: '#ec4899',
    accentRgb: '236, 72, 153',
    accentSecondary: '#38bdf8',
    accentSecondaryRgb: '56, 189, 248',
    accentVec3: [236 / 255, 72 / 255, 153 / 255],
    accentInk: '#07080d',
    tagline: 'Retro 90s co-op mall zombie arcade with timed choices that matter.',
    landscapePreferred: true,
    artFocus: '50% 42%',
  },
  {
    id: 'below-the-line',
    index: '06',
    title: 'BELOW THE LINE',
    liveUrl: 'https://kungfudoom.github.io/below-the-line/',
    repoUrl: 'https://github.com/kungFuDOOM/below-the-line',
    cover: './assets/games/below-the-line.jpg',
    genre: 'Survival Horror',
    kicker: 'ABYSSAL CAVE DIVE',
    accent: '#22d3ee',
    accentRgb: '34, 211, 238',
    accentSecondary: '#3b82f6',
    accentSecondaryRgb: '59, 130, 246',
    accentVec3: [34 / 255, 211 / 255, 238 / 255],
    accentInk: '#04090d',
    tagline: 'Third-person cave-diving survival horror in deep underwater caverns.',
    artFocus: '50% 45%',
  },
  {
    id: 'harambe-jungle-brawl',
    index: '07',
    title: 'Harambe: Jungle Brawl',
    liveUrl: 'https://playharambe.fun/',
    repoUrl: 'https://github.com/kungFuDOOM/harambe-escape',
    cover: './assets/games/harambe-jungle-brawl.jpg',
    genre: 'Arcade Brawler',
    kicker: 'RETRO BEAT EM UP',
    accent: '#22c55e',
    accentRgb: '34, 197, 94',
    accentSecondary: '#facc15',
    accentSecondaryRgb: '250, 204, 21',
    accentVec3: [34 / 255, 197 / 255, 94 / 255],
    accentInk: '#050b07',
    tagline: 'Retro side-scrolling beat em up: escape the zoo and brawl to the jungle.',
    artFocus: '50% 45%',
  },
  {
    id: 'scaper',
    index: '08',
    title: 'Scaper',
    liveUrl: 'https://kungfudoom.github.io/scapr/',
    repoUrl: 'https://github.com/kungFuDOOM/scapr',
    cover: './assets/games/scaper.jpg',
    genre: 'Browser MMO-Lite',
    kicker: 'OPEN-WORLD CITY',
    accent: '#fb7185',
    accentRgb: '251, 113, 133',
    accentSecondary: '#fbbf24',
    accentSecondaryRgb: '251, 191, 36',
    accentVec3: [251 / 255, 113 / 255, 133 / 255],
    accentInk: '#07080d',
    tagline: 'Chop, mine and fish for XP in a stylized low-poly city at dusk.',
    artFocus: '50% 40%',
  },
  {
    id: 'title-tbd-honr',
    index: '09',
    title: 'TITLE TBD (Honr)',
    liveUrl: 'https://kungfudoom.github.io/honr/',
    repoUrl: 'https://github.com/kungFuDOOM/honr',
    cover: './assets/games/title-tbd-honr.jpg',
    genre: 'Melee Dueler',
    kicker: 'STANCE ARENA',
    accent: '#f43f5e',
    accentRgb: '244, 63, 94',
    accentSecondary: '#f59e0b',
    accentSecondaryRgb: '245, 158, 11',
    accentVec3: [244 / 255, 63 / 255, 94 / 255],
    accentInk: '#ffffff',
    tagline: 'Directional melee duels: lock on, match stances, parry and break guard.',
    artFocus: '55% 45%',
  },
  {
    id: 'birds-with-guns',
    index: '10',
    title: 'Birds with Guns',
    liveUrl: 'https://kungfudoom.github.io/birds-with-guns/',
    repoUrl: 'https://github.com/kungFuDOOM/birds-with-guns',
    cover: './assets/games/birds-with-guns.jpg',
    genre: 'Top-Down Shooter',
    kicker: 'PAYBACK IN THE WOODS',
    accent: '#fb923c',
    accentRgb: '251, 146, 60',
    accentSecondary: '#eab308',
    accentSecondaryRgb: '234, 179, 8',
    accentVec3: [251 / 255, 146 / 255, 60 / 255],
    accentInk: '#07080d',
    tagline: 'Fast top-down shooter: you are the hawk, and the birds brought guns.',
    artFocus: '50% 48%',
  },
  {
    id: 'neon-breaker',
    index: '11',
    title: 'NEON BREAKER',
    liveUrl: 'https://kungfudoom.github.io/neon-breaker/',
    repoUrl: 'https://github.com/kungFuDOOM/neon-breaker',
    cover: './assets/games/neon-breaker.jpg',
    genre: 'Anime Fighting',
    kicker: '2D PIXEL FIGHTER',
    accent: '#f43f5e',
    accentRgb: '244, 63, 94',
    accentSecondary: '#22d3ee',
    accentSecondaryRgb: '34, 211, 238',
    accentVec3: [244 / 255, 63 / 255, 94 / 255],
    accentInk: '#ffffff',
    tagline: 'Pixel-art anime arcade fighter: fireballs, dragon uppercuts and cinematic supers on a rainy rooftop.',
    landscapePreferred: true,
    artFocus: '50% 50%',
  },
];
