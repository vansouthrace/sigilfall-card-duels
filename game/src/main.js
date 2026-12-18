// main.js — boots Sigilfall, owns the screen state (title, battle, help,
// victory, defeat), routes mouse and keyboard actions into the rules in
// state.js, paces the rival's turn and the clash with banners and sound,
// and builds the deterministic ?shot= states used for screenshots.

import { cardById, makeInstance } from './cards.js';
import {
  canPlay, clearJustPlayed, createMatch, drawCards, matchWinner, nextRound,
  playCard, pushLog, resolveClash, seededRng,
} from './state.js';
import { planIntent } from './ai.js';
import { renderBattle, renderEnd, renderHelp, renderTitle } from './render.js';
import { bindKeyboard, fitStage } from './input.js';
import { isMuted, setMuted, sounds } from './audio.js';

const root = document.getElementById('root');
fitStage(document.getElementById('stage'));

let screen = 'title'; // title | battle | help | won | lost
let state = createMatch(seededRng(20261218));
const ui = {
  selected: null,
  focusLane: 1,
  intent: null,
  message: '',
  banner: '',
  shake: false,
  showClash: false,
  muted: false,
};
let busy = false;
let helpReturn = 'battle';

function refreshIntent() {
  ui.intent = state.phase === 'player' ? planIntent(state) : null;
}

function draw() {
  if (screen === 'title') renderTitle(root, ui);
  else if (screen === 'help') renderHelp(root, state, ui);
  else if (screen === 'won') renderEnd(root, state, ui, true);
  else if (screen === 'lost') renderEnd(root, state, ui, false);
  else renderBattle(root, state, ui);
}

function startMatch() {
  state = createMatch();
  screen = 'battle';
  busy = false;
  ui.selected = null;
  ui.message = '';
  ui.banner = 'ROUND 1';
  ui.showClash = false;
  refreshIntent();
  sounds.deal();
  draw();
  setTimeout(() => { ui.banner = ''; if (screen === 'battle') draw(); }, 1150);
}

function selectCard(index) {
  if (screen !== 'battle' || busy || state.phase !== 'player') return;
  if (index < 0 || index >= state.player.hand.length) return;
  ui.selected = ui.selected === index ? null : index;
  ui.message = '';
  sounds.select();
  draw();
}

function tryPlaySelected(lane) {
  if (screen !== 'battle' || busy || state.phase !== 'player') return;
  ui.focusLane = lane;
  if (ui.selected === null) {
    ui.message = 'Select a card from your hand first.';
    draw();
    return;
  }
  const check = canPlay(state, 'player', ui.selected, lane);
  if (!check.ok) {
    ui.message = check.reason;
    sounds.error();
    draw();
    return;
  }
  const events = playCard(state, 'player', ui.selected, lane);
  ui.selected = null;
  ui.message = '';
  sounds.play();
  if (events.includes('heal')) sounds.heal();
  if (events.includes('draw')) sounds.draw();
  if (events.includes('kindle')) sounds.kindle();
  // A suit pair landing in the lane earns its little chime.
  const laneSuits = state.player.lanes[lane].map((inst) => cardById(inst.cardId).suit);
  if (laneSuits.length >= 2 && new Set(laneSuits).size < laneSuits.length) {
    sounds.synergy();
  }
  refreshIntent();
  draw();
}

function redrawSelected() {
  if (screen !== 'battle' || busy || state.phase !== 'player' || state.redrawUsed) return;
  if (ui.selected === null) {
    ui.message = 'Select the card you want to redraw.';
    draw();
    return;
  }
  const [gone] = state.player.hand.splice(ui.selected, 1);
  state.player.discard.push(gone);
  state.redrawUsed = true;
  ui.selected = null;
  drawCards(state, 'player', 1);
  pushLog(state, 'You redraw a card.');
  sounds.draw();
  refreshIntent();
  draw();
}

function endTurn() {
  if (screen !== 'battle' || busy || state.phase !== 'player') return;
  busy = true;
  ui.selected = null;
  ui.message = '';
  state.phase = 'rival';
  ui.banner = "VESPER'S TURN";
  refreshIntent();
  sounds.turn();
  draw();
  setTimeout(rivalPlays, 850);
}

// The rival plays its announced intent first, then keeps playing while it
// can afford to, one card at a time so each play can be watched.
function rivalPlays() {
  ui.banner = '';
  const step = () => {
    const plan = planIntent(state);
    if (!plan) {
      setTimeout(clashPhase, 650);
      return;
    }
    playCard(state, 'rival', plan.handIndex, plan.lane);
    sounds.rivalPlay();
    draw();
    setTimeout(step, 780);
  };
  step();
}

