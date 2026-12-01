(function (global) {
  const LS = (global.LaserSamurai = global.LaserSamurai || {});

  class GameRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      if (this.ctx && !this.ctx.roundRect) {
        this.ctx.roundRect = function (x, y, w, h, r) {
          this.rect(x, y, w, h);
        };
      }
      this.dpr = 1;
      this.viewW = 1280;
      this.viewH = 720;
      this.rainDrops = [];
      for (let i = 0; i < 65; i++) {
        this.rainDrops.push({
          x: Math.random() * 1280,
          y: Math.random() * 720,
          len: 12 + Math.random() * 18,
          speed: 450 + Math.random() * 350,
        });
      }
      this.petals = [];
      for (let i = 0; i < 45; i++) {
        this.petals.push({
          x: Math.random() * 1280,
          y: Math.random() * 720,
          vx: -35 - Math.random() * 45,
          vy: 25 + Math.random() * 40,
          size: 4 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
        });
      }
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
      this.viewW = rect.width;
      this.viewH = rect.height;
    }

    render(state) {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Fill background outside aspect ratio
      ctx.fillStyle = '#04060d';
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      const worldW = LS.WORLD.WIDTH;
      const worldH = LS.WORLD.HEIGHT;
      const scale = Math.min(this.viewW / worldW, this.viewH / worldH);
      const offsetX = (this.viewW - worldW * scale) / 2;
      const offsetY = (this.viewH - worldH * scale) / 2;

      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // Clip to logical world
      ctx.beginPath();
      ctx.rect(0, 0, worldW, worldH);
      ctx.clip();

      // Screen shake
      if (state.shake > 0) {
        const sx = (Math.random() - 0.5) * state.shake * 2;
        const sy = (Math.random() - 0.5) * state.shake * 2;
        ctx.translate(sx, sy);
      }

      this.drawBackground(ctx, state.level, state.time, state.securityBeam);
      this.drawPlatforms(ctx, state.level);

      // Security Beam Hazard (Level 4)
      if (state.securityBeam && state.securityBeam.active) {
        this.drawSecurityBeam(ctx, state.securityBeam);
      }

      // Afterimages
      if (state.player) {
        state.player.afterimages.forEach((img) => {
          ctx.save();
          ctx.globalAlpha = img.alpha * 0.55;
          this.drawSamuraiBody(ctx, img.x, img.y, img.facing, '#00f0ff', false, false, 0, true);
          ctx.restore();
        });
      }

      // Enemies
      state.enemies.forEach((enemy) => this.drawEnemy(ctx, enemy, state.time));

      // Player
      if (state.player) {
        this.drawPlayer(ctx, state.player, state.level.mechanics.perfectWindow, state.time);
      }

      // Projectiles
      state.projectiles.forEach((proj) => this.drawProjectile(ctx, proj));

      // Slash Arcs & Shockwaves
      state.slashes.forEach((s) => this.drawSlash(ctx, s));
      state.shockwaves.forEach((sw) => this.drawShockwave(ctx, sw));

      // Particles
      state.particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Floating Text
      state.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
        ctx.font = `900 ${ft.size || 18}px "Segoe UI", Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.shadowColor = ft.color;
        ctx.shadowBlur = 12;
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      // Boss Entrance Dramatic Overlay
      if (state.bossIntroTimer > 0) {
        this.drawBossEntrance(ctx, state.bossIntroName, state.bossIntroTimer);
      }

      // Level 5 Special Victory Animation
      if (state.victoryAnimTimer > 0) {
        this.drawVictoryAnimation(ctx, state.victoryAnimTimer, state.time);
      }

      ctx.restore();
    }

    drawBackground(ctx, level, time, securityBeam) {
      const theme = level.theme;
      const W = LS.WORLD.WIDTH;
      const H = LS.WORLD.HEIGHT;
      const GY = LS.WORLD.GROUND_Y;

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, GY);
      sky.addColorStop(0, theme.skyTop);
      sky.addColorStop(1, theme.skyBottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, GY);

      // Style-specific background scenery
      if (theme.style === 'street') {
        // Moon glow
        ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(1030, 140, 68, 0, Math.PI * 2);
        ctx.fill();

        // City silhouettes & neon signs
        const buildings = [
          { x: 40, w: 120, h: 310, sign: '#00f0ff' },
          { x: 180, w: 150, h: 390, sign: '#ff2a85' },
          { x: 370, w: 110, h: 270, sign: null },
          { x: 520, w: 170, h: 420, sign: '#00f0ff' },
          { x: 730, w: 140, h: 340, sign: '#ffd166' },
          { x: 910, w: 130, h: 380, sign: '#ff2a85' },
          { x: 1080, w: 160, h: 320, sign: '#00f0ff' },
        ];
        buildings.forEach((b, i) => {
          ctx.fillStyle = '#070b1a';
          ctx.fillRect(b.x, GY - b.h, b.w, b.h);
          // Windows
          ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
          for (let wy = GY - b.h + 24; wy < GY - 40; wy += 28) {
            for (let wx = b.x + 16; wx < b.x + b.w - 20; wx += 26) {
              if ((wx + wy + i) % 3 !== 0) ctx.fillRect(wx, wy, 10, 14);
            }
          }
          if (b.sign) {
            ctx.save();
            ctx.strokeStyle = b.sign;
            ctx.shadowColor = b.sign;
            ctx.shadowBlur = 14;
            ctx.lineWidth = 2;
            ctx.strokeRect(b.x + 18, GY - b.h + 30, 32, 85);
            ctx.restore();
          }
        });
        this.drawRain(ctx, 'rgba(130, 245, 255, 0.25)', 0);
      } else if (theme.style === 'factory') {
        // Overhead industrial trusses & robotic pistons
        ctx.fillStyle = '#181014';
        ctx.fillRect(0, 0, W, 64);
        for (let x = 90; x < W; x += 220) {
          const pistonDrop = 60 + Math.sin(time * 2.4 + x) * 35;
          ctx.fillStyle = '#251a1f';
          ctx.fillRect(x, 64, 34, pistonDrop + 70);
          ctx.fillStyle = '#ff9f1c';
          ctx.fillRect(x + 6, 64 + pistonDrop + 58, 22, 8);
        }
        // Smelting vats glow
        for (let vx = 180; vx < W; vx += 360) {
          const g = ctx.createRadialGradient(vx, GY, 10, vx, GY, 140);
          g.addColorStop(0, 'rgba(255, 115, 29, 0.35)');
          g.addColorStop(1, 'rgba(255, 115, 29, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(vx - 140, GY - 140, 280, 140);
        }
      } else if (theme.style === 'district') {
        // Giant spinning hologram diamond
        ctx.save();
        ctx.translate(W / 2, 230);
        ctx.rotate(time * 0.45);
        ctx.strokeStyle = 'rgba(217, 70, 239, 0.45)';
        ctx.shadowColor = '#d946ef';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2;
        ctx.strokeRect(-75, -75, 150, 150);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.38)';
        ctx.strokeRect(-55, -55, 110, 110);
        ctx.restore();

        // Dark district towers
        for (let x = 30; x < W; x += 170) {
          const h = 240 + ((x * 37) % 190);
          ctx.fillStyle = '#090514';
          ctx.fillRect(x, GY - h, 110, h);
          ctx.fillStyle = 'rgba(217, 70, 239, 0.25)';
          ctx.fillRect(x + 12, GY - h + 18, 86, 4);
        }
        this.drawRain(ctx, 'rgba(217, 70, 239, 0.26)', -90);
      } else if (theme.style === 'fortress') {
        // Fortress armored pillars & pulsing security pylons
        for (let x = 80; x < W; x += 280) {
          ctx.fillStyle = '#0a1926';
          ctx.fillRect(x, 80, 62, GY - 80);
          const pulse = 0.4 + 0.4 * Math.sin(time * 4 + x);
          ctx.fillStyle = `rgba(0, 255, 157, ${pulse})`;
          ctx.fillRect(x + 26, 110, 10, GY - 140);
        }
        if (securityBeam && securityBeam.warning > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 51, 102, 0.75)';
          ctx.setLineDash([10, 10]);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(securityBeam.x, 0);
          ctx.lineTo(securityBeam.x, GY);
          ctx.stroke();
          ctx.restore();
        }
      } else if (theme.style === 'arena') {
        // Dramatic aurora + cyber torii gate
        const aurora = ctx.createRadialGradient(W / 2, 260, 40, W / 2, 260, 520);
        aurora.addColorStop(0, 'rgba(255, 42, 133, 0.28)');
        aurora.addColorStop(0.5, 'rgba(255, 209, 102, 0.12)');
        aurora.addColorStop(1, 'rgba(9, 3, 14, 0)');
        ctx.fillStyle = aurora;
        ctx.fillRect(0, 0, W, GY);

        // Cyber Torii Gate silhouette
        ctx.save();
        ctx.fillStyle = '#190818';
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
        ctx.lineWidth = 2;
        ctx.fillRect(460, 180, 28, GY - 180);
        ctx.fillRect(792, 180, 28, GY - 180);
        ctx.fillRect(410, 175, 460, 22);
        ctx.fillRect(440, 230, 400, 16);
        ctx.strokeRect(410, 175, 460, 22);
        ctx.restore();

        // Floating energy pillars
        [200, 1080].forEach((px, idx) => {
          const floatY = 170 + Math.sin(time * 2 + idx * 2) * 14;
          ctx.fillStyle = '#1a0a1e';
          ctx.fillRect(px - 20, floatY, 40, 160);
          ctx.fillStyle = 'rgba(255, 209, 102, 0.65)';
          ctx.fillRect(px - 5, floatY + 20, 10, 120);
        });
      }

      // Ground plane with neon perspective grid
      ctx.fillStyle = theme.groundColor;
      ctx.fillRect(0, GY, W, H - GY);

      ctx.save();
      ctx.strokeStyle = theme.gridColor;
      ctx.lineWidth = 1.5;
      // Top neon horizon line
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, GY);
      ctx.lineTo(W, GY);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Perspective grid lines
      const cx = W / 2;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 85, GY);
        ctx.lineTo(cx + i * 185, H);
        ctx.stroke();
      }
      for (let y = GY + 24; y < H; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Conveyor arrows in Cyber Factory
      if (level.mechanics.conveyorSpeed) {
        const offset = (time * level.mechanics.conveyorSpeed * 1.4) % 80;
        ctx.fillStyle = 'rgba(255, 159, 28, 0.45)';
        ctx.font = '900 18px monospace';
        for (let x = -40 + offset; x < W + 40; x += 80) {
          ctx.fillText('>>', x, GY + 20);
        }
      }
      ctx.restore();
    }

    drawRain(ctx, color, skew) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      this.rainDrops.forEach((r) => {
        r.y += r.speed * 0.016;
        r.x += skew * 0.016;
        if (r.y > LS.WORLD.GROUND_Y) {
          r.y = -20;
          r.x = Math.random() * LS.WORLD.WIDTH;
        }
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x + skew * 0.03, r.y + r.len);
        ctx.stroke();
      });
      ctx.restore();
    }

    drawPlatforms(ctx, level) {
      const accent = level.theme.accent;
      level.platforms.forEach((p) => {
        ctx.save();
        ctx.fillStyle = 'rgba(13, 21, 42, 0.92)';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.restore();
      });
    }

    drawSecurityBeam(ctx, beam) {
      ctx.save();
      const grad = ctx.createLinearGradient(beam.x - 24, 0, beam.x + 24, 0);
      grad.addColorStop(0, 'rgba(255, 51, 102, 0)');
      grad.addColorStop(0.5, 'rgba(255, 51, 102, 0.85)');
      grad.addColorStop(1, 'rgba(255, 51, 102, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(beam.x - 24, 0, 48, LS.WORLD.GROUND_Y);
      ctx.fillStyle = '#fff';
      ctx.fillRect(beam.x - 3, 0, 6, LS.WORLD.GROUND_Y);
      ctx.restore();
    }

    drawPlayer(ctx, player, perfectWindow, time) {
      // Flicker during invulnerability
      if (player.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0 && player.dashTimer <= 0) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        this.drawPlayerCore(ctx, player, perfectWindow, time);
        ctx.restore();
      } else {
        this.drawPlayerCore(ctx, player, perfectWindow, time);
      }
    }

    drawPlayerCore(ctx, player, perfectWindow, time) {
      // Scarf trail
      ctx.save();
      ctx.strokeStyle = '#ff2a85';
      ctx.shadowColor = '#ff2a85';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      player.scarfPoints.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();

      const isMoving = Math.abs(player.vx) > 20 && player.onGround;
      const runCycle = isMoving ? Math.sin(player.animTime * 16) : 0;
      const blocking = player.isBlockingActive();
      const perfect = player.isPerfectBlock(perfectWindow);
      const attacking = player.attackTimer > 0;

      this.drawSamuraiBody(
        ctx,
        player.x,
        player.y,
        player.facing,
        player.hurtTimer > 0 ? '#ff3b5c' : '#00f0ff',
        blocking,
        attacking,
        runCycle,
        false,
        perfect,
        player.attackTimer
      );
    }

    drawSamuraiBody(
      ctx,
      x,
      y,
      facing,
      accent,
      blocking,
      attacking,
      runCycle,
      ghost = false,
      perfect = false,
      attackTimer = 0
    ) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(facing, 1);

      // Legs
      ctx.strokeStyle = '#18243f';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -28);
      ctx.lineTo(-10 - runCycle * 11, -3);
      ctx.moveTo(6, -28);
      ctx.lineTo(10 + runCycle * 11, -3);
      ctx.stroke();

      // Cybernetic Torso Armor
      ctx.fillStyle = '#0e172b';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-14, -56, 28, 30, 5);
      ctx.fill();
      ctx.stroke();

      // Core chest glow
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = ghost ? 0 : 12;
      ctx.fillRect(2, -49, 6, 12);

      // Kabuto Helmet
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#101b33';
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-14, -58);
      ctx.lineTo(-17, -70);
      ctx.lineTo(0, -76);
      ctx.lineTo(16, -69);
      ctx.lineTo(13, -58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Kabuto Horn Crest
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(4, -74);
      ctx.lineTo(14, -84);
      ctx.lineTo(8, -72);
      ctx.stroke();

      // Glowing Visor
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = ghost ? 0 : 12;
      ctx.fillRect(3, -67, 10, 4);

      if (!ghost) {
        // Laser Sword
        ctx.save();
        if (attacking) {
          const swingProgress = 1 - attackTimer / 0.24;
          const angle = -1.2 + swingProgress * 2.3;
          ctx.translate(10, -44);
          ctx.rotate(angle);
        } else if (blocking) {
          ctx.translate(16, -42);
          ctx.rotate(-0.18);
        } else {
          ctx.translate(8, -40);
          ctx.rotate(-0.65);
        }

        // Hilt
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#334155';
        ctx.fillRect(-3, 0, 6, 14);

        // Glowing Blade
        const bladeColor = perfect ? '#ffd166' : accent;
        ctx.strokeStyle = bladeColor;
        ctx.shadowColor = bladeColor;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -56);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.shadowBlur = 0;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -54);
        ctx.stroke();
        ctx.restore();

        // Defensive Energy Shield Barrier when Blocking
        if (blocking) {
          const shieldColor = perfect ? '#ffd166' : '#00f0ff';
          ctx.save();
          ctx.strokeStyle = shieldColor;
          ctx.shadowColor = shieldColor;
          ctx.shadowBlur = 18;
          ctx.lineWidth = perfect ? 4 : 2.5;
          ctx.beginPath();
          ctx.arc(16, -44, 34, -Math.PI * 0.45, Math.PI * 0.45);
          ctx.stroke();

          ctx.globalAlpha = perfect ? 0.28 : 0.14;
          ctx.fillStyle = shieldColor;
          ctx.beginPath();
          ctx.arc(16, -44, 34, -Math.PI * 0.45, Math.PI * 0.45);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();
    }

    drawEnemy(ctx, enemy, time) {
      ctx.save();
      const hitFlash = enemy.flashTimer > 0;
      const isVuln = enemy.state === 'vulnerable';
      const isTelegraph = enemy.state === 'telegraph';

      if (enemy.flying) {
        // Laser Drone
        ctx.translate(enemy.x, enemy.y);
        const color = hitFlash ? '#ffffff' : isVuln ? '#ffd166' : '#ff2a85';
        ctx.fillStyle = '#181326';
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(-12, -16);
        ctx.lineTo(12, -16);
        ctx.lineTo(24, 0);
        ctx.lineTo(12, 16);
        ctx.lineTo(-12, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Central Scanner Eye
        ctx.fillStyle = isTelegraph ? '#ffd166' : '#ff2a85';
        ctx.beginPath();
        ctx.arc(enemy.facing * 5, 0, isTelegraph ? 8 : 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Humanoid / Boss enemies
        ctx.translate(enemy.x, enemy.y);
        ctx.scale(enemy.facing, 1);

        const scaleFactor = enemy.isBoss ? (enemy.type === 'boss_shogun' ? 1.32 : 1.25) : 1.0;
        ctx.scale(scaleFactor, scaleFactor);

        let primary = '#ff2a85';
        if (enemy.type === 'ninja') primary = '#d946ef';
        if (enemy.type === 'elite') primary = '#00ff9d';
        if (enemy.type === 'boss_enforcer') primary = '#ff5e3a';
        if (enemy.type === 'boss_warden') primary = '#ff9f1c';
        if (enemy.type === 'boss_kunoichi') primary = '#d946ef';
        if (enemy.type === 'boss_aegis') primary = '#00ff9d';
        if (enemy.type === 'boss_shogun') primary = enemy.phase === 3 ? '#ffd166' : '#ff2a85';

        const color = hitFlash ? '#ffffff' : isVuln ? '#ffd166' : primary;

        // Boss Phase Aura
        if (enemy.isBoss && enemy.phase >= 2) {
          ctx.save();
          ctx.strokeStyle = primary;
          ctx.globalAlpha = 0.3 + 0.2 * Math.sin(time * 8);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, -40, 48 + Math.sin(time * 6) * 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Legs
        const stride = Math.abs(enemy.vx) > 20 ? Math.sin(enemy.animTime * 14) * 9 : 0;
        ctx.strokeStyle = '#1b1426';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-6, -26);
        ctx.lineTo(-9 - stride, -3);
        ctx.moveTo(6, -26);
        ctx.lineTo(9 + stride, -3);
        ctx.stroke();

        // Body Armor
        ctx.fillStyle = '#141024';
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-15, -56, 30, 32, 5);
        ctx.fill();
        ctx.stroke();

        // Head / Helmet
        ctx.fillStyle = '#1c1530';
        ctx.beginPath();
        ctx.arc(0, -64, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Horns for Elite / Bosses
        if (enemy.type === 'elite' || enemy.isBoss) {
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-6, -73);
          ctx.lineTo(-14, -84);
          ctx.moveTo(6, -73);
          ctx.lineTo(14, -84);
          ctx.stroke();
        }

        // Visor
        ctx.fillStyle = isTelegraph ? '#ffd166' : color;
        ctx.fillRect(2, -67, 9, 4);

        // Enemy Weapon
        ctx.save();
        ctx.translate(10, -42);
        const swingAngle =
          enemy.state === 'attacking' ? 0.9 : isTelegraph ? -1.1 : -0.45;
        ctx.rotate(swingAngle);
        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -46);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Overhead Indicators: Telegraph (!), Vulnerable (TARGET RETICLE), and Mini HP Bar
      const topY = enemy.flying ? enemy.y - enemy.h / 2 - 16 : enemy.y - enemy.h - 18;

      if (!enemy.isBoss) {
        const bw = 46;
        const ratio = Math.max(0, enemy.hp / enemy.maxHp);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fillRect(enemy.x - bw / 2, topY, bw, 5);
        ctx.fillStyle = isVuln ? '#ffd166' : '#ff2a85';
        ctx.fillRect(enemy.x - bw / 2, topY, bw * ratio, 5);
      }

      if (isTelegraph) {
        ctx.save();
        const pulse = 1 + 0.15 * Math.sin(time * 24);
        ctx.translate(enemy.x, topY - 16);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#ffd166';
        ctx.shadowColor = '#ff2a85';
        ctx.shadowBlur = 14;
        ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', 0, 0);
        ctx.restore();
      } else if (isVuln) {
        ctx.save();
        const centerY = enemy.flying ? enemy.y : enemy.y - enemy.h * 0.52;
        const r = (enemy.isBoss ? 48 : 34) + Math.sin(time * 16) * 4;
        ctx.strokeStyle = '#ffd166';
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(enemy.x, centerY, r, time * 3, time * 3 + Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = '#ffd166';
        ctx.font = '900 13px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('STRIKE!', enemy.x, topY - 12);
        ctx.restore();
      }
    }

    drawProjectile(ctx, proj) {
      ctx.save();
      const color = proj.reflected ? '#ffd166' : proj.color;

      // Trail
      if (proj.trail.length > 1) {
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = proj.radius * 1.1;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        proj.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.lineTo(proj.x, proj.y);
        ctx.stroke();
      }

      // Core orb
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawSlash(ctx, s) {
      ctx.save();
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.globalAlpha = alpha;
      ctx.translate(s.x, s.y);
      ctx.scale(s.facing, 1);

      ctx.strokeStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 20;
      ctx.lineWidth = s.width || 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, -1.05, 1.05);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, -0.85, 0.85);
      ctx.stroke();
      ctx.restore();
    }

    drawShockwave(ctx, sw) {
      ctx.save();
      const p = 1 - sw.life / sw.maxLife;
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = sw.lineWidth || 4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.startR + p * sw.expandR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawBossEntrance(ctx, bossName, timer) {
      ctx.save();
      const alpha = Math.min(1, timer * 1.6);
      ctx.globalAlpha = alpha * 0.78;
      ctx.fillStyle = '#05070e';
      ctx.fillRect(0, 240, LS.WORLD.WIDTH, 140);

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 240);
      ctx.lineTo(LS.WORLD.WIDTH, 240);
      ctx.moveTo(0, 380);
      ctx.lineTo(LS.WORLD.WIDTH, 380);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd166';
      ctx.font = '800 18px "Segoe UI", Arial, sans-serif';
      ctx.fillText('WARNING — HIGH THREAT DETECTED', LS.WORLD.WIDTH / 2, 286);

      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ff2a85';
      ctx.shadowBlur = 20;
      ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
      ctx.fillText(bossName, LS.WORLD.WIDTH / 2, 342);
      ctx.restore();
    }

    drawVictoryAnimation(ctx, timer, time) {
      ctx.save();
      // Golden cyber-sakura petals celebration
      this.petals.forEach((pt) => {
        pt.x += pt.vx * 0.016;
        pt.y += pt.vy * 0.016;
        pt.rot += 0.04;
        if (pt.x < -20) pt.x = LS.WORLD.WIDTH + 20;
        if (pt.y > LS.WORLD.HEIGHT + 20) pt.y = -20;

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = '#ffd166';
        ctx.shadowColor = '#ff2a85';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd166';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 24;
      ctx.font = '900 52px "Segoe UI", Arial, sans-serif';
      ctx.fillText('SHOGUN ZERO VANQUISHED', LS.WORLD.WIDTH / 2, 220);

      ctx.fillStyle = '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
      ctx.fillText('NEO-EDO LIBERATED', LS.WORLD.WIDTH / 2, 265);
      ctx.restore();
    }
  }

  LS.GameRenderer = GameRenderer;
})(window);
