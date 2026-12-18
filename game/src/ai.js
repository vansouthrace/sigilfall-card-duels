// ai.js — the rival, Vesper the Sigilkeeper. Sigilfall is an open-hand
// duel: the rival's hand lies face-up and its intended play is announced
// before you commit, so the game is about reading and countering a plan
// you can see, not guessing at hidden cards.

import { cardById } from './cards.js';
import { canPlay, lanePower, LANE_COUNT } from './state.js';

// Score one possible rival play. The rival likes winning a lane outright,
// reinforcing a lane it already leads, matching suits for synergy, and
// spending its energy efficiently; it avoids piling into a lost cause.
function scorePlay(state, handIndex, lane) {
  const inst = state.rival.hand[handIndex];
  const def = cardById(inst.cardId);
  const myLane = lanePower(state, 'rival', lane);
  const foeLane = lanePower(state, 'player', lane);
  let score = def.power * 2 - def.cost;
  const after = myLane + def.power;
  if (after > foeLane && myLane <= foeLane) score += 14;      // flips the lane
  if (after === foeLane && myLane < foeLane) score += 5;      // forces a sweep
  if (myLane > foeLane) score += 3;                            // presses a lead
  if (foeLane - myLane >= 7) score -= 8;                       // hopeless lane
  const suitMate = state.rival.lanes[lane].some((o) => cardById(o.cardId).suit === def.suit);
  if (suitMate) score += 4;                                    // synergy pair
  if (def.ability === 'heal' && state.rival.life <= 8) score += 6;
  if (def.ability === 'draw') score += 2;
  if (def.ability === 'kindle') score += 2;
  if (def.ability === 'echo' && state.rival.lanes[lane].length > 0) score += 4;
  // Later rounds the rival sharpens: small bonus for expensive finishers.
  if (state.round >= 6 && def.cost >= 5) score += 3;
  // Survival instinct: if the player's lane would deal lethal damage as it
  // stands, plugging that lane outranks everything else.
  if (foeLane - myLane >= state.rival.life && after > myLane) score += 18;
  // And when the player is nearly dead, the rival hunts the killing lane.
  if (state.player.life <= 5 && after > foeLane) score += 7;
  return score;
}

// The rival's single best next play, or null when it cannot afford anything.
// This is both what the intent banner announces and what the rival actually
// does first on its turn, so the announcement is honest.
export function planIntent(state) {
  let best = null;
  for (let handIndex = 0; handIndex < state.rival.hand.length; handIndex++) {
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      if (!canPlay(state, 'rival', handIndex, lane).ok) continue;
      const score = scorePlay(state, handIndex, lane);
      if (!best || score > best.score) {
        best = { handIndex, lane, score, cardId: state.rival.hand[handIndex].cardId };
      }
    }
  }
  return best;
}

// A one-line read of the board for the intent panel: which lanes the rival
// currently leads, so the player sees where the pressure is.
export function laneLeads(state) {
  const leads = [];
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    const mine = lanePower(state, 'player', lane);
    const theirs = lanePower(state, 'rival', lane);
    leads.push(theirs > mine ? 'rival' : mine > theirs ? 'player' : 'even');
  }
  return leads;
}
