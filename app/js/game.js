/**
 * Game engine. Pure logic, no DOM, so it can be unit tested and reused by
 * future modes (shapes, numbers). A "mode" supplies the items and the words.
 */

/** Fisher-Yates shuffle that returns a new array. */
export function shuffle(items, rng = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Pick n distinct items in random order. */
export function pickDistinct(items, n, rng = Math.random) {
  if (n > items.length) {
    throw new RangeError(`Cannot pick ${n} items from ${items.length}`);
  }
  return shuffle(items, rng).slice(0, n);
}

/** The fewest and most things on screen in any game. */
export const MIN_CHOICES = 2;
export const MAX_CHOICES = 4;

/**
 * Keeps a choice count between the smallest and biggest a game allows.
 * Anything odd (missing, NaN, a hand-edited save) means the easiest.
 */
export function clampChoices(value, max = MAX_CHOICES) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return MIN_CHOICES;
  return Math.max(MIN_CHOICES, Math.min(max, n));
}

/**
 * One game of rounds. Difficulty grows gently with success and eases back
 * after a struggle, and every mode gets it for free:
 * - It starts at `startChoices` (2 by default: one right, one wrong).
 * - `upAfter` finds in a row on the first tap add one more choice.
 * - `downAfter` hard rounds in a row (`hardAt` or more wrong taps before the
 *   find) take one away. Never below 2, never above the mode's items.
 */
export function createGame(mode, options = {}) {
  const {
    rng = Math.random,
    startChoices = MIN_CHOICES,
    maxChoices = MAX_CHOICES,
    upAfter = 3,
    downAfter = 2,
    hardAt = 2,
    milestoneEvery = 5,
    hintAfter = 2,
  } = options;

  if (!mode || !Array.isArray(mode.items) || mode.items.length < 2) {
    throw new TypeError('A mode needs at least two items');
  }
  const cap = Math.min(maxChoices, mode.items.length);

  let score = 0;
  let round = 0;
  let choices = [];
  let target = null;
  let lastTargetId = null;
  let wrongTries = 0;
  let count = Math.min(cap, clampChoices(startChoices));
  let easyStreak = 0;
  let hardStreak = 0;

  const choiceCount = () => count;

  /** After a find: count it toward growing or easing the next rounds. */
  function adapt() {
    if (wrongTries === 0) {
      easyStreak += 1;
      hardStreak = 0;
    } else {
      easyStreak = 0;
      hardStreak = wrongTries >= hardAt ? hardStreak + 1 : 0;
    }
    if (easyStreak >= upAfter && count < cap) {
      count += 1;
      easyStreak = 0;
    } else if (hardStreak >= downAfter && count > MIN_CHOICES) {
      count -= 1;
      hardStreak = 0;
    }
  }

  function nextRound() {
    round += 1;
    wrongTries = 0;
    // Never ask for the same thing twice in a row.
    const pool = mode.items.filter((item) => item.id !== lastTargetId);
    target = pickDistinct(pool, 1, rng)[0];
    // A mode may choose its own look-alikes (combo mode offers toys that
    // share a color or a shape with the target, so both words matter).
    const others = mode.pickOthers
      ? mode.pickOthers(target, choiceCount() - 1, rng)
      : pickDistinct(
          mode.items.filter((item) => item.id !== target.id),
          choiceCount() - 1,
          rng,
        );
    choices = shuffle([target, ...others], rng);
    lastTargetId = target.id;
    return { round, choices: [...choices], target };
  }

  /**
   * Returns null when no round is open (for example a double tap after a
   * correct answer), so the UI can ignore it.
   */
  function guess(itemId) {
    if (!target) return null;
    const guessed = choices.find((item) => item.id === itemId);
    if (!guessed) return null;

    if (guessed.id === target.id) {
      const before = count;
      score += 1;
      adapt();
      const result = {
        correct: true,
        target,
        guessed,
        score,
        milestone: score % milestoneEvery === 0,
        levelUp: count > before,
        levelDown: count < before,
        choiceCount: count,
      };
      target = null;
      return result;
    }

    wrongTries += 1;
    return {
      correct: false,
      target,
      guessed,
      score,
      wrongTries,
      showHint: wrongTries >= hintAfter,
    };
  }

  function getState() {
    return {
      score,
      round,
      choices: [...choices],
      target,
      wrongTries,
      choiceCount: choiceCount(),
    };
  }

  return { nextRound, guess, getState };
}
