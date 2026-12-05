import { describe, it, expect } from 'vitest';
import { colorsMode, COLORS, PRAISE, CHEERS, FAVORITE_LINE, ballSvg } from '../../app/js/modes/colors.js';

describe('colors mode', () => {
  it('has unique ids and valid hex colors', () => {
    expect(new Set(COLORS.map((c) => c.id)).size).toBe(COLORS.length);
    for (const c of COLORS) {
      expect(c.hex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(c.shade).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('does not use black, so balls never blend into Noodle', () => {
    expect(COLORS.map((c) => c.id)).not.toContain('black');
  });

  it('speaks short, simple prompts', () => {
    const red = COLORS[0];
    expect(colorsMode.prompt(red)).toBe('Bring me the red ball!');
    expect(colorsMode.prompt(red, 1)).toBe('Can you find the red ball?');
    expect(colorsMode.prompt(red, 2)).toBe("Where's the red ball? Fetch it for me!");
    expect(colorsMode.label(red)).toBe('red ball');
  });

  it('shows the prompt with the color word in its color', () => {
    for (let v = 0; v < colorsMode.promptCount; v++) {
      const text = colorsMode.promptHtml(COLORS[0], v).replace(/<[^>]+>/g, '').toLowerCase();
      expect(text).toBe(colorsMode.prompt(COLORS[0], v).toLowerCase());
    }
    const html = colorsMode.promptHtml(COLORS[0]);
    expect(html).toContain('>Red</span>');
    expect(html).toContain(COLORS[0].hex);
    expect(html.replace(/<[^>]+>/g, '').toLowerCase()).toBe(colorsMode.prompt(COLORS[0]).toLowerCase());
  });

  it('names both balls on a wrong try, and stays encouraging', () => {
    const [red, blue] = COLORS;
    const line = colorsMode.retry(blue, red);
    expect(line).toContain('blue');
    expect(line).toContain('red');
    expect(line).toMatch(/let's try again/i);
  });

  it('praises with one of the praise lines', () => {
    const line = colorsMode.praise(COLORS[1], () => 0);
    expect(line).toBe(`Yes! You brought me the blue ball! ${PRAISE[0]}`);
    const last = colorsMode.praise(COLORS[1], () => 0.9999);
    expect(last).toContain(CHEERS[CHEERS.length - 1]);
  });

  it('only ever calls the purple ball her favorite', () => {
    const purple = COLORS.find((c) => c.id === 'purple');
    for (const v of [0, 0.5, 0.9999]) {
      expect(colorsMode.praise(purple, () => v)).toBe(`Yes! You brought me the purple ball! ${FAVORITE_LINE}`);
      for (const c of COLORS.filter((x) => x !== purple)) expect(colorsMode.praise(c, () => v)).not.toContain('favorite');
    }
  });

  it('celebrates milestones with the count', () => {
    expect(colorsMode.milestone(10)).toContain('10');
  });

  it('draws each ball in its own color', () => {
    for (const c of COLORS) {
      const svg = ballSvg(c);
      expect(svg).toContain(`stop-color="${c.hex}"`);
      expect(svg).toContain('aria-hidden="true"');
    }
  });
});
