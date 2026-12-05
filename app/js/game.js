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

export function createGame(mode, options = {}) {
  const {
    rng = Math.random,
    startChoices = 3,
    maxChoices = 4,
    levelUpEvery = 5,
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

  const choiceCount = () =>
    Math.min(cap, startChoices + Math.floor(score / levelUpEvery));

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
      const before = choiceCount();
      score += 1;
      const result = {
        correct: true,
        target,
        guessed,
        score,
        milestone: score % levelUpEvery === 0,
        levelUp: choiceCount() > before,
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