function clashPhase() {
  state.phase = 'clash';
  ui.banner = 'CLASH!';
  draw();
  setTimeout(() => {
    ui.banner = '';
    resolveClash(state);
    ui.showClash = true;
    ui.shake = true;
    sounds.clash();
    draw();
    setTimeout(() => {
      ui.shake = false;
      ui.showClash = false;
      clearJustPlayed(state);
      const winner = matchWinner(state);
      if (winner === 'player') {
        screen = 'won';
        busy = false;
        sounds.win();
        draw();
      } else if (winner === 'rival') {
        screen = 'lost';
        busy = false;
        sounds.lose();
        draw();
      } else {
        nextRound(state);
        ui.banner = `ROUND ${state.round}`;
        refreshIntent();
        busy = false;
        sounds.deal();
        draw();
        setTimeout(() => { ui.banner = ''; if (screen === 'battle') draw(); }, 1000);
      }
    }, 1650);
  }, 800);
}

function toggleHelp() {
  if (screen === 'help') {
    screen = helpReturn;
  } else {
    helpReturn = screen === 'title' ? 'title' : 'battle';
    screen = 'help';
    if (helpReturn === 'title') {
      // Help from the title shows over a fresh table behind the card.
      state = createMatch(seededRng(7));
      refreshIntent();
    }
  }
  draw();
}

function toggleMute() {
  ui.muted = !isMuted();
  setMuted(ui.muted);
  draw();
}

const actions = {
  selectCard,
  cycleCard(delta) {
    if (screen !== 'battle' || busy || state.phase !== 'player') return;
    const count = state.player.hand.length;
    if (count === 0) return;
    const next = ui.selected === null
      ? (delta > 0 ? 0 : count - 1)
      : (ui.selected + delta + count) % count;
    ui.selected = next;
    sounds.select();
    draw();
  },
  moveLaneFocus(delta) {
    if (screen !== 'battle') return;
    ui.focusLane = (ui.focusLane + delta + 3) % 3;
    sounds.select();
    draw();
  },
  confirm() {
    if (screen === 'title' || screen === 'won' || screen === 'lost') startMatch();
    else if (screen === 'help') toggleHelp();
    else tryPlaySelected(ui.focusLane);
  },
  endTurn,
  toggleHelp,
  toggleMute,
  restart() {
    if (screen !== 'title') startMatch();
  },
  escape() {
    if (screen === 'help') toggleHelp();
    else if (screen === 'battle') { ui.selected = null; draw(); }
  },
};
bindKeyboard(actions);

root.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target || target.disabled) return;
  const action = target.dataset.action;
  const index = Number(target.dataset.index);
  if (action === 'play') startMatch();
  else if (action === 'help') toggleHelp();
  else if (action === 'close-help') toggleHelp();
  else if (action === 'select-card') selectCard(index);
  else if (action === 'lane') tryPlaySelected(index);
  else if (action === 'end-turn') endTurn();
  else if (action === 'redraw') redrawSelected();
  else if (action === 'mute') toggleMute();
  else if (action === 'restart') startMatch();
});

// ---- deterministic screenshot states (?shot=title|battle|win|loss) ----
// A rich mid-game: both hands full and readable, every lane contested,
// life, energy, round, score and the rival's announced intent all visible.
function shotBattleState() {
  const s = createMatch(seededRng(424242));
  s.round = 5;
  s.score = 1280;
  s.laneWins = 6;
  s.damageDealt = 9;
  s.energy = 4;
  s.player.life = 14;
  s.rival.life = 11;
  s.player.hand = ['magma-brute', 'mist-oracle', 'thorn-knight', 'pearl-sprite', 'mirror-djinn']
    .map((id) => makeInstance(id));
  s.rival.hand = ['tempest-queen', 'reef-warden', 'zephyr-finch', 'ash-herald', 'vine-trickster']
    .map((id) => makeInstance(id));
  s.player.lanes = [
    [makeInstance('cinder-fox'), makeInstance('bramble-cub')],
    [makeInstance('elder-treant')],
    [makeInstance('storm-scribe'), makeInstance('zephyr-finch')],
  ];
  s.rival.lanes = [
    [makeInstance('thorn-knight')],
    [makeInstance('abyss-leviathan')],
    [makeInstance('cinder-fox'), makeInstance('ash-herald')],
  ];
  s.log = [
    'Round 5: 8 energy. Your move.',
    'Clash: L1 6-5 · L2 7-9 · L3 5-5.',
    'Rival plays Abyss Leviathan to lane 2.',
    'You play Elder Treant to lane 2.',
  ];
  return s;
}

function applyShotMode(shot) {
  if (shot === 'title') {
    screen = 'title';
  } else if (shot === 'battle') {
    state = shotBattleState();
    screen = 'battle';
    ui.selected = 0;
    ui.focusLane = 0;
    refreshIntent();
  } else if (shot === 'win' || shot === 'loss') {
    state = shotBattleState();
    if (shot === 'win') {
      state.rival.life = 0;
      state.player.life = 9;
      state.score = 2140;
      state.laneWins = 11;
      state.damageDealt = 20;
      screen = 'won';
    } else {
      state.player.life = 0;
      state.rival.life = 7;
      state.score = 860;
      state.laneWins = 4;
      state.damageDealt = 13;
      screen = 'lost';
    }
    ui.selected = null;
    refreshIntent();
  }
  draw();
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) applyShotMode(shot);
else draw();
