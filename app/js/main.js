import { createGame } from './game.js';
import { COLORS } from './modes/colors.js';
import { MODES, MENU_LINES, LINES_BY_MODE, modeById, modeIcon, allLines as allMenuLines } from './modes/index.js';
import { createSpeaker } from './speech.js';
import { createNarrator } from './narrator.js';
import { loadClips } from './voice.js';
import { noodleHtml, starSvg, handSvg, nextArrowSvg, MOUTH, HOLD, allPoseUrls, poseUrl } from './noodle.js';
import { roomSvg } from './room.js';
import { progressFor } from './progress.js';

const params = new URLSearchParams(location.search);
// ?fast is for automated tests: no speech, no waiting, no auto-advance.
// Reduced motion only skips animations; Noodle still finishes every sentence.
const testMode = params.has('fast');
const reduced = testMode || matchMedia('(prefers-reduced-motion: reduce)').matches;
const ms = (value) => (reduced ? 1 : value);
const AUTO_NEXT_MS = 6000;
const sleep = (t) => new Promise((resolve) => setTimeout(resolve, t));
const PER_STAR = 5;

// The start menu picks the mode; ?mode=shapes skips the choice (for tests).
let mode = modeById(params.get('mode'));
let game = createGame(mode, { levelUpEvery: PER_STAR });
const speaker = createSpeaker(); // browser voice, only a backup now
const narrator = createNarrator({ speaker });
if (testMode) narrator.setMuted(true);
const clipsReady = loadClips().then((clips) => narrator.setClips(clips));

const $ = (id) => document.getElementById(id);
const app = $('app');
const taskText = $('task-text');
const bubble = $('bubble');
const tray = $('tray');
const noodle = $('noodle');
const hand = $('hand');
const nextBtn = $('next');

$('room').innerHTML = roomSvg('tall') + roomSvg('wide');
noodle.innerHTML = noodleHtml();
$('start-noodle').innerHTML = noodleHtml({ withIds: false });
$('star').innerHTML = starSvg();
hand.innerHTML = handSvg();
nextBtn.innerHTML = nextArrowSvg();
const noodleImg = $('noodle-img');

// Load every pose now so swapping pictures never flickers.
for (const url of allPoseUrls(COLORS.map((color) => color.id))) {
  const img = new Image();
  img.src = url;
}

let poseTimer = null;
function setPose(pose, color) {
  clearTimeout(poseTimer);
  noodleImg.src = poseUrl(pose, color);
  noodleImg.dataset.pose = pose;
}

let busy = false;
// Bumped by every new round and by going home, so a fetch that is still
// finishing never opens a round on the menu.
let roundId = 0;
let currentPrompt = '';
let autoNext = null;

function restart(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(cls);
}

let sayToken = 0;

/**
 * Noodle says one line, or several recorded lines one after another (combo
 * mode splits long sentences so it needs far fewer recordings). Resolves when
 * everything has been said, or as soon as something newer is said instead.
 */
async function say(lines) {
  const token = ++sayToken;
  for (const line of [].concat(lines)) {
    if (token !== sayToken) return false;
    await narrator.speak(line);
  }
  return token === sayToken;
}

/** Noodle says a line in the bubble. Resolves when the line has been spoken. */
function noodleSays(lines) {
  bubble.textContent = [].concat(lines).join(' ');
  restart(bubble, 'pop');
  return say(lines);
}

function showHand(el, where = 'below') {
  const r = el.getBoundingClientRect();
  const size = hand.offsetWidth || 74;
  hand.hidden = false;
  const x = where === 'below' ? r.left + r.width / 2 : r.left + r.width * 0.2;
  hand.style.left = `${x - size * 0.42}px`;
  hand.style.top = where === 'below' ? `${r.bottom - r.height * 0.15}px` : `${r.top + r.height * 0.35}px`;
  hand.dataset.for = el.dataset.item ?? el.id;
}

function hideHand() {
  hand.hidden = true;
  delete hand.dataset.for;
}

function renderProgress(score, { celebrate = false } = {}) {
  const { fill, stars, full } = progressFor(score, PER_STAR, { celebrate });
  const barFill = $('bar-fill');
  barFill.style.setProperty('--fill', String(fill));
  barFill.dataset.fill = String(fill);
  const count = $('star-count');
  count.hidden = stars === 0;
  count.textContent = String(stars);
  const progress = $('progress');
  progress.dataset.score = String(score);
  progress.setAttribute('aria-label', `Balls found: ${score}`);
  if (full) restart($('star'), 'pop');
}

