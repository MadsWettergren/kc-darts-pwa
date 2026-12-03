// Tells the dialogs how much of the screen the on-screen keyboard covers, as the CSS
// variable --keyboard. It is 0px whenever the keyboard is closed, so nothing moves then.
export function trackKeyboard() {
  const viewport = window.visualViewport;
  if (!viewport) return; // an old browser: the dialogs simply stay where they are

  const root = document.documentElement;

  function update() {
    if (!viewport) return;
    // Pinching to zoom also shrinks the visible area, and that is not a keyboard.
    const zoomed = viewport.scale > 1.01;
    const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    // A real keyboard covers well over 80 px. Anything smaller is just browser bars.
    root.style.setProperty('--keyboard', !zoomed && covered > 80 ? `${Math.round(covered)}px` : '0px');
  }

  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  update();
}