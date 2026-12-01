(function (global) {
  const LS = (global.LaserSamurai = global.LaserSamurai || {});

  class InputManager {
    constructor() {
      this.keys = new Set();
      this.prevActions = {
        jump: false,
        dash: false,
        attack: false,
        block: false,
        pause: false,
      };
      this.touchButtons = {
        jump: false,
        dash: false,
        attack: false,
        block: false,
      };
      this.stickX = 0; // -1 .. 1
      this.stickPointerId = null;
      this.touchMode = 'auto';
      this.isTouchDevice =
        'ontouchstart' in global ||
        (global.navigator && global.navigator.maxTouchPoints > 0) ||
        (global.matchMedia && global.matchMedia('(pointer: coarse)').matches);

      this.stickEl = null;
      this.knobEl = null;
      this.touchContainer = null;
      this.onPausePressed = null;
    }

    init(onPausePressed) {
      this.onPausePressed = onPausePressed;
      this.touchContainer = document.getElementById('touch-controls');
      this.stickEl = document.getElementById('virtual-stick');
      this.knobEl = document.getElementById('stick-knob');

      global.addEventListener('keydown', (e) => this.handleKeyDown(e));
      global.addEventListener('keyup', (e) => this.handleKeyUp(e));
      global.addEventListener('blur', () => this.clearAll());

      this.bindVirtualStick();
      this.bindTouchButtons();
      this.updateTouchVisibility(false);
    }

    setTouchMode(mode) {
      this.touchMode = mode;
    }

    shouldShowTouch() {
      if (this.touchMode === 'on') return true;
      if (this.touchMode === 'off') return false;
      return this.isTouchDevice;
    }

    updateTouchVisibility(inGameplay) {
      if (!this.touchContainer) return;
      if (inGameplay && this.shouldShowTouch()) {
        this.touchContainer.classList.remove('hidden');
      } else {
        this.touchContainer.classList.add('hidden');
      }
    }

    handleKeyDown(e) {
      const code = e.code;
      const relevant = [
        'KeyA',
        'KeyD',
        'KeyW',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'Space',
        'ShiftLeft',
        'ShiftRight',
        'KeyJ',
        'KeyK',
        'Escape',
      ];
      if (relevant.includes(code)) {
        if (code === 'Space' || code.startsWith('Arrow')) {
          e.preventDefault();
        }
        LS.Audio.init();
      }
      if (code === 'Escape' && !e.repeat) {
        if (this.onPausePressed) this.onPausePressed();
        return;
      }
      this.keys.add(code);
    }

    handleKeyUp(e) {
      this.keys.delete(e.code);
    }

    clearAll() {
      this.keys.clear();
      this.stickX = 0;
      this.stickPointerId = null;
      Object.keys(this.touchButtons).forEach((k) => {
        this.touchButtons[k] = false;
      });
      this.updateKnobVisual(0);
      document.querySelectorAll('.touch-btn.pressed').forEach((el) => el.classList.remove('pressed'));
    }

    bindVirtualStick() {
      if (!this.stickEl) return;

      const updateStickFromEvent = (clientX) => {
        const rect = this.stickEl.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const maxRadius = rect.width * 0.36;
        const dx = clientX - centerX;
        const clamped = Math.max(-maxRadius, Math.min(maxRadius, dx));
        const norm = clamped / maxRadius;
        this.stickX = Math.abs(norm) < 0.16 ? 0 : norm;
        this.updateKnobVisual(clamped);
      };

      this.stickEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        LS.Audio.init();
        this.stickPointerId = e.pointerId;
        this.stickEl.setPointerCapture(e.pointerId);
        updateStickFromEvent(e.clientX);
      });

      this.stickEl.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        e.preventDefault();
        updateStickFromEvent(e.clientX);
      });

      const releaseStick = (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        this.stickPointerId = null;
        this.stickX = 0;
        this.updateKnobVisual(0);
      };

      this.stickEl.addEventListener('pointerup', releaseStick);
      this.stickEl.addEventListener('pointercancel', releaseStick);
    }

    updateKnobVisual(offsetX) {
      if (this.knobEl) {
        this.knobEl.style.transform = `translate(${offsetX}px, 0px)`;
      }
    }

    bindTouchButtons() {
      const buttons = document.querySelectorAll('.touch-btn[data-action]');
      buttons.forEach((btn) => {
        const action = btn.dataset.action;
        const press = (e) => {
          e.preventDefault();
          LS.Audio.init();
          this.touchButtons[action] = true;
          btn.classList.add('pressed');
          if (btn.setPointerCapture) {
            try {
              btn.setPointerCapture(e.pointerId);
            } catch (_) {}
          }
        };
        const release = (e) => {
          e.preventDefault();
          this.touchButtons[action] = false;
          btn.classList.remove('pressed');
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('pointerleave', (e) => {
          if (e.buttons === 0) release(e);
        });
      });
    }

    poll() {
      const keyLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
      const keyRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
      let moveX = 0;
      if (keyLeft) moveX -= 1;
      if (keyRight) moveX += 1;
      if (moveX === 0 && this.stickX !== 0) {
        moveX = this.stickX > 0 ? 1 : -1;
      }

      const jump =
        this.keys.has('Space') ||
        this.keys.has('KeyW') ||
        this.keys.has('ArrowUp') ||
        this.touchButtons.jump;
      const dash =
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.touchButtons.dash;
      const attack = this.keys.has('KeyJ') || this.touchButtons.attack;
      const block = this.keys.has('KeyK') || this.touchButtons.block;

      const state = {
        moveX,
        jump,
        dash,
        attack,
        block,
        jumpPressed: jump && !this.prevActions.jump,
        dashPressed: dash && !this.prevActions.dash,
        attackPressed: attack && !this.prevActions.attack,
        blockPressed: block && !this.prevActions.block,
      };

      this.prevActions.jump = jump;
      this.prevActions.dash = dash;
      this.prevActions.attack = attack;
      this.prevActions.block = block;

      return state;
    }
  }

  LS.Input = new InputManager();
})(window);
