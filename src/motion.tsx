// Motion kit: small, dependency-free UI micro-interactions shared by Garrett's apps.
// Everything here turns itself off for people who ask their device for reduced motion,
// except hold-to-confirm, which is a safety step and keeps working (without the animation).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import './motion.css';

export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Run a state change as a cross-fade between the old and new screen, where the browser can. */
export function transition(change: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (calm() || !d.startViewTransition) return change();
  d.startViewTransition(() => flushSync(change));
}

/**
 * A highlight that slides to the selected tab or chip instead of jumping.
 * `groups` is a CSS selector for the tab rows; inside each, the selected child is found with `active`.
 * The highlight is the group's ::before, placed with CSS variables, so React's DOM is never touched.
 */
export function installSliders(groups: string, active = '.on, [aria-current="page"], [aria-selected="true"]') {
  const place = () => {
    document.querySelectorAll<HTMLElement>(groups).forEach((g) => {
      if (!g.classList.contains('slide-group')) g.classList.add('slide-group');
      const hits = Array.from(g.children).filter((c) => c.matches(active)) as HTMLElement[];
      // Only single-choice rows slide; a row with several picks keeps its normal look.
      const one = hits.length === 1;
      if (one !== g.classList.contains('slide-one')) g.classList.toggle('slide-one', one);
      const on = hits[0];
      if (!one || !on) { g.style.setProperty('--so', '0'); return; }
      const fresh = !g.style.getPropertyValue('--sw');
      g.style.setProperty('--sx', `${on.offsetLeft}px`);
      g.style.setProperty('--sy', `${on.offsetTop}px`);
      g.style.setProperty('--sw', `${on.offsetWidth}px`);
      g.style.setProperty('--sh', `${on.offsetHeight}px`);
      g.style.setProperty('--so', '1');
      if (fresh) {
        g.classList.add('slide-instant');
        requestAnimationFrame(() => requestAnimationFrame(() => g.classList.remove('slide-instant')));
      }
    });
  };
  let raf = 0;
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
  new MutationObserver(schedule).observe(document.body, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-current', 'aria-selected'],
  });
  addEventListener('resize', schedule);
  document.fonts?.ready.then(schedule);
  schedule();
}

/** A small confetti-like burst at a point on screen. */
export function burst(x: number, y: number, { count = 12, spread = 1, colors }: { count?: number; spread?: number; colors?: string[] } = {}) {
  if (calm()) return;
  const css = getComputedStyle(document.documentElement);
  const palette = colors ?? ['--accent', '--sage', '--honey', '--warn']
    .map((v) => css.getPropertyValue(v).trim()).filter(Boolean);
  if (!palette.length) palette.push('#e4a7a6', '#8fa58c', '#e7b8a3');
  const root = document.createElement('div');
  root.className = 'mk-burst';
  root.style.left = `${x}px`;
  root.style.top = `${y}px`;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const d = (22 + Math.random() * 22) * spread;
    const s = document.createElement('i');
    s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    s.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    s.style.setProperty('--c', palette[i % palette.length]);
    s.style.setProperty('--r', `${Math.random() * 180}deg`);
    if (i % 3 === 0) s.className = 'dot';
    root.append(s);
  }
  document.body.append(root);
  setTimeout(() => root.remove(), 900);
}

export function burstFrom(el: Element | null | undefined, opts?: Parameters<typeof burst>[2]) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, opts);
}

/**
 * Burst when the last open box in a list gets checked (role="checkbox" buttons or real checkboxes).
 * Checking things off happens many times a day, so the celebration is kept for finishing the list.
 */
export function installCheckBursts(selector = '[role="checkbox"], input[type="checkbox"]', opts?: Parameters<typeof burst>[2]) {
  const isOn = (c: Element) => (c instanceof HTMLInputElement ? c.checked : c.getAttribute('aria-checked') === 'true');
  document.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest?.(selector);
    if (!el) return;
    // Capture phase: a role="checkbox" still shows its old state; a real checkbox has already flipped.
    const turningOn = el instanceof HTMLInputElement ? el.checked : el.getAttribute('aria-checked') === 'false';
    if (!turningOn) return;
    const list = el.closest('ul, ol, [role="list"], table, tbody, .rows');
    // Look again once the app has re-drawn: a checked row may have moved or gone.
    setTimeout(() => {
      const left = list?.isConnected ? Array.from(list.querySelectorAll(selector)).filter((c) => !isOn(c)).length : 0;
      if (left === 0) burstFrom(el.isConnected ? el : list, opts);
    }, 60);
  }, true);
}

