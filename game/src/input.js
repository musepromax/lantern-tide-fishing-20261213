// Mouse + keyboard, translated into four verbs the game understands:
// press (start charge / hook / start reeling), release, spot choice, keys.
// Clicks on buttons and panels are left to the DOM (data-action handlers).
export function bindInput(stage, handlers) {
  const isChrome = (e) => e.target.closest('button, #panel, #catch-card, #end-screen, #title-card, #hud');

  stage.addEventListener('pointerdown', (e) => {
    if (isChrome(e)) return;
    e.preventDefault();
    handlers.press();
  });
  window.addEventListener('pointerup', () => handlers.release());

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) handlers.press();
      return;
    }
    const key = e.key.toLowerCase();
    if (key >= '1' && key <= '3') handlers.spot(Number(key) - 1);
    else if (['b', 'l', 'h', 'p', 'm', 'r'].includes(key)) handlers.key(key);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') { e.preventDefault(); handlers.release(); }
  });
}
