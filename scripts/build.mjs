// Copies app/ to dist/ and stamps the version, so every deploy can be traced
// back to a release tag. Usage: node scripts/build.mjs [version]
import { cp, rm, writeFile, readFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';

const root = new URL('..', import.meta.url);
const dist = new URL('dist/', root);

function gitSha() {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'unknown';
  }
}

const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const version = process.argv[2] || process.env.APP_VERSION || `${pkg.version}-dev`;
const info = { version, commit: process.env.GITHUB_SHA?.slice(0, 7) || gitSha(), builtAt: new Date().toISOString() };

await rm(dist, { recursive: true, force: true });
await cp(new URL('app/', root), dist, { recursive: true });
await writeFile(new URL('version.json', dist), JSON.stringify(info, null, 2) + '\n');
await writeFile(new URL('.nojekyll', dist), '');
console.log(`Built dist/ as ${info.version} (${info.commit})`);
