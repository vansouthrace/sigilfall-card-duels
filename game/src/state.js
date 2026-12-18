// state.js — the rules of Sigilfall: match setup, lane power with suit
// synergy, playing cards, and the end-of-turn clash that turns lane wins
// into life damage. Pure logic, no DOM, so the whole game can be reasoned
// about (and screenshot-seeded) without a browser.

import { buildDeck, cardById, makeInstance, printedPower } from './cards.js';

export const LANE_COUNT = 3;
export const LANE_CAPACITY = 3;
export const START_LIFE = 20;
export const HAND_LIMIT = 7;

// Small deterministic RNG (mulberry32) so screenshot states never drift.
export function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function energyForRound(round) {
  return Math.min(3 + round, 10);
}

function makeSide(rng) {
  return {
    life: START_LIFE,
    deck: buildDeck(rng),
    hand: [],
    lanes: [[], [], []],
    discard: [],
  };
}

export function createMatch(rng = Math.random) {
  const state = {
    rng,
    round: 1,
    score: 0,
    laneWins: 0,
    damageDealt: 0,
    player: makeSide(rng),
    rival: makeSide(rng),
    energy: energyForRound(1),
    rivalEnergy: energyForRound(1),
    redrawUsed: false,
    phase: 'player', // player | rival | clash | over
    log: ['The sigils are dealt. Your move.'],
    lastClash: null,
  };
  drawCards(state, 'player', 5);
  drawCards(state, 'rival', 5);
  return state;
}

export function drawCards(state, side, count) {
  const who = state[side];
  let drawn = 0;
  for (let i = 0; i < count && who.hand.length < HAND_LIMIT; i++) {
    if (who.deck.length === 0) {
      // Fatigue: an empty deck bites for 1 life instead of drawing.
      who.life -= 1;
      pushLog(state, `${side === 'player' ? 'Your' : "The rival's"} deck is empty: fatigue -1 life.`);
      continue;
    }
    who.hand.push(makeInstance(who.deck.pop()));
    drawn++;
  }
  return drawn;
}

export function pushLog(state, line) {
  state.log.unshift(line);
  state.log = state.log.slice(0, 4);
}

// Effective power of one card inside its lane: printed power, Echo copying
// the strongest ally, +1 for every card of a suit that appears twice or
// more in the lane (synergy), and Swift's +2 against a Swift-less foe lane.
export function laneCardPowers(state, side, laneIndex) {
  const mine = state[side].lanes[laneIndex];
  const foe = state[side === 'player' ? 'rival' : 'player'].lanes[laneIndex];
  const suitCounts = {};
  for (const inst of mine) {
    const suit = cardById(inst.cardId).suit;
    suitCounts[suit] = (suitCounts[suit] || 0) + 1;
  }
  const foeHasSwift = foe.some((inst) => cardById(inst.cardId).ability === 'swift');
  return mine.map((inst) => {
    const def = cardById(inst.cardId);
    let power = printedPower(inst);
    let note = '';
    if (def.ability === 'echo') {
      const strongest = Math.max(0, ...mine.filter((o) => o !== inst).map((o) => printedPower(o)));
      if (strongest > power) { power = strongest; note = 'echo'; }
    }
    if (suitCounts[def.suit] >= 2) { power += 1; note = note ? `${note}+synergy` : 'synergy'; }
    if (def.ability === 'swift' && !foeHasSwift) { power += def.amount; note = note ? `${note}+swift` : 'swift'; }
    return { instance: inst, power, note };
  });
}

export function lanePower(state, side, laneIndex) {
  return laneCardPowers(state, side, laneIndex).reduce((sum, entry) => sum + entry.power, 0);
}

export function canPlay(state, side, handIndex, laneIndex) {
  const who = state[side];
  const inst = who.hand[handIndex];
  if (!inst) return { ok: false, reason: 'No card selected.' };
  if (who.lanes[laneIndex].length >= LANE_CAPACITY) return { ok: false, reason: 'That lane is full (3 cards).' };
  const cost = cardById(inst.cardId).cost;
  const energy = side === 'player' ? state.energy : state.rivalEnergy;
  if (cost > energy) return { ok: false, reason: `Needs ${cost} energy, you have ${energy}.` };
  return { ok: true };
}

