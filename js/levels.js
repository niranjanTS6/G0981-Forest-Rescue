(function (FR) {
  'use strict';

  const GRID_COLS = 28;
  const GRID_ROWS = 18;
  const TILE_SIZE = 40;

  // Terrain legend:
  // '#' Dense Forest Tree (blocked, flammable)
  // '^' Rock / Cliff (blocked, non-flammable)
  // '~' River Water (blocked, non-flammable)
  // 'X' Collapsed Bridge / Roadblock (blocked)
  // '=' Dirt Trail / Safe Path (walkable, slow burn)
  // '.' Forest Clearing / Grass (walkable, flammable)
  // 'B' Bridge (walkable)

  const LEVELS = [
    // =========================================================
    // LEVEL 1 — FIRST RESPONSE (Easy / Tutorial)
    // =========================================================
    {
      id: 1,
      name: 'FIRST RESPONSE',
      difficulty: 'Easy / Tutorial',
      briefing: 'Training sector Alpha has isolated spot fires. Guide Unit Alpha to rescue both hikers and escort them to the Evacuation Zone.',
      objective: 'Learn movement, rescue both civilians [E], and escort them to the blue Evacuation Zone.',
      timeLimit: 0, // No timer
      wind: 'E',
      dynamicWind: false,
      fireSpreadEnabled: false,
      fireSpreadInterval: 999,
      waterEnabled: false,
      maxWater: 0,
      requireAllUnitsAtEvac: false,
      tutorial: true,
      map: [
        '############################',
        '#====......#####...........#',
        '#=...#.....#####...=====...#',
        '#=..###............=..#=...#',
        '#=...===....====...=...=...#',
        '#=.....======..=====...=...#',
        '#=..#.............##...=...#',
        '#======...#####...##...=...#',
        '#=====....#####........=...#',
        '#======.........====...=...#',
        '#=....====......#..=...=...#',
        '#=.......========..=====...#',
        '#=..###..=........##...=...#',
        '#=...=...=..###...##.......#',
        '#=...=====..###.......^^^..#',
        '#=..........#####.....^^^..#',
        '#====.......#####..........#',
        '############################'
      ],
      rescueStations: [{ x: 2, y: 7 }],
      evacZones: [{ id: 'evac-1', name: 'Evac Point Alpha', x: 2, y: 13, w: 2, h: 2 }],
      waterStations: [],
      units: [
        { id: 'unit-1', name: 'Alpha', x: 2, y: 8, color: '#FFD166', speed: 155, capacity: 2 }
      ],
      civilians: [
        { id: 'civ-1', name: 'Hiker Maya', x: 11, y: 4, condition: 'Sprained Ankle' },
        { id: 'civ-2', name: 'Ranger Leo', x: 23, y: 12, condition: 'Smoke Inhalation' }
      ],
      initialFires: [
        { x: 14, y: 7, state: 2 },
        { x: 15, y: 7, state: 2 },
        { x: 14, y: 8, state: 3 },
        { x: 15, y: 8, state: 2 },
        { x: 13, y: 9, state: 1 },
        { x: 16, y: 8, state: 1 }
      ],
      safeDetourTiles: [],
      obstacles: []
    },

    // =========================================================
    // LEVEL 2 — SPREADING WILDFIRE (Medium)
    // =========================================================
    {
      id: 2,
      name: 'SPREADING WILDFIRE',
      difficulty: 'Medium',
      briefing: 'A fast-moving wildfire is sweeping East across Pine Ridge. Rescue three stranded campers before escape trails are cut off.',
      objective: 'Rescue all 3 civilians before the advancing fire blocks your escape routes or time runs out.',
      timeLimit: 150,
      wind: 'E',
      dynamicWind: false,
      fireSpreadEnabled: true,
      fireSpreadInterval: 7.0,
      waterEnabled: false,
      maxWater: 0,
      requireAllUnitsAtEvac: false,
      tutorial: false,
      map: [
        '############################',
        '#==========================#',
        '#=..###....=====....###...=#',
        '#=...#.....=..##.....#....=#',
        '#=.......===..##..........=#',
        '#=..^^^..=..........###...=#',
        '#=..^^^..=..======..###...=#',
        '#=.......=..=....=........=#',
        '#======..====....=======..=#',
        '#=....=..............=....=#',
        '#=....====....####...=....=#',
        '#=.......=....####...====.=#',
        '#=..###..====...........=.=#',
        '#=...#......======......=.=#',
        '#=...............========.=#',
        '#=....####................=#',
        '#==========================#',
        '############################'
      ],
      rescueStations: [{ x: 2, y: 8 }],
      evacZones: [{ id: 'evac-1', name: 'West Base Evac', x: 2, y: 13, w: 2, h: 2 }],
      waterStations: [],
      units: [
        { id: 'unit-1', name: 'Alpha', x: 2, y: 9, color: '#FFD166', speed: 162, capacity: 3 }
      ],
      civilians: [
        { id: 'civ-1', name: 'Camper Nora', x: 12, y: 3, condition: 'Trapped on Ridge' },
        { id: 'civ-2', name: 'Scout Tariq', x: 25, y: 6, condition: 'Disoriented' },
        { id: 'civ-3', name: 'Botanist Lin', x: 20, y: 14, condition: 'Exhausted' }
      ],
      initialFires: [
        { x: 9, y: 8, state: 2 },
        { x: 9, y: 9, state: 3 },
        { x: 10, y: 9, state: 2 },
        { x: 11, y: 11, state: 2 },
        { x: 12, y: 11, state: 1 }
      ],
      safeDetourTiles: [
        { x: 13, y: 1 }, { x: 14, y: 1 }, { x: 15, y: 1 }
      ],
      obstacles: [
        { type: 'falling_tree', x: 15, y: 8, interval: 11, warnDuration: 3.5, activeDuration: 4.5, phase: 2 },
        { type: 'falling_tree', x: 16, y: 14, interval: 13, warnDuration: 3.5, activeDuration: 4.5, phase: 6 }
      ]
    },

    // =========================================================
    // LEVEL 3 — DIVIDED FOREST (Medium)
    // =========================================================
    {
      id: 3,
      name: 'DIVIDED FOREST',
      difficulty: 'Medium',
      briefing: 'The Clearwater River splits the forest. Coordinate Alpha and Bravo teams across intact bridges while dodging rolling timber.',
      objective: 'Switch between Alpha and Bravo [Q] to evacuate 4 civilians to either West or East Evacuation Zones.',
      timeLimit: 175,
      wind: 'SE',
      dynamicWind: false,
      fireSpreadEnabled: true,
      fireSpreadInterval: 7.5,
      waterEnabled: false,
      maxWater: 0,
      requireAllUnitsAtEvac: false,
      tutorial: false,
      map: [
        '############################',
        '#..========..~~..========..#',
        '#..=......=..~~..=......=..#',
        '#..=..##..BBBBBBBB..##..=..#',
        '#..=..##.....~~.....##..=..#',
        '#..====......~~......====..#',
        '#.....=......~~......=.....#',
        '#..====..^^^.~~.^^^..====..#',
        '#..=.....^^^.~~.^^^.....=..#',
        '#..======....XX....======..#',
        '#..=.........~~.........=..#',
        '#..=..####...~~...####..=..#',
        '#..=..####...~~...####..=..#',
        '#..====......~~......====..#',
        '#.....BBBBBBBBBBBBBBBB.....#',
        '#..=.........~~.........=..#',
        '#..=========~~~~=========..#',
        '############################'
      ],
      rescueStations: [{ x: 2, y: 4 }, { x: 25, y: 13 }],
      evacZones: [
        { id: 'evac-w', name: 'West River Evac', x: 2, y: 13, w: 2, h: 2 },
        { id: 'evac-e', name: 'East Hill Evac', x: 24, y: 2, w: 2, h: 2 }
      ],
      waterStations: [],
      units: [
        { id: 'unit-1', name: 'Alpha', x: 3, y: 5, color: '#FFD166', speed: 162, capacity: 2 },
        { id: 'unit-2', name: 'Bravo', x: 24, y: 13, color: '#52E09B', speed: 162, capacity: 2 }
      ],
      civilians: [
        { id: 'civ-1', name: 'Lookout Sam', x: 9, y: 2, condition: 'Smoke Exposure' },
        { id: 'civ-2', name: 'Farmer Eli', x: 11, y: 12, condition: 'Injured Knee' },
        { id: 'civ-3', name: 'Photographer Ava', x: 19, y: 5, condition: 'Stranded' },
        { id: 'civ-4', name: 'Tracker Owen', x: 20, y: 15, condition: 'Dehydrated' }
      ],
      initialFires: [
        { x: 10, y: 8, state: 2 },
        { x: 11, y: 9, state: 3 },
        { x: 16, y: 9, state: 2 },
        { x: 17, y: 10, state: 1 },
        { x: 5, y: 10, state: 1 },
        { x: 22, y: 7, state: 1 }
      ],
      safeDetourTiles: [
        { x: 13, y: 3 }, { x: 14, y: 3 }
      ],
      obstacles: [
        { type: 'rolling_log', x1: 4, y1: 6, x2: 11, y2: 6, speed: 105 },
        { type: 'rolling_log', x1: 16, y1: 11, x2: 23, y2: 11, speed: 110 }
      ]
    },

    // =========================================================
    // LEVEL 4 — THE BURNING VALLEY (Hard)
    // =========================================================
    {
      id: 4,
      name: 'THE BURNING VALLEY',
      difficulty: 'Hard',
      briefing: 'Wildfire encircles Ashwood Valley. Use Water Supply Stations to temporarily suppress flames on chokepoints and evacuate all 5 civilians.',
      objective: 'Use Water [Space] to suppress blocking fires, refill at Water Stations, and evacuate all 5 civilians.',
      timeLimit: 185,
      wind: 'W',
      dynamicWind: false,
      fireSpreadEnabled: true,
      fireSpreadInterval: 6.8,
      waterEnabled: true,
      maxWater: 100,
      requireAllUnitsAtEvac: false,
      tutorial: false,
      map: [
        '############################',
        '#..=====================...#',
        '#..=.......###.........=...#',
        '#..=..^^^..###..====...=...#',
        '#..=..^^^.......=..=.......#',
        '#..=====...======..======..#',
        '#......=............=......#',
        '#..===.======..======..==..#',
        '#..=....................=..#',
        '#..=..====..====..====..=..#',
        '#..=..=..............=..=..#',
        '#..====..####..####..====..#',
        '#........####..####........#',
        '#..=====........========...#',
        '#..=...........=.......=...#',
        '#..=..^^^......=..###..=...#',
        '#..=====================...#',
        '############################'
      ],
      rescueStations: [{ x: 2, y: 8 }],
      evacZones: [{ id: 'evac-1', name: 'Valley Command Evac', x: 2, y: 10, w: 2, h: 2 }],
      waterStations: [
        { id: 'water-1', name: 'West Hydrant', x: 7, y: 8 },
        { id: 'water-2', name: 'East Tank', x: 18, y: 9 }
      ],
      units: [
        { id: 'unit-1', name: 'Alpha', x: 3, y: 8, color: '#FFD166', speed: 166, capacity: 3 },
        { id: 'unit-2', name: 'Bravo', x: 4, y: 13, color: '#52E09B', speed: 166, capacity: 2 }
      ],
      civilians: [
        { id: 'civ-1', name: 'Geologist Mia', x: 9, y: 2, condition: 'Trapped' },
        { id: 'civ-2', name: 'Surveyor Ben', x: 17, y: 4, condition: 'Burns' },
        { id: 'civ-3', name: 'Pilot Zoe', x: 24, y: 8, condition: 'Concussion' },
        { id: 'civ-4', name: 'Medic Kai', x: 23, y: 14, condition: 'Smoke Exposure' },
        { id: 'civ-5', name: 'Camper Jude', x: 12, y: 15, condition: 'Exhausted' }
      ],
      initialFires: [
        { x: 14, y: 5, state: 2 },
        { x: 15, y: 5, state: 2 },
        { x: 20, y: 8, state: 2 },
        { x: 15, y: 13, state: 2 },
        { x: 16, y: 13, state: 3 },
        { x: 10, y: 13, state: 1 }
      ],
      safeDetourTiles: [
        { x: 14, y: 1 }, { x: 15, y: 1 }
      ],
      obstacles: [
        { type: 'falling_tree', x: 9, y: 5, interval: 10, warnDuration: 3.2, activeDuration: 4.0, phase: 1 },
        { type: 'falling_tree', x: 21, y: 11, interval: 11, warnDuration: 3.2, activeDuration: 4.0, phase: 5 },
        { type: 'collapsed_road', x: 14, y: 9 }
      ]
    },

    // =========================================================
    // LEVEL 5 — FINAL EVACUATION (Hard / Final Challenge)
    // =========================================================
    {
      id: 5,
      name: 'FINAL EVACUATION',
      difficulty: 'Hard / Final Challenge',
      briefing: 'Catastrophic multi-front wildfire with shifting winds. Coordinate all 3 rescue teams, evacuate all 6 civilians, and bring every rescue team to an Evacuation Zone.',
      objective: 'Evacuate all 6 civilians AND return ALL 3 rescue teams safely to Evacuation Zones!',
      timeLimit: 215,
      wind: 'E',
      dynamicWind: true,
      windShiftInterval: 26,
      fireSpreadEnabled: true,
      fireSpreadInterval: 6.5,
      waterEnabled: true,
      maxWater: 120,
      requireAllUnitsAtEvac: true,
      tutorial: false,
      map: [
        '############################',
        '#..=========..~~..=========#',
        '#..=.......=..~~..=.......=#',
        '#..=..###..BBBBBBBB..###..=#',
        '#..=..###.....~~.....###..=#',
        '#..=====......~~......====.#',
        '#......=..^^^.~~.^^^..=....#',
        '#..===.======.XX.======.==.#',
        '#..=..........~~.........=.#',
        '#..=..======..~~..======.=.#',
        '#..=..=.......~~.......=.=.#',
        '#..====....BBBBBBBB....===.#',
        '#.....=.......~~......=....#',
        '#..====..###..~~..###.====.#',
        '#..=.....###..~~..###....=.#',
        '#..=..........~~.........=.#',
        '#..=========~~~~==========.#',
        '############################'
      ],
      rescueStations: [{ x: 2, y: 5 }, { x: 25, y: 8 }],
      evacZones: [
        { id: 'evac-nw', name: 'NW Helipad Evac', x: 2, y: 1, w: 2, h: 2 },
        { id: 'evac-se', name: 'SE Convoy Evac', x: 24, y: 14, w: 2, h: 2 }
      ],
      waterStations: [
        { id: 'water-1', name: 'West Cistern', x: 7, y: 9 },
        { id: 'water-2', name: 'East Pump', x: 20, y: 9 }
      ],
      units: [
        { id: 'unit-1', name: 'Alpha', x: 3, y: 4, color: '#FFD166', speed: 168, capacity: 2 },
        { id: 'unit-2', name: 'Bravo', x: 3, y: 14, color: '#52E09B', speed: 168, capacity: 2 },
        { id: 'unit-3', name: 'Charlie', x: 24, y: 8, color: '#FF9F68', speed: 168, capacity: 2 }
      ],
      civilians: [
        { id: 'civ-1', name: 'Ranger Cole', x: 8, y: 2, condition: 'Trapped' },
        { id: 'civ-2', name: 'Hiker Priya', x: 6, y: 15, condition: 'Asthma' },
        { id: 'civ-3', name: 'Observer Max', x: 9, y: 6, condition: 'Smoke Inhalation' },
        { id: 'civ-4', name: 'Engineer Rui', x: 16, y: 12, condition: 'Sprained Ankle' },
        { id: 'civ-5', name: 'Camper Tess', x: 21, y: 2, condition: 'Dehydrated' },
        { id: 'civ-6', name: 'Doctor Hana', x: 21, y: 11, condition: 'Cut Leg' }
      ],
      initialFires: [
        { x: 10, y: 7, state: 2 },
        { x: 11, y: 7, state: 3 },
        { x: 17, y: 7, state: 2 },
        { x: 18, y: 8, state: 2 },
        { x: 9, y: 13, state: 2 },
        { x: 19, y: 14, state: 2 },
        { x: 16, y: 4, state: 1 }
      ],
      safeDetourTiles: [
        { x: 14, y: 3 }, { x: 14, y: 11 }
      ],
      obstacles: [
        { type: 'falling_tree', x: 6, y: 7, interval: 10, warnDuration: 3.2, activeDuration: 4.0, phase: 2 },
        { type: 'falling_tree', x: 22, y: 5, interval: 11, warnDuration: 3.2, activeDuration: 4.0, phase: 6 },
        { type: 'rolling_log', x1: 4, y1: 12, x2: 11, y2: 12, speed: 112 },
        { type: 'rolling_log', x1: 16, y1: 6, x2: 23, y2: 6, speed: 112 }
      ]
    }
  ];

  FR.Levels = {
    GRID_COLS,
    GRID_ROWS,
    TILE_SIZE,
    LEVELS,
    getLevel(id) {
      return LEVELS.find(lvl => lvl.id === Number(id)) || LEVELS[0];
    }
  };
})(window.FR = window.FR || {});
