// render.js — draws the whole Sigilfall table as DOM: the rival's open
// hand, the three lanes with their running totals, your hand, the intent
// panel, and the title / help / victory / defeat overlays. One render
// function rebuilds the stage from state; clicks are delegated by main.js
// through data-action attributes.

import { SUIT_BLURBS, SUITS, abilityLabel, cardById, printedPower } from './cards.js';
import { laneCardPowers, lanePower, LANE_COUNT } from './state.js';
import { laneLeads } from './ai.js';

const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function suitChip(suitKey) {
  const suit = SUITS[suitKey];
  return `<span class="suit-chip" style="--suit:${suit.colour}">${suit.shape} ${suit.name}</span>`;
}

// A full card face: cost gem top-left, suit shape top-right, big art glyph,
// name, ability text, and a huge power number bottom-right. `size` is
// 'hand' (yours), 'rival' (the open rival hand) or 'lane' (in play).
export function cardFace(instance, size, extra = {}) {
  const def = cardById(instance.cardId);
  const suit = SUITS[def.suit];
  const power = extra.power ?? printedPower(instance);
  const classes = ['card', `card-${size}`, extra.selected ? 'selected' : '',
    extra.affordable === false ? 'unaffordable' : '',
    instance.justPlayed ? 'just-played' : '',
    extra.intent ? 'intent-card' : ''].join(' ');
  const attrs = extra.action
    ? `data-action="${extra.action}" data-index="${extra.index}" role="button" tabindex="-1"`
    : '';
  const note = extra.note ? `<span class="card-note">${esc(extra.note)}</span>` : '';
  const fatigue = instance.fatigue > 0 ? `<span class="fatigue" title="Fatigue">-${instance.fatigue}</span>` : '';
  return `
  <div class="${classes}" ${attrs}
       style="--suit:${suit.colour};--deep:${suit.deep};--glow:${suit.glow};--tilt:${extra.tilt || 0}deg;--delay:${extra.delay || 0}ms"
       title="${esc(def.name)} — ${esc(def.text)}">
    <div class="card-top">
      <span class="cost-gem" title="Energy cost">${def.cost}</span>
      <span class="card-suit" title="${suit.name}">${suit.shape}</span>
    </div>
    <div class="card-art">${def.art}<span class="art-shape">${suit.shape}</span></div>
    <div class="card-name">${esc(def.name)}</div>
    ${size === 'lane' ? '' : `<div class="ability-tag">${abilityLabel(def)}</div><div class="card-text">${esc(def.text)}</div>`}
    <div class="card-bottom">
      ${suitChip(def.suit)}
      <span class="power-badge" title="Power">${power}</span>
    </div>
    ${note}${fatigue}
  </div>`;
}

function laneColumn(state, ui, lane) {
  const rivalCards = laneCardPowers(state, 'rival', lane)
    .map((entry, i) => cardFace(entry.instance, 'lane', { power: entry.power, note: entry.note, delay: i * 60 }))
    .join('');
  const playerCards = laneCardPowers(state, 'player', lane)
    .map((entry, i) => cardFace(entry.instance, 'lane', { power: entry.power, note: entry.note, delay: i * 60 }))
    .join('');
  const mine = lanePower(state, 'player', lane);
  const theirs = lanePower(state, 'rival', lane);
  const lead = theirs > mine ? 'rival-leads' : mine > theirs ? 'player-leads' : 'even';
  const intentHere = ui.intent && ui.intent.lane === lane && state.phase === 'player';
  const focused = ui.focusLane === lane;
  const clash = state.lastClash && ui.showClash ? state.lastClash[lane] : null;
  const floater = clash && (clash.damageToRival > 0 || clash.damageToPlayer > 0)
    ? `<div class="floater ${clash.damageToRival > 0 ? 'good' : 'bad'}">${clash.damageToRival > 0 ? `-${clash.damageToRival} rival` : `-${clash.damageToPlayer} you`}</div>`
    : '';
  return `
  <section class="lane ${lead} ${intentHere ? 'intent-lane' : ''} ${focused ? 'focused' : ''}"
           data-action="lane" data-index="${lane}" title="Play the selected card into lane ${lane + 1}">
    <div class="lane-cards rival-side">${rivalCards || '<div class="empty-slot">rival lane empty</div>'}</div>
    <div class="lane-versus">
      <span class="lane-total rival-total">${theirs}</span>
      <span class="lane-label">LANE ${lane + 1}${intentHere ? ' ⚠ rival aims here' : ''}</span>
      <span class="lane-total player-total">${mine}</span>
    </div>
    <div class="lane-cards player-side">${playerCards || '<div class="empty-slot">click a card, then this lane</div>'}</div>
    ${floater}
  </section>`;
}

