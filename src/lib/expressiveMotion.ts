/**
 * Material 3 Expressive motion primitives powered by Anime.js 4.
 * Native View Transitions own route morphs; Anime.js owns content choreography
 * and tactile micro-interactions so the two do not animate the same surface.
 */
import { animate, createTimeline, spring, stagger } from 'animejs';
import { prefersReducedMotion, shouldViewTransition } from './motion';

type Revertible = { revert: () => unknown };
const interactiveSelector = 'button:not(:disabled), a.nav-link, a.btn, .tile, .track-row, .home-shortcut';

function noMotion(): () => void { return () => {}; }

export function animatePageEntrance(root: HTMLElement): () => void {
  if (prefersReducedMotion()) return noMotion();
  if (shouldViewTransition()) {
    try {
      if (document.documentElement.matches(':active-view-transition')) return noMotion();
    } catch { /* Older engines may not recognize the pseudo-class. */ }
  }

  const page = root.querySelector<HTMLElement>('.page');
  if (!page) return noMotion();
  const targets = Array.from(page.children).filter((node): node is HTMLElement => node instanceof HTMLElement);
  if (!targets.length) return noMotion();

  const timeline = createTimeline();
  timeline.add(targets, {
    opacity: [0, 1],
    y: [16, 0],
    scale: [0.99, 1],
    delay: stagger(34, { start: 12 }),
    duration: 420,
    ease: spring({ bounce: 0.08, duration: 420 }),
  }, 0);

  return () => { timeline.revert(); };
}

export function installExpressivePressMotion(root: Document | HTMLElement): () => void {
  if (prefersReducedMotion()) return noMotion();

  const active = new Map<HTMLElement, Revertible>();
  let pressed: HTMLElement | null = null;

  const getTarget = (event: Event): HTMLElement | null => {
    const origin = event.target;
    if (!(origin instanceof Element)) return null;
    const target = origin.closest<HTMLElement>(interactiveSelector);
    if (!target || target.hasAttribute('disabled') || target.getAttribute('aria-disabled') === 'true') return null;
    return target;
  };

  const run = (target: HTMLElement, pressedState: boolean) => {
    active.get(target)?.revert();
    const animation = animate(target, pressedState
      ? { scale: 0.975, duration: 90, ease: 'out(4)' }
      : {
          scale: 1,
          duration: 390,
          ease: spring({ bounce: 0.22, duration: 360 }),
          onComplete: () => active.delete(target),
        },
    ) as unknown as Revertible;
    active.set(target, animation);
  };

  const onPointerDown = (event: Event) => {
    const pointer = event as PointerEvent;
    if (pointer.button !== 0 || !pointer.isPrimary) return;
    const target = getTarget(event);
    if (!target) return;
    pressed = target;
    run(target, true);
  };
  const release = () => {
    if (!pressed) return;
    run(pressed, false);
    pressed = null;
  };
  const onKeyDown = (event: Event) => {
    const key = event as KeyboardEvent;
    if (key.repeat || (key.key !== 'Enter' && key.key !== ' ')) return;
    const target = getTarget(event);
    if (!target) return;
    pressed = target;
    run(target, true);
  };
  const onKeyUp = (event: Event) => {
    const key = event as KeyboardEvent;
    if (key.key === 'Enter' || key.key === ' ') release();
  };

  root.addEventListener('pointerdown', onPointerDown, { passive: true });
  root.addEventListener('pointerup', release, { passive: true });
  root.addEventListener('pointercancel', release, { passive: true });
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', onKeyUp);

  return () => {
    root.removeEventListener('pointerdown', onPointerDown);
    root.removeEventListener('pointerup', release);
    root.removeEventListener('pointercancel', release);
    root.removeEventListener('keydown', onKeyDown);
    root.removeEventListener('keyup', onKeyUp);
    active.forEach((animation) => animation.revert());
    active.clear();
    pressed = null;
  };
}
