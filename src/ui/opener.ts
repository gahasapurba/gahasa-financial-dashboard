/**
 * The element that opened a dialog, so focus can return to it on close.
 * Safari on macOS does not focus a button that is clicked with the mouse, so `document.activeElement` is
 * just <body> there and focus used to land at the top of the page after closing (found 9 Des 2026 in cnt-it-apd-web with
 * the WebKit test runs). We also remember the last control the pointer pressed and use it as a fallback.
 */
const CONTROL = 'button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [role="button"]';
let lastPressed: HTMLElement | null = null;

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => {
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>(CONTROL) : null;
    if (el) lastPressed = el;
  }, true);
}

export function currentOpener(): HTMLElement | null {
  const active = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
  if (active && active !== document.body) return active;
  return lastPressed && lastPressed.isConnected ? lastPressed : null;
}