function intentPanel(state, ui) {
  const leads = laneLeads(state);
  const leadText = leads.map((lead, i) =>
    `<span class="lead lead-${lead}">L${i + 1} ${lead === 'even' ? '=' : lead === 'player' ? '▲ you' : '▼ rival'}</span>`).join('');
  let intentHtml;
  if (state.phase !== 'player') {
    intentHtml = `<div class="intent-none">${state.phase === 'rival' ? 'Vesper is playing…' : 'The clash resolves…'}</div>`;
  } else if (ui.intent) {
    const def = cardById(ui.intent.cardId);
    const suit = SUITS[def.suit];
    intentHtml = `
      <div class="intent-line">⚠ Vesper intends</div>
      <div class="intent-card-name" style="color:${suit.glow}">${suit.shape} ${esc(def.name)}</div>
      <div class="intent-detail">cost ${def.cost} · power ${def.power} → <b>Lane ${ui.intent.lane + 1}</b></div>
      <div class="intent-hint">Counter it, outbid it, or let the lane go.</div>`;
  } else {
    intentHtml = `<div class="intent-none">Vesper has no play this round. Press your lead.</div>`;
  }
  return `
  <aside class="side-panel">
    <div class="panel-box intent-box">
      <div class="panel-title">RIVAL INTENT</div>
      ${intentHtml}
      <div class="lead-row">${leadText}</div>
    </div>
    <div class="panel-box energy-box">
      <div class="panel-title">YOUR ENERGY</div>
      <div class="energy-pips">${energyPips(state.energy, Math.min(3 + state.round, 10))}</div>
      <div class="energy-number">${state.energy} energy</div>
    </div>
    <div class="panel-actions">
      <button class="big-button end-turn" data-action="end-turn" ${state.phase !== 'player' ? 'disabled' : ''}>⚔ END TURN <small>· Space</small></button>
      <button class="small-button" data-action="redraw" ${state.phase !== 'player' || state.redrawUsed ? 'disabled' : ''}>
        ↻ Redraw selected ${state.redrawUsed ? '(used)' : '(1/round)'}</button>
    </div>
    <div class="panel-box log-box">
      ${state.log.map((line) => `<div class="log-line">${esc(line)}</div>`).join('')}
    </div>
  </aside>`;
}

function energyPips(energy, max) {
  let pips = '';
  for (let i = 0; i < max; i++) pips += `<span class="pip ${i < energy ? 'lit' : ''}"></span>`;
  return pips;
}

function headerBar(state, ui) {
  return `
  <header class="top-bar">
    <div class="duelist rival-duelist">
      <span class="portrait rival-portrait">☾</span>
      <span class="duelist-name">VESPER<small>the Sigilkeeper</small></span>
      <span class="life-total rival-life" title="Rival life">♥ ${state.rival.life}</span>
    </div>
    <div class="match-centre">
      <span class="match-title">SIGILFALL</span>
      <span class="match-meta">Round <b>${state.round}</b> · Score <b>${state.score}</b> · Lanes won <b>${state.laneWins}</b></span>
    </div>
    <div class="duelist player-duelist">
      <span class="life-total player-life" title="Your life">♥ ${state.player.life}</span>
      <span class="duelist-name">YOU<small>open-hand duelist</small></span>
      <span class="portrait player-portrait">▲</span>
      <button class="icon-button" data-action="help" title="How to play (H)">?</button>
      <button class="icon-button" data-action="mute" title="Mute (M)">${ui.muted ? '✕' : '♪'}</button>
      <button class="icon-button" data-action="restart" title="Restart (R)">↻</button>
    </div>
  </header>`;
}

