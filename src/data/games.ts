export type GameCategory =
  | 'All'
  | 'Action & FPS'
  | 'Arcade & Sports'
  | 'RPG & Survival'
  | 'Cozy & World';

export type GameDemoMode = 'iframe' | 'canvas';

export interface GameItem {
  id: string;
  cabinetNumber: string;
  title: string;
  url: string;
  repo: string;
  genre: string;
  category: Exclude<GameCategory, 'All'>;
  mode?: GameDemoMode;
  accent: string;
  accentSecondary: string;
  tags: string[];
  description: string;
  posterPattern: 'grid' | 'radial' | 'scan' | 'hex' | 'diagonal';
}

export const CATEGORIES: GameCategory[] = [
  'All',
  'Action & FPS',
  'Arcade & Sports',
  'RPG & Survival',
  'Cozy & World',
];

export const GITHUB_PROFILE_URL = 'https://github.com/kungFuDOOM';

export const GAMES: GameItem[] = [
  {
    id: 'poke-jam',
    cabinetNumber: '01',
    title: 'Poké Jam',
    url: 'https://pokejam.xyz/',
    repo: 'https://github.com/kungFuDOOM/PokeBasketball',
    genre: 'Sports & Arcade',
    category: 'Arcade & Sports',
    mode: 'canvas',
    accent: '#facc15',
    accentSecondary: '#f97316',
    tags: ['5v5 Basketball', 'Arcade', 'Draft'],
    description:
      'Draft five Pokémon and play full-court 5-on-5 arcade basketball with NBA Jam pace, dunks, shot meters, and type matchups.',
    posterPattern: 'diagonal',
  },
  {
    id: 'gauntlet-legends-remake',
    cabinetNumber: '02',
    title: 'Gauntlet Legends Remake',
    url: 'https://gauntletlegends.xyz/',
    repo: 'https://github.com/kungFuDOOM/gauntlet-legends-remake',
    genre: 'Action RPG',
    category: 'RPG & Survival',
    accent: '#f97316',
    accentSecondary: '#ef4444',
    tags: ['3D Dungeon', 'Classic Remake', 'Low Poly'],
    description:
      '3D browser remake of the 1998 arcade classic. Battle through torch-lit dungeons with an overhead camera, heroes, and monster waves.',
    posterPattern: 'hex',
  },
  {
    id: 'second-hand',
    cabinetNumber: '03',
    title: 'SECOND HAND',
    url: 'https://kungfudoom.github.io/second-hand/',
    repo: 'https://github.com/kungFuDOOM/second-hand',
    genre: 'Sci-Fi FPS',
    category: 'Action & FPS',
    accent: '#38bdf8',
    accentSecondary: '#6366f1',
    tags: ['3D FPS', 'Three.js', 'Time Shift'],
    description:
      'Military sci-fi 3D browser FPS built around an instant time-shift mechanic between sunlit 2411 Merrow and a sealed concrete ruin.',
    posterPattern: 'grid',
  },
  {
    id: 'bitcoin-vs-the-singularity',
    cabinetNumber: '04',
    title: 'BITCOIN vs THE SINGULARITY',
    url: 'https://playbvs.xyz/',
    repo: 'https://github.com/kungFuDOOM/bitcoin-singularity',
    genre: 'Co-op FPS',
    category: 'Action & FPS',
    accent: '#f59e0b',
    accentSecondary: '#ef4444',
    tags: ['3D FPS', '4P Co-op', 'Wave Shooter'],
    description:
      'Solo or four-player online co-op 3D FPS. Push north through a ruined city with your squad against ten waves of Singularity machines.',
    posterPattern: 'scan',
  },
  {
    id: 'drivegp',
    cabinetNumber: '05',
    title: 'DriveGP',
    url: 'https://drivegp.xyz/',
    repo: 'https://github.com/kungFuDOOM/drive',
    genre: 'Arcade Racing',
    category: 'Arcade & Sports',
    accent: '#ef4444',
    accentSecondary: '#f97316',
    tags: ['Pixel Art', 'Three.js', 'Open Wheel'],
    description:
      'Original pixel-art open-wheel arcade racing game built in Three.js with custom teams, tight corners, and fast circuit runs.',
    posterPattern: 'diagonal',
  },
  {
    id: 'nightloom',
    cabinetNumber: '06',
    title: 'NIGHTLOOM',
    url: 'https://kungfudoom.github.io/nightloom/',
    repo: 'https://github.com/kungFuDOOM/nightloom',
    genre: 'Open World Action',
    category: 'Action & FPS',
    accent: '#fbbf24',
    accentSecondary: '#a855f7',
    tags: ['Rope Swinging', '3D City', 'Custom GLSL'],
    description:
      'Open-world third-person rope-swinging in a painted city at night. Spin amber silk between towers, climb walls, and race checkpoints.',
    posterPattern: 'radial',
  },
  {
    id: 'mall-of-the-dead',
    cabinetNumber: '07',
    title: 'Mall of the Dead',
    url: 'https://kungfudoom.github.io/zombies/',
    repo: 'https://github.com/kungFuDOOM/zombies',
    genre: '90s Zombie Arcade',
    category: 'RPG & Survival',
    accent: '#dc2626',
    accentSecondary: '#f43f5e',
    tags: ['3D Co-op', 'Timed Choices', '90s Retro'],
    description:
      'Retro 90s 3D co-op mall zombie arcade game set on Black Friday 1994, mixing zombie survival with timed choices that carry consequences.',
    posterPattern: 'scan',
  },
  {
    id: 'below-the-line',
    cabinetNumber: '08',
    title: 'BELOW THE LINE',
    url: 'https://kungfudoom.github.io/below-the-line/',
    repo: 'https://github.com/kungFuDOOM/below-the-line',
    genre: 'Survival Horror',
    category: 'RPG & Survival',
    accent: '#06b6d4',
    accentSecondary: '#3b82f6',
    tags: ['Cave Diving', '3D Sandbox', 'Web Audio'],
    description:
      'Third-person diegetic cave-diving survival horror sandbox with underwater 3D caverns, BVH collision, and procedural Web Audio.',
    posterPattern: 'radial',
  },
  {
    id: 'harambe-jungle-brawl',
    cabinetNumber: '09',
    title: 'Harambe: Jungle Brawl',
    url: 'https://playharambe.fun/',
    repo: 'https://github.com/kungFuDOOM/harambe-escape',
    genre: 'Arcade Brawler',
    category: 'Arcade & Sports',
    accent: '#22c55e',
    accentSecondary: '#eab308',
    tags: ['Beat Em Up', 'Retro Arcade', 'Side Scroller'],
    description:
      'Retro side-scrolling arcade beat em up inspired by Turtles in Time. Escape the Cincinnati Zoo and brawl your way to the jungle.',
    posterPattern: 'diagonal',
  },
  {
    id: 'hushbell',
    cabinetNumber: '10',
    title: 'Hushbell',
    url: 'https://kungfudoom.github.io/comfy/',
    repo: 'https://github.com/kungFuDOOM/comfy',
    genre: 'Cozy Life Sim',
    category: 'Cozy & World',
    accent: '#a78bfa',
    accentSecondary: '#38bdf8',
    tags: ['Cozy', 'Island Village', 'Relaxing'],
    description:
      'Cozy original island village life-sim set on Sugarlily Isle. Wake the snowy island one small kindness at a time until the Hush Bell rings.',
    posterPattern: 'radial',
  },
  {
    id: 'scaper',
    cabinetNumber: '11',
    title: 'Scaper',
    url: 'https://kungfudoom.github.io/scapr/',
    repo: 'https://github.com/kungFuDOOM/scapr',
    genre: 'Browser MMO-Lite',
    category: 'Cozy & World',
    accent: '#10b981',
    accentSecondary: '#06b6d4',
    tags: ['3D Low Poly', 'Skilling', 'City RPG'],
    description:
      'Modern-day browser MMO-lite in a stylized low-poly city at dusk. Chop, mine, fish for XP, bank loot, meet townsfolk, and run errands.',
    posterPattern: 'hex',
  },
  {
    id: 'title-tbd-honr',
    cabinetNumber: '12',
    title: 'TITLE TBD (Honr)',
    url: 'https://kungfudoom.github.io/honr/',
    repo: 'https://github.com/kungFuDOOM/honr',
    genre: 'Melee Dueler',
    category: 'Action & FPS',
    accent: '#f43f5e',
    accentSecondary: '#fb923c',
    tags: ['3D Arena', 'Directional Combat', 'Best of 3'],
    description:
      '3D directional melee arena duel. Lock on, match stances, and trade lights, heavies, parries, and guard breaks in best-of-three bouts.',
    posterPattern: 'grid',
  },
  {
    id: 'birds-with-guns',
    cabinetNumber: '13',
    title: 'Birds with Guns',
    url: 'https://birds-with-guns.vercel.app/',
    repo: 'https://github.com/kungFuDOOM/birds-with-guns',
    genre: 'Top-Down Shooter',
    category: 'Action & FPS',
    accent: '#fb923c',
    accentSecondary: '#facc15',
    tags: ['Top Down', 'Arcade Action', 'Fast Paced'],
    description:
      'Fast top-down arcade shooter where you play as the hawk. The humans brought shotguns, and so did the birds.',
    posterPattern: 'scan',
  },
];
