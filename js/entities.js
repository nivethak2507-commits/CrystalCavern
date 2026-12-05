/**
 * Entities, physics helpers, particle system, and fantasy cave renderer
 * for G0432: Crystal Cavern.
 */
(function (global) {
  const PHYSICS = {
    GRAVITY: 1450,
    MAX_FALL: 780,
    MOVE_ACCEL: 2200,
    MOVE_DECEL: 2400,
    MAX_SPEED: 300,
    JUMP_VEL: -590,
    COYOTE_TIME: 0.11,
    JUMP_BUFFER: 0.12
  };

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function circleRectOverlap(cx, cy, cr, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  class ParticleSystem {
    constructor() {
      this.items = [];
    }

    emit(x, y, color, count = 10, speed = 130, life = 0.55, size = 3.5) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const mag = speed * (0.35 + Math.random() * 0.75);
        this.items.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - 25,
          color,
          life,
          maxLife: life,
          size: size * (0.65 + Math.random() * 0.7)
        });
      }
    }

    update(dt) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const p = this.items[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) {
          this.items.splice(i, 1);
        }
      }
    }

    draw(ctx) {
      for (const p of this.items) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  class Player {
    constructor(x, y) {
      this.w = 28;
      this.h = 42;
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.invulnTimer = 0;
      this.animTime = 0;
      this.capeWave = 0;
    }

    getRect() {
      return { x: this.x, y: this.y, w: this.w, h: this.h };
    }

    respawn(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.invulnTimer = 1.5;
    }

    update(dt, input, solids, worldWidth, particles, onJump) {
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

      // Horizontal input
      let dir = 0;
      if (input.left) dir -= 1;
      if (input.right) dir += 1;

      if (dir !== 0) {
        this.facing = dir;
        this.vx += dir * PHYSICS.MOVE_ACCEL * dt;
        if (Math.abs(this.vx) > PHYSICS.MAX_SPEED) {
          this.vx = dir * PHYSICS.MAX_SPEED;
        }
      } else {
        const decel = PHYSICS.MOVE_DECEL * dt;
        if (Math.abs(this.vx) <= decel) {
          this.vx = 0;
        } else {
          this.vx -= Math.sign(this.vx) * decel;
        }
      }

      // Coyote time & jump buffering
      if (this.onGround) {
        this.coyoteTimer = PHYSICS.COYOTE_TIME;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      if (input.jumpPressed) {
        this.jumpBuffer = PHYSICS.JUMP_BUFFER;
      } else {
        this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
      }

      if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
        this.vy = PHYSICS.JUMP_VEL;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBuffer = 0;
        particles.emit(this.x + this.w / 2, this.y + this.h, '#7ceeff', 7, 90, 0.35, 3);
        if (onJump) onJump();
      }

      // Variable jump height on release
      if (!input.jumpHeld && this.vy < -220) {
        this.vy *= Math.pow(0.25, dt * 8);
      }

      // Gravity
      this.vy = Math.min(PHYSICS.MAX_FALL, this.vy + PHYSICS.GRAVITY * dt);

      // Move X & resolve solid collisions
      this.x += this.vx * dt;
      if (this.x < 0) {
        this.x = 0;
        this.vx = 0;
      } else if (this.x + this.w > worldWidth) {
        this.x = worldWidth - this.w;
        this.vx = 0;
      }

      for (const s of solids) {
        if (!rectsOverlap(this, s)) continue;
        if (this.vx > 0) {
          this.x = s.x - this.w;
          this.vx = 0;
        } else if (this.vx < 0) {
          this.x = s.x + s.w;
          this.vx = 0;
        }
      }

      // Move Y & resolve solid collisions
      const wasOnGround = this.onGround;
      this.onGround = false;
      this.y += this.vy * dt;
      let landedPlatform = null;

      for (const s of solids) {
        if (!rectsOverlap(this, s)) continue;
        if (this.vy > 0) {
          this.y = s.y - this.h;
          this.vy = 0;
          this.onGround = true;
          landedPlatform = s;
        } else if (this.vy < 0) {
          this.y = s.y + s.h;
          this.vy = 0;
        }
      }

      if (!wasOnGround && this.onGround) {
        particles.emit(this.x + this.w / 2, this.y + this.h, '#9cc4ff', 5, 70, 0.28, 2.5);
      }

      this.animTime += dt * (Math.abs(this.vx) > 20 ? 11 : 3.5);
      this.capeWave += dt * 7;

      return landedPlatform;
    }

    draw(ctx, time) {
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.42;
      } else {
        ctx.save();
      }

      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2;

      // Soft explorer lantern aura
      const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
      aura.addColorStop(0, 'rgba(82, 234, 255, 0.24)');
      aura.addColorStop(1, 'rgba(82, 234, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.fill();

      const stride = this.onGround && Math.abs(this.vx) > 20 ? Math.sin(this.animTime) * 5 : 0;
      const bob = this.onGround ? Math.abs(Math.sin(this.animTime)) * -1.8 : -2;

      ctx.translate(cx, this.y + this.h);
      ctx.scale(this.facing, 1);

      // Flowing arcane scarf/cape
      const capeSwing = Math.sin(this.capeWave) * 3 - Math.min(10, Math.abs(this.vx) * 0.04);
      ctx.fillStyle = '#7c4dff';
      ctx.beginPath();
      ctx.moveTo(-4, -27 + bob);
      ctx.quadraticCurveTo(-17 + capeSwing, -20 + bob, -15 + capeSwing, -7 + bob);
      ctx.lineTo(-4, -12 + bob);
      ctx.closePath();
      ctx.fill();

      // Boots / legs
      ctx.fillStyle = '#1b254a';
      ctx.fillRect(-8 + stride * 0.6, -11, 6, 11);
      ctx.fillRect(2 - stride * 0.6, -11, 6, 11);

      // Torso tunic
      const tunicGrad = ctx.createLinearGradient(0, -30, 0, -10);
      tunicGrad.addColorStop(0, '#36b5ff');
      tunicGrad.addColorStop(1, '#2658b8');
      ctx.fillStyle = tunicGrad;
      ctx.beginPath();
      ctx.roundRect(-9, -29 + bob, 18, 19, 5);
      ctx.fill();

      // Glowing belt crystal
      ctx.fillStyle = '#6cf7ff';
      ctx.shadowColor = '#38e8ff';
      ctx.shadowBlur = 8;
      ctx.fillRect(-3, -17 + bob, 6, 4);
      ctx.shadowBlur = 0;

      // Head & explorer hood
      ctx.fillStyle = '#1f2b59';
      ctx.beginPath();
      ctx.arc(0, -34 + bob, 10.5, 0, Math.PI * 2);
      ctx.fill();

      // Hood brim / point
      ctx.fillStyle = '#33488a';
      ctx.beginPath();
      ctx.moveTo(-11, -33 + bob);
      ctx.quadraticCurveTo(0, -47 + bob, 10, -34 + bob);
      ctx.lineTo(-11, -33 + bob);
      ctx.fill();

      // Glowing visor / eyes
      ctx.fillStyle = '#0e142c';
      ctx.beginPath();
      ctx.roundRect(-2, -37 + bob, 10, 6, 3);
      ctx.fill();

      ctx.fillStyle = '#7bf5ff';
      ctx.shadowColor = '#38e8ff';
      ctx.shadowBlur = 6;
      ctx.fillRect(2, -35.5 + bob, 2.5, 3);
      ctx.fillRect(5.8, -35.5 + bob, 2.2, 3);
      ctx.shadowBlur = 0;

      // Tiny handheld crystal staff/lantern on forward side
      const lanternPulse = 0.8 + Math.sin(time * 6) * 0.2;
      ctx.strokeStyle = '#9aa8cc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -19 + bob);
      ctx.lineTo(12, -25 + bob);
      ctx.stroke();
      ctx.fillStyle = '#6cf7ff';
      ctx.shadowColor = '#38e8ff';
      ctx.shadowBlur = 10 * lanternPulse;
      ctx.beginPath();
      ctx.arc(12.5, -26 + bob, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  const CRYSTAL_STYLES = {
    cyan: { core: '#a8ffff', mid: '#2ce6ff', edge: '#0091c2', glow: 'rgba(44, 230, 255, 0.55)' },
    blue: { core: '#c2ddff', mid: '#4f8cff', edge: '#2349b8', glow: 'rgba(79, 140, 255, 0.55)' },
    purple: { core: '#f0c7ff', mid: '#c66bff', edge: '#7b26bf', glow: 'rgba(198, 107, 255, 0.55)' }
  };

  function drawBackground(ctx, width, height, cameraX, level, time, motes) {
    const pal = level.palette;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, pal.bgTop);
    sky.addColorStop(1, pal.bgBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Subtle cavern ceiling glow shafts
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const sx = ((i * 340 - cameraX * 0.15) % (width + 400)) - 120;
      const beam = ctx.createLinearGradient(sx, 0, sx + 80, height * 0.85);
      beam.addColorStop(0, pal.ambientGlow);
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 110, 0);
      ctx.lineTo(sx + 210, height * 0.85);
      ctx.lineTo(sx - 30, height * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Far parallax stalactites & rock pillars
    ctx.fillStyle = pal.cavernFar;
    for (let i = -1; i < 10; i++) {
      const px = i * 240 - ((cameraX * 0.22) % 240);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px + 95, 115 + (i % 3) * 28);
      ctx.lineTo(px + 190, 0);
      ctx.closePath();
      ctx.fill();

      // Distant background spires
      ctx.beginPath();
      ctx.moveTo(px + 40, height);
      ctx.lineTo(px + 115, height - (140 + ((i + 1) % 3) * 35));
      ctx.lineTo(px + 205, height);
      ctx.closePath();
      ctx.fill();
    }

    // Mid parallax rock silhouettes & faint distant crystal clusters
    ctx.fillStyle = pal.cavernMid;
    for (let i = -1; i < 8; i++) {
      const px = i * 310 - ((cameraX * 0.42) % 310);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px + 55, 78 + (i % 2) * 24);
      ctx.lineTo(px + 135, 0);
      ctx.closePath();
      ctx.fill();

      // Tiny background crystal silhouette
      const gx = px + 165;
      const gy = height - 85 - (i % 2) * 35;
      ctx.save();
      ctx.fillStyle = pal.ambientGlow;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 7, gy - 22);
      ctx.lineTo(gx + 14, gy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Ambient floating bioluminescent motes
    for (const m of motes) {
      const mx = ((m.x - cameraX * m.parallax) % width + width) % width;
      const my = m.y + Math.sin(time * m.speed + m.phase) * 12;
      const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2 + m.phase));
      ctx.fillStyle = `rgba(128, 240, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlatform(ctx, plat, level, time) {
    if (plat.kind === 'crumble') {
      if (plat.state === 'fallen') {
        // Faint outline showing where unstable ledge will reform
        ctx.save();
        ctx.strokeStyle = 'rgba(184, 107, 255, 0.25)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.strokeRect(plat.x + 1, plat.y + 1, plat.w - 2, plat.h - 2);
        ctx.restore();
        return;
      }

      const shakeX = plat.state === 'shaking' ? (Math.random() - 0.5) * 6 : 0;
      const shakeY = plat.state === 'shaking' ? (Math.random() - 0.5) * 3 : 0;
      ctx.save();
      ctx.translate(shakeX, shakeY);
      const grad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
      grad.addColorStop(0, plat.state === 'shaking' ? '#9e508b' : '#6f428a');
      grad.addColorStop(1, '#2b193d');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 6);
      ctx.fill();

      // Cracks & warning glow
      ctx.strokeStyle = plat.state === 'shaking' ? '#ff99c8' : '#c98aff';
      ctx.lineWidth = 2;
      ctx.strokeRect(plat.x + 1, plat.y + 1, plat.w - 2, plat.h - 2);
      ctx.beginPath();
      ctx.moveTo(plat.x + plat.w * 0.28, plat.y + 2);
      ctx.lineTo(plat.x + plat.w * 0.34, plat.y + plat.h * 0.65);
      ctx.moveTo(plat.x + plat.w * 0.68, plat.y + 2);
      ctx.lineTo(plat.x + plat.w * 0.62, plat.y + plat.h * 0.72);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Solid cave rock platform
    const pal = level.palette;
    const grad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + Math.min(plat.h, 80));
    grad.addColorStop(0, pal.rockTop);
    grad.addColorStop(0.28, pal.rockBody);
    grad.addColorStop(1, '#0c1026');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 5);
    ctx.fill();

    // Glowing crystalline top lip
    ctx.fillStyle = pal.rockEdge;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(plat.x + 2, plat.y, plat.w - 4, 3);
    ctx.globalAlpha = 1;

    // Subtle rock bevel lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let sx = plat.x + 36; sx < plat.x + plat.w - 16; sx += 48) {
      ctx.beginPath();
      ctx.moveTo(sx, plat.y + 6);
      ctx.lineTo(sx - 6, plat.y + Math.min(plat.h - 4, 20));
      ctx.stroke();
    }
  }

  function drawCrystal(ctx, crystal, time) {
    if (crystal.collected) return;
    const style = CRYSTAL_STYLES[crystal.color] || CRYSTAL_STYLES.cyan;
    const bobY = crystal.y + Math.sin(time * 3.6 + crystal.x * 0.03) * 5;
    const pulse = 0.85 + Math.sin(time * 5 + crystal.x * 0.05) * 0.15;

    ctx.save();
    // Outer radial glow
    const glow = ctx.createRadialGradient(crystal.x, bobY, 2, crystal.x, bobY, 28 * pulse);
    glow.addColorStop(0, style.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(crystal.x, bobY, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Faceted crystal body
    ctx.translate(crystal.x, bobY);
    ctx.shadowColor = style.mid;
    ctx.shadowBlur = 12;

    ctx.fillStyle = style.edge;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(10, -2);
    ctx.lineTo(7, 13);
    ctx.lineTo(0, 16);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-10, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = style.mid;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(7, -2);
    ctx.lineTo(0, 14);
    ctx.lineTo(-7, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = style.core;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(3.5, -2);
    ctx.lineTo(0, 8);
    ctx.lineTo(-3.5, -2);
    ctx.closePath();
    ctx.fill();

    // Orbiting sparkle dot
    const sx = Math.cos(time * 3 + crystal.x) * 13;
    const sy = Math.sin(time * 4 + crystal.y) * 9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawOrb(ctx, orb, time) {
    if (orb.collected) return;
    const bobY = orb.y + Math.cos(time * 4 + orb.x * 0.04) * 4;
    ctx.save();
    const glow = ctx.createRadialGradient(orb.x, bobY, 2, orb.x, bobY, 24);
    glow.addColorStop(0, 'rgba(62, 240, 168, 0.75)');
    glow.addColorStop(1, 'rgba(62, 240, 168, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(orb.x, bobY, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#a8ffe0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(orb.x, bobY, 13, 6, time * 2.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#4ff7b5';
    ctx.beginPath();
    ctx.arc(orb.x, bobY, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(orb.x - 2, bobY - 2, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSwitch(ctx, sw, nearPlayer, time) {
    ctx.save();
    // Base pedestal
    ctx.fillStyle = '#2d355e';
    ctx.fillRect(sw.x - 16, sw.y + 24, 32, 14);
    ctx.fillStyle = '#47548c';
    ctx.fillRect(sw.x - 12, sw.y + 18, 24, 6);

    // Crystal rune top
    const activeColor = sw.activated ? '#3ef0a8' : '#ffb84d';
    const glowColor = sw.activated ? 'rgba(62, 240, 168, 0.55)' : 'rgba(255, 184, 77, 0.45)';
    const glow = ctx.createRadialGradient(sw.x, sw.y + 8, 2, sw.x, sw.y + 8, 26);
    glow.addColorStop(0, glowColor);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y + 8, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = activeColor;
    ctx.shadowColor = activeColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(sw.x, sw.y - 2);
    ctx.lineTo(sw.x + 9, sw.y + 10);
    ctx.lineTo(sw.x, sw.y + 19);
    ctx.lineTo(sw.x - 9, sw.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    if (!sw.activated && nearPlayer) {
      const floatY = sw.y - 18 + Math.sin(time * 6) * 3;
      ctx.fillStyle = 'rgba(10, 14, 34, 0.9)';
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(sw.x - 42, floatY - 12, 84, 22, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#eef4ff';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('[E] Activate', sw.x, floatY - 1);
    }
    ctx.restore();
  }

  function drawGate(ctx, gate) {
    if (gate.openProgress >= 1) return;
    const visibleH = gate.h * (1 - gate.openProgress);
    ctx.save();
    const grad = ctx.createLinearGradient(gate.x, gate.y, gate.x + gate.w, gate.y);
    grad.addColorStop(0, '#36214f');
    grad.addColorStop(0.5, '#593482');
    grad.addColorStop(1, '#2a183f');
    ctx.fillStyle = grad;
    ctx.fillRect(gate.x, gate.y, gate.w, visibleH);

    // Glowing seal lines
    ctx.strokeStyle = '#ff9d5c';
    ctx.lineWidth = 2;
    ctx.strokeRect(gate.x + 2, gate.y + 2, gate.w - 4, Math.max(0, visibleH - 4));
    if (visibleH > 30) {
      ctx.fillStyle = '#ffbf69';
      ctx.beginPath();
      ctx.arc(gate.x + gate.w / 2, gate.y + visibleH / 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSpikes(ctx, spike) {
    ctx.save();
    const count = Math.max(2, Math.floor(spike.w / 14));
    const step = spike.w / count;
    for (let i = 0; i < count; i++) {
      const bx = spike.x + i * step;
      const grad = ctx.createLinearGradient(bx, spike.y, bx, spike.y + spike.h);
      grad.addColorStop(0, '#ff85a1');
      grad.addColorStop(1, '#8c1d4b');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx, spike.y + spike.h);
      ctx.lineTo(bx + step * 0.5, spike.y);
      ctx.lineTo(bx + step, spike.y + spike.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMover(ctx, m, time) {
    ctx.save();
    ctx.translate(m.x, m.y);
    if (m.kind === 'sentinel') {
      const pulse = 1 + Math.sin(time * 7) * 0.12;
      const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, m.r * 1.9);
      glow.addColorStop(0, 'rgba(255, 84, 130, 0.55)');
      glow.addColorStop(1, 'rgba(255, 84, 130, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, m.r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(time * 3.5);
      ctx.fillStyle = '#ff4d7d';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rad = i % 2 === 0 ? m.r * pulse : m.r * 0.56;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffd1df';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Rolling jagged rock boulder
      ctx.rotate(m.angle || 0);
      ctx.fillStyle = '#504a66';
      ctx.strokeStyle = '#ff7d6b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const rad = i % 2 === 0 ? m.r : m.r * 0.82;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFallingRock(ctx, fr) {
    if (fr.state === 'shattered') return;
    ctx.save();
    const shakeX = fr.state === 'warning' ? (Math.random() - 0.5) * 5 : 0;
    ctx.translate(fr.x + shakeX, fr.y);

    // Warning telegraph line below hanging rock
    if (fr.state === 'warning') {
      ctx.strokeStyle = 'rgba(255, 118, 118, 0.35)';
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, fr.r);
      ctx.lineTo(0, fr.maxY - fr.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = fr.state === 'warning' ? '#9e475c' : '#6b4c6e';
    ctx.strokeStyle = '#ff809b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-fr.r, -fr.r * 0.7);
    ctx.lineTo(fr.r, -fr.r * 0.7);
    ctx.lineTo(fr.r * 0.5, fr.r * 0.4);
    ctx.lineTo(0, fr.r * 1.25);
    ctx.lineTo(-fr.r * 0.5, fr.r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawCheckpoint(ctx, cp, active, time) {
    ctx.save();
    ctx.fillStyle = '#2c355c';
    ctx.fillRect(cp.x - 5, cp.y - 34, 10, 34);
    const col = active ? '#38e8ff' : '#525f8f';
    if (active) {
      const g = ctx.createRadialGradient(cp.x, cp.y - 38, 2, cp.x, cp.y - 38, 22);
      g.addColorStop(0, 'rgba(56, 232, 255, 0.6)');
      g.addColorStop(1, 'rgba(56, 232, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y - 38, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cp.x, cp.y - 38 + (active ? Math.sin(time * 5) * 2 : 0), 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPortal(ctx, portal, isOpen, time) {
    const cx = portal.x + portal.w / 2;
    const cy = portal.y + portal.h / 2;
    ctx.save();

    // Stone archway
    ctx.fillStyle = '#252c52';
    ctx.strokeStyle = isOpen ? '#38e8ff' : '#5c6794';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(portal.x, portal.y, portal.w, portal.h, [26, 26, 4, 4]);
    ctx.fill();
    ctx.stroke();

    if (isOpen) {
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
      glow.addColorStop(0, 'rgba(56, 232, 255, 0.85)');
      glow.addColorStop(0.5, 'rgba(184, 107, 255, 0.42)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fill();

      // Swirling inner vortex
      ctx.fillStyle = '#120f38';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, portal.w * 0.34, portal.h * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#7bf5ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, portal.w * 0.25, portal.h * 0.3, time * 2.5, 0, Math.PI * 1.5);
      ctx.stroke();

      ctx.fillStyle = '#baffdf';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT OPEN', cx, portal.y - 10 + Math.sin(time * 4) * 2);
    } else {
      ctx.fillStyle = '#10142b';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, portal.w * 0.32, portal.h * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8b97c2';
      ctx.font = 'bold 10px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SEALED', cx, portal.y - 8);
    }

    ctx.restore();
  }

  global.CrystalEntities = {
    PHYSICS,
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
  };
})(window);

// Check whether an entity has valid finite coordinates.
function hasValidEntityPosition(entity) {
    return Boolean(
        entity &&
        Number.isFinite(entity.x) &&
        Number.isFinite(entity.y)
    );
}
// Check whether an entity property contains a valid number.
function isValidEntityNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
}