function rivalHand(state, ui) {
  const cards = state.rival.hand.map((inst, i) => cardFace(inst, 'rival', {
    tilt: (i - (state.rival.hand.length - 1) / 2) * 2.2,
    delay: i * 70,
    intent: ui.intent && ui.intent.handIndex === i && state.phase === 'player',
  })).join('');
  return `
  <div class="hand-row rival-hand">
    <span class="hand-label">VESPER'S HAND — face up<br><small>deck ${state.rival.deck.length}</small></span>
    <div class="hand-cards">${cards || '<div class="empty-hand">no cards</div>'}</div>
  </div>`;
}

function playerHand(state, ui) {
  const cards = state.player.hand.map((inst, i) => cardFace(inst, 'hand', {
    action: 'select-card',
    index: i,
    selected: ui.selected === i,
    affordable: cardById(inst.cardId).cost <= state.energy && state.phase === 'player',
    tilt: (i - (state.player.hand.length - 1) / 2) * 1.6,
    delay: i * 70,
  })).join('');
  return `
  <div class="hand-row player-hand">
    <span class="hand-label">YOUR HAND<br><small>deck ${state.player.deck.length} · keys 1-7</small></span>
    <div class="hand-cards">${cards || '<div class="empty-hand">no cards — end the turn</div>'}</div>
  </div>`;
}

export function renderBattle(root, state, ui) {
  const lanes = Array.from({ length: LANE_COUNT }, (_, lane) => laneColumn(state, ui, lane)).join('');
  root.innerHTML = `
    <div class="table ${ui.shake ? 'shake' : ''}">
      ${headerBar(state, ui)}
      ${rivalHand(state, ui)}
      <main class="board">
        <div class="lanes">${lanes}</div>
        ${intentPanel(state, ui)}
      </main>
      ${playerHand(state, ui)}
      <footer class="hint-bar">
        Click a card, then a lane · <b>1-7</b> select · <b>←→</b> lane · <b>Enter</b> play · <b>Space</b> end turn · <b>H</b> help · <b>M</b> mute · <b>R</b> restart
        ${ui.message ? `<span class="hint-message">${esc(ui.message)}</span>` : ''}
      </footer>
      ${ui.banner ? `<div class="turn-banner">${esc(ui.banner)}</div>` : ''}
    </div>`;
}

const FAN_CARDS = ['phoenix-matriarch', 'abyss-leviathan', 'tempest-queen', 'elder-treant', 'magma-brute'];

export function renderTitle(root, ui) {
  const fan = FAN_CARDS.map((id, i) => {
    const inst = { uid: 9000 + i, cardId: id, fatigue: 0, justPlayed: false };
    return `<div class="fan-card" style="--fan:${(i - 2) * 9}deg;--lift:${Math.abs(i - 2) * 14}px">${cardFace(inst, 'hand')}</div>`;
  }).join('');
  const legend = Object.values(SUITS).map((suit) =>
    `<span class="legend-suit" style="--suit:${suit.colour}" title="${esc(SUIT_BLURBS[suit.key])}">${suit.shape} ${suit.name}</span>`).join('');
  root.innerHTML = `
    <div class="table title-table">
      <div class="title-wrap">
        <div class="title-kicker">AN OPEN-HAND CARD DUEL IN THREE LANES</div>
        <h1 class="game-title">SIGIL<span>FALL</span></h1>
        <p class="title-sub">Vesper's hand lies face-up and her plan is announced.
          Read it, counter it, and take her 20 life before she takes yours.</p>
        <div class="card-fan">${fan}</div>
        <div class="title-buttons">
          <button class="big-button play-button" data-action="play">▶ PLAY THE DUEL</button>
          <button class="small-button title-how" data-action="help">How to play</button>
        </div>
        <div class="suit-legend">${legend}</div>
        <div class="title-foot">Keyboard + mouse · pair a suit in a lane for +1 synergy · Enter to start</div>
      </div>
    </div>`;
}

