// The steering economy: one mechanic, three consequences.
//
// The player rings the Harbor Bell to turn the great turtle. The heading
// then decides (1) which island dock is drawing alongside and how long
// before it drifts astern, (2) every good's price — cheap in its home
// waters, dear on the far side of the compass — and (3) which delivery
// quests are still worth running. Buy where the turtle swims toward a
// good's home, turn her around, and sell into the scarcity you created.

import {
  GOODS, MERCHANTS, ISLAND_DOCKS, QUEST_TEMPLATES,
  goodById, merchantById, seededRandom,
} from './turtleback-world-data.js';

export const DOCK_WINDOW_SECONDS = 95;   // how long a dock stays alongside
export const DAY_SECONDS = 240;          // one trading day on the shell
export const GOLD_GOAL = 2000;

// Angular distance on the 8-point compass, 0 (same) .. 4 (opposite).
export function compassDistance(a, b) {
  const d = Math.abs(a - b) % 8;
  return Math.min(d, 8 - d);
}

// Price multiplier from heading alone: 0.55x in home waters rising to
// 1.95x when the turtle swims directly away from where a good is made.
const HEADING_MULTIPLIER = [0.55, 0.78, 1.05, 1.45, 1.95];

export function headingMultiplier(good, heading) {
  return HEADING_MULTIPLIER[compassDistance(good.home, heading)];
}

// A gentle seeded stock wiggle so the board breathes without ever being
// random between screenshots: same heading + same minute, same price.
function stockWiggle(goodId, heading, minute) {
  let h = 2166136261;
  const key = `${goodId}:${heading}:${minute}`;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 0.94 + ((h >>> 0) % 13) / 100; // 0.94 .. 1.06
}

export function priceOf(good, heading, minute = 0) {
  const raw = good.base * headingMultiplier(good, heading)
    * stockWiggle(good.id, heading, minute);
  return Math.max(1, Math.round(raw));
}

// Percent move if the turtle turned one point clockwise — the little
// arrows on the price board that teach the mechanic at a glance.
export function priceTrend(good, heading, minute = 0) {
  const now = priceOf(good, heading, minute);
  const next = priceOf(good, (heading + 1) % 8, minute);
  const pct = Math.round(((next - now) / now) * 100);
  return { pct, direction: pct > 2 ? 'up' : pct < -2 ? 'down' : 'flat' };
}

// The eight goods the harbour board watches: the biggest movers first, so
// the board always shows what steering is doing to the market.
export function boardGoods(heading, minute = 0) {
  return [...GOODS]
    .map((good) => ({ good, price: priceOf(good, heading, minute), trend: priceTrend(good, heading, minute) }))
    .sort((a, b) => Math.abs(b.trend.pct) - Math.abs(a.trend.pct))
    .slice(0, 8);
}

// Which dock the current heading is bringing alongside, if any. Two
// headings (SE, SW) are open-sea swims with no dock — cheap goods, no buyer.
export function dockForHeading(heading) {
  return ISLAND_DOCKS.find((d) => d.heading === heading) ?? null;
}

// Islanders pay a premium for their specialty while their dock is alongside.
export function dockPremium(good, heading, dockSecondsLeft = Infinity) {
  if (dockSecondsLeft <= 0) return 1; // the island has drifted astern
  const dock = dockForHeading(heading);
  return dock && dock.specialty === good.id ? 2.1 : 1;
}

export function sellPriceOf(good, heading, minute = 0, dockSecondsLeft = Infinity) {
  return Math.max(1, Math.round(priceOf(good, heading, minute) * 0.92 * dockPremium(good, heading, dockSecondsLeft)));
}

// Fresh market state: heading, dock countdown, day clock, three quests.
export function createMarket(seed = 20261224) {
  const rng = seededRandom(seed);
  const questOrder = [...QUEST_TEMPLATES].sort(() => rng() - 0.5);
  return {
    heading: 1,                       // NE: Ember Dock drawing alongside
    dockSecondsLeft: 42,
    daySecondsLeft: DAY_SECONDS,
    day: 1,
    quests: questOrder.slice(0, 3).map((q, i) => ({ ...q, id: `quest-${i}`, done: false })),
    questCursor: 3,
    questOrder,
    banner: '',
    bannerSeconds: 0,
  };
}

