/**
 * Main game controller for G0432: Crystal Cavern.
 * Manages state transitions, manual keyboard input, physics loop,
 * collision detection, level unlocking, and HUD/overlay updates.
 */
(function (global) {
  const {
    rectsOverlap,
    circleRectOverlap,
    ParticleSystem,
    Player,
    drawBackground,
    drawPlatform,
    drawCrystal,
    drawOrb,
    drawSwitch,
    drawGate,
    drawSpikes,
    drawMover,
    drawFallingRock,
    drawCheckpoint,
    drawPortal
  } = global.CrystalEntities;

  const STORAGE_KEY = 'crystal_cavern_g0432_v1';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const VIEW_W = canvas.width;
  const VIEW_H = canvas.height;

  // UI Elements
  const hud = document.getElementById('hud');
  const footerControls = document.getElementById('footer-controls');
  const hudLevel = document.getElementById('hud-level');
  const hudLives = document.getElementById('hud-lives');
  const hudCrystals = document.getElementById('hud-crystals');
  const hudEnergyFill = document.getElementById('hud-energy-fill');
  const hudEnergyText = document.getElementById('hud-energy-text');
  const hudScore = document.getElementById('hud-score');
  const hudTimer = document.getElementById('hud-timer');
  const hudBanner = document.getElementById('hud-banner');

  const screens = {
    MENU: document.getElementById('screen-menu'),
    LEVEL_SELECT: document.getElementById('screen-levels'),
    PAUSED: document.getElementById('screen-pause'),
    LEVEL_COMPLETE: document.getElementById('screen-complete'),
    GAME_OVER: document.getElementById('screen-gameover'),
    VICTORY: document.getElementById('screen-victory')
  };

  // Ambient background motes
  const motes = Array.from({ length: 42 }, (_, i) => ({
    x: (i * 97) % VIEW_W,
    y: 45 + ((i * 61) % (VIEW_H - 110)),
    r: 1.2 + (i % 3) * 0.75,
    speed: 0.7 + (i % 4) * 0.35,
    phase: i * 0.8,
    parallax: 0.15 + (i % 4) * 0.08
  }));

  function loadProgress() {
    const fallback = { unlockedLevel: 1, bestScores: { 1: 0, 2: 0, 3: 0 }, totalBest: 0 };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.min(3, Math.max(1, Number(parsed.unlockedLevel) || 1)),
        bestScores: {
          1: Number(parsed.bestScores?.[1]) || 0,
          2: Number(parsed.bestScores?.[2]) || 0,
          3: Number(parsed.bestScores?.[3]) || 0
        },
        totalBest: Number(parsed.totalBest) || 0
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveProgress(prog) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prog));
    } catch (_) {}
  }

  let progress = loadProgress();
  let state = 'MENU'; // MENU | LEVEL_SELECT | PLAYING | PAUSED | LEVEL_COMPLETE | GAME_OVER | VICTORY
  let currentLevelId = 1;
  let world = null;
  let globalTime = 0;
  let lastFrame = performance.now();

  const keys = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpPressed: false
  };

  function showOnlyScreen(screenKey) {
    Object.entries(screens).forEach(([k, el]) => {
      if (k === screenKey) el.classList.remove('hidden');
      else el.classList.add('hidden');
    });
  }

  function setGameState(nextState) {
    state = nextState;
    const inGame = nextState === 'PLAYING' || nextState === 'PAUSED' || nextState === 'LEVEL_COMPLETE' || nextState === 'GAME_OVER' || nextState === 'VICTORY';
    hud.classList.toggle('hidden', !inGame);
    footerControls.classList.toggle('hidden', !inGame);

    if (nextState === 'PLAYING') {
      showOnlyScreen(null);
    } else {
      showOnlyScreen(nextState);
      if (nextState === 'MENU') refreshMenuUI();
      if (nextState === 'LEVEL_SELECT') refreshLevelSelectUI();
    }
  }

  function refreshMuteButtons() {
    const muted = global.CrystalAudio.muted;
    const hudBtn = document.getElementById('btn-hud-mute');
    const menuBtn = document.getElementById('btn-menu-mute');
    hudBtn.textContent = muted ? '🔇' : '🔊';
    menuBtn.textContent = muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
  }

  function refreshMenuUI() {
    document.getElementById('menu-best-score').textContent = progress.totalBest;
    document.getElementById('menu-unlocked-count').textContent = `${progress.unlockedLevel} / 3`;
    refreshMuteButtons();
  }

  function refreshLevelSelectUI() {
    for (let id = 1; id <= 3; id++) {
      const card = document.getElementById(`btn-level-${id}`);
      const badge = document.getElementById(`badge-level-${id}`);
      const best = document.getElementById(`best-level-${id}`);
      const unlocked = id <= progress.unlockedLevel;

      card.disabled = !unlocked;
      badge.textContent = unlocked ? 'UNLOCKED' : '🔒 LOCKED';
      badge.className = `lock-badge ${unlocked ? 'unlocked' : 'locked'}`;
      best.textContent = progress.bestScores[id] > 0 ? `Best: ${progress.bestScores[id]}` : 'Best: —';
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mins = String(Math.floor(s / 60)).padStart(2, '0');
    const secs = String(s % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }

  function cloneLevelState(levelId) {
    const tpl = global.CRYSTAL_LEVELS[levelId];
    const platforms = tpl.platforms.map((p) => ({
      ...p,
      state: 'solid',
      timer: 0
    }));
    const crystals = tpl.crystals.map((c) => ({ ...c, collected: false }));
    const orbs = tpl.orbs.map((o) => ({ ...o, collected: false }));
    const switches = tpl.switches.map((s) => ({ ...s, activated: false }));
    const gates = tpl.gates.map((g) => ({ ...g, open: false, openProgress: 0 }));
    const movers = tpl.movers.map((m) => ({
      ...m,
      dir: 1,
      angle: 0
    }));
    const fallingRocks = tpl.fallingRocks.map((fr) => ({
      ...fr,
      y: fr.startY,
      vy: 0,
      state: 'hanging',
      timer: fr.phase || 0
    }));
    const checkpoints = tpl.checkpoints.map((cp) => ({ ...cp, active: false }));

    return {
      tpl,
      player: new Player(tpl.spawn.x, tpl.spawn.y),
      respawnPoint: { x: tpl.spawn.x, y: tpl.spawn.y },
      platforms,
      crystals,
      orbs,
      switches,
      gates,
      spikes: tpl.spikes.map((sp) => ({ ...sp })),
      movers,
      fallingRocks,
      checkpoints,
      portal: { ...tpl.portal },
      particles: new ParticleSystem(),
      lives: tpl.lives,
      maxLives: tpl.lives,
      crystalsCollected: 0,
      requiredCrystals: tpl.requiredCrystals,
      energy: tpl.energy.max,
      score: 0,
      elapsed: 0,
      portalOpen: false,
      cameraX: 0,
      cameraY: 0,
      shakeTimer: 0,
      bannerTimer: 0,
      bannerText: '',
      bannerKind: ''
    };
  }

  function showBanner(text, kind = '', duration = 3.2) {
    if (!world) return;
    world.bannerText = text;
    world.bannerKind = kind;
    world.bannerTimer = duration;
  }

  function startLevel(levelId) {
    if (levelId > progress.unlockedLevel) return;
    currentLevelId = levelId;
    world = cloneLevelState(levelId);
    keys.left = false;
    keys.right = false;
    keys.jumpHeld = false;
    keys.jumpPressed = false;
    updateHud();
    setGameState('PLAYING');
    if (levelId === 1) {
      showBanner('Collect all 5 glowing crystals and reach the Exit Portal!', '', 5);
    } else if (levelId === 2) {
      showBanner('Activate Rune Switches [E] & watch your Aether Energy!', 'warning', 4.5);
    } else {
      showBanner('Final Depth: Gather 15 crystals before Aether runs dry!', 'warning', 4.5);
    }
  }

  function updateHud() {
    if (!world) return;
    const tpl = world.tpl;
    hudLevel.textContent = `${tpl.id} - ${tpl.difficultyLabel}`;

    // Lives icons
    hudLives.innerHTML = '';
    for (let i = 0; i < Math.max(0, world.maxLives); i++) {
      const span = document.createElement('span');
      span.className = `heart-icon ${i < world.lives ? 'alive' : 'lost'}`;
      span.textContent = '♥';
      hudLives.appendChild(span);
    }

    hudCrystals.textContent = `${Number(world.crystalsCollected).toLocaleString()} / ${Number(world.requiredCrystals).toLocaleString()}`;
    hudScore.textContent = Number(world.score).toLocaleString();
    hudTimer.textContent = formatTime(Math.max(0, world.elapsed));

    if (tpl.energy.enabled) {
      const pct = tpl.energy.max > 0 ? Math.max(0, Math.min(100, (world.energy / tpl.energy.max) * 100)) : 0;
      hudEnergyFill.style.width = `${pct.toFixed(1)}%`;
      hudEnergyFill.classList.toggle('low', pct < 25);
      hudEnergyText.textContent = `${Math.ceil(pct)}%`;
    } else {
      hudEnergyFill.style.width = '100%';
      hudEnergyFill.classList.remove('low');
      hudEnergyText.textContent = '∞';
    }

    // Banner priority: temporary alert > tutorial hint
    let activeBanner = '';
    let activeKind = '';
    if (world.bannerTimer > 0 && world.bannerText) {
      activeBanner = world.bannerText;
      activeKind = world.bannerKind;
    } else if (world.portalOpen) {
      activeBanner = `All ${world.requiredCrystals} crystals collected! Enter the Exit Portal!`;
      activeKind = 'highlight';
    } else if (tpl.tutorialHints) {
      const px = world.player.x;
      const hint = tpl.tutorialHints.find((h) => px >= h.xMin && px < h.xMax);
      if (hint) activeBanner = hint.text;
    }

    if (activeBanner) {
      hudBanner.textContent = activeBanner;
      hudBanner.className = `hud-banner ${activeKind}`;
      hudBanner.classList.remove('hidden');
    } else {
      hudBanner.classList.add('hidden');
    }
  }

  function hurtPlayer(reasonText, forceBypassInvuln = false) {
    if (!world || state !== 'PLAYING') return;
    const p = world.player;
    if (!forceBypassInvuln && p.invulnTimer > 0) return;

    world.lives -= 1;
    world.shakeTimer = 0.28;
    global.CrystalAudio.playHit();
    world.particles.emit(p.x + p.w / 2, p.y + p.h / 2, '#ff5c7c', 18, 190, 0.55, 4);

    if (world.lives <= 0) {
      world.lives = 0;
      updateHud();
      triggerGameOver(reasonText || 'You lost all your lives in the cavern.');
      return;
    }

    // Restore crumbling platforms so player can cleanly traverse again
    for (const plat of world.platforms) {
      if (plat.kind === 'crumble') {
        plat.state = 'solid';
        plat.timer = 0;
      }
    }
    if (world.tpl.energy.enabled) {
      world.energy = world.tpl.energy.max;
    }
    p.respawn(world.respawnPoint.x, world.respawnPoint.y);
    showBanner(`${reasonText} (${world.lives} ${world.lives === 1 ? 'life' : 'lives'} left)`, 'warning', 2.4);
    updateHud();
  }

  function triggerGameOver(reason) {
    global.CrystalAudio.playGameOver();
    document.getElementById('gameover-reason').textContent = reason;
    document.getElementById('gameover-crystals').textContent = `${Number(world.crystalsCollected).toLocaleString()} / ${Number(world.requiredCrystals).toLocaleString()}`;
    document.getElementById('gameover-score').textContent = String(world.score);
    setGameState('GAME_OVER');
  }

  function completeCurrentLevel() {
    const livesBonus = world.lives * 250;
    const timeBonus = Math.max(0, Math.round((150 - world.elapsed) * 5));
    const energyBonus = world.tpl.energy.enabled ? Math.round(world.energy * 3) : 0;
    const totalBonus = livesBonus + timeBonus + energyBonus;
    world.score += totalBonus;
    updateHud();

    // Update progression & unlocks
    if (currentLevelId < 3 && progress.unlockedLevel < currentLevelId + 1) {
      progress.unlockedLevel = currentLevelId + 1;
    }
    if (world.score > progress.bestScores[currentLevelId]) {
      progress.bestScores[currentLevelId] = world.score;
    }
    progress.totalBest = Math.max(
      progress.totalBest,
      progress.bestScores[1] + progress.bestScores[2] + progress.bestScores[3],
      world.score
    );
    saveProgress(progress);

    if (currentLevelId === 3) {
      global.CrystalAudio.playVictory();
      document.getElementById('victory-crystals').textContent = `${Number(world.crystalsCollected).toLocaleString()} / ${Number(world.requiredCrystals).toLocaleString()}`;
      document.getElementById('victory-time').textContent = formatTime(world.elapsed);
      document.getElementById('victory-score').textContent = String(world.score);
      document.getElementById('victory-best').textContent = String(progress.bestScores[3]);
      setGameState('VICTORY');
    } else {
      global.CrystalAudio.playLevelClear();
      document.getElementById('complete-title').textContent = `Level ${currentLevelId} Complete!`;
      document.getElementById('complete-unlock-msg').textContent =
        currentLevelId === 1
          ? 'Level 2 – Medium (Runic Chasm) is now unlocked!'
          : 'Level 3 – Hard (Abyssal Heart) is now unlocked!';
      document.getElementById('complete-crystals').textContent = `${Number(world.crystalsCollected).toLocaleString()} / ${Number(world.requiredCrystals).toLocaleString()}`;
      document.getElementById('complete-time').textContent = formatTime(world.elapsed);
      document.getElementById('complete-bonus').textContent = `+${totalBonus}`;
      document.getElementById('complete-score').textContent = String(world.score);
      setGameState('LEVEL_COMPLETE');
    }
  }

  function tryActivateSwitch() {
    if (!world || state !== 'PLAYING') return;
    const px = world.player.x + world.player.w / 2;
    const py = world.player.y + world.player.h / 2;

    for (const sw of world.switches) {
      if (sw.activated) continue;
      const dist = Math.hypot(px - sw.x, py - (sw.y + 12));
      if (dist <= 64) {
        sw.activated = true;
        const gate = world.gates.find((g) => g.id === sw.targetId);
        if (gate) {
          gate.open = true;
        }
        world.score += 150;
        global.CrystalAudio.playSwitch();
        world.particles.emit(sw.x, sw.y + 8, '#3ef0a8', 18, 160, 0.6, 3.8);
        showBanner(`${sw.label} activated! Stone gate unlocked!`, 'highlight', 2.6);
        return;
      }
    }
  }

  function updateWorld(dt) {
    const tpl = world.tpl;
    world.elapsed += dt;
    if (world.bannerTimer > 0) world.bannerTimer = Math.max(0, world.bannerTimer - dt);
    if (world.shakeTimer > 0) world.shakeTimer = Math.max(0, world.shakeTimer - dt);

    // Energy drain (Levels 2 & 3)
    if (tpl.energy.enabled) {
      world.energy -= tpl.energy.drainPerSec * dt;
      if (world.energy <= 0) {
        world.energy = 0;
        hurtPlayer('Aether Energy depleted!', true);
        return;
      }
    }

    // Update crumbling platforms
    for (const plat of world.platforms) {
      if (plat.kind !== 'crumble') continue;
      if (plat.state === 'shaking') {
        plat.timer += dt;
        if (Math.random() < 0.35) {
          world.particles.emit(plat.x + Math.random() * plat.w, plat.y + plat.h, '#b86bff', 1, 40, 0.35, 2.2);
        }
        if (plat.timer >= plat.crumbleDelay) {
          plat.state = 'fallen';
          plat.timer = 0;
          world.particles.emit(plat.x + plat.w / 2, plat.y + plat.h / 2, '#9a6bff', 12, 120, 0.45, 3);
        }
      } else if (plat.state === 'fallen') {
        plat.timer += dt;
        if (plat.timer >= plat.respawnDelay) {
          plat.state = 'solid';
          plat.timer = 0;
          world.particles.emit(plat.x + plat.w / 2, plat.y + plat.h / 2, '#6cf7ff', 8, 80, 0.4, 2.5);
        }
      }
    }

    // Update gates
    for (const g of world.gates) {
      if (g.open && g.openProgress < 1) {
        g.openProgress = Math.min(1, g.openProgress + dt * 2.2);
      }
    }

    // Build list of currently solid obstacles
    const solids = [];
    for (const p of world.platforms) {
      if (p.kind !== 'crumble' || p.state !== 'fallen') {
        solids.push(p);
      }
    }
    for (const g of world.gates) {
      if (g.openProgress < 0.85) {
        solids.push({ x: g.x, y: g.y, w: g.w, h: g.h * (1 - g.openProgress) });
      }
    }

    // Update player
    const landedOn = world.player.update(
      dt,
      keys,
      solids,
      tpl.worldWidth,
      world.particles,
      () => {
        global.CrystalAudio.playJump();
        if (tpl.energy.enabled && tpl.energy.jumpCost > 0) {
          world.energy = Math.max(0, world.energy - tpl.energy.jumpCost);
        }
      }
    );
    keys.jumpPressed = false;

    if (landedOn && landedOn.kind === 'crumble' && landedOn.state === 'solid') {
      landedOn.state = 'shaking';
      landedOn.timer = 0;
    }

    const pRect = world.player.getRect();
    const pcx = world.player.x + world.player.w / 2;
    const pcy = world.player.y + world.player.h / 2;

    // Warn player if touching a closed gate
    for (const g of world.gates) {
      if (!g.open && Math.abs(pcx - (g.x + g.w / 2)) < 48 && Math.abs(pcy - (g.y + g.h / 2)) < 80) {
        if (world.bannerTimer <= 0) {
          showBanner('Sealed stone gate! Find the Rune Switch and press [E].', 'warning', 2.0);
        }
      }
    }

    // Abyss fall check
    if (world.player.y > tpl.worldHeight + 45) {
      hurtPlayer('Fell into the cavern abyss!', true);
      return;
    }

    // Collect crystals
    const crystalPoints = currentLevelId === 1 ? 100 : currentLevelId === 2 ? 125 : 150;
    for (let i = 0; i < world.crystals.length; i++) {
      const c = world.crystals[i];
      if (c.collected) continue;
      if (circleRectOverlap(c.x, c.y, 17, pRect)) {
        c.collected = true;
        world.crystalsCollected += 1;
        world.score += crystalPoints;
        if (tpl.energy.enabled) {
          world.energy = Math.min(tpl.energy.max, world.energy + tpl.energy.crystalRestore);
        }
        global.CrystalAudio.playCrystal(world.crystalsCollected - 1);
        const burstColor = c.color === 'purple' ? '#d988ff' : c.color === 'blue' ? '#63a4ff' : '#4df5ff';
        world.particles.emit(c.x, c.y, burstColor, 16, 165, 0.55, 3.6);

        if (!world.portalOpen && world.crystalsCollected >= world.requiredCrystals) {
          world.portalOpen = true;
          global.CrystalAudio.playPortalOpen();
          showBanner(`All ${world.requiredCrystals} crystals collected! Enter the Exit Portal!`, 'highlight', 4.5);
        }
      }
    }

    // Collect Aether Orbs
    for (const orb of world.orbs) {
      if (orb.collected) continue;
      if (circleRectOverlap(orb.x, orb.y, 16, pRect)) {
        orb.collected = true;
        world.score += 50;
        if (tpl.energy.enabled) {
          world.energy = Math.min(tpl.energy.max, world.energy + tpl.energy.orbRestore);
        }
        global.CrystalAudio.playEnergy();
        world.particles.emit(orb.x, orb.y, '#4ff7b5', 14, 140, 0.5, 3.4);
      }
    }

    // Activate checkpoints
    for (const cp of world.checkpoints) {
      if (!cp.active && Math.abs(pcx - cp.x) < 34 && Math.abs((world.player.y + world.player.h) - cp.y) < 48) {
        cp.active = true;
        world.respawnPoint = { x: cp.x - world.player.w / 2, y: cp.y - world.player.h - 4 };
        world.particles.emit(cp.x, cp.y - 34, '#38e8ff', 12, 110, 0.45, 3);
        showBanner('Checkpoint lit!', '', 1.8);
      }
    }

    // Update & collide with moving obstacles
    for (const m of world.movers) {
      m.x += m.dir * m.speed * dt;
      if (m.x >= m.maxX) {
        m.x = m.maxX;
        m.dir = -1;
      } else if (m.x <= m.minX) {
        m.x = m.minX;
        m.dir = 1;
      }
      m.angle += (m.dir * m.speed * dt) / m.r;
      if (circleRectOverlap(m.x, m.y, m.r - 2, pRect)) {
        hurtPlayer(m.kind === 'sentinel' ? 'Struck by an Arcane Sentinel!' : 'Hit by a rolling boulder!');
        if (state !== 'PLAYING') return;
      }
    }

    // Update & collide with falling rocks
    for (const fr of world.fallingRocks) {
      fr.timer += dt;
      if (fr.state === 'hanging') {
        if (fr.timer >= fr.cycle * 0.55) {
          fr.state = 'warning';
          fr.timer = 0;
        }
      } else if (fr.state === 'warning') {
        if (Math.random() < 0.35) {
          world.particles.emit(fr.x + (Math.random() - 0.5) * 14, fr.y + fr.r, '#d1a3b8', 1, 35, 0.35, 2);
        }
        if (fr.timer >= 0.72) {
          fr.state = 'falling';
          fr.vy = 40;
          fr.timer = 0;
          global.CrystalAudio.playRockFall();
        }
      } else if (fr.state === 'falling') {
        fr.vy = Math.min(720, fr.vy + 1100 * dt);
        fr.y += fr.vy * dt;
        if (circleRectOverlap(fr.x, fr.y, fr.r - 2, pRect)) {
          hurtPlayer('Crushed by a falling stalactite!');
          if (state !== 'PLAYING') return;
        }
        if (fr.y + fr.r >= fr.maxY) {
          fr.state = 'shattered';
          fr.timer = 0;
          world.particles.emit(fr.x, fr.maxY, '#ff809b', 10, 130, 0.42, 3);
        }
      } else if (fr.state === 'shattered') {
        if (fr.timer >= 1.1) {
          fr.state = 'hanging';
          fr.y = fr.startY;
          fr.vy = 0;
          fr.timer = 0;
        }
      }
    }

    // Spikes collision
    for (const sp of world.spikes) {
      const hitBox = { x: sp.x + 4, y: sp.y + 5, w: sp.w - 8, h: sp.h - 5 };
      if (rectsOverlap(pRect, hitBox)) {
        hurtPlayer('Pierced by crystal spikes!');
        if (state !== 'PLAYING') return;
      }
    }

    // Exit Portal collision
    if (world.portalOpen && rectsOverlap(pRect, world.portal)) {
      completeCurrentLevel();
      return;
    }

    world.particles.update(dt);

    // Smooth camera follow clamped to world bounds
    const targetCamX = Math.max(0, Math.min(tpl.worldWidth - VIEW_W, pcx - VIEW_W * 0.42));
    const targetCamY = Math.max(0, Math.min(tpl.worldHeight - VIEW_H, pcy - VIEW_H * 0.55));
    world.cameraX += (targetCamX - world.cameraX) * Math.min(1, dt * 8);
    world.cameraY += (targetCamY - world.cameraY) * Math.min(1, dt * 8);

    updateHud();
  }

  function renderWorld() {
    if (!world) {
      // Idle attractive cavern backdrop for Menu / Level Select
      const previewLevel = global.CRYSTAL_LEVELS[1];
      drawBackground(ctx, VIEW_W, VIEW_H, globalTime * 18, previewLevel, globalTime, motes);
      return;
    }

    const shakeX = world.shakeTimer > 0 ? (Math.random() - 0.5) * 10 : 0;
    const shakeY = world.shakeTimer > 0 ? (Math.random() - 0.5) * 10 : 0;

    drawBackground(ctx, VIEW_W, VIEW_H, world.cameraX, world.tpl, globalTime, motes);

    ctx.save();
    ctx.translate(-world.cameraX + shakeX, -world.cameraY + shakeY);

    // Platforms
    for (const plat of world.platforms) {
      drawPlatform(ctx, plat, world.tpl, globalTime);
    }

    // Gates
    for (const gate of world.gates) {
      drawGate(ctx, gate);
    }

    // Checkpoints
    for (const cp of world.checkpoints) {
      drawCheckpoint(ctx, cp, cp.active, globalTime);
    }

    // Exit Portal
    drawPortal(ctx, world.portal, world.portalOpen, globalTime);

    // Switches
    const pcx = world.player.x + world.player.w / 2;
    const pcy = world.player.y + world.player.h / 2;
    for (const sw of world.switches) {
      const near = Math.hypot(pcx - sw.x, pcy - (sw.y + 12)) <= 64;
      drawSwitch(ctx, sw, near, globalTime);
    }

    // Spikes
    for (const sp of world.spikes) {
      drawSpikes(ctx, sp);
    }

    // Collectibles
    for (const c of world.crystals) {
      drawCrystal(ctx, c, globalTime);
    }
    for (const o of world.orbs) {
      drawOrb(ctx, o, globalTime);
    }

    // Hazards
    for (const m of world.movers) {
      drawMover(ctx, m, globalTime);
    }
    for (const fr of world.fallingRocks) {
      drawFallingRock(ctx, fr);
    }

    // Player & particles
    world.player.draw(ctx, globalTime);
    world.particles.draw(ctx);

    ctx.restore();
  }

  function gameLoop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    globalTime += dt;

    if (state === 'PLAYING' && world) {
      updateWorld(dt);
    }
    renderWorld();
    requestAnimationFrame(gameLoop);
  }

  // Keyboard Controls
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
    if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      if (!keys.jumpHeld) keys.jumpPressed = true;
      keys.jumpHeld = true;
    }

    if (e.repeat) return;

    if (code === 'KeyE' && state === 'PLAYING') {
      tryActivateSwitch();
    } else if (code === 'KeyP') {
      if (state === 'PLAYING') {
        global.CrystalAudio.playUiClick();
        setGameState('PAUSED');
      } else if (state === 'PAUSED') {
        global.CrystalAudio.playUiClick();
        setGameState('PLAYING');
      }
    } else if (code === 'KeyR') {
      if (state === 'PLAYING' || state === 'PAUSED' || state === 'GAME_OVER') {
        global.CrystalAudio.playUiClick();
        startLevel(currentLevelId);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
    if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') keys.jumpHeld = false;
  });

  window.addEventListener('blur', () => {
    keys.left = false;
    keys.right = false;
    keys.jumpHeld = false;
  });

  // Button Event Wiring
  function bindClick(id, fn) {
    document.getElementById(id).addEventListener('click', () => {
      global.CrystalAudio.playUiClick();
      fn();
    });
  }

  bindClick('btn-play-now', () => startLevel(1));
  bindClick('btn-open-levels', () => setGameState('LEVEL_SELECT'));
  bindClick('btn-levels-back', () => setGameState('MENU'));

  for (let id = 1; id <= 3; id++) {
    bindClick(`btn-level-${id}`, () => startLevel(id));
  }

  bindClick('btn-reset-progress', () => {
    progress = { unlockedLevel: 1, bestScores: { 1: 0, 2: 0, 3: 0 }, totalBest: 0 };
    saveProgress(progress);
    refreshLevelSelectUI();
    refreshMenuUI();
  });

  bindClick('btn-hud-pause', () => {
    if (state === 'PLAYING') setGameState('PAUSED');
    else if (state === 'PAUSED') setGameState('PLAYING');
  });
  bindClick('btn-hud-restart', () => startLevel(currentLevelId));
  bindClick('btn-hud-mute', () => {
    global.CrystalAudio.toggleMute();
    refreshMuteButtons();
  });
  bindClick('btn-menu-mute', () => {
    global.CrystalAudio.toggleMute();
    refreshMuteButtons();
  });

  bindClick('btn-pause-resume', () => setGameState('PLAYING'));
  bindClick('btn-pause-restart', () => startLevel(currentLevelId));
  bindClick('btn-pause-levels', () => setGameState('LEVEL_SELECT'));
  bindClick('btn-pause-menu', () => setGameState('MENU'));

  bindClick('btn-complete-next', () => startLevel(Math.min(3, currentLevelId + 1)));
  bindClick('btn-complete-replay', () => startLevel(currentLevelId));
  bindClick('btn-complete-levels', () => setGameState('LEVEL_SELECT'));
  bindClick('btn-complete-menu', () => setGameState('MENU'));

  bindClick('btn-gameover-restart', () => startLevel(currentLevelId));
  bindClick('btn-gameover-levels', () => setGameState('LEVEL_SELECT'));
  bindClick('btn-gameover-menu', () => setGameState('MENU'));

  bindClick('btn-victory-replay', () => startLevel(3));
  bindClick('btn-victory-levels', () => setGameState('LEVEL_SELECT'));
  bindClick('btn-victory-menu', () => setGameState('MENU'));

  // Expose minimal read-only debug/test hook for verification without interfering with gameplay
  global.__CRYSTAL_CAVERN__ = {
    getState: () => state,
    getLevelId: () => currentLevelId,
    getProgress: () => ({ ...progress, bestScores: { ...progress.bestScores } }),
    getWorldSnapshot: () =>
      world
        ? {
            player: { x: world.player.x, y: world.player.y, vx: world.player.vx, vy: world.player.vy, onGround: world.player.onGround },
            lives: world.lives,
            crystalsCollected: world.crystalsCollected,
            requiredCrystals: world.requiredCrystals,
            energy: world.energy,
            score: world.score,
            portalOpen: world.portalOpen,
            switches: world.switches.map((s) => ({ id: s.id, x: s.x, y: s.y, activated: s.activated })),
            crystals: world.crystals.map((c) => ({ id: c.id, x: c.x, y: c.y, collected: c.collected })),
            movers: world.movers.map((m) => ({ x: m.x, y: m.y, r: m.r })),
            fallingRocks: world.fallingRocks.map((f) => ({ x: f.x, y: f.y, state: f.state }))
          }
        : null
  };

  refreshMenuUI();
  refreshLevelSelectUI();
  setGameState('MENU');
  requestAnimationFrame(gameLoop);
})(window);

// Format numeric game values safely.
function formatGameNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toLocaleString() : '0';
}