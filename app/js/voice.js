/**
 * Recorded voice clips. Each line Noodle says is recorded ahead of time
 * (see scripts/voice/) and listed in voice/manifest.json by its exact text.
 */

/** File name for a line: "Bring me the red ball!" -> "bring-me-the-red-ball". */
export function clipName(text) {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Turns a manifest into a Map of line text -> clip URL. */
export function clipMap(manifest, base = 'voice/') {
  const map = new Map();
  for (const [text, file] of Object.entries(manifest?.lines ?? {})) {
    map.set(text, `${base}${file}`);
  }
  return map;
}

export async function loadClips(fetchImpl = globalThis.fetch, base = 'voice/') {
  try {
    const res = await fetchImpl(`${base}manifest.json`);
    if (!res.ok) return new Map();
    return clipMap(await res.json(), base);
  } catch {
    return new Map();
  }
}