/** Numbers that count up to their value (and glide when it changes). */
export function CountUp({ value, format = (n) => String(Math.round(n)), ms = 400 }: { value: number; format?: (n: number) => string; ms?: number }) {
  const [shown, setShown] = useState(() => (calm() ? value : 0));
  const last = useRef(calm() ? value : 0);
  useEffect(() => {
    if (calm()) { setShown(value); last.current = value; return; }
    const from = last.current;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const v = from + (value - from) * (1 - Math.pow(1 - k, 3));
      last.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return (
    <span className="mk-count">
      <span className="mk-sr">{format(value)}</span>
      <span aria-hidden="true">{format(shown)}</span>
    </span>
  );
}

/**
 * Press and hold to confirm. The fill shows how long is left; letting go early cancels.
 * Works with mouse, touch, and holding Space or Enter on the keyboard.
 */
export function HoldButton({ children, onConfirm, ms = 900, className = '', hint = 'Press and hold to confirm' }: {
  children: ReactNode; onConfirm: () => void; ms?: number; className?: string; hint?: string;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(0);
  const start = () => {
    if (timer.current) return;
    setHolding(true);
    timer.current = window.setTimeout(() => { timer.current = 0; setHolding(false); navigator.vibrate?.(15); onConfirm(); }, ms);
  };
  const stop = () => { clearTimeout(timer.current); timer.current = 0; setHolding(false); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button type="button" className={`mk-hold ${holding ? 'holding' : ''} ${className}`} style={{ ['--hold-ms' as string]: `${ms}ms` }}
      aria-description={hint} title={hint}
      onPointerDown={(e) => { e.preventDefault(); start(); }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') stop(); }}
      onContextMenu={(e) => e.preventDefault()}>
      <span className="mk-hold-fill" aria-hidden="true" />
      <span className="mk-hold-label">{children}</span>
    </button>
  );
}

/**
 * A styled replacement for window.confirm(): `if (await ask('Delete this?')) …`.
 * With `hold`, the confirm button must be pressed and held, so a slip of the finger can't delete anything.
 */
export function ask(message: string, opts: { detail?: string; yes?: string; no?: string; hold?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const back = document.activeElement as HTMLElement | null;
    const done = (v: boolean) => { root.unmount(); host.remove(); back?.focus?.(); resolve(v); };
    root.render(<AskDialog message={message} {...opts} done={done} />);
  });
}

function AskDialog({ message, detail, yes = 'Delete', no = 'Cancel', hold = true, done }: {
  message: string; detail?: string; yes?: string; no?: string; hold?: boolean; done: (v: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="mk-ask" onCancel={(e) => { e.preventDefault(); done(false); }}
      onClick={(e) => { if (e.target === ref.current) done(false); }}>
      <p className="mk-ask-msg">{message}</p>
      {detail && <p className="mk-ask-detail">{detail}</p>}
      <div className="mk-ask-actions">
        <button type="button" className="mk-ask-no" autoFocus onClick={() => done(false)}>{no}</button>
        {hold
          ? <HoldButton className="mk-ask-yes" onConfirm={() => done(true)}>Hold to {yes.toLowerCase()}</HoldButton>
          : <button type="button" className="mk-ask-yes" onClick={() => done(true)}>{yes}</button>}
      </div>
    </dialog>
  );
}

/**
 * Swipe a row sideways on a phone: right for `right` (usually done), left for `left` (usually remove).
 * Returns a ref to put on the row element. Mouse users keep the normal buttons.
 */
export function useSwipe<T extends HTMLElement>(opts: { right?: () => void; left?: () => void; rightLabel?: string; leftLabel?: string }) {
  const ref = useRef<T>(null);
  const live = useRef(opts);
  live.current = opts;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.add('mk-swipe');
    let x0 = 0, y0 = 0, dx = 0, id = -1, mode: 'idle' | 'maybe' | 'swipe' = 'idle';
    // The last few positions, to tell a quick flick from a slow drag.
    let trail: { x: number; t: number }[] = [];
    const set = (v: number) => {
      // --swx only sizes the coloured label behind the row; the row itself moves with its own transform.
      el.style.setProperty('--swx', `${v}px`);
      for (const c of Array.from(el.children) as HTMLElement[]) c.style.transform = v ? `translateX(${v}px)` : '';
      el.dataset.swipe = v > 0 ? 'right' : v < 0 ? 'left' : '';
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || (e.target as Element).closest('input, textarea, select')) return;
      x0 = e.clientX; y0 = e.clientY; dx = 0; id = e.pointerId; mode = 'maybe'; trail = [];
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id || mode === 'idle') return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      if (mode === 'maybe') {
        if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) { mode = 'idle'; return; }
        if (Math.abs(mx) < 12) return;
        mode = 'swipe';
        el.setPointerCapture(e.pointerId);
        el.classList.add('swiping');
      }
      const can = mx > 0 ? !!live.current.right : !!live.current.left;
      dx = can ? mx : mx * 0.15;
      trail.push({ x: dx, t: e.timeStamp });
      if (trail.length > 6) trail.shift();
      set(dx);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const was = mode;
      mode = 'idle'; id = -1;
      if (was !== 'swipe') return;
      el.classList.remove('swiping');
      // Far enough, or a quick flick the same way (over 0.3 px per ms in the last moments, at least 40px).
      const first = trail.find((p) => e.timeStamp - p.t < 120) ?? trail[0];
      const speed = first && e.timeStamp > first.t ? (dx - first.x) / (e.timeStamp - first.t) : 0;
      const flick = Math.abs(dx) > 40 && Math.abs(speed) > 0.3 && Math.sign(speed) === Math.sign(dx);
      const far = Math.abs(dx) > Math.min(110, el.offsetWidth * 0.33) || flick;
      const act = dx > 0 ? live.current.right : live.current.left;
      // A swipe is not a tap: swallow the click it would otherwise make.
      const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      el.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => el.removeEventListener('click', eat, { capture: true }), 400);
      if (far && act) {
        set(dx > 0 ? el.offsetWidth : -el.offsetWidth);
        navigator.vibrate?.(10);
        setTimeout(() => { act(); set(0); }, calm() ? 0 : 180);
      } else set(0);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.dataset.rightLabel = opts.right ? (opts.rightLabel ?? 'Done') : '';
    el.dataset.leftLabel = opts.left ? (opts.leftLabel ?? 'Remove') : '';
  });
  return ref;
}

/** Grey placeholder blocks that shimmer while content loads, then hand over to the real thing. */
export function Skeleton({ rows = 3, card = true }: { rows?: number; card?: boolean }) {
  return (
    <div className={`mk-skel ${card ? 'mk-skel-card' : ''}`} aria-busy="true" aria-label="Loading">
      <i className="mk-skel-title" />
      {Array.from({ length: rows }, (_, i) => <i key={i} style={{ width: `${88 - ((i * 23) % 40)}%` }} />)}
    </div>
  );
}
