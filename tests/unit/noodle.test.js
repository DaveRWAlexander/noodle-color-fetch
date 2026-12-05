// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { noodleHtml, starSvg, handSvg, nextArrowSvg, MOUTH, NOODLE } from '../../app/js/noodle.js';
import { roomSvg } from '../../app/js/room.js';

const parse = (markup) => {
  const host = document.createElement('div');
  host.innerHTML = markup;
  return host;
};

describe('Noodle', () => {
  it("uses David's illustration with a ball holder at the mouth", () => {
    const host = parse(noodleHtml());
    const img = host.querySelector('img');
    expect(img.getAttribute('src')).toBe(NOODLE.src);
    expect(img.getAttribute('alt')).toMatch(/poodle/i);
    const ball = host.querySelector('#noodle-mouth-ball');
    expect(ball.hidden).toBe(true);
    expect(ball.getAttribute('style')).toContain(`left:${(MOUTH.x * 100).toFixed(2)}%`);
  });

  it('can draw a copy without ids, so ids stay unique on the page', () => {
    const host = parse(noodleHtml({ withIds: false }));
    expect(host.querySelector('[id]')).toBeNull();
    expect(host.querySelector('img')).not.toBeNull();
  });

  it('keeps the mouth inside the picture', () => {
    for (const v of [MOUTH.x, MOUTH.y, MOUTH.size]) {
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('draws the star, the hint hand and the Next arrow', () => {
    expect(parse(starSvg()).querySelector('svg path')).not.toBeNull();
    expect(parse(handSvg()).querySelectorAll('rect').length).toBeGreaterThan(4);
    expect(parse(nextArrowSvg()).querySelector('text').textContent).toBe('Next');
  });
});

describe('playroom', () => {
  it('has a tall layout for phones and a wide one for desktops', () => {
    const tall = parse(roomSvg('tall')).querySelector('svg');
    const wide = parse(roomSvg('wide')).querySelector('svg');
    expect(tall.getAttribute('viewBox')).toBe('0 0 900 1600');
    expect(wide.getAttribute('viewBox')).toBe('0 0 1600 900');
    expect(roomSvg()).toBe(roomSvg('wide'));
    for (const svg of [tall, wide]) {
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('preserveAspectRatio')).toContain('slice');
    }
  });
});
