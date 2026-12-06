import { describe, it, expect, vi } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { clipName, clipMap, loadClips } from '../../app/js/voice.js';
import { allLines, colorsMode, MAX_COUNTED, CHEERS, PROMPTS, COLORS } from '../../app/js/modes/colors.js';

const manifest = JSON.parse(readFileSync(`${process.cwd()}/app/voice/manifest.json`, 'utf8'));

describe('clip names', () => {
  it('turns a line into a safe file name', () => {
    expect(clipName('Bring me the red ball!')).toBe('bring-me-the-red-ball');
    expect(clipName("That's the blue ball. Good try!")).toBe('thats-the-blue-ball-good-try');
    expect(clipName("Where's the red ball? Fetch it for me!")).toBe('wheres-the-red-ball-fetch-it-for-me');
  });

  it('gives every line its own file', () => {
    const lines = allLines();
    expect(new Set(lines.map(clipName)).size).toBe(lines.length);
  });
});

describe('recorded voice', () => {
  it('has a recording for every line Noodle can say', () => {
    const missing = allLines().filter((line) => !manifest.lines[line]);
    expect(missing, 'Run npm run voice to record new lines').toEqual([]);
  });

  it('has a recording for every line in every place', () => {
    const lines = JSON.parse(execFileSync(process.execPath, ['scripts/voice/lines.mjs'], { encoding: 'utf8' }));
    expect(lines.length).toBeGreaterThan(700);
    const missing = lines.filter((l) => manifest.lines[l.text] !== l.file).map((l) => l.text);
    // Lines still waiting for a Zephyr recording are listed in "todo"; any
    // other line without a clip was added and not recorded.
    const todo = new Set(manifest.todo ?? []);
    expect(missing.filter((t) => !todo.has(t)), 'Run npm run voice to record new lines').toEqual([]);
    expect([...todo].filter((t) => !lines.some((l) => l.text === t)), 'todo lists a line Noodle no longer says').toEqual([]);
  });

  it('has every listed file and no leftovers', () => {
    const files = Object.values(manifest.lines);
    for (const file of files) expect(existsSync(`${process.cwd()}/app/voice/${file}`)).toBe(true);
    const onDisk = readdirSync(`${process.cwd()}/app/voice`).filter((f) => f.endsWith('.mp3'));
    expect(onDisk.sort()).toEqual([...files].sort());
  });

  it('uses the Gemini Zephyr voice David picked', () => {
    expect(manifest.voice).toBe('Zephyr');
    expect(manifest.model).toBe('gemini-3.8-flash-tts');
  });

  it('covers prompts, every praise, every wrong pair and milestones', () => {
    const n = COLORS.length;
    expect(allLines()).toHaveLength(n * PROMPTS.length + (n - 1) * CHEERS.length + 1 + n * (n - 1) + MAX_COUNTED / 5 + 1);
    expect(colorsMode.milestone(MAX_COUNTED + 5)).toMatch(/so many balls/);
  });
});

describe('loading clips', () => {
  it('maps line text to clip URLs', () => {
    const map = clipMap({ lines: { 'Hi!': 'hi.mp3' } });
    expect(map.get('Hi!')).toBe('voice/hi.mp3');
    expect(clipMap(null).size).toBe(0);
  });

  it('loads the manifest, or gives an empty map if it is missing', async () => {
    const ok = vi.fn(async () => ({ ok: true, json: async () => ({ lines: { 'Hi!': 'hi.mp3' } }) }));
    expect((await loadClips(ok)).get('Hi!')).toBe('voice/hi.mp3');
    expect((await loadClips(async () => ({ ok: false }))).size).toBe(0);
    expect((await loadClips(async () => { throw new Error('offline'); })).size).toBe(0);
  });
});
