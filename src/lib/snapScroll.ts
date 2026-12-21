const SELECTOR = '.now-grid, .feature-track, .h-track, .today-row, .heb-scroll';

function arm(node: HTMLElement) {
  if (node.dataset.snapArm === '1') return;
  node.dataset.snapArm = '1';
  const enable = () => {
    node.classList.add('is-snap');
  };
  node.addEventListener('pointerdown', enable, { once: true, passive: true });
  node.addEventListener('touchstart', enable, { once: true, passive: true });
  node.addEventListener('wheel', enable, { once: true, passive: true });
  node.addEventListener('keydown', enable, { once: true });
}

/** Keep CSS snap off until a person moves the row, so load-time snap cannot cancel LCP. */
export function bootSnapScroll(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>(SELECTOR).forEach(arm);
}
