import { describe, it, expect } from 'vitest';
import { progressFor } from '../../app/js/progress.js';

describe('progressFor', () => {
  it('starts empty with no stars', () => {
    expect(progressFor(0, 5)).toEqual({ fill: 0, stars: 0, full: false });
    expect(progressFor(0, 5, { celebrate: true })).toEqual({ fill: 0, stars: 0, full: false });
  });

  it('fills one fifth per ball', () => {
    expect([1, 2, 3, 4].map((s) => progressFor(s, 5).fill)).toEqual([0.2, 0.4, 0.6, 0.8]);
  });

  it('shows a full bar right when a star is earned, then empties for the next one', () => {
    expect(progressFor(5, 5, { celebrate: true })).toEqual({ fill: 1, stars: 1, full: true });
    expect(progressFor(5, 5)).toEqual({ fill: 0, stars: 1, full: false });
    expect(progressFor(6, 5).fill).toBe(0.2);
  });

  it('counts stars across many sets', () => {
    expect(progressFor(13, 5)).toEqual({ fill: 0.6, stars: 2, full: false });
    expect(progressFor(15, 5, { celebrate: true }).stars).toBe(3);
  });
});
