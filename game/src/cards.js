// cards.js — the four sigil suits and every card definition in Sigilfall.
// A suit is told apart by colour AND shape: Ember is a red triangle, Tide a
// blue circle, Thorn a green diamond and Gale a violet crescent, so a card
// still reads when the table is shrunk to a thumbnail.

export const SUITS = {
  ember: { key: 'ember', name: 'Ember', shape: '▲', colour: '#ff5a3c', deep: '#7a1608', glow: '#ffb199' },
  tide:  { key: 'tide',  name: 'Tide',  shape: '●', colour: '#2fb7ff', deep: '#073a63', glow: '#a8e2ff' },
  thorn: { key: 'thorn', name: 'Thorn', shape: '◆', colour: '#53d769', deep: '#0d4a22', glow: '#b6f2c0' },
  gale:  { key: 'gale',  name: 'Gale',  shape: '☾', colour: '#b98cff', deep: '#38146e', glow: '#e2ccff' },
};

// ability kinds understood by state.js:
// swift  +2 in the clash while the opposing lane holds no Swift card
// shield absorbs that much life damage when its lane is lost
// pierce deals +2 extra life damage when its lane is won, ignoring Shield
// draw   draw a card when played        heal  restore life when played
// echo   power becomes the strongest other ally in its lane, if higher
// kindle gain energy when played (a sacrifice of tempo for a bigger turn)
export const CARD_POOL = [
  { id: 'cinder-fox',       name: 'Cinder Fox',       suit: 'ember', cost: 1, power: 2, art: '♞', ability: 'swift',  amount: 2, text: 'Swift: +2 clash vs a lane with no Swift.' },
  { id: 'ash-herald',       name: 'Ash Herald',       suit: 'ember', cost: 2, power: 3, art: '♜', ability: 'kindle', amount: 2, text: 'Kindle: gain 2 energy when played.' },
  { id: 'magma-brute',      name: 'Magma Brute',      suit: 'ember', cost: 4, power: 6, art: '♟', ability: 'pierce', amount: 2, text: 'Pierce: winning its lane deals +2 life.' },
  { id: 'phoenix-matriarch',name: 'Phoenix Matriarch',suit: 'ember', cost: 6, power: 7, art: '☀', ability: 'heal',   amount: 4, text: 'Rebirth: heal 4 life when played.' },
  { id: 'pearl-sprite',     name: 'Pearl Sprite',     suit: 'tide',  cost: 1, power: 2, art: '✿', ability: 'heal',   amount: 2, text: 'Mend: heal 2 life when played.' },
  { id: 'mist-oracle',      name: 'Mist Oracle',      suit: 'tide',  cost: 2, power: 3, art: '☁', ability: 'draw',   amount: 1, text: 'Foresight: draw 1 card when played.' },
  { id: 'reef-warden',      name: 'Reef Warden',      suit: 'tide',  cost: 3, power: 4, art: '♜', ability: 'shield', amount: 3, text: 'Shield 3: absorbs 3 life damage.' },
  { id: 'abyss-leviathan',  name: 'Abyss Leviathan',  suit: 'tide',  cost: 7, power: 9, art: '♆', ability: 'shield', amount: 4, text: 'Shield 4: absorbs 4 life damage.' },
  { id: 'bramble-cub',      name: 'Bramble Cub',      suit: 'thorn', cost: 1, power: 3, art: '♣', ability: 'shield', amount: 2, text: 'Shield 2: absorbs 2 life damage.' },
  { id: 'vine-trickster',   name: 'Vine Trickster',   suit: 'thorn', cost: 2, power: 2, art: '❦', ability: 'echo',   amount: 0, text: 'Echo: copies the strongest ally here.' },
  { id: 'thorn-knight',     name: 'Thorn Knight',     suit: 'thorn', cost: 3, power: 5, art: '⚔', ability: 'swift',  amount: 2, text: 'Swift: +2 clash vs a lane with no Swift.' },
  { id: 'elder-treant',     name: 'Elder Treant',     suit: 'thorn', cost: 5, power: 7, art: '♣', ability: 'heal',   amount: 3, text: 'Roots: heal 3 life when played.' },
  { id: 'zephyr-finch',     name: 'Zephyr Finch',     suit: 'gale',  cost: 1, power: 2, art: '✈', ability: 'swift',  amount: 2, text: 'Swift: +2 clash vs a lane with no Swift.' },
  { id: 'storm-scribe',     name: 'Storm Scribe',     suit: 'gale',  cost: 2, power: 3, art: '✎', ability: 'draw',   amount: 1, text: 'Inkstorm: draw 1 card when played.' },
  { id: 'mirror-djinn',     name: 'Mirror Djinn',     suit: 'gale',  cost: 3, power: 3, art: '☾', ability: 'echo',   amount: 0, text: 'Echo: copies the strongest ally here.' },
  { id: 'tempest-queen',    name: 'Tempest Queen',    suit: 'gale',  cost: 6, power: 8, art: '♛', ability: 'pierce', amount: 2, text: 'Pierce: winning its lane deals +2 life.' },
];

export const cardById = (id) => CARD_POOL.find((card) => card.id === id);

// Short ability tags shown as a ribbon on hand cards, so a player scanning
// a fresh hand spots the trick each card carries before reading its text.
export const ABILITY_LABELS = {
  swift: '⚡ SWIFT',
  shield: '🛡 SHIELD',
  pierce: '➶ PIERCE',
  draw: '✎ DRAW',
  heal: '✿ HEAL',
  echo: '☾ ECHO',
  kindle: '▲ KINDLE',
};

export function abilityLabel(card) {
  const base = ABILITY_LABELS[card.ability] || card.ability.toUpperCase();
  return card.ability === 'shield' ? `${base} ${card.amount}` : base;
}

// One-line identity for each suit, used by the title legend's tooltips and
// handy when teaching the game: Ember rushes, Tide endures, Thorn pairs,
// Gale tricks.
export const SUIT_BLURBS = {
  ember: 'Ember rushes: cheap Swift, Kindle energy and Pierce finishers.',
  tide: 'Tide endures: Shield walls, healing and card draw.',
  thorn: 'Thorn pairs: sturdy bodies that love suit synergy and Echo.',
  gale: 'Gale tricks: Swift, Echo copies and the Tempest Queen.',
};

// A 24-card deck: every card once, plus a second copy of the cheap half, so
// early turns always offer a play and late turns still find the giants.
export function buildDeck(rng) {
  const ids = CARD_POOL.map((card) => card.id);
  const cheap = CARD_POOL.filter((card) => card.cost <= 3).map((card) => card.id);
  const deck = [...ids, ...cheap];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

let uidCounter = 1;
// A card in play or in hand: the definition plus any fatigue it has taken.
export function makeInstance(cardId) {
  return { uid: uidCounter++, cardId, fatigue: 0, justPlayed: false };
}

export function printedPower(instance) {
  return Math.max(1, cardById(instance.cardId).power - instance.fatigue);
}