// Turn the turtle. A new heading brings a new dock alongside with a fresh
// countdown, and the harbour crier announces the biggest price swing.
export function steer(market, newHeading, minute = 0) {
  const before = boardGoods(market.heading, minute);
  market.heading = ((newHeading % 8) + 8) % 8;
  market.dockSecondsLeft = DOCK_WINDOW_SECONDS;
  const dock = dockForHeading(market.heading);
  const riser = before
    .map(({ good }) => ({
      good,
      pct: Math.round(((priceOf(good, market.heading, minute) - priceOf(good, (market.heading + 7) % 8, minute))
        / priceOf(good, (market.heading + 7) % 8, minute)) * 100),
    }))
    .sort((a, b) => b.pct - a.pct)[0];
  market.banner = dock
    ? `${dock.name} drawing alongside — ${goodById(dock.specialty).name} pays double!`
    : 'Open sea — no dock alongside, prices drift on the current';
  if (riser && riser.pct > 25) {
    market.banner = `${riser.good.name} prices rising +${riser.pct}% as she turns!`;
  }
  market.bannerSeconds = 4.5;
  return market.banner;
}

// Advance clocks. When the dock countdown runs out the island drifts
// astern and the turtle holds her heading into open water until re-steered.
export function tickMarket(market, dt) {
  if (market.dockSecondsLeft > 0) market.dockSecondsLeft = Math.max(0, market.dockSecondsLeft - dt);
  if (market.bannerSeconds > 0) market.bannerSeconds = Math.max(0, market.bannerSeconds - dt);
  market.daySecondsLeft -= dt;
  if (market.daySecondsLeft <= 0) {
    market.day += 1;
    market.daySecondsLeft = DAY_SECONDS;
    market.banner = `Day ${market.day} on the shell — the market wakes with the gulls`;
    market.bannerSeconds = 4.5;
  }
}

// Can this quest still be finished? The recipient is always on the shell,
// but a quest whose good is about to get scarce is flagged urgent so the
// player learns to buy before turning the turtle away.
export function questStatus(quest, market, inventory) {
  const have = inventory[quest.want] ?? 0;
  if (quest.done) return 'done';
  if (have >= quest.qty) return 'ready';
  const good = goodById(quest.want);
  return compassDistance(good.home, market.heading) >= 3 ? 'scarce' : 'open';
}

// Hand a quest in at its merchant. Returns the reward paid, or 0.
export function completeQuest(market, quest, inventory) {
  if (quest.done || (inventory[quest.want] ?? 0) < quest.qty) return 0;
  inventory[quest.want] -= quest.qty;
  quest.done = true;
  const next = market.questOrder[market.questCursor % market.questOrder.length];
  market.questCursor += 1;
  const slot = market.quests.indexOf(quest);
  market.quests[slot] = { ...next, id: `quest-${market.questCursor}`, done: false };
  return quest.reward;
}

// One trade against a merchant's stall. Buying pays the board price;
// selling pays a little under it, doubled at a specialty dock. Returns a
// receipt string for the toast, or null when the trade cannot happen.
export function trade(state, merchant, goodId, side, minute = 0) {
  const good = goodById(goodId);
  if (!good || !merchant.stock.includes(goodId)) return null;
  if (side === 'buy') {
    const price = priceOf(good, state.market.heading, minute);
    if (state.gold < price) return null;
    state.gold -= price;
    state.inventory[goodId] = (state.inventory[goodId] ?? 0) + 1;
    return `Bought ${good.name} for ${price}g`;
  }
  if ((state.inventory[goodId] ?? 0) < 1) return null;
  const price = sellPriceOf(good, state.market.heading, minute, state.market.dockSecondsLeft);
  state.inventory[goodId] -= 1;
  state.gold += price;
  state.earned += price;
  return `Sold ${good.name} for ${price}g`;
}

// What a merchant's panel lists: their three specialties with live prices.
export function merchantShelf(merchant, heading, minute = 0, dockSecondsLeft = Infinity) {
  return merchant.stock.map((id) => {
    const good = goodById(id);
    return {
      good,
      buy: priceOf(good, heading, minute),
      sell: sellPriceOf(good, heading, minute, dockSecondsLeft),
      trend: priceTrend(good, heading, minute),
    };
  });
}

export function scoreOf(state) {
  const cargo = Object.entries(state.inventory)
    .reduce((sum, [id, n]) => sum + priceOf(goodById(id), state.market.heading) * n, 0);
  return state.gold + cargo + state.questsDone * 150;
}

export { MERCHANTS, merchantById };
