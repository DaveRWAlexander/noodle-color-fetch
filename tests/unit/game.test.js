import { describe, it, expect } from 'vitest';
import { createGame, shuffle, pickDistinct } from '../../app/js/game.js';
import { colorsMode } from '../../app/js/modes/colors.js';

/** Small deterministic RNG so tests never flake. */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const wrongId = (state) => state.choices.find((c) => c.id !== state.target.id).id;

describe('shuffle and pickDistinct', () => {
  it('keeps every item and does not mutate the input', () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffle(input, seeded(3));
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });

  it('picks distinct items', () => {
    const picked = pickDistinct(colorsMode.items, 4, seeded(9));
    expect(new Set(picked.map((p) => p.id)).size).toBe(4);
  });

  it('refuses to pick more items than exist', () => {
    expect(() => pickDistinct([1, 2], 3)).toThrow(RangeError);
  });
});

describe('createGame', () => {
  it('rejects a mode without enough items', () => {
    expect(() => createGame({ items: [{ id: 'a' }] })).toThrow(TypeError);
  });

  it('starts with three distinct choices that include the target', () => {
    const game = createGame(colorsMode, { rng: seeded(2) });
    const { choices, target, round } = game.nextRound();
    expect(round).toBe(1);
    expect(choices).toHaveLength(3);
    expect(new Set(choices.map((c) => c.id)).size).toBe(3);
    expect(choices).toContain(target);
  });

  it('never asks for the same item twice in a row', () => {
    const game = createGame(colorsMode, { rng: seeded(5) });
    let last = null;
    for (let i = 0; i < 200; i++) {
      const { target } = game.nextRound();
      expect(target.id).not.toBe(last);
      last = target.id;
      game.guess(target.id);
    }
  });

  it('scores a correct guess and closes the round', () => {
    const game = createGame(colorsMode, { rng: seeded(4) });
    const { target } = game.nextRound();
    const result = game.guess(target.id);
    expect(result).toMatchObject({ correct: true, score: 1, target });
    // A second tap on the same round is ignored, not counted twice.
    expect(game.guess(target.id)).toBeNull();
    expect(game.getState().score).toBe(1);
  });

  it('never takes points away for a wrong guess and hints after two tries', () => {
    const game = createGame(colorsMode, { rng: seeded(6) });
    game.nextRound();
    const first = game.guess(wrongId(game.getState()));
    expect(first).toMatchObject({ correct: false, score: 0, wrongTries: 1, showHint: false });
    const second = game.guess(wrongId(game.getState()));
    expect(second).toMatchObject({ correct: false, score: 0, wrongTries: 2, showHint: true });
    // The round stays open, so the child can still find it.
    const { target } = game.getState();
    expect(game.guess(target.id).correct).toBe(true);
  });

  it('resets wrong tries each round', () => {
    const game = createGame(colorsMode, { rng: seeded(7) });
    game.nextRound();
    game.guess(wrongId(game.getState()));
    game.guess(game.getState().target.id);
    game.nextRound();
    expect(game.getState().wrongTries).toBe(0);
  });

  it('ignores ids that are not on screen', () => {
    const game = createGame(colorsMode, { rng: seeded(8) });
    game.nextRound();
    expect(game.guess('not-a-color')).toBeNull();
    expect(game.guess(undefined)).toBeNull();
  });

  it('ignores guesses before the first round', () => {
    const game = createGame(colorsMode);
    expect(game.guess('red')).toBeNull();
  });

  it('adds a fourth ball after five correct answers, and caps there', () => {
    const game = createGame(colorsMode, { rng: seeded(10) });
    const counts = [];
    for (let i = 0; i < 15; i++) {
      const { choices, target } = game.nextRound();
      counts.push(choices.length);
      const result = game.guess(target.id);
      if (i === 4) expect(result).toMatchObject({ milestone: true, levelUp: true });
      if (i === 9) expect(result).toMatchObject({ milestone: true, levelUp: false });
    }
    expect(counts.slice(0, 5)).toEqual([3, 3, 3, 3, 3]);
    expect(counts.slice(5)).toEqual(Array(10).fill(4));
  });

  it('never offers more choices than the mode has items', () => {
    const tiny = { items: [{ id: 'a' }, { id: 'b' }] };
    const game = createGame(tiny, { startChoices: 3 });
    expect(game.nextRound().choices).toHaveLength(2);
  });

  it('lets a mode choose the other choices', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
    const calls = [];
    const mode = {
      items,
      pickOthers: (target, count) => {
        calls.push(count);
        return items.filter((i) => i.id !== target.id).slice(0, count);
      },
    };
    const game = createGame(mode, { rng: seeded(6) });
    const { choices, target } = game.nextRound();
    expect(calls).toEqual([2]);
    expect(choices).toHaveLength(3);
    expect(choices).toContain(target);
  });
});
