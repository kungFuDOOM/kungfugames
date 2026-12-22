export type GameId =
  | 'poke-jam'
  | 'gauntlet-legends'
  | 'second-hand'
  | 'bitcoin-singularity'
  | 'mall-of-the-dead'
  | 'below-the-line'
  | 'harambe-jungle-brawl'
  | 'scaper'
  | 'birds-with-guns'
  | 'neon-breaker'
  | 'fairway-spirits';

export type ShaderMood =
  | 'arcade-prism'
  | 'ember-forge'
  | 'chrono-grid'
  | 'neon-vapor'
  | 'abyss-caustic'
  | 'dusk-horizon';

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
  accentSecondaryVec3: [number, number, number];
  accentInk: string;
  tagline: string;
  landscapePreferred?: boolean;
  artFocus?: string;
  shaderMood: ShaderMood;
  cartCode: string;
  modeTag: string;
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
    accentSecondaryVec3: [239 / 255, 68 / 255, 68 / 255],
    accentInk: '#07080d',
    tagline: 'Draft five Pokémon and run full-court 5-on-5 arcade basketball.',
    artFocus: '50% 35%',
    shaderMood: 'arcade-prism',
    cartCode: 'KFG-01A',
    modeTag: 'SOLO / ONLINE',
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
    accentSecondaryVec3: [234 / 255, 179 / 255, 8 / 255],
    accentInk: '#07080d',
    tagline: 'Battle through torch-lit 3D dungeons in this arcade classic remake.',
    landscapePreferred: true,
    artFocus: '50% 42%',
    shaderMood: 'ember-forge',
    cartCode: 'KFG-02R',
    modeTag: '3D ACTION RPG',
  },
  {
    id: 'neon-breaker',
    index: '03',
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
    accentSecondaryVec3: [34 / 255, 211 / 255, 238 / 255],
    accentInk: '#ffffff',
    tagline: 'Pixel-art anime arcade fighter: fireballs, dragon uppercuts and cinematic supers on a rainy rooftop.',
    landscapePreferred: true,
    artFocus: '50% 50%',
    shaderMood: 'neon-vapor',
    cartCode: 'KFG-03N',
    modeTag: '2D ARCADE VERSUS',
  },
  {
    id: 'harambe-jungle-brawl',
    index: '04',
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
    accentSecondaryVec3: [250 / 255, 204 / 255, 21 / 255],
    accentInk: '#050b07',
    tagline: 'Retro side-scrolling beat em up: escape the zoo and brawl to the jungle.',
    artFocus: '50% 45%',
    shaderMood: 'arcade-prism',
    cartCode: 'KFG-04B',
    modeTag: 'SIDE-SCROLLER',
  },
  {
    id: 'bitcoin-singularity',
    index: '05',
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
    accentSecondaryVec3: [239 / 255, 68 / 255, 68 / 255],
    accentInk: '#07080d',
    tagline: 'Solo or four-player co-op FPS against ten waves of Singularity machines.',
    landscapePreferred: true,
    artFocus: '50% 38%',
    shaderMood: 'chrono-grid',
    cartCode: 'KFG-05X',
    modeTag: '1-4P CO-OP',
  },
  {
    id: 'mall-of-the-dead',
    index: '06',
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
    accentSecondaryVec3: [56 / 255, 189 / 255, 248 / 255],
    accentInk: '#07080d',
    tagline: 'Retro 90s co-op mall zombie arcade with timed choices that matter.',
    landscapePreferred: true,
    artFocus: '50% 42%',
    shaderMood: 'neon-vapor',
    cartCode: 'KFG-06Z',
    modeTag: 'SOLO / CO-OP',
  },
  {
    id: 'below-the-line',
    index: '07',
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
    accentSecondaryVec3: [59 / 255, 130 / 255, 246 / 255],
    accentInk: '#04090d',
    tagline: 'Third-person cave-diving survival horror in deep underwater caverns.',
    artFocus: '50% 45%',
    shaderMood: 'abyss-caustic',
    cartCode: 'KFG-07D',
    modeTag: '3RD PERSON HORROR',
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
    accentSecondaryVec3: [251 / 255, 191 / 255, 36 / 255],
    accentInk: '#07080d',
    tagline: 'Chop, mine and fish for XP in a stylized low-poly city at dusk.',
    artFocus: '50% 40%',
    shaderMood: 'dusk-horizon',
    cartCode: 'KFG-08S',
    modeTag: 'OPEN WORLD',
  },
  {
    id: 'birds-with-guns',
    index: '09',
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
    accentSecondaryVec3: [234 / 255, 179 / 255, 8 / 255],
    accentInk: '#07080d',
    tagline: 'Fast top-down shooter: you are the hawk, and the birds brought guns.',
    artFocus: '50% 48%',
    shaderMood: 'ember-forge',
    cartCode: 'KFG-09G',
    modeTag: 'TWIN-STICK',
  },
  {
    id: 'second-hand',
    index: '10',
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
    accentSecondaryVec3: [245 / 255, 158 / 255, 11 / 255],
    accentInk: '#05080f',
    tagline: 'A military sci-fi FPS built around an instant time-shift mechanic.',
    artFocus: '55% 48%',
    shaderMood: 'chrono-grid',
    cartCode: 'KFG-10T',
    modeTag: '1P FPS / 60FPS',
  },
  {
    id: 'fairway-spirits',
    index: '11',
    title: 'Fairway Spirits',
    liveUrl: 'https://kungfudoom.github.io/fairway-spirits/',
    repoUrl: 'https://github.com/kungFuDOOM/fairway-spirits',
    cover: './assets/games/fairway-spirits.jpg',
    genre: 'Anime Golf',
    kicker: 'COURSE FIGHTS BACK',
    accent: '#ff4f8b',
    accentRgb: '255, 79, 139',
    accentSecondary: '#facc15',
    accentSecondaryRgb: '250, 204, 21',
    accentVec3: [255 / 255, 79 / 255, 139 / 255],
    accentSecondaryVec3: [250 / 255, 204 / 255, 21 / 255],
    accentInk: '#1d1233',
    tagline: 'Play as the golfer, or play as the course! An anime golf game where the course fights back.',
    landscapePreferred: true,
    artFocus: '50% 42%',
    shaderMood: 'dusk-horizon',
    cartCode: 'KFG-11F',
    modeTag: 'GOLFER / COURSE',
  },
];
