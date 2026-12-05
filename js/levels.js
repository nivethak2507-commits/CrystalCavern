/**
 * Handcrafted level definitions for G0432: Crystal Cavern.
 * Each level has a distinct cavern layout, palette, crystal set, obstacles,
 * checkpoints, and difficulty tuning.
 */
(function (global) {
  const LEVELS = {
    1: {
      id: 1,
      name: 'Whispering Grotto',
      difficultyLabel: 'EASY',
      worldWidth: 2120,
      worldHeight: 640,
      lives: 3,
      requiredCrystals: 5,
      spawn: { x: 80, y: 492 },
      energy: {
        enabled: false,
        max: 100,
        drainPerSec: 0,
        jumpCost: 0,
        crystalRestore: 0,
        orbRestore: 0
      },
      palette: {
        bgTop: '#070b1e',
        bgBottom: '#12183a',
        cavernFar: '#0e1330',
        cavernMid: '#151c45',
        rockTop: '#31447a',
        rockBody: '#1a2347',
        rockEdge: '#59d2ff',
        ambientGlow: 'rgba(56, 232, 255, 0.08)'
      },
      tutorialHints: [
        { xMin: 0, xMax: 580, text: 'Move with A / D or Arrow Keys • Jump with Space / W / ↑ • Collect 5 Crystals!' },
        { xMin: 580, xMax: 1220, text: 'Leap over crystal spikes and gather glowing gems along the ledges.' },
        { xMin: 1220, xMax: 2120, text: 'Avoid the slow patrolling boulder and reach the Exit Portal once all 5 crystals are yours!' }
      ],
      platforms: [
        // Main starting floor
        { x: 0, y: 540, w: 580, h: 120, kind: 'solid' },
        // Elevated tutorial ledge
        { x: 250, y: 460, w: 160, h: 24, kind: 'solid' },
        // Second cavern floor
        { x: 680, y: 540, w: 480, h: 120, kind: 'solid' },
        // High platform above spikes
        { x: 810, y: 455, w: 160, h: 24, kind: 'solid' },
        // Ascending steps
        { x: 1120, y: 465, w: 160, h: 24, kind: 'solid' },
        { x: 1340, y: 395, w: 200, h: 24, kind: 'solid' },
        // Lower boulder floor
        { x: 1240, y: 540, w: 440, h: 120, kind: 'solid' },
        // Step up to exit sanctuary (no overhang over Ground 3)
        { x: 1720, y: 460, w: 120, h: 24, kind: 'solid' },
        // Exit sanctuary
        { x: 1880, y: 460, w: 240, h: 200, kind: 'solid' }
      ],
      crystals: [
        { id: 'l1c1', x: 330, y: 422, color: 'cyan' },
        { id: 'l1c2', x: 890, y: 417, color: 'blue' },
        { id: 'l1c3', x: 1440, y: 357, color: 'purple' },
        { id: 'l1c4', x: 1590, y: 502, color: 'cyan' },
        { id: 'l1c5', x: 1935, y: 422, color: 'blue' }
      ],
      orbs: [],
      switches: [],
      gates: [],
      spikes: [
        { x: 865, y: 518, w: 50, h: 22 }
      ],
      movers: [
        { x: 1380, y: 506, r: 17, minX: 1305, maxX: 1525, speed: 68, kind: 'boulder' }
      ],
      fallingRocks: [],
      checkpoints: [
        { x: 730, y: 540 },
        { x: 1270, y: 540 }
      ],
      portal: { x: 2020, y: 386, w: 54, h: 74 }
    },

    2: {
      id: 2,
      name: 'Runic Chasm',
      difficultyLabel: 'MEDIUM',
      worldWidth: 2800,
      worldHeight: 700,
      lives: 3,
      requiredCrystals: 10,
      spawn: { x: 70, y: 532 },
      energy: {
        enabled: true,
        max: 100,
        drainPerSec: 2.4,
        jumpCost: 1.4,
        crystalRestore: 15,
        orbRestore: 38
      },
      palette: {
        bgTop: '#0b0820',
        bgBottom: '#1a123b',
        cavernFar: '#140f33',
        cavernMid: '#1f184a',
        rockTop: '#4c3880',
        rockBody: '#221a45',
        rockEdge: '#b86bff',
        ambientGlow: 'rgba(184, 107, 255, 0.09)'
      },
      tutorialHints: [
        { xMin: 0, xMax: 640, text: 'Watch your Aether Energy! Crystals & glowing Orbs recharge it. Unstable ledges crumble quickly!' },
        { xMin: 640, xMax: 1560, text: 'Climb to the Rune Switch and press [E] to unlock the sealed stone gate below.' }
      ],
      platforms: [
        // Start plateau
        { x: 0, y: 580, w: 380, h: 140, kind: 'solid' },
        // Crumbling bridge 1
        { x: 460, y: 550, w: 110, h: 22, kind: 'crumble', crumbleDelay: 0.7, respawnDelay: 2.8 },
        // Mid-west plateau
        { x: 650, y: 520, w: 260, h: 180, kind: 'solid' },
        { x: 720, y: 435, w: 140, h: 22, kind: 'solid' },
        // Ascent to Switch A
        { x: 890, y: 440, w: 120, h: 22, kind: 'solid' },
        { x: 1060, y: 370, w: 200, h: 24, kind: 'solid' },
        // Barrier ceiling above Gate A (connects to cave roof)
        { x: 1265, y: 0, w: 58, h: 450, kind: 'solid' },
        // Central floor under Gate A
        { x: 980, y: 570, w: 580, h: 150, kind: 'solid' },
        // Crumble over abyss
        { x: 1640, y: 540, w: 110, h: 22, kind: 'crumble', crumbleDelay: 0.65, respawnDelay: 2.8 },
        // Mid cavern island
        { x: 1830, y: 500, w: 240, h: 200, kind: 'solid' },
        // Upper east branch to Switch B
        { x: 2130, y: 435, w: 120, h: 22, kind: 'solid' },
        { x: 2310, y: 375, w: 110, h: 22, kind: 'crumble', crumbleDelay: 0.85, respawnDelay: 2.5 },
        { x: 2475, y: 325, w: 240, h: 24, kind: 'solid' },
        // Lower east floor & exit vault
        { x: 2130, y: 570, w: 670, h: 150, kind: 'solid' },
        // Vault roof & right cave wall sealing exit behind Gate B
        { x: 2475, y: 349, w: 325, h: 111, kind: 'solid' },
        { x: 2760, y: 0, w: 40, h: 700, kind: 'solid' }
      ],
      crystals: [
        { id: 'l2c1', x: 255, y: 542, color: 'cyan' },
        { id: 'l2c2', x: 515, y: 510, color: 'blue' },
        { id: 'l2c3', x: 790, y: 397, color: 'purple' },
        { id: 'l2c4', x: 1105, y: 332, color: 'cyan' },
        { id: 'l2c5', x: 1390, y: 500, color: 'blue' },
        { id: 'l2c6', x: 1950, y: 410, color: 'purple' },
        { id: 'l2c7', x: 2365, y: 336, color: 'cyan' },
        { id: 'l2c8', x: 2525, y: 287, color: 'blue' },
        { id: 'l2c9', x: 2285, y: 532, color: 'purple' },
        { id: 'l2c10', x: 2610, y: 532, color: 'cyan' }
      ],
      orbs: [
        { id: 'l2o1', x: 1220, y: 332 },
        { id: 'l2o2', x: 1505, y: 532 },
        { id: 'l2o3', x: 2585, y: 287 },
        { id: 'l2o4', x: 2450, y: 532 }
      ],
      switches: [
        { id: 'swA', x: 1165, y: 332, targetId: 'gateA', label: 'West Rune' },
        { id: 'swB', x: 2655, y: 287, targetId: 'gateB', label: 'Sanctum Rune' }
      ],
      gates: [
        { id: 'gateA', x: 1280, y: 450, w: 28, h: 120 },
        { id: 'gateB', x: 2520, y: 460, w: 28, h: 110 }
      ],
      spikes: [
        { x: 1365, y: 548, w: 50, h: 22 }
      ],
      movers: [
        { x: 790, y: 486, r: 17, minX: 725, maxX: 880, speed: 105, kind: 'boulder' },
        { x: 1965, y: 466, r: 16, minX: 1905, maxX: 2045, speed: 118, kind: 'sentinel' },
        { x: 2290, y: 536, r: 17, minX: 2170, maxX: 2425, speed: 128, kind: 'boulder' }
      ],
      fallingRocks: [],
      checkpoints: [
        { x: 685, y: 520 },
        { x: 1855, y: 500 }
      ],
      portal: { x: 2690, y: 496, w: 54, h: 74 }
    },

    3: {
      id: 3,
      name: 'Abyssal Heart',
      difficultyLabel: 'HARD',
      worldWidth: 3300,
      worldHeight: 740,
      lives: 2,
      requiredCrystals: 15,
      spawn: { x: 65, y: 552 },
      energy: {
        enabled: true,
        max: 100,
        drainPerSec: 3.6,
        jumpCost: 2.0,
        crystalRestore: 10,
        orbRestore: 32
      },
      palette: {
        bgTop: '#110617',
        bgBottom: '#240c29',
        cavernFar: '#1b0924',
        cavernMid: '#2b1038',
        rockTop: '#6e2d6b',
        rockBody: '#2b1133',
        rockEdge: '#ff66a3',
        ambientGlow: 'rgba(255, 92, 160, 0.09)'
      },
      tutorialHints: [
        { xMin: 0, xMax: 600, text: 'Final Depth: 2 Lives & Strict Aether! Watch ceiling dust for falling stalactites.' }
      ],
      platforms: [
        // Start ledge
        { x: 0, y: 600, w: 340, h: 140, kind: 'solid' },
        // Crumble 1
        { x: 420, y: 555, w: 100, h: 20, kind: 'crumble', crumbleDelay: 0.5, respawnDelay: 2.5 },
        // Platform 2 (falling rock + boulder)
        { x: 600, y: 515, w: 320, h: 225, kind: 'solid' },
        // Ascent to Switch 1
        { x: 940, y: 445, w: 110, h: 20, kind: 'solid' },
        { x: 1130, y: 375, w: 220, h: 22, kind: 'solid' },
        // Lower Floor 1 + Vault wall over Gate 1 (connects to cave roof)
        { x: 920, y: 600, w: 640, h: 140, kind: 'solid' },
        { x: 1360, y: 0, w: 200, h: 490, kind: 'solid' },
        // Abyssal crossing
        { x: 1640, y: 565, w: 100, h: 20, kind: 'crumble', crumbleDelay: 0.62, respawnDelay: 2.5 },
        { x: 1825, y: 515, w: 100, h: 20, kind: 'crumble', crumbleDelay: 0.62, respawnDelay: 2.5 },
        // Mid cavern island
        { x: 2005, y: 495, w: 360, h: 245, kind: 'solid' },
        // Upper North ascent to Switch 2
        { x: 2385, y: 420, w: 110, h: 20, kind: 'solid' },
        { x: 2555, y: 350, w: 105, h: 20, kind: 'crumble', crumbleDelay: 0.62, respawnDelay: 2.5 },
        { x: 2720, y: 290, w: 230, h: 22, kind: 'solid' },
        // Lower Abyssal Bridge & Final Vault
        { x: 2430, y: 575, w: 870, h: 165, kind: 'solid' },
        // Vault roof & solid right rock walls blocking bypass over Gate 2 / Gate 3
        { x: 2720, y: 312, w: 230, h: 158, kind: 'solid' },
        { x: 2950, y: 0, w: 350, h: 470, kind: 'solid' },
        { x: 3260, y: 0, w: 40, h: 740, kind: 'solid' }
      ],
      crystals: [
        { id: 'l3c1', x: 230, y: 562, color: 'cyan' },
        { id: 'l3c2', x: 470, y: 516, color: 'blue' },
        { id: 'l3c3', x: 785, y: 452, color: 'purple' },
        { id: 'l3c4', x: 1180, y: 336, color: 'cyan' },
        { id: 'l3c5', x: 1203, y: 518, color: 'blue' },
        { id: 'l3c6', x: 1460, y: 562, color: 'purple' },
        { id: 'l3c7', x: 1690, y: 526, color: 'cyan' },
        { id: 'l3c8', x: 1875, y: 476, color: 'blue' },
        { id: 'l3c9', x: 2195, y: 432, color: 'purple' },
        { id: 'l3c10', x: 2607, y: 312, color: 'cyan' },
        { id: 'l3c11', x: 2770, y: 252, color: 'blue' },
        { id: 'l3c12', x: 2510, y: 536, color: 'purple' },
        { id: 'l3c13', x: 2835, y: 516, color: 'cyan' },
        { id: 'l3c14', x: 2945, y: 516, color: 'blue' },
        { id: 'l3c15', x: 3130, y: 536, color: 'purple' }
      ],
      orbs: [
        { id: 'l3o1', x: 890, y: 478 },
        { id: 'l3o2', x: 1520, y: 562 },
        { id: 'l3o3', x: 2325, y: 458 },
        { id: 'l3o4', x: 2650, y: 536 },
        { id: 'l3o5', x: 2890, y: 536 }
      ],
      switches: [
        { id: 'sw1', x: 1290, y: 337, targetId: 'gate1', label: 'Seal I' },
        { id: 'sw2', x: 2890, y: 252, targetId: 'gate2', label: 'Seal II' },
        { id: 'sw3', x: 3015, y: 537, targetId: 'gate3', label: 'Heart Seal' }
      ],
      gates: [
        { id: 'gate1', x: 1380, y: 490, w: 28, h: 110 },
        { id: 'gate2', x: 2740, y: 470, w: 28, h: 105 },
        { id: 'gate3', x: 3055, y: 470, w: 28, h: 105 }
      ],
      spikes: [
        { x: 1170, y: 578, w: 66, h: 22 }
      ],
      movers: [
        { x: 760, y: 481, r: 17, minX: 675, maxX: 880, speed: 155, kind: 'boulder' },
        { x: 2180, y: 461, r: 17, minX: 2080, maxX: 2320, speed: 172, kind: 'sentinel' },
        { x: 2890, y: 541, r: 17, minX: 2795, maxX: 2990, speed: 182, kind: 'boulder' }
      ],
      fallingRocks: [
        { x: 735, startY: 85, maxY: 515, r: 16, cycle: 3.1, phase: 0.4 },
        { x: 2165, startY: 75, maxY: 495, r: 16, cycle: 2.9, phase: 1.5 },
        { x: 2565, startY: 95, maxY: 575, r: 16, cycle: 2.7, phase: 0.9 }
      ],
      checkpoints: [
        { x: 635, y: 515 },
        { x: 2040, y: 495 }
      ],
      portal: { x: 3200, y: 501, w: 54, h: 74 }
    }
  };

  global.CRYSTAL_LEVELS = LEVELS;
})(window);

// Validate level configuration before starting gameplay.
function isValidLevelConfig(level) {
    return Boolean(
        level &&
        Number.isFinite(Number(level.id)) &&
        Number(level.id) > 0 &&
        typeof level.difficultyLabel === 'string'
    );
}
// Return a safe crystal requirement for a level.
function getRequiredCrystalCount(level) {
    const count = Number(level?.requiredCrystals);
    return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}