(function (global) {
  const LS = (global.LaserSamurai = global.LaserSamurai || {});

  LS.WORLD = {
    WIDTH: 1280,
    HEIGHT: 720,
    GROUND_Y: 610,
  };

  LS.LEVELS = [
    {
      id: 1,
      name: 'NEON STREET',
      difficulty: 'Beginner',
      diffRank: 1,
      description: 'Rain-slicked cyberpunk avenue. Learn to block slow laser shots and strike exposed enemies.',
      mechanics: {
        projectileSpeed: 350,
        perfectWindow: 0.24,
        openingDuration: 1.85,
        attackCadenceMult: 0.95,
        enemyHpMult: 1.0,
        conveyorSpeed: 0,
        arenaHazard: null,
      },
      theme: {
        style: 'street',
        skyTop: '#060919',
        skyBottom: '#131b3a',
        accent: '#00f0ff',
        secondary: '#ff2a85',
        groundColor: '#0c1122',
        gridColor: 'rgba(0, 240, 255, 0.28)',
      },
      platforms: [
        { x: 160, y: 470, w: 210, h: 16 },
        { x: 910, y: 470, w: 210, h: 16 },
      ],
      waves: [
        {
          banner: 'BLOCK THE LASER SHOT (K) & COUNTERATTACK (J)',
          enemies: [{ type: 'drone', x: 980, y: 400 }],
        },
        {
          banner: 'INCOMING CYBER NINJA & DRONE',
          enemies: [
            { type: 'ninja', x: 1020 },
            { type: 'drone', x: 260, y: 380 },
          ],
        },
        {
          banner: 'MINI-BOSS: STREET ENFORCER MK-I',
          isBoss: true,
          enemies: [{ type: 'boss_enforcer', x: 980 }],
        },
      ],
    },
    {
      id: 2,
      name: 'CYBER FACTORY',
      difficulty: 'Easy-Medium',
      diffRank: 2,
      description: 'Automated robotics plant with active conveyor floors, dual-attacking units, and faster bolts.',
      mechanics: {
        projectileSpeed: 430,
        perfectWindow: 0.21,
        openingDuration: 1.48,
        attackCadenceMult: 1.15,
        enemyHpMult: 1.15,
        conveyorSpeed: 42,
        arenaHazard: 'conveyor',
      },
      theme: {
        style: 'factory',
        skyTop: '#0d090a',
        skyBottom: '#261410',
        accent: '#ff9f1c',
        secondary: '#00f0ff',
        groundColor: '#16141a',
        gridColor: 'rgba(255, 159, 28, 0.28)',
      },
      platforms: [
        { x: 140, y: 485, w: 230, h: 16 },
        { x: 525, y: 395, w: 230, h: 16 },
        { x: 910, y: 485, w: 230, h: 16 },
      ],
      waves: [
        {
          banner: 'SIMULTANEOUS DRONE VOLLEY',
          enemies: [
            { type: 'drone', x: 240, y: 360, burst: 2 },
            { type: 'drone', x: 1030, y: 360, burst: 2 },
          ],
        },
        {
          banner: 'FACTORY ASSEMBLY AMBUSH',
          enemies: [
            { type: 'ninja', x: 220 },
            { type: 'ninja', x: 1040 },
            { type: 'drone', x: 640, y: 290, burst: 2 },
          ],
        },
        {
          banner: 'MINI-BOSS: FORGE WARDEN',
          isBoss: true,
          enemies: [{ type: 'boss_warden', x: 960 }],
        },
      ],
    },
    {
      id: 3,
      name: 'SHADOW DISTRICT',
      difficulty: 'Medium-Hard',
      diffRank: 3,
      description: 'Hologram-lit backstreets. Multi-directional spreads and agile ninjas demand sharp parries.',
      mechanics: {
        projectileSpeed: 510,
        perfectWindow: 0.185,
        openingDuration: 1.22,
        attackCadenceMult: 1.32,
        enemyHpMult: 1.28,
        conveyorSpeed: 0,
        arenaHazard: 'holo_rain',
      },
      theme: {
        style: 'district',
        skyTop: '#070414',
        skyBottom: '#1c0f38',
        accent: '#d946ef',
        secondary: '#22d3ee',
        groundColor: '#0c081a',
        gridColor: 'rgba(217, 70, 239, 0.3)',
      },
      platforms: [
        { x: 110, y: 470, w: 210, h: 16 },
        { x: 420, y: 365, w: 180, h: 16 },
        { x: 680, y: 365, w: 180, h: 16 },
        { x: 960, y: 470, w: 210, h: 16 },
      ],
      waves: [
        {
          banner: 'FLANKING SHADOW STRIKERS',
          enemies: [
            { type: 'ninja', x: 180, aggressive: true },
            { type: 'ninja', x: 1100, aggressive: true },
            { type: 'drone', x: 960, y: 310, spread: 3 },
          ],
        },
        {
          banner: 'CROSSFIRE PROTOCOL',
          enemies: [
            { type: 'drone', x: 200, y: 300, spread: 3 },
            { type: 'drone', x: 1080, y: 300, spread: 3 },
            { type: 'elite', x: 980 },
          ],
        },
        {
          banner: 'MID-BOSS: PHANTOM KUNOICHI',
          isBoss: true,
          enemies: [{ type: 'boss_kunoichi', x: 1020 }],
        },
      ],
    },
    {
      id: 4,
      name: 'NEON FORTRESS',
      difficulty: 'Hard',
      diffRank: 4,
      description: 'Heavily fortified laser citadel. Elite Samurai, tight counter windows, and security beams.',
      mechanics: {
        projectileSpeed: 585,
        perfectWindow: 0.165,
        openingDuration: 1.0,
        attackCadenceMult: 1.5,
        enemyHpMult: 1.42,
        conveyorSpeed: 0,
        arenaHazard: 'security_beams',
      },
      theme: {
        style: 'fortress',
        skyTop: '#050b14',
        skyBottom: '#0f2338',
        accent: '#00ff9d',
        secondary: '#ff3366',
        groundColor: '#09131d',
        gridColor: 'rgba(0, 255, 157, 0.28)',
      },
      platforms: [
        { x: 180, y: 475, w: 240, h: 16 },
        { x: 520, y: 360, w: 240, h: 16 },
        { x: 860, y: 475, w: 240, h: 16 },
      ],
      waves: [
        {
          banner: 'CITADEL ELITE GUARD',
          enemies: [
            { type: 'elite', x: 980 },
            { type: 'drone', x: 240, y: 290, spread: 3 },
            { type: 'drone', x: 1060, y: 290, spread: 3 },
          ],
        },
        {
          banner: 'FORTRESS LOCKDOWN',
          enemies: [
            { type: 'elite', x: 240 },
            { type: 'elite', x: 1040 },
            { type: 'ninja', x: 860, aggressive: true },
          ],
        },
        {
          banner: 'BOSS: AEGIS SENTINEL',
          isBoss: true,
          enemies: [{ type: 'boss_aegis', x: 980 }],
        },
      ],
    },
    {
      id: 5,
      name: 'SAMURAI FINAL ARENA',
      difficulty: 'Extreme',
      diffRank: 5,
      description: 'Orbital Neo-Edo shrine. Master perfect blocks to survive the 3-phase battle against Shogun Zero.',
      mechanics: {
        projectileSpeed: 660,
        perfectWindow: 0.15,
        openingDuration: 0.86,
        attackCadenceMult: 1.68,
        enemyHpMult: 1.55,
        conveyorSpeed: 0,
        arenaHazard: 'aurora_lightning',
      },
      theme: {
        style: 'arena',
        skyTop: '#09030e',
        skyBottom: '#2b091c',
        accent: '#ffd166',
        secondary: '#ff2a85',
        groundColor: '#120814',
        gridColor: 'rgba(255, 209, 102, 0.32)',
      },
      platforms: [
        { x: 150, y: 465, w: 210, h: 16 },
        { x: 920, y: 465, w: 210, h: 16 },
      ],
      waves: [
        {
          banner: 'IMPERIAL VANGUARD',
          enemies: [
            { type: 'elite', x: 960 },
            { type: 'elite', x: 250 },
            { type: 'drone', x: 640, y: 270, spread: 3 },
          ],
        },
        {
          banner: 'FINAL BOSS: SHOGUN ZERO',
          isBoss: true,
          enemies: [{ type: 'boss_shogun', x: 1000 }],
        },
      ],
    },
  ];
})(window);
