// ---------------------------------------------------------------------------
// Daily Challenge: one game a day (the same for everyone), a target score to
// beat for the day's star, and a star streak. Games whose levels are generated
// (Sky Kingdom, Light Mirror) also use the day's seed, so the layout is the
// same for every player that day.
// ---------------------------------------------------------------------------
import { SCORED_GAMES } from '../games/catalog.js';

/** Calendar day number (local date), stable across time zones' midnight for one player. */
export const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

/** Halfway between the bronze and silver goals: what a confident second attempt scores. */
const targetFor = (g) => Math.round((g.goals[0] + g.goals[1]) / 100) * 50;
/** Every scored game one child can play alone. */
const POOL = SCORED_GAMES.filter((g) => g.id !== 'keeperduo');

/** Today's challenge: { day, game, name, accent, target, seed }. */
export function today(d = new Date()) {
  const day = dayNumber(d), g = POOL[((day % POOL.length) + POOL.length) % POOL.length];
  return { day, game: g.id, name: g.name, accent: g.accent, target: targetFor(g), seed: Math.imul(day, 2654435761) >>> 0 };
}

/**
 * Record a daily run. `daily` is the persistent store record
 * ({ day, best, done, streak, lastDay }); returns { earned, best, streak, target }.
 */
export function recordDaily(daily, challenge, score) {
  if (daily.day !== challenge.day) { daily.day = challenge.day; daily.best = 0; daily.done = false; }
  daily.best = Math.max(daily.best, score);
  let earned = false;
  if (!daily.done && score >= challenge.target) {
    daily.done = true; earned = true;
    daily.streak = daily.lastDay === challenge.day - 1 ? daily.streak + 1 : 1;
    daily.lastDay = challenge.day;
  }
  return { earned, best: daily.best, streak: daily.streak, target: challenge.target, done: daily.done };
}

/** The streak still counts if the last star was today or yesterday. */
export function liveStreak(daily, day = dayNumber()) { return daily.lastDay >= day - 1 ? daily.streak : 0; }
