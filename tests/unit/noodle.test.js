// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { noodleSvg, boneSvg } from '../../app/js/noodle.js';

describe('Noodle art', () => {
  it('is valid SVG with the parts the game animates', () => {
    const host = document.createElement('div');
    host.innerHTML = noodleSvg();
    const svg = host.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg.getAttribute('aria-label')).toMatch(/poodle/i);
    expect(host.querySelector('#noodle-tail')).not.toBeNull();
    expect(host.querySelector('#noodle-head')).not.toBeNull();
    expect(host.querySelector('#noodle-mouth-ball').getAttribute('visibility')).toBe('hidden');
  });

  it('draws a bone', () => {
    const host = document.createElement('div');
    host.innerHTML = boneSvg();
    expect(host.querySelector('svg path')).not.toBeNull();
  });
});
