// Keyboard, mouse and gamepad mapped onto named actions. Pointer lock is used when the page is allowed to; otherwise holding a button and dragging looks around.
export const BINDS = {
  fwd: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['KeyC', 'ControlLeft'],
  walk: ['CapsLock', 'AltLeft'],
  use: ['KeyE'],
  reload: ['KeyR'],
  light: ['KeyF'],
  dodge: ['Space'],
  heal: ['KeyH'],
  bag: ['Tab', 'KeyI'],
  swap: ['KeyQ'],
  shove: ['KeyV'],
  throw: ['KeyG'],
  slot1: ['Digit1'],
  slot2: ['Digit2'],
  slot3: ['Digit3'],
  slot4: ['Digit4'],
  shoulder: ['KeyX'],
  inspect: ['KeyT'],
  map: ['KeyJ'],
  menu: ['Escape', 'KeyP'],
  fire: ['M0'],
  aim: ['M2'],
};
const PAD = {
  0: 'dodge',
  1: 'crouch',
  2: 'reload',
  3: 'use',
  4: 'throw',
  5: 'shove',
  6: 'aim',
  7: 'fire',
  8: 'bag',
  9: 'menu',
  10: 'sprint',
  11: 'shoulder',
  12: 'light',
  13: 'heal',
  14: 'slot1',
  15: 'slot2',
};

export class Input {
  constructor(el) {
    this.el = el;
    this.down = new Set();
    this.hit = new Set();
    this.up = new Set();
    this.dx = this.dy = 0;
    this.wheel = 0;
    this.locked = false;
    this.drag = false;
    this.canLock = true;
    this.enabled = false;
    this.sens = 1;
    this.invert = false;
    this.pad = { lx: 0, ly: 0, rx: 0, ry: 0, b: {} };
    this.code = {};
    for (const a in BINDS) for (const k of BINDS[a]) this.code[k] = a;
    addEventListener('keydown', e => {
      if (e.repeat) return;
      const a = this.code[e.code];
      if (a) {
        if (this.enabled || a === 'menu' || a === 'bag') {
          if (e.code !== 'Escape') e.preventDefault();
        }
        this.press(a);
      }
      this.onkey?.(e);
    });
    addEventListener('keyup', e => {
      const a = this.code[e.code];
      if (a) this.release(a);
    });
    el.addEventListener('mousedown', e => {
      if (!this.enabled) return;
      e.preventDefault();
      if (!this.locked && this.canLock) this.lock();
      if (!this.locked && !this.canLock) {
        this.drag = true;
      }
      this.press(e.button === 0 ? 'fire' : e.button === 2 ? 'aim' : 'shoulder');
    });
    addEventListener('mouseup', e => {
      this.drag = false;
      this.release(e.button === 0 ? 'fire' : e.button === 2 ? 'aim' : 'shoulder');
    });
    addEventListener('mousemove', e => {
      if (this.locked || this.drag) {
        this.dx += clip(e.movementX);
        this.dy += clip(e.movementY);
      }
      this.mx = e.clientX;
      this.my = e.clientY;
    });
    addEventListener(
      'wheel',
      e => {
        this.wheel += Math.sign(e.deltaY);
      },
      { passive: true },
    );
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('blur', () => {
      this.clear();
      this.onblur?.();
    });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === el;
      if (was && !this.locked && this.enabled) {
        this.clear();
        this.onunlock?.();
      }
    });
    document.addEventListener('pointerlockerror', () => {
      this.canLock = false;
    });
  }
  lock() {
    if (this.locked || !this.canLock) return;
    try {
      const p = this.el.requestPointerLock?.({ unadjustedMovement: true });
      p?.catch?.(() => {
        try {
          this.el.requestPointerLock()?.catch?.(() => {
            this.canLock = false;
          });
        } catch {
          this.canLock = false;
        }
      });
      if (!this.el.requestPointerLock) this.canLock = false;
    } catch {
      this.canLock = false;
    }
  }
  unlock() {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
  press(a) {
    if (!this.down.has(a)) this.hit.add(a);
    this.down.add(a);
  }
  release(a) {
    if (this.down.delete(a)) this.up.add(a);
  }
  clear() {
    for (const a of this.down) this.up.add(a);
    this.down.clear();
  }
  held(a) {
    return this.down.has(a);
  }
  pressed(a) {
    return this.hit.has(a);
  }
  released(a) {
    return this.up.has(a);
  }
  eat(a) {
    this.hit.delete(a);
  }
  axis() {
    let x = (this.held('left') ? 1 : 0) - (this.held('right') ? 1 : 0),
      z = (this.held('fwd') ? 1 : 0) - (this.held('back') ? 1 : 0);
    if (Math.hypot(this.pad.lx, this.pad.ly) > 0.15) {
      x = -this.pad.lx;
      z = -this.pad.ly;
    }
    const l = Math.hypot(x, z);
    if (l > 1) {
      x /= l;
      z /= l;
    }
    return [x, z];
  }
  look(dt) {
    const s = 0.0021 * this.sens;
    let x = this.dx * s,
      y = this.dy * s * (this.invert ? -1 : 1);
    const c = v => Math.sign(v) * Math.pow(Math.max(0, Math.abs(v) - 0.12) / 0.88, 1.8);
    x += c(this.pad.rx) * 3.4 * dt * this.sens;
    y += c(this.pad.ry) * 2.3 * dt * this.sens * (this.invert ? -1 : 1);
    this.dx = this.dy = 0;
    return [x, y];
  }
  poll() {
    const g = navigator.getGamepads?.()[0];
    if (!g) return;
    this.pad.lx = g.axes[0] || 0;
    this.pad.ly = g.axes[1] || 0;
    this.pad.rx = g.axes[2] || 0;
    this.pad.ry = g.axes[3] || 0;
    g.buttons.forEach((b, i) => {
      const a = PAD[i];
      if (!a) return;
      const d = b.pressed || b.value > 0.4;
      if (d && !this.pad.b[i]) {
        this.pad.b[i] = 1;
        this.press(a);
        this.usingPad = true;
      } else if (!d && this.pad.b[i]) {
        this.pad.b[i] = 0;
        this.release(a);
      }
    });
  }
  end() {
    this.hit.clear();
    this.up.clear();
    this.wheel = 0;
  }
}
const clip = v => Math.max(-180, Math.min(180, v || 0));
