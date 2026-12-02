export interface ScrollView {
  /** Centra la vista horizontal. */
  center(): void;
  /** Recalcula flechas y degradados según el recorrido disponible. */
  update(): void;
}

/** Flechas y degradados laterales de la pecera desplazable. */
export function bindScrollView(wrap: HTMLElement, hints: HTMLElement, left: HTMLButtonElement, right: HTMLButtonElement): ScrollView {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const update = () => {
    const max = wrap.scrollWidth - wrap.clientWidth;
    const canLeft = max > 1 && wrap.scrollLeft > 1;
    const canRight = max > 1 && wrap.scrollLeft < max - 1;
    hints.hidden = max <= 1;
    left.hidden = !canLeft;
    right.hidden = !canRight;
    hints.classList.toggle('can-left', canLeft);
    hints.classList.toggle('can-right', canRight);
  };
  const by = (dir: -1 | 1) => wrap.scrollBy({ left: dir * wrap.clientWidth * 0.6, behavior: reduce.matches ? 'auto' : 'smooth' });
  left.addEventListener('click', () => by(-1));
  right.addEventListener('click', () => by(1));
  wrap.addEventListener('scroll', update, { passive: true });
  return {
    update,
    center() {
      wrap.scrollLeft = (wrap.scrollWidth - wrap.clientWidth) / 2;
      update();
    },
  };
}