export function renderHelp(root, state, ui) {
  renderBattle(root, state, ui);
  const overlay = document.createElement('div');
  overlay.className = 'overlay help-overlay';
  overlay.innerHTML = `
    <div class="help-card">
      <h2>How to play Sigilfall</h2>
      <p><b>Goal:</b> reduce Vesper from ♥20 to 0 before she does the same to you.</p>
      <p><b>Each round</b> you gain energy (4, then +1 a round, max 10) and draw 2 cards.
         Play cards into the three lanes, then press <b>END TURN</b>. Vesper plays,
         then every lane clashes: the higher total wins and deals the difference
         to the loser's life. Losing cards are swept away; winners stay but take
         1 fatigue (-1 power).</p>
      <p><b>Open hand:</b> Vesper's cards and her intended play are shown. The intent
         updates as you play, so counter the lane she aims at — or bait her.</p>
      <p><b>Synergy:</b> two cards of one suit in a lane each gain +1.
         ${Object.values(SUITS).map((s) => `<span style="color:${s.glow}">${s.shape} ${s.name}</span>`).join(' · ')}</p>
      <p><b>Abilities:</b> Swift +2 vs a Swift-less lane · Shield absorbs life damage ·
         Pierce +2 life through Shield · Echo copies your strongest ally ·
         Kindle gains energy · plus draw and heal on play.</p>
      <p><b>Redraw:</b> once a round, select a card and redraw it.
         <b>Keys:</b> 1-7 select, ←→ choose lane, Enter play, Space end turn, H help, M mute, R restart.</p>
      <button class="big-button" data-action="close-help">BACK TO THE DUEL</button>
    </div>`;
  root.querySelector('.table').appendChild(overlay);
}

export function renderEnd(root, state, ui, won) {
  renderBattle(root, state, ui);
  const pieces = Array.from({ length: 60 }, (_, i) => {
    const left = (i * 37) % 100;
    const delay = (i % 12) * 0.14;
    const colours = ['#ff5a3c', '#2fb7ff', '#53d769', '#b98cff', '#ffd23c'];
    const colour = won ? colours[i % colours.length] : '#8a8f98';
    return `<span class="confetti" style="left:${left}%;background:${colour};animation-delay:${delay}s;--spin:${(i * 53) % 360}deg"></span>`;
  }).join('');
  const overlay = document.createElement('div');
  overlay.className = `overlay end-overlay ${won ? 'won' : 'lost'}`;
  overlay.innerHTML = `
    ${pieces}
    <div class="end-card">
      <div class="end-kicker">${won ? 'THE SIGILS ARE YOURS' : 'THE SIGILS GO DARK'}</div>
      <h2 class="end-title">${won ? 'VICTORY' : 'DEFEAT'}</h2>
      <p class="end-line">${won
        ? `Vesper bows over the fallen lanes. Final life ♥${state.player.life} to ♥${Math.max(0, state.rival.life)}.`
        : `Vesper keeps the table this time. Final life ♥${Math.max(0, state.player.life)} to ♥${state.rival.life}.`}</p>
      <div class="end-stats">
        <span>Score <b>${state.score}</b></span>
        <span>Rounds <b>${state.round}</b></span>
        <span>Lanes won <b>${state.laneWins}</b></span>
        <span>Damage dealt <b>${state.damageDealt}</b></span>
      </div>
      <button class="big-button play-button" data-action="play">${won ? '▶ PLAY AGAIN' : '↻ RETRY THE DUEL'}</button>
    </div>`;
  root.querySelector('.table').appendChild(overlay);
}
