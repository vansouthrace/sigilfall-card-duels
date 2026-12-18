// input.js — keyboard control for Sigilfall. Mouse clicks are delegated in
// main.js; this module only translates key presses into game actions:
// 1-7 select a hand card, arrows choose a lane, Enter plays, Space ends
// the turn, H help, M mute, R restart, Esc closes overlays.

export function bindKeyboard(actions) {
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key >= '1' && key <= '7') {
      actions.selectCard(Number(key) - 1);
    } else if (key === 'ArrowLeft' || key === 'a') {
      actions.moveLaneFocus(-1);
      event.preventDefault();
    } else if (key === 'ArrowRight' || key === 'd') {
      actions.moveLaneFocus(1);
      event.preventDefault();
    } else if (key === 'Enter') {
      actions.confirm();
    } else if (key === 'Tab') {
      actions.cycleCard(event.shiftKey ? -1 : 1);
      event.preventDefault();
    } else if (key === 'e' || key === 'E' || key === ' ') {
      actions.endTurn();
      event.preventDefault();
    } else if (key === 'h' || key === 'H' || key === '?') {
      actions.toggleHelp();
    } else if (key === 'm' || key === 'M') {
      actions.toggleMute();
    } else if (key === 'r' || key === 'R') {
      actions.restart();
    } else if (key === 'Escape') {
      actions.escape();
    }
  });
}

// Scale the fixed 1280x800 stage to fit smaller windows without scrolling,
// keeping the table proportions (and thumbnail legibility) intact.
export function fitStage(stage) {
  const apply = () => {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800, 1.6);
    stage.style.transform = `scale(${scale})`;
  };
  window.addEventListener('resize', apply);
  apply();
}
