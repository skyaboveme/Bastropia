export const turnstileScript = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export type TurnstileNode = {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  querySelector(selector: string): unknown;
};

export type TurnstileApi = {
  render?: (node: TurnstileNode) => void;
};

/** Widgets that do not already have an iframe or a finished render. */
export function pendingTurnstiles(nodes: Iterable<TurnstileNode>) {
  return [...nodes].filter((node) => !node.querySelector('iframe') && node.getAttribute('data-rendered') !== '1');
}

/**
 * Render each empty widget once. Returns the widgets still waiting when the
 * Turnstile script has not loaded, so the caller can load it and try again.
 */
export function mountTurnstiles(nodes: Iterable<TurnstileNode>, turnstile?: TurnstileApi | null) {
  const pending = pendingTurnstiles(nodes);
  if (!pending.length || !turnstile || typeof turnstile.render !== 'function') return pending;
  const waiting: TurnstileNode[] = [];
  for (const node of pending) {
    try {
      turnstile.render(node);
      node.setAttribute('data-rendered', '1');
    } catch {
      waiting.push(node);
    }
  }
  return waiting;
}

type TurnstileWindow = {
  turnstile?: TurnstileApi;
  __bpTurnstile?: boolean;
};

type TurnstileDocument = {
  querySelectorAll(selector: string): Iterable<TurnstileNode>;
  querySelector(selector: string): { addEventListener(type: string, listener: () => void): void } | null;
  addEventListener(type: string, listener: () => void): void;
  head?: { appendChild(node: unknown): void };
  createElement?(tag: string): {
    src: string;
    async: boolean;
    onload: (() => void) | null;
  };
};

/** Load the explicit Turnstile script once, then render widgets on this page and after ClientRouter swaps. */
export function bootTurnstile(doc: TurnstileDocument, win: TurnstileWindow) {
  const paint = () => {
    const nodes = doc.querySelectorAll('.cf-turnstile');
    const waiting = mountTurnstiles(nodes, win.turnstile);
    if (!waiting.length) return;
    const existing = doc.querySelector('script[src*="turnstile/v0/api.js"]');
    const again = () => {
      mountTurnstiles(doc.querySelectorAll('.cf-turnstile'), win.turnstile);
    };
    if (existing) {
      existing.addEventListener('load', again);
      return;
    }
    if (!doc.createElement || !doc.head) return;
    const script = doc.createElement('script');
    script.src = turnstileScript;
    script.async = true;
    script.onload = again;
    doc.head.appendChild(script);
  };
  if (!win.__bpTurnstile) {
    win.__bpTurnstile = true;
    doc.addEventListener('astro:page-load', paint);
  }
  paint();
}
