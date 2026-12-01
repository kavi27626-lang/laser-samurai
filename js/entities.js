(function (global) {
  const LS = (global.LaserSamurai = global.LaserSamurai || {});
  const GRAVITY = 1700;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function rectOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  class Player {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.w = 42;
      this.h = 74;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.onGround = false;

      this.maxHp = 100;
      this.hp = 100;
      this.maxLives = 3;
      this.lives = 3;

      this.speed = 370;
      this.jumpForce = -685;

      // Dash
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.dashMaxCooldown = 0.72;
      this.dashDir = 1;

      // Attack
      this.attackTimer = 0;
      this.attackCooldown = 0;
      this.attackHitIds = new Set();

      // Block / Parry
      this.blocking = false;
      this.blockElapsed = 0;
      this.guardMeter = 100;
      this.maxGuard = 100;
      this.reblockLock = 0;

      // Status & visuals
      this.invulnTimer = 0;
      this.hurtTimer = 0;
      this.animTime = 0;
      this.afterimages = [];
      this.scarfPoints = [];
      for (let i = 0; i < 6; i++) {
        this.scarfPoints.push({ x, y: y + 20 });
      }
    }

    getHitbox() {
      return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
    }

    getAttackBox() {
      const reach = 96;
      const height = 74;
      const x = this.facing > 0 ? this.x + 4 : this.x - 4 - reach;
      return { x, y: this.y - this.h - 4, w: reach, h: height };
    }

    isAttackActive() {
      return this.attackTimer > 0.08 && this.attackTimer <= 0.24;
    }

    isBlockingActive() {
      return this.blocking && this.guardMeter > 0 && this.attackTimer <= 0 && this.dashTimer <= 0;
    }

    isPerfectBlock(perfectWindow) {
      return this.isBlockingActive() && this.blockElapsed <= perfectWindow;
    }

    update(dt, input, platforms, conveyorSpeed) {
      this.animTime += dt;
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      if (this.reblockLock > 0) this.reblockLock = Math.max(0, this.reblockLock - dt);

      // Dash initiation
      if (input.dashPressed && this.dashCooldown <= 0 && this.dashTimer <= 0) {
        this.dashTimer = 0.18;
        this.dashCooldown = this.dashMaxCooldown;
        this.dashDir = input.moveX !== 0 ? Math.sign(input.moveX) : this.facing;
        this.facing = this.dashDir;
        this.invulnTimer = Math.max(this.invulnTimer, 0.2);
        this.blocking = false;
        this.vy = 0;
        LS.Audio.dash();
      }

      // Attack initiation
      if (input.attackPressed && this.attackCooldown <= 0 && this.dashTimer <= 0) {
        this.attackTimer = 0.24;
        this.attackCooldown = 0.28;
        this.attackHitIds.clear();
        this.blocking = false;
        LS.Audio.swordSlash();
      }

      // Block logic
      if (input.blockPressed && this.reblockLock <= 0 && this.guardMeter >= 12 && this.dashTimer <= 0) {
        this.blocking = true;
        this.blockElapsed = 0;
        this.attackTimer = 0;
      } else if (input.block && this.blocking && this.guardMeter > 0 && this.dashTimer <= 0 && this.attackTimer <= 0) {
        this.blockElapsed += dt;
        this.guardMeter = Math.max(0, this.guardMeter - 26 * dt);
        if (this.guardMeter <= 0) {
          this.blocking = false;
          this.reblockLock = 0.35;
        }
      } else {
        if (this.blocking) {
          this.blocking = false;
          this.reblockLock = 0.08;
        }
        this.guardMeter = Math.min(this.maxGuard, this.guardMeter + 42 * dt);
      }

      if (this.attackTimer > 0) {
        this.attackTimer = Math.max(0, this.attackTimer - dt);
      }

      // Movement
      if (this.dashTimer > 0) {
        this.dashTimer = Math.max(0, this.dashTimer - dt);
        this.vx = this.dashDir * 880;
        this.vy = 0;
        if (Math.random() < 0.75) {
          this.afterimages.push({
            x: this.x,
            y: this.y,
            facing: this.facing,
            alpha: 0.65,
            mode: 'dash',
          });
        }
      } else {
        const moveMult = this.blocking ? 0.42 : 1;
        this.vx = input.moveX * this.speed * moveMult;
        if (input.moveX !== 0 && this.attackTimer <= 0) {
          this.facing = input.moveX > 0 ? 1 : -1;
        }

        if (input.jumpPressed && this.onGround) {
          this.vy = this.jumpForce;
          this.onGround = false;
          LS.Audio.jump();
        }

        this.vy += GRAVITY * dt;
      }

      // Apply conveyor if standing on ground in Cyber Factory
      if (this.onGround && conveyorSpeed && this.y >= LS.WORLD.GROUND_Y - 1) {
        this.x += conveyorSpeed * dt;
      }

      const prevY = this.y;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Arena bounds
      this.x = clamp(this.x, 34, LS.WORLD.WIDTH - 34);

      // Platform & ground collision
      this.onGround = false;
      if (this.vy >= 0) {
        for (let i = 0; i < platforms.length; i++) {
          const p = platforms[i];
          if (
            this.x + 14 >= p.x &&
            this.x - 14 <= p.x + p.w &&
            prevY <= p.y + 4 &&
            this.y >= p.y
          ) {
            this.y = p.y;
            this.vy = 0;
            this.onGround = true;
            break;
          }
        }
      }

      if (this.y >= LS.WORLD.GROUND_Y) {
        this.y = LS.WORLD.GROUND_Y;
        this.vy = 0;
        this.onGround = true;
      }

      // Update afterimages
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].alpha -= dt * 3.4;
        if (this.afterimages[i].alpha <= 0) {
          this.afterimages.splice(i, 1);
        }
      }

      // Update flowing scarf trail
      const headX = this.x - this.facing * 8;
      const headY = this.y - this.h + 22;
      this.scarfPoints[0] = { x: headX, y: headY };
      for (let i = 1; i < this.scarfPoints.length; i++) {
        const prev = this.scarfPoints[i - 1];
        const cur = this.scarfPoints[i];
        const targetX = prev.x - this.facing * 10;
        const targetY = prev.y + 3 + Math.sin(this.animTime * 9 + i) * 2.5;
        cur.x += (targetX - cur.x) * Math.min(1, dt * 18);
        cur.y += (targetY - cur.y) * Math.min(1, dt * 18);
      }
    }

    takeDamage(amount) {
      if (this.invulnTimer > 0) return false;
      this.hp = Math.max(0, this.hp - amount);
      this.hurtTimer = 0.25;
      this.invulnTimer = 0.65;
      LS.Audio.playerHit();
      return true;
    }
  }

  class Projectile {
    constructor(opts) {
      this.x = opts.x;
      this.y = opts.y;
      this.vx = opts.vx;
      this.vy = opts.vy;
      this.radius = opts.radius || 8;
      this.color = opts.color || '#ff2a85';
      this.owner = opts.owner || 'enemy';
      this.reflected = false;
      this.damage = opts.damage || 16;
      this.sourceEnemy = opts.sourceEnemy || null;
      this.alive = true;
      this.trail = [];
      this.age = 0;
    }

    update(dt) {
      this.age += dt;
      this.trail.push({ x: this.x, y: this.y });
      if (this.trail.length > 9) this.trail.shift();
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (
        this.x < -60 ||
        this.x > LS.WORLD.WIDTH + 60 ||
        this.y < -60 ||
        this.y > LS.WORLD.HEIGHT + 60
      ) {
        this.alive = false;
      }
    }
  }

  let NEXT_ENEMY_ID = 1;

  class Enemy {
    constructor(config, levelMechanics) {
      this.id = NEXT_ENEMY_ID++;
      this.type = config.type;
      this.x = config.x;
      this.y = config.y || LS.WORLD.GROUND_Y;
      this.vx = 0;
      this.vy = 0;
      this.facing = -1;
      this.mech = levelMechanics;

      this.burst = config.burst || 1;
      this.spread = config.spread || 1;
      this.aggressive = !!config.aggressive;

      this.isBoss = this.type.startsWith('boss_');
      this.phase = 1;
      this.maxPhases = 1;
      this.state = 'idle'; // idle | move | telegraph | attacking | recover | vulnerable | dodge
      this.stateTimer = 0.6 + Math.random() * 0.4;
      this.attackPatternIdx = 0;
      this.pendingAction = null; // 'ranged' | 'melee' | 'slam' | 'storm'
      this.meleeDidHit = false;
      this.animTime = Math.random() * 5;
      this.flashTimer = 0;
      this.alive = true;
      this.hasTriggeredSummon = false;

      this.configureStats();
    }

    configureStats() {
      const hpMult = this.mech.enemyHpMult || 1;
      switch (this.type) {
        case 'drone':
          this.name = 'LASER DRONE';
          this.w = 46;
          this.h = 40;
          this.maxHp = Math.round(45 * hpMult);
          this.flying = true;
          this.baseY = this.y;
          this.scoreValue = 180;
          break;
        case 'ninja':
          this.name = 'CYBER NINJA';
          this.w = 40;
          this.h = 70;
          this.maxHp = Math.round(62 * hpMult);
          this.flying = false;
          this.scoreValue = 250;
          break;
        case 'elite':
          this.name = 'ELITE SAMURAI';
          this.w = 48;
          this.h = 78;
          this.maxHp = Math.round(115 * hpMult);
          this.flying = false;
          this.scoreValue = 420;
          break;
        case 'boss_enforcer':
          this.name = 'STREET ENFORCER MK-I';
          this.w = 64;
          this.h = 96;
          this.maxHp = 220;
          this.maxPhases = 1;
          this.flying = false;
          this.scoreValue = 1200;
          break;
        case 'boss_warden':
          this.name = 'FORGE WARDEN';
          this.w = 74;
          this.h = 104;
          this.maxHp = 320;
          this.maxPhases = 2;
          this.flying = false;
          this.scoreValue = 1800;
          break;
        case 'boss_kunoichi':
          this.name = 'PHANTOM KUNOICHI';
          this.w = 50;
          this.h = 80;
          this.maxHp = 370;
          this.maxPhases = 2;
          this.flying = false;
          this.scoreValue = 2300;
          break;
        case 'boss_aegis':
          this.name = 'AEGIS SENTINEL';
          this.w = 72;
          this.h = 106;
          this.maxHp = 480;
          this.maxPhases = 2;
          this.flying = false;
          this.scoreValue = 3000;
          break;
        case 'boss_shogun':
          this.name = 'SHOGUN ZERO';
          this.w = 64;
          this.h = 98;
          this.maxHp = 660;
          this.maxPhases = 3;
          this.flying = false;
          this.scoreValue = 5000;
          break;
        default:
          this.name = 'CYBER UNIT';
          this.w = 44;
          this.h = 70;
          this.maxHp = 55;
          this.flying = false;
          this.scoreValue = 200;
      }
      this.hp = this.maxHp;
    }

    getHitbox() {
      if (this.flying) {
        return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
      }
      return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
    }

    getMeleeBox() {
      const reach = this.isBoss ? 105 : 78;
      const x = this.facing > 0 ? this.x : this.x - reach;
      return { x, y: this.y - this.h, w: reach, h: this.h };
    }

    makeVulnerable(duration) {
      this.state = 'vulnerable';
      this.stateTimer = Math.max(this.stateTimer, duration);
      this.vx = -this.facing * 90;
      this.pendingAction = null;
    }

    takeDamage(amount, isCounter) {
      let finalDamage = amount;
      if (!isCounter && this.state !== 'vulnerable') {
        if (this.type === 'elite') finalDamage = Math.ceil(amount * 0.5);
        if (this.isBoss) finalDamage = Math.ceil(amount * 0.6);
      }
      this.hp = Math.max(0, this.hp - finalDamage);
      this.flashTimer = 0.14;
      if (this.hp <= 0) {
        this.alive = false;
      } else {
        this.checkPhaseTransition();
      }
      return finalDamage;
    }

    checkPhaseTransition() {
      if (!this.isBoss) return null;
      const ratio = this.hp / this.maxHp;
      if (this.maxPhases === 2 && this.phase === 1 && ratio <= 0.52) {
        this.phase = 2;
        this.state = 'recover';
        this.stateTimer = 0.45;
        return 2;
      }
      if (this.maxPhases === 3) {
        if (this.phase === 1 && ratio <= 0.66) {
          this.phase = 2;
          this.state = 'recover';
          this.stateTimer = 0.45;
          return 2;
        }
        if (this.phase === 2 && ratio <= 0.33) {
          this.phase = 3;
          this.state = 'recover';
          this.stateTimer = 0.45;
          return 3;
        }
      }
      return null;
    }

    update(dt, player, spawnProjectile, spawnSupportDrone, onBossEvent) {
      this.animTime += dt;
      if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);

      const dx = player.x - this.x;
      const dist = Math.abs(dx);
      if (this.state !== 'attacking' && this.state !== 'dodge') {
        this.facing = dx >= 0 ? 1 : -1;
      }

      // Phase transition notification helper
      if (this.isBoss && this.phase === 2 && !this.hasTriggeredSummon && this.type === 'boss_shogun') {
        this.hasTriggeredSummon = true;
        if (spawnSupportDrone) {
          spawnSupportDrone(220, 290);
          spawnSupportDrone(1060, 290);
        }
        if (onBossEvent) onBossEvent('SHOGUN ZERO — PHASE 2: OVERLORD BARRAGE!');
      }

      this.stateTimer -= dt;

      if (this.state === 'vulnerable') {
        this.vx *= Math.pow(0.05, dt);
        this.x = clamp(this.x + this.vx * dt, 50, LS.WORLD.WIDTH - 50);
        if (this.stateTimer <= 0) {
          this.state = 'recover';
          this.stateTimer = 0.3 / this.mech.attackCadenceMult;
        }
        return;
      }

      if (this.state === 'dodge') {
        this.x = clamp(this.x + this.vx * dt, 50, LS.WORLD.WIDTH - 50);
        if (this.stateTimer <= 0) {
          this.state = 'telegraph';
          this.pendingAction = 'melee';
          this.stateTimer = 0.38;
          this.vx = 0;
        }
        return;
      }

      if (this.state === 'recover') {
        this.vx *= Math.pow(0.08, dt);
        this.x = clamp(this.x + this.vx * dt, 50, LS.WORLD.WIDTH - 50);
        if (this.stateTimer <= 0) {
          this.state = 'move';
          this.stateTimer = (0.7 + Math.random() * 0.45) / this.mech.attackCadenceMult;
        }
        return;
      }

      if (this.state === 'telegraph') {
        this.vx = 0;
        if (this.stateTimer <= 0) {
          this.executeAttack(player, spawnProjectile);
        }
        return;
      }

      if (this.state === 'attacking') {
        this.x = clamp(this.x + this.vx * dt, 50, LS.WORLD.WIDTH - 50);
        if (this.stateTimer <= 0) {
          this.vx = 0;
          // Ranged units briefly expose an opening after firing; melee recovers
          if (this.pendingAction === 'ranged' && this.type === 'drone') {
            this.state = 'vulnerable';
            this.stateTimer = this.mech.openingDuration * 0.65;
          } else {
            this.state = 'recover';
            this.stateTimer = 0.45 / this.mech.attackCadenceMult;
          }
          this.pendingAction = null;
        }
        return;
      }

      // IDLE / MOVE AI per enemy archetype
      if (this.flying) {
        // Hover & strafe
        const desiredDist = 380;
        if (dist < desiredDist - 60) {
          this.vx = -this.facing * 140;
        } else if (dist > desiredDist + 90) {
          this.vx = this.facing * 150;
        } else {
          this.vx = Math.sin(this.animTime * 2) * 85;
        }
        this.x = clamp(this.x + this.vx * dt, 65, LS.WORLD.WIDTH - 65);
        this.y = this.baseY + Math.sin(this.animTime * 3.1) * 18;

        if (this.stateTimer <= 0) {
          this.pendingAction = 'ranged';
          this.state = 'telegraph';
          this.stateTimer = 0.56 / Math.sqrt(this.mech.attackCadenceMult);
        }
        return;
      }

      // Ground enemies
      const moveSpeed =
        this.type === 'ninja'
          ? this.aggressive
            ? 265
            : 215
          : this.type === 'elite'
            ? 195
            : this.type === 'boss_kunoichi'
              ? 280
              : this.type === 'boss_shogun'
                ? 240 + (this.phase - 1) * 35
                : 170;

      const preferredRange = this.type === 'ninja' ? 76 : this.isBoss ? 140 : 120;

      if (dist > preferredRange) {
        this.vx = this.facing * moveSpeed;
      } else {
        this.vx = 0;
      }
      this.x = clamp(this.x + this.vx * dt, 55, LS.WORLD.WIDTH - 55);

      if (this.stateTimer <= 0) {
        this.chooseAttack(dist, player);
      }
    }

    chooseAttack(dist, player) {
      const cadence = this.mech.attackCadenceMult;
      if (this.type === 'ninja') {
        if (dist < 135) {
          this.pendingAction = 'melee';
          this.state = 'telegraph';
          this.stateTimer = 0.45 / Math.sqrt(cadence);
        } else {
          this.pendingAction = 'ranged';
          this.state = 'telegraph';
          this.stateTimer = 0.5 / Math.sqrt(cadence);
        }
        return;
      }

      if (this.type === 'elite') {
        this.attackPatternIdx = (this.attackPatternIdx + 1) % 2;
        if (dist < 150 && this.attackPatternIdx === 0) {
          this.pendingAction = 'melee';
          this.state = 'telegraph';
          this.stateTimer = 0.46 / Math.sqrt(cadence);
        } else {
          this.pendingAction = 'ranged';
          this.state = 'telegraph';
          this.stateTimer = 0.52 / Math.sqrt(cadence);
        }
        return;
      }

      // Bosses
      this.attackPatternIdx++;
      if (this.type === 'boss_kunoichi' && this.attackPatternIdx % 3 === 0) {
        // Shadow step behind player
        this.x = clamp(player.x + (player.x < LS.WORLD.WIDTH / 2 ? 220 : -220), 80, LS.WORLD.WIDTH - 80);
        this.facing = player.x >= this.x ? 1 : -1;
      }
      if (this.type === 'boss_shogun' && this.phase === 3 && this.attackPatternIdx % 2 === 0) {
        this.x = clamp(player.x + (player.x > LS.WORLD.WIDTH / 2 ? -240 : 240), 85, LS.WORLD.WIDTH - 85);
        this.facing = player.x >= this.x ? 1 : -1;
      }

      if (dist < 155 && this.attackPatternIdx % 2 === 1) {
        this.pendingAction = 'melee';
        this.state = 'telegraph';
        this.stateTimer = this.type === 'boss_shogun' ? 0.36 : 0.44;
      } else {
        this.pendingAction = 'ranged';
        this.state = 'telegraph';
        this.stateTimer = this.type === 'boss_shogun' ? 0.42 : 0.52;
      }
    }

    executeAttack(player, spawnProjectile) {
      this.state = 'attacking';
      this.meleeDidHit = false;

      if (this.pendingAction === 'melee') {
        this.stateTimer = 0.24;
        this.vx = this.facing * (this.isBoss ? 520 : 420);
        LS.Audio.swordSlash();
        return;
      }

      // Ranged laser projectiles
      this.stateTimer = 0.24;
      this.vx = 0;
      const baseSpeed = this.mech.projectileSpeed;
      const originX = this.x + this.facing * 26;
      const originY = this.flying ? this.y : this.y - this.h * 0.58;
      const targetY = player.y - player.h * 0.52;
      const dx = player.x - originX;
      const dy = targetY - originY;
      const baseAngle = Math.atan2(dy, dx);

      const fireShot = (angle, speedMult = 1, color = '#ff2a85', dmg = 16) => {
        spawnProjectile(
          new Projectile({
            x: originX,
            y: originY,
            vx: Math.cos(angle) * baseSpeed * speedMult,
            vy: Math.sin(angle) * baseSpeed * speedMult,
            color,
            damage: dmg,
            sourceEnemy: this,
            radius: this.isBoss ? 10 : 8,
          })
        );
      };

      if (this.isBoss) {
        LS.Audio.bossAttack();
      } else {
        LS.Audio.laserShoot();
      }

      if (this.type === 'drone') {
        if (this.spread >= 3) {
          [-0.22, 0, 0.22].forEach((off) => fireShot(baseAngle + off, 0.96, '#ff2a85', 15));
        } else if (this.burst >= 2) {
          fireShot(baseAngle, 1.0, '#ff2a85', 15);
          fireShot(baseAngle + (Math.random() - 0.5) * 0.08, 0.84, '#ff6b4a', 14);
        } else {
          fireShot(baseAngle, 1.0, '#ff2a85', 14);
        }
        return;
      }

      if (this.type === 'ninja') {
        fireShot(baseAngle, 1.04, '#d946ef', 14);
        return;
      }

      if (this.type === 'elite') {
        fireShot(0 + (this.facing < 0 ? Math.PI : 0), 1.08, '#00ff9d', 18);
        fireShot(baseAngle - 0.14, 0.96, '#00ff9d', 16);
        return;
      }

      // Boss ranged patterns
      if (this.type === 'boss_enforcer') {
        fireShot(baseAngle, 0.96, '#ff5e3a', 18);
        if (this.attackPatternIdx % 2 === 0) {
          fireShot(baseAngle - 0.14, 0.84, '#ff9f1c', 15);
        }
      } else if (this.type === 'boss_warden') {
        const count = this.phase === 2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.18;
          fireShot(baseAngle + offset, 1.0, '#ff9f1c', 18);
        }
      } else if (this.type === 'boss_kunoichi') {
        const count = this.phase === 2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.16;
          fireShot(baseAngle + offset, 1.08, '#d946ef', 17);
        }
      } else if (this.type === 'boss_aegis') {
        const count = this.phase === 2 ? 5 : 3;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.15;
          fireShot(baseAngle + offset, 1.04, '#00ff9d', 18);
        }
      } else if (this.type === 'boss_shogun') {
        const count = this.phase === 3 ? 5 : this.phase === 2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.14;
          fireShot(
            baseAngle + offset,
            this.phase === 3 ? 1.12 : 1.02,
            this.phase === 3 ? '#ffd166' : '#ff2a85',
            20
          );
        }
      }
    }
  }

  LS.Entities = {
    Player,
    Projectile,
    Enemy,
    rectOverlap,
    clamp,
  };
})(window);
