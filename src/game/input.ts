/** Everything the player can do besides moving, by key. */
export type Action =
  | 'reload'
  | 'use'
  | 'slow'
  | 'fly'
  | 'photo'
  | 'time'
  | 'rebuild'
  | 'stats'
  | 'hud'
  | 'mute'
  | 'weapon1'
  | 'weapon2'
  | 'weapon3'
  | 'weapon4'
  | 'weapon5'
  | 'weapon6'
  | 'weapon7'
  | 'weapon8'
  | 'next'
  | 'prev'
  | 'shot';
const KEYS: Record<string, Action> = {
  KeyR: 'reload',
  KeyE: 'use',
  KeyF: 'slow',
  KeyN: 'fly',
  KeyP: 'photo',
  KeyT: 'time',
  KeyB: 'rebuild',
  KeyI: 'stats',
  KeyH: 'hud',
  KeyM: 'mute',
  Digit1: 'weapon1',
  Digit2: 'weapon2',
  Digit3: 'weapon3',
  Digit4: 'weapon4',
  Digit5: 'weapon5',
  Digit6: 'weapon6',
  Digit7: 'weapon7',
  Digit8: 'weapon8',
  BracketRight: 'next',
  BracketLeft: 'prev',
  KeyX: 'next',
};

/** Keyboard, mouse, trackpad and gamepad. Mouse look works with pointer lock and, where that is refused, by moving the free cursor. */
export class Input {
  readonly held = new Set<string>();
  private readonly buttons = new Set<number>();
  private dx = 0;
  private dy = 0;
  private wheel = 0;
  private wheelAt = 0;
  /** Edge events since the last frame. */
  readonly pressed = new Set<Action>();
  firePressed = false;
  aimPressed = false;
  locked = false;
  /** Set when the browser refuses pointer lock. */
  free = false;
  active = false;
  private cx = 0.5;
  private cy = 0.5;
  private lockedAt = 0;
  private pad = { fire: false, aim: false, keys: new Set<number>() };
  onAction: ((a: Action) => void) | null = null;
  onLock: ((locked: boolean) => void) | null = null;

