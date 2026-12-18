# Sigilfall — an open-hand card duel in three lanes

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/vansouthrace/sigilfall-card-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/vansouthrace/sigilfall-card-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

## About

Sigilfall is a complete card duel against Vesper the Sigilkeeper, played on
a three-lane table in the desktop browser. Its twist is the open hand:
Vesper's cards lie face-up and her intended play is announced before you
commit, and the announcement updates as you play. Every turn is therefore a
read-and-counter decision — block the lane she aims at, outbid it, bait her
into a lane you have already written off, or save energy for a giant.

## Competition

Entered in the make.fun best card game bounty:
https://make.fun/c/best-card-game-20261218-0000

## How to play

Both duelists start at 20 life with a 24-card deck and a five-card hand.
Each round you gain energy (4 in round 1, +1 per round, max 10) and draw
two cards. Play cards into any of the three lanes (three cards per side per
lane), then end the turn. Vesper plays her announced intent and keeps
playing while she can afford to. Then every lane clashes: the higher lane
total wins and deals the difference to the loser's life. Losing cards are
swept away; winning cards stay but take 1 fatigue (-1 power), so no wall
lasts forever. Reduce Vesper to 0 life before she does the same to you.
Once a round you may redraw a selected card.

## Features

- 16 original cards across four suits told apart by colour and shape:
  Ember (red ▲), Tide (blue ●), Thorn (green ◆) and Gale (violet ☾)
- Suit synergy: two cards of one suit in a lane each gain +1 power
- Seven abilities: Swift, Shield, Pierce, Echo, Kindle, draw and heal
- A readable opponent: face-up hand, announced intent, per-lane lead readout
- Escalating rounds with growing energy, deck fatigue, score and lane wins
- Title, help, victory (confetti) and defeat screens; deal-in, hover-lift,
  play-snap, clash shake and floating damage numbers
- Synthesized WebAudio sound for deal, play, clash, heal, win and loss,
  with a mute toggle; no audio or image files, no network requests

## Controls

- Mouse: click a hand card, then click a lane; buttons for End Turn,
  Redraw, help, mute and restart
- Keyboard: `1`-`7` select a card, `←`/`→` choose a lane, `Enter` play,
  `Space` end turn, `H` help, `M` mute, `R` restart, `Esc` deselect/close

## Scoring

Score grows as you win lanes: 40 points per lane won plus 25 per point of
life damage dealt. The end screens report score, rounds played, lanes won
and total damage dealt.

## Strategy notes

- The intent banner is honest but not fixed: it recomputes after every card
  you play, so a cheap threat in one lane can pull Vesper's best card away
  from the lane you actually want.
- Echo cards are only as good as their lane-mates; park a Mirror Djinn
  beside a giant, not beside a sprite.
- Winning a lane by a little with a Pierce card often beats winning it by a
  lot without one, because Pierce damage ignores Shield.
- Fatigue means a surviving wall weakens every round — plan the turn you
  let a lane fall instead of feeding it forever.
- Taking two lanes in one clash pays a combo bonus; all three is a
  Sigil Sweep.

## Tech notes

Static files under `game/` with no build step: `game/index.html` plus ES
modules split by job (`cards.js`, `state.js`, `ai.js`, `render.js`,
`audio.js`, `input.js`, `main.js`) and one stylesheet. Everything is drawn
with CSS and unicode glyphs; sounds are synthesized. `main.ts` (Node
standard library only) copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` via the vendored make.fun library.
Deterministic screenshot states are available as
`game/index.html?shot=title|battle|win|loss`.
