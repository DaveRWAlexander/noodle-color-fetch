// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { noodleSvg, starSvg, handSvg, nextArrowSvg, MOUTH } from '../../app/js/noodle.js';
import { roomSvg } from '../../app/js/room.js';
import { fluff, seededRandom } from '../../app/js/art/fluff.js';

const parse = (markup) => {
  const host = document.createElement('div');
  host.innerHTML = markup;
  return host;
};

describe('Noodle art', () => {
  it('is an SVG with the parts the game animates', () => {
    const host = parse(noodleSvg());
    const svg = host.querySelector('svg');
    expect(svg.getAttribute('aria-label')).toMatch(/poodle/i);
    expect(host.querySelector('#noodle-tail')).not.toBeNull();
    expect(host.querySelector('#noodle-head')).not.toBeNull();
    expect(host.querySelector('#noodle-mouth-ball').getAttribute('visibility')).toBe('hidden');
  });

  it('can draw a copy without ids, so ids stay unique on the page', () => {
    const host = parse(noodleSvg({ withIds: false }));
    expect(host.querySelector('[id]')).toBeNull();
    expect(host.querySelector('[data-part="noodle-tail"]')).not.toBeNull();
  });

  it('wears a purple collar', () => {
    expect(noodleSvg()).toMatch(/#9b7be0/);
  });

  it('is drawn the same way every time', () => {
    expect(noodleSvg()).toBe(noodleSvg());
  });

  it('places the mouth where the ball is held', () => {
    const ball = parse(noodleSvg()).querySelector('#noodle-mouth-ball');
    expect(Number(ball.getAttribute('cx')) / 400).toBeCloseTo(MOUTH.x, 2);
    expect(Number(ball.getAttribute('cy')) / 480).toBeCloseTo(MOUTH.y, 2);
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

describe('fluff', () => {
  it('draws an outline layer and a fill layer with curls', () => {
    const svg = fluff({ cx: 50, cy: 50, rx: 30, ry: 20, bump: 8 }, { fill: '#111', outline: '#000', curl: '#333', curls: 3, sheen: '#555' }, seededRandom(1));
    const host = parse(`<svg>${svg}</svg>`);
    expect(host.querySelectorAll('circle[fill="#000"]').length).toBeGreaterThan(5);
    expect(host.querySelectorAll('circle[fill="#111"]').length).toBeGreaterThan(5);
    expect(host.querySelectorAll('path').length).toBeGreaterThanOrEqual(3);
  });

  it('seeded random numbers repeat and stay in [0, 1)', () => {
    const a = seededRandom(5);
    const b = seededRandom(5);
    for (let i = 0; i < 50; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