  constructor(private readonly el: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (
        e.code === 'Tab' ||
        e.code === 'Space' ||
        e.code.startsWith('Arrow') ||
        (KEYS[e.code] && !e.metaKey && !e.ctrlKey)
      )
        e.preventDefault();
      if (e.repeat || e.metaKey) return;
      this.held.add(e.code);
      if (e.code === 'KeyQ') this.aimPressed = true;
      if (e.code === 'Enter') this.firePressed = true;
      const a = KEYS[e.code];
      if (a) {
        this.pressed.add(a);
        this.onAction?.(a);
      }
    });
    // Mac browsers swallow key-up events while Command is down.
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      if (e.key === 'Meta') this.held.clear();
    });
    window.addEventListener('blur', () => {
      this.release();
    });
    el.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      e.preventDefault();
      const b = e.button === 0 && e.ctrlKey ? 2 : e.button;
      this.buttons.add(e.button === 0 && e.ctrlKey ? 20 : b);
      if (b === 0) this.firePressed = true;
      if (b === 2) this.aimPressed = true;
    });
    window.addEventListener('mouseup', (e) => {
      this.buttons.delete(e.button);
      if (e.button === 0) this.buttons.delete(20);
    });
    window.addEventListener('contextmenu', (e) => {
      if (this.active) e.preventDefault();
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      this.cx = e.clientX / innerWidth;
      this.cy = e.clientY / innerHeight; // Browsers report the jump to the lock position, and now and then a stray leap, as movement.
      if (
        !(this.locked || this.free) ||
        e.timeStamp - this.lockedAt < 90 ||
        Math.abs(e.movementX) > 360 ||
        Math.abs(e.movementY) > 360
      )
        return;
      this.dx += e.movementX;
      this.dy += e.movementY;
    });
    el.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        e.preventDefault();
        const now = performance.now();
        if (now - this.wheelAt > 260) this.wheel = 0;
        this.wheel += e.deltaY;
        if (Math.abs(this.wheel) > 28 && now - this.wheelAt > 200) {
          const a: Action = this.wheel > 0 ? 'next' : 'prev';
          this.pressed.add(a);
          this.onAction?.(a);
          this.wheel = 0;
          this.wheelAt = now;
        }
      },
      { passive: false },
    );
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === el;
      if (this.locked) {
        this.free = false;
        this.lockedAt = performance.now();
        this.dx = this.dy = 0;
      } else this.release();
      this.onLock?.(this.locked);
    });
  }
  release(): void {
    this.held.clear();
    this.buttons.clear();
  }

  /** Ask for the pointer. Resolves to false when the browser refuses. Call from a click. */
  async lock(): Promise<boolean> {
    const ask = async (o?: object): Promise<boolean> => {
      try {
        const r = (this.el.requestPointerLock as unknown as (o?: object) => Promise<void> | undefined).call(this.el, o);
        if (r) await r;
        else await new Promise((ok) => setTimeout(ok, 180));
        return document.pointerLockElement === this.el;
      } catch {
        return false;
      }
    };
    if (typeof this.el.requestPointerLock !== 'function') return false;
    // Raw motion first: no acceleration between the hand and the view.
    return (await ask({ unadjustedMovement: true })) || (await ask());
  }
  unlock(): void {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  down(...codes: string[]): boolean {
    return codes.some((c) => this.held.has(c));
  }
  get fire(): boolean {
    return this.buttons.has(0) || this.held.has('Enter') || this.pad.fire;
  }
  get aim(): boolean {
    return this.buttons.has(2) || this.buttons.has(20) || this.held.has('KeyQ') || this.pad.aim;
  }

  /** View movement since the last call, in radians at normal sensitivity. */
  look(dt: number): [number, number] {
    let x = this.dx * 0.0021,
      y = this.dy * 0.0021;
    this.dx = this.dy = 0;
    const k = 1.9 * dt;
    if (this.held.has('ArrowLeft')) x -= k;
    if (this.held.has('ArrowRight')) x += k;
    if (this.held.has('ArrowUp')) y -= k * 0.7;
    if (this.held.has('ArrowDown')) y += k * 0.7;
    // A free cursor keeps turning the view once it reaches the edge of the window.
    if (this.free && !this.locked) {
      const e = (v: number): number => (v < 0.08 ? -(1 - v / 0.08) : v > 0.92 ? (v - 0.92) / 0.08 : 0);
      x += e(this.cx) * 2.4 * dt;
      y += e(this.cy) * 1.3 * dt;
    }
    const g = this.gamepad();
    if (g) {
      const c = (v: number): number => (Math.abs(v) < 0.14 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.14) / 0.86) ** 2);
      x += c(g.axes[2] ?? 0) * 3.4 * dt;
      y += c(g.axes[3] ?? 0) * 2.2 * dt;
    }
    return [x, y];
  }
  move(): { x: number; z: number; up: number } {
    let x = (this.down('KeyD') ? 1 : 0) - (this.down('KeyA') ? 1 : 0),
      z = (this.down('KeyS') ? 1 : 0) - (this.down('KeyW') ? 1 : 0);
    const up = (this.down('Space') ? 1 : 0) - (this.down('KeyC') ? 1 : 0),
      g = this.gamepad();
    if (g) {
      const ax = g.axes[0] ?? 0,
        az = g.axes[1] ?? 0;
      if (Math.hypot(ax, az) > 0.18) {
        x += ax;
        z += az;
      }
    }
    return { x, z, up };
  }
  get jump(): boolean {
    return this.down('Space') || !!this.gamepad()?.buttons[0]?.pressed;
  }
  get crouch(): boolean {
    return this.down('KeyC') || !!this.gamepad()?.buttons[1]?.pressed;
  }
  get sprint(): boolean {
    return this.down('ShiftLeft', 'ShiftRight') || !!this.gamepad()?.buttons[10]?.pressed;
  }

  private gamepad(): Gamepad | null {
    if (!this.active || !navigator.getGamepads) return null;
    for (const g of navigator.getGamepads()) if (g?.connected && g.mapping === 'standard') return g;
    return null;
  }
  /** Read the gamepad's buttons. Call once per frame before anything else. */
  poll(): void {
    const g = this.gamepad(),
      p = this.pad;
    if (!g) {
      p.fire = p.aim = false;
      return;
    }
    const fire = (g.buttons[7]?.value ?? 0) > 0.4,
      aim = (g.buttons[6]?.value ?? 0) > 0.4;
    if (fire && !p.fire) this.firePressed = true;
    if (aim && !p.aim) this.aimPressed = true;
    p.fire = fire;
    p.aim = aim;
    const map: Record<number, Action> = { 2: 'reload', 3: 'next', 5: 'next', 4: 'prev', 11: 'slow', 12: 'use' };
    for (const [i, a] of Object.entries(map)) {
      const on = !!g.buttons[Number(i)]?.pressed;
      if (on && !p.keys.has(Number(i))) {
        this.pressed.add(a);
        this.onAction?.(a);
      }
      if (on) p.keys.add(Number(i));
      else p.keys.delete(Number(i));
    }
  }
  /** Forget this frame's edge events. */
  flush(): void {
    this.pressed.clear();
    this.firePressed = this.aimPressed = false;
  }
}
