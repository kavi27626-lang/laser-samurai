(function (global) {
  const LS = (global.LaserSamurai = global.LaserSamurai || {});
  const { Player, Enemy, rectOverlap } = LS.Entities;

  class LaserSamuraiGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.renderer = new LS.GameRenderer(this.canvas);
      this.saveData = LS.Storage.load();

      this.screen = 'menu'; // menu | levels | instructions | playing | paused | complete | gameover | victory
      this.currentLevelIdx = 0;
      this.level = LS.LEVELS[0];

      this.player = null;
      this.enemies = [];
      this.projectiles = [];
      this.particles = [];
      this.slashes = [];
      this.shockwaves = [];
      this.floatingTexts = [];

      this.waveIdx = 0;
      this.waveTransitionTimer = 0;
      this.bossIntroTimer = 0;
      this.bossIntroName = '';
      this.victoryAnimTimer = 0;

      this.score = 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.blocksCount = 0;
      this.perfectBlocksCount = 0;
      this.countersCount = 0;
      this.enemiesDefeated = 0;

      this.time = 0;
      this.hitstop = 0;
      this.shake = 0;
      this.lastTimestamp = 0;

      // Level 4 security beam hazard
      this.securityBeam = { timer: 4.0, warning: 0, active: false, activeTimer: 0, x: 640 };

      this.cacheDom();
      this.bindUiEvents();
      LS.Input.init(() => this.handleEscape());
      LS.Input.setTouchMode(this.saveData.touchMode);
      LS.Audio.setEnabled(this.saveData.soundEnabled);

      this.syncOptionLabels();
      this.renderer.resize();
      global.addEventListener('resize', () => this.renderer.resize());

      this.showScreen('menu');
      this.lastTimestamp = performance.now();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    cacheDom() {
      this.dom = {
        hud: document.getElementById('hud'),
        hpFill: document.getElementById('player-hp-fill'),
        hpText: document.getElementById('player-hp-text'),
        lives: document.getElementById('hud-lives'),
        dashFill: document.getElementById('player-dash-fill'),
        guardFill: document.getElementById('player-guard-fill'),
        levelName: document.getElementById('hud-level-name'),
        waveText: document.getElementById('hud-wave-text'),
        enemyHud: document.getElementById('enemy-hud'),
        enemyName: document.getElementById('enemy-hud-name'),
        enemyState: document.getElementById('enemy-hud-state'),
        enemyHpFill: document.getElementById('enemy-hp-fill'),
        enemyHpText: document.getElementById('enemy-hp-text'),
        score: document.getElementById('hud-score'),
        comboBox: document.getElementById('combo-box'),
        combo: document.getElementById('hud-combo'),
        banner: document.getElementById('combat-banner'),
        btnHudMute: document.getElementById('btn-hud-mute'),
        btnHudTouch: document.getElementById('btn-hud-touch'),
        btnMenuAudio: document.getElementById('btn-menu-audio'),
        btnMenuTouch: document.getElementById('btn-menu-touch'),

        screens: {
          menu: document.getElementById('screen-menu'),
          levels: document.getElementById('screen-levels'),
          instructions: document.getElementById('screen-instructions'),
          paused: document.getElementById('screen-pause'),
          complete: document.getElementById('screen-complete'),
          gameover: document.getElementById('screen-gameover'),
          victory: document.getElementById('screen-victory'),
        },
        levelsGrid: document.getElementById('levels-grid'),
        levelsTotalScore: document.getElementById('levels-total-score'),
        completeTitle: document.getElementById('complete-title'),
        completeRank: document.getElementById('complete-rank'),
        completeStats: document.getElementById('complete-stats'),
        btnNextLevel: document.getElementById('btn-next-level'),
        gameoverStats: document.getElementById('gameover-stats'),
        victoryStats: document.getElementById('victory-stats'),
        victorySummary: document.getElementById('victory-levels-summary'),
      };
    }

    bindUiEvents() {
      const click = (id, fn) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('click', () => {
            LS.Audio.uiClick();
            fn();
          });
        }
      };

      click('btn-start-game', () => {
        const startLvl = Math.min(5, this.saveData.unlockedLevel);
        this.startLevel(startLvl);
      });
      click('btn-level-select', () => {
        this.renderLevelSelect();
        this.showScreen('levels');
      });
      click('btn-instructions', () => this.showScreen('instructions'));
      click('btn-levels-back', () => this.showScreen('menu'));
      click('btn-instructions-back', () => this.showScreen('menu'));

      click('btn-menu-audio', () => this.toggleSound());
      click('btn-hud-mute', () => this.toggleSound());
      click('btn-menu-touch', () => this.cycleTouchMode());
      click('btn-hud-touch', () => this.cycleTouchMode());
      click('btn-reset-save', () => {
        this.saveData = LS.Storage.reset();
        this.syncOptionLabels();
        this.renderLevelSelect();
      });

      click('btn-hud-pause', () => this.togglePause());
      click('btn-resume', () => this.togglePause());
      click('btn-pause-restart', () => this.startLevel(this.level.id));
      click('btn-pause-levels', () => {
        this.renderLevelSelect();
        this.showScreen('levels');
      });
      click('btn-pause-menu', () => this.showScreen('menu'));

      click('btn-next-level', () => {
        if (this.level.id < 5) {
          this.startLevel(this.level.id + 1);
        } else {
          this.showVictoryScreen();
        }
      });
      click('btn-complete-replay', () => this.startLevel(this.level.id));
      click('btn-complete-levels', () => {
        this.renderLevelSelect();
        this.showScreen('levels');
      });

      click('btn-retry-level', () => this.startLevel(this.level.id));
      click('btn-gameover-levels', () => {
        this.renderLevelSelect();
        this.showScreen('levels');
      });
      click('btn-gameover-menu', () => this.showScreen('menu'));

      click('btn-victory-replay', () => this.startLevel(1));
      click('btn-victory-levels', () => {
        this.renderLevelSelect();
        this.showScreen('levels');
      });
      click('btn-victory-menu', () => this.showScreen('menu'));
    }

    toggleSound() {
      this.saveData.soundEnabled = !this.saveData.soundEnabled;
      LS.Audio.setEnabled(this.saveData.soundEnabled);
      LS.Storage.save(this.saveData);
      this.syncOptionLabels();
    }

    cycleTouchMode() {
      const order = ['auto', 'on', 'off'];
      const idx = order.indexOf(this.saveData.touchMode);
      this.saveData.touchMode = order[(idx + 1) % order.length];
      LS.Input.setTouchMode(this.saveData.touchMode);
      LS.Storage.save(this.saveData);
      LS.Input.updateTouchVisibility(this.screen === 'playing');
      this.syncOptionLabels();
    }

    syncOptionLabels() {
      const sText = this.saveData.soundEnabled ? 'SOUND: ON' : 'SOUND: OFF';
      this.dom.btnMenuAudio.textContent = sText;
      this.dom.btnHudMute.textContent = this.saveData.soundEnabled ? 'SFX' : 'MUTE';
      this.dom.btnHudMute.classList.toggle('active', this.saveData.soundEnabled);

      const tMap = { auto: 'TOUCH PAD: AUTO', on: 'TOUCH PAD: ON', off: 'TOUCH PAD: OFF' };
      this.dom.btnMenuTouch.textContent = tMap[this.saveData.touchMode];
      this.dom.btnHudTouch.classList.toggle('active', LS.Input.shouldShowTouch());
    }

    showScreen(name) {
      this.screen = name;
      Object.entries(this.dom.screens).forEach(([key, el]) => {
        el.classList.toggle('hidden', key !== name);
      });
      const inGame = name === 'playing' || name === 'paused';
      this.dom.hud.classList.toggle('hidden', !inGame);
      LS.Input.updateTouchVisibility(name === 'playing');

      if (name === 'menu' || name === 'levels' || name === 'instructions') {
        LS.Audio.setMusicMode('menu');
      } else if (name === 'victory') {
        LS.Audio.setMusicMode('victory');
      } else if (name === 'gameover' || name === 'paused') {
        LS.Audio.setMusicMode('silent');
      }
    }

    handleEscape() {
      if (this.screen === 'playing' && this.victoryAnimTimer <= 0) {
        this.togglePause();
      } else if (this.screen === 'paused') {
        this.togglePause();
      }
    }

    togglePause() {
      if (this.screen === 'playing') {
        this.showScreen('paused');
      } else if (this.screen === 'paused') {
        this.showScreen('playing');
        const currentWave = this.level.waves[this.waveIdx];
        LS.Audio.setMusicMode(currentWave && currentWave.isBoss ? 'boss' : 'combat');
      }
    }

    renderLevelSelect() {
      this.saveData = LS.Storage.load();
      this.dom.levelsTotalScore.textContent = LS.Storage.getTotalScore(this.saveData).toLocaleString();
      this.dom.levelsGrid.innerHTML = '';

      LS.LEVELS.forEach((lvl) => {
        const unlocked = lvl.id <= this.saveData.unlockedLevel;
        const record = this.saveData.completed[lvl.id];

        const card = document.createElement('div');
        card.className = `level-card ${unlocked ? 'unlocked' : 'locked'}`;

        const statusHtml = record
          ? `<span class="status-cleared">CLEARED • RANK ${record.rank}</span>`
          : unlocked
            ? `<span style="color: var(--cyan)">UNLOCKED</span>`
            : `<span class="status-locked">LOCKED</span>`;

        card.innerHTML = `
          <div>
            <div class="level-card-top">
              <span class="level-num">SECTOR 0${lvl.id}</span>
              <span class="diff-badge diff-${lvl.diffRank}">${lvl.difficulty}</span>
            </div>
            <h3>${lvl.name}</h3>
            <p>${lvl.description}</p>
          </div>
          <div>
            <div class="level-meta">
              ${statusHtml}
              <span>BEST: ${record ? record.score.toLocaleString() : '—'}</span>
            </div>
            <button class="cyber-btn ${unlocked ? 'primary-btn' : ''}" style="width:100%; margin-top:10px;" ${unlocked ? '' : 'disabled'}>
              ${unlocked ? 'DEPLOY' : 'LOCKED'}
            </button>
          </div>
        `;

        if (unlocked) {
          card.querySelector('button').addEventListener('click', () => {
            LS.Audio.uiClick();
            this.startLevel(lvl.id);
          });
        }
        this.dom.levelsGrid.appendChild(card);
      });
    }

    startLevel(levelId) {
      LS.Audio.init();
      const idx = Math.max(0, Math.min(LS.LEVELS.length - 1, levelId - 1));
      this.currentLevelIdx = idx;
      this.level = LS.LEVELS[idx];

      this.player = new Player(220, LS.WORLD.GROUND_Y);
      this.enemies = [];
      this.projectiles = [];
      this.particles = [];
      this.slashes = [];
      this.shockwaves = [];
      this.floatingTexts = [];

      this.waveIdx = 0;
      this.waveTransitionTimer = 0;
      this.bossIntroTimer = 0;
      this.victoryAnimTimer = 0;

      this.score = 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.blocksCount = 0;
      this.perfectBlocksCount = 0;
      this.countersCount = 0;
      this.enemiesDefeated = 0;
      this.hitstop = 0;
      this.shake = 0;
      this.securityBeam = { timer: 3.6, warning: 0, active: false, activeTimer: 0, x: 640 };

      this.dom.levelName.textContent = `LEVEL ${this.level.id} — ${this.level.name}`;
      this.spawnWave(0);
      this.showScreen('playing');
      this.updateHud();
    }

    spawnWave(idx) {
      this.waveIdx = idx;
      const wave = this.level.waves[idx];
      if (!wave) return;

      this.enemies = wave.enemies.map((cfg) => new Enemy(cfg, this.level.mechanics));
      this.projectiles = [];

      this.dom.waveText.textContent = wave.isBoss
        ? 'BOSS BATTLE'
        : `WAVE ${idx + 1}/${this.level.waves.length}`;

      if (wave.banner) {
        this.showBanner(wave.banner, 2.4);
      }

      if (wave.isBoss && this.enemies[0]) {
        this.bossIntroName = this.enemies[0].name;
        this.bossIntroTimer = 2.0;
        LS.Audio.bossEntrance();
        LS.Audio.setMusicMode('boss');
      } else {
        LS.Audio.setMusicMode('combat');
      }
    }

    showBanner(text, duration = 2.0) {
      this.dom.banner.textContent = text;
      this.dom.banner.classList.remove('hidden');
      clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => {
        this.dom.banner.classList.add('hidden');
      }, duration * 1000);
    }

    addScore(basePoints) {
      const gained = Math.round(basePoints * this.combo);
      this.score += gained;
      return gained;
    }

    incrementCombo() {
      this.combo = Math.min(12, this.combo + 1);
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    }

    resetCombo() {
      this.combo = 1;
    }

    spawnParticles(x, y, color, count = 14, speed = 260) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.3 + Math.random() * 0.9) * speed;
        const life = 0.25 + Math.random() * 0.35;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2 + Math.random() * 3.5,
          color,
          life,
          maxLife: life,
        });
      }
    }

    spawnFloatingText(x, y, text, color = '#00f0ff', size = 18) {
      this.floatingTexts.push({
        x,
        y,
        vy: -55,
        text,
        color,
        size,
        life: 0.95,
        maxLife: 0.95,
      });
    }

    spawnShockwave(x, y, color, startR = 16, expandR = 95, lineWidth = 4) {
      this.shockwaves.push({
        x,
        y,
        color,
        startR,
        expandR,
        lineWidth,
        life: 0.32,
        maxLife: 0.32,
      });
    }

    loop(ts) {
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTimestamp) / 1000));
      this.lastTimestamp = ts;
      this.time += rawDt;

      if (this.screen === 'playing') {
        this.updateGameplay(rawDt);
      } else if (this.screen === 'menu' || this.screen === 'levels' || this.screen === 'instructions') {
        // Animate ambient level backdrop on menu
        this.level = LS.LEVELS[0];
        this.enemies = [];
        this.projectiles = [];
        this.player = null;
      }

      this.renderer.render({
        level: this.level,
        player: this.player,
        enemies: this.enemies,
        projectiles: this.projectiles,
        particles: this.particles,
        slashes: this.slashes,
        shockwaves: this.shockwaves,
        floatingTexts: this.floatingTexts,
        time: this.time,
        shake: this.shake,
        bossIntroTimer: this.bossIntroTimer,
        bossIntroName: this.bossIntroName,
        victoryAnimTimer: this.victoryAnimTimer,
        securityBeam: this.level.mechanics.arenaHazard === 'security_beams' ? this.securityBeam : null,
      });

      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }

    updateGameplay(dt) {
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
      if (this.bossIntroTimer > 0) this.bossIntroTimer = Math.max(0, this.bossIntroTimer - dt);

      // Final Level 5 Victory Animation sequence
      if (this.victoryAnimTimer > 0) {
        this.victoryAnimTimer -= dt;
        this.updateVfx(dt * 0.65);
        if (this.victoryAnimTimer <= 0) {
          this.finishLevel();
        }
        return;
      }

      if (this.hitstop > 0) {
        this.hitstop -= dt;
        this.updateVfx(dt * 0.25);
        return;
      }

      const input = LS.Input.poll();
      const prevAttack = this.player.attackTimer;
      this.player.update(dt, input, this.level.platforms, this.level.mechanics.conveyorSpeed);

      // Spawn slash visual when attack starts
      if (prevAttack === 0 && this.player.attackTimer > 0) {
        this.slashes.push({
          x: this.player.x + this.player.facing * 24,
          y: this.player.y - 44,
          facing: this.player.facing,
          radius: 58,
          color: '#00f0ff',
          life: 0.18,
          maxLife: 0.18,
        });
      }

      // Level 4 Security Beam Hazard
      if (this.level.mechanics.arenaHazard === 'security_beams') {
        this.updateSecurityBeam(dt);
      }

      // Update Enemies
      const spawnProj = (p) => this.projectiles.push(p);
      const spawnDrone = (dx, dy) => {
        if (this.enemies.length < 4) {
          this.enemies.push(new Enemy({ type: 'drone', x: dx, y: dy, burst: 2 }, this.level.mechanics));
        }
      };

      this.enemies.forEach((enemy) => {
        enemy.update(dt, this.player, spawnProj, spawnDrone, (msg) => {
          this.showBanner(msg, 2.0);
          this.shake = 12;
          this.spawnShockwave(enemy.x, enemy.y - 50, '#ffd166', 25, 160, 6);
        });
      });

      // Resolve Player Attack vs Enemies
      if (this.player.isAttackActive()) {
        const atkBox = this.player.getAttackBox();
        for (let i = 0; i < this.enemies.length; i++) {
          const enemy = this.enemies[i];
          if (!enemy.alive || this.player.attackHitIds.has(enemy.id)) continue;
          if (!rectOverlap(atkBox, enemy.getHitbox())) continue;

          this.player.attackHitIds.add(enemy.id);

          // Cyber Ninja dodges frontal non-vulnerable swings!
          if (enemy.type === 'ninja' && enemy.state !== 'vulnerable' && enemy.state !== 'telegraph') {
            enemy.state = 'dodge';
            enemy.stateTimer = 0.24;
            enemy.vx = -enemy.facing * 420;
            this.spawnFloatingText(enemy.x, enemy.y - 84, 'EVADED! BLOCK FIRST', '#d946ef', 14);
            this.spawnParticles(enemy.x, enemy.y - 40, '#d946ef', 8, 180);
            continue;
          }

          const isCounter = enemy.state === 'vulnerable';
          const dmg = isCounter ? (enemy.isBoss ? 88 : 80) : 18;
          const dealt = enemy.takeDamage(dmg, isCounter);

          if (isCounter) {
            this.countersCount++;
            this.incrementCombo();
            const pts = this.addScore(enemy.isBoss ? 350 : 280);
            this.hitstop = 0.065;
            this.shake = 13;
            LS.Audio.counterAttack();
            this.spawnParticles(enemy.x, enemy.y - 42, '#ffd166', 24, 380);
            this.spawnShockwave(enemy.x, enemy.y - 42, '#ffd166', 18, 120, 5);
            this.slashes.push({
              x: enemy.x,
              y: enemy.y - 44,
              facing: this.player.facing,
              radius: 74,
              width: 14,
              color: '#ffd166',
              life: 0.22,
              maxLife: 0.22,
            });
            this.spawnFloatingText(enemy.x, enemy.y - 95, `COUNTER! -${dealt} (+${pts})`, '#ffd166', 20);
            if (!enemy.isBoss) {
              enemy.state = 'recover';
              enemy.stateTimer = 0.35;
            }
          } else {
            this.shake = 4;
            LS.Audio.swordClash();
            this.spawnParticles(enemy.x, enemy.y - 40, '#00f0ff', 10, 220);
            this.spawnFloatingText(enemy.x, enemy.y - 78, `-${dealt}`, '#eef6ff', 15);
          }

          if (!enemy.alive) {
            this.handleEnemyDefeated(enemy);
          }
        }
      }

      // Resolve Enemy Melee Attacks vs Player
      const playerBox = this.player.getHitbox();
      this.enemies.forEach((enemy) => {
        if (!enemy.alive || enemy.state !== 'attacking' || enemy.pendingAction !== 'melee' || enemy.meleeDidHit) {
          return;
        }
        if (rectOverlap(enemy.getMeleeBox(), playerBox)) {
          enemy.meleeDidHit = true;
          this.handleIncomingEnemyHit(enemy.isBoss ? 22 : 16, enemy, enemy.x, this.player.y - 44);
        }
      });

      // Update & Resolve Projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const proj = this.projectiles[i];
        proj.update(dt);
        if (!proj.alive) {
          this.projectiles.splice(i, 1);
          continue;
        }

        const pRect = {
          x: proj.x - proj.radius,
          y: proj.y - proj.radius,
          w: proj.radius * 2,
          h: proj.radius * 2,
        };

        if (proj.owner === 'enemy') {
          if (rectOverlap(pRect, playerBox)) {
            if (this.player.isBlockingActive()) {
              const perfect = this.player.isPerfectBlock(this.level.mechanics.perfectWindow);
              if (perfect) {
                this.perfectBlocksCount++;
                this.blocksCount++;
                this.incrementCombo();
                const pts = this.addScore(250);
                this.player.guardMeter = Math.min(this.player.maxGuard, this.player.guardMeter + 22);
                LS.Audio.perfectBlock();
                this.hitstop = 0.055;
                this.shake = 9;

                // Reflect laser back toward sourceEnemy or nearest living enemy!
                const target =
                  proj.sourceEnemy && proj.sourceEnemy.alive
                    ? proj.sourceEnemy
                    : this.enemies.find((e) => e.alive);

                proj.owner = 'player';
                proj.reflected = true;
                proj.damage = 55;
                proj.color = '#ffd166';
                if (target) {
                  const ty = target.flying ? target.y : target.y - target.h * 0.55;
                  const ang = Math.atan2(ty - proj.y, target.x - proj.x);
                  const spd = Math.hypot(proj.vx, proj.vy) * 1.65;
                  proj.vx = Math.cos(ang) * spd;
                  proj.vy = Math.sin(ang) * spd;
                  target.makeVulnerable(this.level.mechanics.openingDuration * 1.25);
                } else {
                  proj.vx = -proj.vx * 1.5;
                  proj.vy = -proj.vy * 1.5;
                }

                this.spawnParticles(proj.x, proj.y, '#ffd166', 18, 320);
                this.spawnShockwave(proj.x, proj.y, '#ffd166', 12, 95, 4);
                this.spawnFloatingText(this.player.x, this.player.y - 96, `PERFECT PARRY! +${pts}`, '#ffd166', 20);
              } else {
                this.blocksCount++;
                this.incrementCombo();
                const pts = this.addScore(100);
                this.player.guardMeter = Math.max(0, this.player.guardMeter - 10);
                LS.Audio.block();
                this.shake = 4;
                proj.alive = false;

                if (proj.sourceEnemy && proj.sourceEnemy.alive) {
                  proj.sourceEnemy.makeVulnerable(this.level.mechanics.openingDuration * 0.85);
                }

                this.spawnParticles(proj.x, proj.y, '#00f0ff', 12, 240);
                this.spawnShockwave(proj.x, proj.y, '#00f0ff', 10, 62, 3);
                this.spawnFloatingText(this.player.x, this.player.y - 88, `BLOCKED +${pts}`, '#00f0ff', 16);
              }
            } else if (this.player.takeDamage(proj.damage)) {
              proj.alive = false;
              this.onPlayerDamaged(proj.x, proj.y, proj.damage);
            }
          }
        } else if (proj.owner === 'player') {
          // Reflected projectile hits enemies!
          for (let j = 0; j < this.enemies.length; j++) {
            const enemy = this.enemies[j];
            if (!enemy.alive) continue;
            if (rectOverlap(pRect, enemy.getHitbox())) {
              proj.alive = false;
              const dealt = enemy.takeDamage(proj.damage, true);
              LS.Audio.counterAttack();
              this.shake = 8;
              this.spawnParticles(proj.x, proj.y, '#ffd166', 20, 320);
              this.spawnShockwave(proj.x, proj.y, '#ffd166', 14, 85, 4);
              this.spawnFloatingText(enemy.x, enemy.y - 80, `REFLECT HIT -${dealt}`, '#ffd166', 18);
              if (enemy.alive) {
                enemy.makeVulnerable(this.level.mechanics.openingDuration);
              } else {
                this.handleEnemyDefeated(enemy);
              }
              break;
            }
          }
        }
      }

      // Clean up dead enemies & check wave clear
      this.enemies = this.enemies.filter((e) => e.alive);
      if (this.enemies.length === 0 && this.victoryAnimTimer <= 0) {
        if (this.waveIdx + 1 < this.level.waves.length) {
          this.waveTransitionTimer += dt;
          if (this.waveTransitionTimer >= 0.85) {
            this.waveTransitionTimer = 0;
            this.spawnWave(this.waveIdx + 1);
          }
        } else {
          // Level complete!
          if (this.level.id === 5) {
            this.victoryAnimTimer = 3.2;
            LS.Audio.victory();
            LS.Audio.setMusicMode('victory');
          } else {
            this.finishLevel();
          }
        }
      }

      this.updateVfx(dt);
      this.updateHud();
    }

    handleIncomingEnemyHit(damage, sourceEnemy, hitX, hitY) {
      if (this.player.isBlockingActive()) {
        const perfect = this.player.isPerfectBlock(this.level.mechanics.perfectWindow);
        if (perfect) {
          this.perfectBlocksCount++;
          this.blocksCount++;
          this.incrementCombo();
          const pts = this.addScore(250);
          this.player.guardMeter = Math.min(this.player.maxGuard, this.player.guardMeter + 24);
          LS.Audio.perfectBlock();
          this.hitstop = 0.06;
          this.shake = 10;
          if (sourceEnemy) {
            sourceEnemy.makeVulnerable(this.level.mechanics.openingDuration * 1.3);
          }
          this.spawnParticles(hitX, hitY, '#ffd166', 20, 320);
          this.spawnShockwave(hitX, hitY, '#ffd166', 14, 100, 4);
          this.spawnFloatingText(this.player.x, this.player.y - 96, `PERFECT PARRY! +${pts}`, '#ffd166', 20);
        } else {
          this.blocksCount++;
          this.incrementCombo();
          const pts = this.addScore(100);
          this.player.guardMeter = Math.max(0, this.player.guardMeter - 12);
          LS.Audio.swordClash();
          this.shake = 5;
          if (sourceEnemy) {
            sourceEnemy.makeVulnerable(this.level.mechanics.openingDuration * 0.9);
          }
          this.spawnParticles(hitX, hitY, '#00f0ff', 14, 240);
          this.spawnFloatingText(this.player.x, this.player.y - 88, `PARRY +${pts}`, '#00f0ff', 16);
        }
      } else if (this.player.takeDamage(damage)) {
        this.onPlayerDamaged(hitX, hitY, damage);
      }
    }

    onPlayerDamaged(x, y, dmg) {
      this.resetCombo();
      this.shake = 12;
      this.spawnParticles(x, y, '#ff3b5c', 18, 280);
      this.spawnFloatingText(this.player.x, this.player.y - 86, `-${dmg}`, '#ff3b5c', 18);

      if (this.player.hp <= 0) {
        this.player.lives--;
        if (this.player.lives > 0) {
          this.player.hp = this.player.maxHp;
          this.player.invulnTimer = 1.8;
          this.spawnShockwave(this.player.x, this.player.y - 40, '#00f0ff', 15, 130, 5);
          this.spawnFloatingText(this.player.x, this.player.y - 108, 'LIFE RESTORED!', '#00f0ff', 20);
        } else {
          this.triggerGameOver();
        }
      }
    }

    handleEnemyDefeated(enemy) {
      this.enemiesDefeated++;
      this.incrementCombo();
      const pts = this.addScore(enemy.scoreValue);
      LS.Audio.enemyDefeat();
      this.shake = enemy.isBoss ? 20 : 9;
      this.spawnParticles(enemy.x, enemy.y - 40, enemy.isBoss ? '#ffd166' : '#ff2a85', enemy.isBoss ? 50 : 26, 420);
      this.spawnShockwave(enemy.x, enemy.y - 40, enemy.isBoss ? '#ffd166' : '#ff2a85', 20, enemy.isBoss ? 220 : 110, 5);
      this.spawnFloatingText(enemy.x, enemy.y - 100, `DEFEATED +${pts}`, '#00f0ff', 20);
    }

    updateSecurityBeam(dt) {
      const b = this.securityBeam;
      if (b.active) {
        b.activeTimer -= dt;
        const pBox = this.player.getHitbox();
        if (pBox.x < b.x + 20 && pBox.x + pBox.w > b.x - 20 && this.player.invulnTimer <= 0) {
          if (this.player.takeDamage(14)) {
            this.onPlayerDamaged(this.player.x, this.player.y - 40, 14);
          }
        }
        if (b.activeTimer <= 0) {
          b.active = false;
          b.timer = 4.2;
        }
      } else if (b.warning > 0) {
        b.warning -= dt;
        if (b.warning <= 0) {
          b.active = true;
          b.activeTimer = 0.32;
          LS.Audio.laserShoot();
          this.shake = 7;
        }
      } else {
        b.timer -= dt;
        if (b.timer <= 0) {
          b.x = Math.max(120, Math.min(LS.WORLD.WIDTH - 120, this.player.x));
          b.warning = 1.25;
        }
      }
    }

    updateVfx(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        this.shockwaves[i].life -= dt;
        if (this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    updateHud() {
      if (!this.player) return;

      const hpPct = (this.player.hp / this.player.maxHp) * 100;
      this.dom.hpFill.style.width = `${hpPct}%`;
      this.dom.hpFill.classList.toggle('low', hpPct <= 30);
      this.dom.hpText.textContent = `${Math.ceil(this.player.hp)} / ${this.player.maxHp}`;

      let pips = '';
      for (let i = 0; i < this.player.maxLives; i++) {
        pips += `<span class="life-pip ${i < this.player.lives ? '' : 'lost'}"></span>`;
      }
      this.dom.lives.innerHTML = pips;

      const dashReady = 1 - this.player.dashCooldown / this.player.dashMaxCooldown;
      this.dom.dashFill.style.width = `${Math.round(dashReady * 100)}%`;
      this.dom.guardFill.style.width = `${Math.round((this.player.guardMeter / this.player.maxGuard) * 100)}%`;

      this.dom.score.textContent = String(this.score).padStart(6, '0');
      this.dom.combo.textContent = `x${this.combo}`;
      this.dom.comboBox.classList.toggle('hot', this.combo >= 3);

      // Show Boss or nearest active Enemy HP bar
      const targetEnemy =
        this.enemies.find((e) => e.isBoss && e.alive) ||
        this.enemies.find((e) => e.state === 'vulnerable' && e.alive) ||
        this.enemies[0];

      if (targetEnemy && targetEnemy.alive) {
        this.dom.enemyHud.classList.remove('hidden');
        this.dom.enemyName.textContent =
          targetEnemy.isBoss && targetEnemy.maxPhases > 1
            ? `${targetEnemy.name} (PHASE ${targetEnemy.phase}/${targetEnemy.maxPhases})`
            : targetEnemy.name;
        this.dom.enemyHpFill.style.width = `${(targetEnemy.hp / targetEnemy.maxHp) * 100}%`;
        this.dom.enemyHpText.textContent = `${targetEnemy.hp} / ${targetEnemy.maxHp}`;

        if (targetEnemy.state === 'vulnerable') {
          this.dom.enemyState.textContent = 'VULNERABLE — STRIKE!';
          this.dom.enemyState.classList.add('vulnerable');
        } else if (targetEnemy.state === 'telegraph') {
          this.dom.enemyState.textContent = 'ATTACKING — BLOCK!';
          this.dom.enemyState.classList.remove('vulnerable');
        } else {
          this.dom.enemyState.textContent = targetEnemy.isBoss ? 'BOSS' : 'ENGAGED';
          this.dom.enemyState.classList.remove('vulnerable');
        }
      } else {
        this.dom.enemyHud.classList.add('hidden');
      }
    }

    computeRank() {
      const lifeBonus = this.player.lives * 500;
      const total = this.score + lifeBonus;
      let rank = 'C';
      if (this.player.lives === 3 && this.perfectBlocksCount >= 3) rank = 'S';
      else if (this.player.lives >= 2 && this.blocksCount >= 3) rank = 'A';
      else if (this.player.lives >= 2) rank = 'B';
      return { rank, lifeBonus, total };
    }

    finishLevel() {
      const { rank, lifeBonus, total } = this.computeRank();
      this.score = total;
      this.saveData = LS.Storage.recordLevelComplete(this.level.id, {
        score: total,
        rank,
        maxCombo: this.maxCombo,
        perfectBlocks: this.perfectBlocksCount,
      });

      if (this.level.id === 5) {
        this.showVictoryScreen(lifeBonus);
        return;
      }

      LS.Audio.levelComplete();
      this.dom.completeTitle.textContent = `${this.level.name} CLEARED`;
      this.dom.completeRank.textContent = `RANK ${rank}`;
      this.dom.completeStats.innerHTML = `
        <div class="stat-row"><span>TOTAL SCORE</span><strong>${total.toLocaleString()}</strong></div>
        <div class="stat-row"><span>LIVES BONUS (${this.player.lives}x)</span><strong>+${lifeBonus.toLocaleString()}</strong></div>
        <div class="stat-row"><span>PERFECT BLOCKS</span><strong>${this.perfectBlocksCount}</strong></div>
        <div class="stat-row"><span>COUNTERATTACKS</span><strong>${this.countersCount}</strong></div>
        <div class="stat-row"><span>MAX COMBO</span><strong>x${this.maxCombo}</strong></div>
      `;
      this.dom.btnNextLevel.textContent = `NEXT: LEVEL ${this.level.id + 1}`;
      this.showScreen('complete');
    }

    showVictoryScreen(lifeBonus = 0) {
      const totalCampaign = LS.Storage.getTotalScore(this.saveData);
      this.dom.victoryStats.innerHTML = `
        <div class="stat-row"><span>FINAL LEVEL SCORE</span><strong>${this.score.toLocaleString()}</strong></div>
        <div class="stat-row"><span>LIVES BONUS</span><strong>+${lifeBonus.toLocaleString()}</strong></div>
        <div class="stat-row"><span>PERFECT BLOCKS</span><strong>${this.perfectBlocksCount}</strong></div>
        <div class="stat-row"><span>MAX COMBO</span><strong>x${this.maxCombo}</strong></div>
        <div class="stat-row"><span>CAMPAIGN TOTAL SCORE</span><strong style="color:var(--gold)">${totalCampaign.toLocaleString()}</strong></div>
      `;
      this.dom.victorySummary.innerHTML = LS.LEVELS.map((lvl) => {
        const rec = this.saveData.completed[lvl.id];
        return `
          <div class="victory-lvl-chip">
            <div>L${lvl.id}: ${lvl.name}</div>
            <strong>${rec ? `${rec.score.toLocaleString()} (${rec.rank})` : '—'}</strong>
          </div>
        `;
      }).join('');
      this.showScreen('victory');
    }

    triggerGameOver() {
      LS.Audio.gameOver();
      this.dom.gameoverStats.innerHTML = `
        <div class="stat-row"><span>SECTOR</span><strong>${this.level.id} — ${this.level.name}</strong></div>
        <div class="stat-row"><span>SCORE REACHED</span><strong>${this.score.toLocaleString()}</strong></div>
        <div class="stat-row"><span>PERFECT BLOCKS</span><strong>${this.perfectBlocksCount}</strong></div>
        <div class="stat-row"><span>MAX COMBO</span><strong>x${this.maxCombo}</strong></div>
      `;
      this.showScreen('gameover');
    }
  }

  global.addEventListener('DOMContentLoaded', () => {
    LS.Game = new LaserSamuraiGame();
  });
})(window);