function startRound() {
  roundId += 1;
  clearTimeout(autoNext);
  hideHand();
  noodle.querySelector('.held')?.remove();
  nextBtn.disabled = true;
  noodle.classList.remove('happy');
  setPose('sit');
  bubble.textContent = '';
  renderProgress(game.getState().score);

  const { choices, target } = game.nextRound();
  app.dataset.target = target.id;
  tray.dataset.count = String(choices.length);
  tray.dataset.mode = mode.id;
  tray.innerHTML = '';
  const paints = mode.paint?.(choices) ?? [];
  choices.forEach((item, i) => {
    const paint = paints[i];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = mode.fetchArt ? 'ball' : 'ball toy';
    button.dataset.item = item.id;
    button.setAttribute('aria-label', mode.label(item));
    button.innerHTML = mode.render(item, paint);
    button.addEventListener('click', () => onPick(button, item, paint));
    tray.append(button);
  });
  // Mix up how Noodle asks, so it never feels like a robot repeating itself.
  const variant = Math.floor(Math.random() * (mode.promptCount ?? 1));
  currentPrompt = mode.prompt(target, variant);
  taskText.innerHTML = mode.promptHtml(target, variant);
  say(currentPrompt);
  busy = false;
}

/**
 * The toy arcs into Noodle's mouth while he hops toward it. Balls swap to
 * David's painted fetch picture; shapes stay in Noodle's mouth as he smiles.
 */
async function fetchBall(button, item) {
  const spot = mode.fetchArt ? MOUTH : HOLD;
  const b = button.getBoundingClientRect();
  const n = noodle.getBoundingClientRect();
  const mouth = { x: n.left + n.width * spot.x, y: n.top + n.height * spot.y };
  const dx = mouth.x - (b.left + b.width / 2);
  const dy = mouth.y - (b.top + b.height / 2);
  const scale = (n.width * spot.size) / b.width;
  const lean = dx > 0 ? -1 : 1;

  const flyer = button.querySelector('svg').cloneNode(true);
  // The ball art has a white rim; the mouth ball is the inner part, so scale to match.
  flyer.classList.add('flyer');
  Object.assign(flyer.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  document.body.append(flyer);
  button.classList.add('taken');

  const hop = noodle.animate(
    [
      { transform: 'translate(0, 0) rotate(0)' },
      { transform: `translate(${lean * 6}%, -9%) rotate(${lean * 5}deg)` },
      { transform: 'translate(0, 0) rotate(0)' },
    ],
    { duration: ms(800), easing: 'ease-in-out' },
  );
  const fly = flyer.animate(
    [
      { transform: 'translate(0, 0) scale(1) rotate(0)' },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - Math.max(80, Math.abs(dx) * 0.4)}px) scale(${(1 + scale) / 2}) rotate(200deg)` },
      { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(360deg)` },
    ],
    { duration: ms(800), easing: 'ease-in-out', fill: 'forwards' },
  );
  await Promise.all([fly.finished, hop.finished]);
  if (mode.fetchArt) {
    setPose('fetch', item.id);
    await noodleImg.decode().catch(() => {});
    flyer.remove();
    return;
  }
  setPose('happy');
  await noodleImg.decode().catch(() => {});
  fly.cancel();
  flyer.removeAttribute('style');
  flyer.classList.replace('flyer', 'held');
  Object.assign(flyer.style, {
    left: `${(HOLD.x - HOLD.size / 2) * 100}%`,
    top: `${HOLD.y * 100 - (HOLD.size / 2) * (n.width / n.height) * 100}%`,
    width: `${HOLD.size * 100}%`,
  });
  noodle.append(flyer);
}

function party(colorHex) {
  if (reduced) return;
  const layer = $('party');
  const shapes = ['50%', '4px'];
  for (let i = 0; i < 24; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti';
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.background = ['#ffd84d', colorHex, '#86d6cf', '#f4b3c6'][i % 4];
    bit.style.borderRadius = shapes[i % 2];
    bit.style.animationDelay = `${Math.random() * 400}ms`;
    layer.append(bit);
    setTimeout(() => bit.remove(), 2400);
  }
}

