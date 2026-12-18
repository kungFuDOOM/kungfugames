export type GameId =
  | 'poke-jam'
  | 'gauntlet-legends'
  | 'second-hand'
  | 'bitcoin-singularity'
  | 'nightloom'
  | 'mall-of-the-dead'
  | 'below-the-line'
  | 'harambe-jungle-brawl'
  | 'scaper'
  | 'title-tbd-honr'
  | 'birds-with-guns';

export interface GameEntry {
  id: GameId;
  index: string;
  title: string;
  liveUrl: string;
  repoUrl: string;
  genre: string;
  accent: string;
  accentRgb: string;
  accentVec3: [number, number, number];
  accentInk: string;
  tagline: string;
}

export const GITHUB_ORG_URL = 'https://github.com/kungFuDOOM';

export const GAMES: readonly GameEntry[] = [
  {
    id: 'poke-jam',
    index: '01',
    title: 'Poké Jam',
    liveUrl: 'https://pokejam.xyz/',
    repoUrl: 'https://github.com/kungFuDOOM/PokeBasketball',
    genre: 'Sports & Arcade',
    accent: '#facc15',
    accentRgb: '250, 204, 21',
    accentVec3: [250 / 255, 204 / 255, 21 / 255],
    accentInk: '#07080d',
    tagline: 'Draft five Pokémon and play full-court 5-on-5 arcade basketball.',
  },
  {
    id: 'gauntlet-legends',
    index: '02',
    title: 'Gauntlet Legends Remake',
    liveUrl: 'https://gauntletlegends.xyz/',
    repoUrl: 'https://github.com/kungFuDOOM/gauntlet-legends-remake',
    genre: 'Action RPG',
    accent: '#f97316',
    accentRgb: '249, 115, 22',
    accentVec3: [249 / 255, 115 / 255, 22 / 255],
    accentInk: '#07080d',
    tagline: 'Battle through torch-lit 3D dungeons in this arcade classic remake.',
  },
  {
    id: 'second-hand',
    index: '03',
    title: 'SECOND HAND',
    liveUrl: 'https://kungfudoom.github.io/second-hand/',
    repoUrl: 'https://github.com/kungFuDOOM/second-hand',
    genre: 'Sci-Fi FPS',
    accent: '#38bdf8',
    accentRgb: '56, 189, 248',
    accentVec3: [56 / 255, 189 / 255, 248 / 255],
    accentInk: '#05080f',
    tagline: 'A military sci-fi FPS built around an instant time-shift mechanic.',
  },
  {
    id: 'bitcoin-singularity',
    index: '04',
    title: 'BITCOIN vs THE SINGULARITY',
    liveUrl: 'https://playbvs.xyz/',
    repoUrl: 'https://github.com/kungFuDOOM/bitcoin-singularity',
    genre: 'Co-op FPS',
    accent: '#f59e0b',
    accentRgb: '245, 158, 11',
    accentVec3: [245 / 255, 158 / 255, 11 / 255],
    accentInk: '#07080d',
    tagline: 'Solo or four-player co-op FPS against ten waves of Singularity machines.',
  },
  {
    id: 'nightloom',
    index: '05',
    title: 'NIGHTLOOM',
    liveUrl: 'https://kungfudoom.github.io/nightloom/',
    repoUrl: 'https://github.com/kungFuDOOM/nightloom',
    genre: 'Open World Action',
    accent: '#fbbf24',
    accentRgb: '251, 191, 36',
    accentVec3: [251 / 255, 191 / 255, 36 / 255],
    accentInk: '#07080d',
    tagline: 'Rope-swing through a painted city at night on threads of amber silk.',
  },
  {
    id: 'mall-of-the-dead',
    index: '06',
    title: 'Mall of the Dead',
    liveUrl: 'https://kungfudoom.github.io/zombies/',
    repoUrl: 'https://github.com/kungFuDOOM/zombies',
    genre: '90s Zombie Arcade',
    accent: '#dc2626',
    accentRgb: '220, 38, 38',
    accentVec3: [220 / 255, 38 / 255, 38 / 255],
    accentInk: '#ffffff',
    tagline: 'Retro 90s co-op mall zombie arcade with timed choices that matter.',
  },
  {
    id: 'below-the-line',
    index: '07',
    title: 'BELOW THE LINE',
    liveUrl: 'https://kungfudoom.github.io/below-the-line/',
    repoUrl: 'https://github.com/kungFuDOOM/below-the-line',
    genre: 'Survival Horror',
    accent: '#06b6d4',
    accentRgb: '6, 182, 212',
    accentVec3: [6 / 255, 182 / 255, 212 / 255],
    accentInk: '#04090d',
    tagline: 'Third-person cave-diving survival horror in deep underwater caverns.',
  },
  {
    id: 'harambe-jungle-brawl',
    index: '08',
    title: 'Harambe: Jungle Brawl',
    liveUrl: 'https://playharambe.fun/',
    repoUrl: 'https://github.com/kungFuDOOM/harambe-escape',
    genre: 'Arcade Brawler',
    accent: '#22c55e',
    accentRgb: '34, 197, 94',
    accentVec3: [34 / 255, 197 / 255, 94 / 255],
    accentInk: '#050b07',
    tagline: 'Retro side-scrolling beat em up: escape the zoo and brawl to the jungle.',
  },
  {
    id: 'scaper',
    index: '09',
    title: 'Scaper',
    liveUrl: 'https://kungfudoom.github.io/scapr/',
    repoUrl: 'https://github.com/kungFuDOOM/scapr',
    genre: 'Browser MMO-Lite',
    accent: '#10b981',
    accentRgb: '16, 185, 129',
    accentVec3: [16 / 255, 185 / 255, 129 / 255],
    accentInk: '#050b09',
    tagline: 'Chop, mine and fish for XP in a stylized low-poly city at dusk.',
  },
  {
    id: 'title-tbd-honr',
    index: '10',
    title: 'TITLE TBD (Honr)',
    liveUrl: 'https://kungfudoom.github.io/honr/',
    repoUrl: 'https://github.com/kungFuDOOM/honr',
    genre: 'Melee Dueler',
    accent: '#f43f5e',
    accentRgb: '244, 63, 94',
    accentVec3: [244 / 255, 63 / 255, 94 / 255],
    accentInk: '#ffffff',
    tagline: 'Directional melee duels: lock on, match stances, parry and break guard.',
  },
  {
    id: 'birds-with-guns',
    index: '11',
    title: 'Birds with Guns',
    liveUrl: 'https://kungfudoom.github.io/birds-with-guns/',
    repoUrl: 'https://github.com/kungFuDOOM/birds-with-guns',
    genre: 'Top-Down Shooter',
    accent: '#fb923c',
    accentRgb: '251, 146, 60',
    accentVec3: [251 / 255, 146 / 255, 60 / 255],
    accentInk: '#07080d',
    tagline: 'Fast top-down shooter: you are the hawk, and the birds brought guns.',
  },
];