// Move a card from hand to lane and fire its on-play ability.
// Returns a list of events ('draw' | 'heal' | 'kindle') for sound/notes.
export function playCard(state, side, handIndex, laneIndex) {
  const who = state[side];
  const [inst] = who.hand.splice(handIndex, 1);
  const def = cardById(inst.cardId);
  if (side === 'player') state.energy -= def.cost; else state.rivalEnergy -= def.cost;
  inst.justPlayed = true;
  who.lanes[laneIndex].push(inst);
  const events = [];
  if (def.ability === 'draw') { drawCards(state, side, def.amount); events.push('draw'); }
  if (def.ability === 'heal') { who.life = Math.min(START_LIFE + 5, who.life + def.amount); events.push('heal'); }
  if (def.ability === 'kindle') {
    if (side === 'player') state.energy += def.amount; else state.rivalEnergy += def.amount;
    events.push('kindle');
  }
  pushLog(state, `${side === 'player' ? 'You play' : 'Rival plays'} ${def.name} to lane ${laneIndex + 1}.`);
  return events;
}

// The clash: each lane compares totals. The winner deals the difference to
// the loser's life (Pierce adds, Shield absorbs), losing cards are swept
// away, and surviving winners take 1 fatigue so no wall lasts forever.
export function resolveClash(state) {
  const results = [];
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    const mine = lanePower(state, 'player', lane);
    const theirs = lanePower(state, 'rival', lane);
    let damageToRival = 0;
    let damageToPlayer = 0;
    if (mine > theirs) {
      const pierce = state.player.lanes[lane]
        .filter((i) => cardById(i.cardId).ability === 'pierce')
        .reduce((s, i) => s + cardById(i.cardId).amount, 0);
      const shield = state.rival.lanes[lane]
        .filter((i) => cardById(i.cardId).ability === 'shield')
        .reduce((s, i) => s + cardById(i.cardId).amount, 0);
      damageToRival = Math.max(0, mine - theirs - shield) + pierce;
      state.rival.life -= damageToRival;
      state.laneWins += 1;
      state.damageDealt += damageToRival;
      state.score += 40 + damageToRival * 25;
      sweepLane(state, 'rival', lane);
      fatigueLane(state, 'player', lane);
    } else if (theirs > mine) {
      const pierce = state.rival.lanes[lane]
        .filter((i) => cardById(i.cardId).ability === 'pierce')
        .reduce((s, i) => s + cardById(i.cardId).amount, 0);
      const shield = state.player.lanes[lane]
        .filter((i) => cardById(i.cardId).ability === 'shield')
        .reduce((s, i) => s + cardById(i.cardId).amount, 0);
      damageToPlayer = Math.max(0, theirs - mine - shield) + pierce;
      state.player.life -= damageToPlayer;
      sweepLane(state, 'player', lane);
      fatigueLane(state, 'rival', lane);
    } else if (mine > 0) {
      sweepLane(state, 'player', lane);
      sweepLane(state, 'rival', lane);
    }
    results.push({ lane, mine, theirs, damageToRival, damageToPlayer });
  }
  // Combo bonus: taking two or three lanes in one clash is the game's big
  // swing, so it pays extra score and gets called out in the log.
  const lanesTaken = results.filter((r) => r.mine > r.theirs).length;
  if (lanesTaken >= 2) {
    const bonus = lanesTaken === 3 ? 150 : 60;
    state.score += bonus;
    pushLog(state, lanesTaken === 3
      ? `SIGIL SWEEP! All three lanes yours: +${bonus} score.`
      : `Double lane! Two lanes yours: +${bonus} score.`);
  }
  state.lastClash = results;
  const summary = results
    .map((r) => `L${r.lane + 1} ${r.mine}-${r.theirs}`)
    .join(' · ');
  pushLog(state, `Clash: ${summary}.`);
  return results;
}

function sweepLane(state, side, lane) {
  state[side].discard.push(...state[side].lanes[lane]);
  state[side].lanes[lane] = [];
}

function fatigueLane(state, side, lane) {
  for (const inst of state[side].lanes[lane]) inst.fatigue += 1;
}

export function clearJustPlayed(state) {
  for (const side of ['player', 'rival']) {
    for (const lane of state[side].lanes) for (const inst of lane) inst.justPlayed = false;
  }
}

// Advance to the next round: more energy, two fresh cards each, redraw back.
export function nextRound(state) {
  state.round += 1;
  state.energy = energyForRound(state.round);
  state.rivalEnergy = energyForRound(state.round);
  state.redrawUsed = false;
  state.phase = 'player';
  drawCards(state, 'player', 2);
  drawCards(state, 'rival', 2);
  pushLog(state, `Round ${state.round}: ${state.energy} energy. Your move.`);
}

export function matchWinner(state) {
  if (state.rival.life <= 0 && state.player.life > 0) return 'player';
  if (state.player.life <= 0 && state.rival.life > 0) return 'rival';
  if (state.player.life <= 0 && state.rival.life <= 0) {
    return state.player.life >= state.rival.life ? 'player' : 'rival';
  }
  return null;
}