async function onPick(button, item, paint) {
  if (busy) return;
  const result = game.guess(item.id);
  if (!result) return;

  if (!result.correct) {
    restart(button, 'wiggle');
    restart(noodle, 'tilt');
    setPose('tilt');
    poseTimer = setTimeout(() => setPose('sit'), testMode ? 50 : 2200);
    noodleSays(mode.retry(result.guessed, result.target));
    if (result.showHint) {
      showHand(tray.querySelector(`[data-item="${result.target.id}"]`));
    }
    return;
  }

  busy = true;
  hideHand();
  const thisRound = roundId;
  await fetchBall(button, item);
  if (thisRound !== roundId) return;
  renderProgress(result.score, { celebrate: true });
  noodle.classList.add('happy');
  party(mode.carryColor(item, paint));
  // Wait for the whole sentence before offering the next round.
  const line = result.milestone ? mode.milestone(result.score) : mode.praise(item);
  // Show off the ball for at least a moment, even where speech is silent.
  await Promise.all([noodleSays(line), sleep(testMode ? 0 : 2200)]);
  if (thisRound !== roundId) return;
  setPose('happy');
  noodle.classList.remove('happy');
  nextBtn.disabled = false;
  showHand(nextBtn, 'over');
  if (!testMode) autoNext = setTimeout(startRound, AUTO_NEXT_MS);
}

nextBtn.addEventListener('click', () => {
  if (!nextBtn.disabled) startRound();
});

// ---------- Start menu ----------
const menu = $('menu');
const menuBubble = $('menu-bubble');
let menuToken = 0;

/** Noodle asks the question and names each card as it pops. */
async function sayMenu() {
  const token = ++menuToken;
  const cards = [...menu.querySelectorAll('.mode-card')];
  menuBubble.textContent = MENU_LINES.question;
  restart(menuBubble, 'pop');
  await say(MENU_LINES.question);
  for (const card of cards) {
    if (token !== menuToken || app.dataset.state !== 'menu') return;
    cards.forEach((c) => c.classList.toggle('lit', c === card));
    restart(card, 'pop');
    await Promise.all([say(MENU_LINES[card.dataset.mode]), sleep(ms(700))]);
  }
  if (token === menuToken) cards.forEach((c) => c.classList.remove('lit'));
}

function showMenu() {
  roundId += 1;
  clearTimeout(autoNext);
  hideHand();
  sayToken += 1;
  narrator.cancel();
  bubble.textContent = '';
  app.dataset.state = 'menu';
  sayMenu();
}

function chooseMode(id) {
  menuToken += 1;
  mode = modeById(id);
  narrator.preload(undefined, LINES_BY_MODE[mode.id]());
  game = createGame(mode, { levelUpEvery: PER_STAR });
  app.dataset.mode = mode.id;
  app.dataset.state = 'playing';
  for (const card of menu.querySelectorAll('.mode-card')) card.classList.remove('lit');
  startRound();
}

for (const m of MODES) {
  menu.querySelector(`[data-mode="${m.id}"] .mode-pic`).innerHTML = modeIcon(m.id);
}
menu.addEventListener('click', (event) => {
  const card = event.target.closest('.mode-card');
  if (card) chooseMode(card.dataset.mode);
});

$('play').addEventListener('click', async () => {
  app.dataset.state = 'loading';
  // The clip list is tiny and usually loaded by now; wait for it so the very
  // first line is Noodle's real voice, then warm up the rest.
  await Promise.race([clipsReady, sleep(1500)]);
  narrator.preload(undefined, allMenuLines());
  if (params.has('mode')) chooseMode(mode.id);
  else showMenu();
});

$('home').addEventListener('click', showMenu);

$('start-noodle').addEventListener('click', () => {
  if (app.dataset.state === 'menu') sayMenu();
});

$('replay').addEventListener('click', () => {
  if (currentPrompt) {
    bubble.textContent = '';
    say(currentPrompt);
    restart(taskText, 'pop');
  }
});

addEventListener('resize', () => {
  const owner = hand.dataset.for;
  if (!owner || hand.hidden) return;
  const el = owner === 'next' ? nextBtn : tray.querySelector(`[data-item="${owner}"]`);
  if (el) showHand(el, owner === 'next' ? 'over' : 'below');
});

fetch('version.json')
  .then((res) => (res.ok ? res.json() : null))
  .then((info) => {
    if (info?.version) $('version').textContent = info.version;
  })
  .catch(() => {});
