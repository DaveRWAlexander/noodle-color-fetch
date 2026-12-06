import { createGame } from './game.js';
import { LINES_BY_MODE, modeById } from './modes/index.js';
import { TRUNK_LINES, NUMBERS, moreToGo, allLines as trunkLines } from './modes/trunk.js';
import { createSpeaker } from './speech.js';
import { createNarrator } from './narrator.js';
import { createSfx, SOUND_MS } from './sfx.js';
import { loadClips } from './voice.js';
import { noodleHtml, handSvg, nextArrowSvg } from './noodle.js';
import { POSE, CHEER_POSES, nextPose, nextTapPose, idleTimes, MOUTH, HAT_FIT, spriteUrl, collarUrl, baseSprite, fetchSprite, collarPaint, giftPicture, hatPlacement } from './sprites.js';
import { jarSvg, jarShineSvg, presentSvg, closetSvg, pawSvg, boneLayout, JAR_INSIDE } from './drawings.js';
import { PLACES, STOPS_PER_PLACE, MAP_LINES, placeById, prizeLine } from './places.js';
import { GIFTS, giftById } from './gifts.js';
import {
  jarSize,
  addBone,
  currentStop,
  stopsDone,
  placeLevel,
  setPlaceLevel,
  suggestedPlace,
  openPresent,
  takeGift,
  toggleWear,
} from './trunk.js';
import { loadSave, storeSave, keepSafe } from './save.js';
import { loadStats, storeStats, recordRound, recordGift, statKey } from './stats.js';
import { setupGrownupCorner } from './grownup.js';

const params = new URLSearchParams(location.search);
// ?fast is for automated tests: no speech, no waiting, no auto-advance.
// Reduced motion only skips animations; Noodle still finishes every sentence.
const testMode = params.has('fast');
const reduced = testMode || matchMedia('(prefers-reduced-motion: reduce)').matches;
const ms = (value) => (reduced ? 1 : value);
const AUTO_NEXT_MS = 6000;
// After a find: show off the find, celebrate, then a short breather before the next ask.
const SHOW_OFF_MS = 1500;
const CHEER_MS = 1500;
const BREATHER_MS = 700;
// Tests hold on the find a moment (?hold=ms) so they can look at it, then move on.
const TEST_HOLD_MS = Number(params.get('hold') ?? 1200);
// ?idle makes her nap quickly, so tests can see it. Otherwise tests never nap.
const IDLE = params.has('idle') ? idleTimes(0.02) : testMode ? null : idleTimes();
const sleep = (t) => new Promise((resolve) => setTimeout(resolve, t));

const speaker = createSpeaker(); // browser voice, for lines not recorded yet
const narrator = createNarrator({ speaker });
// Her barks, yips and the jar's clink. They never talk over her voice lines.
const sfx = createSfx({ isTalking: () => narrator.isSpeaking() });
// Tests are silent; ?sfx lets a test hear her noises (still without speech).
if (testMode) narrator.setMuted(true);
if (testMode && !params.has('sfx')) sfx.setMuted(true);
/** A dog noise, then a moment for it to finish, so a line said next never talks over it. */
const noise = (name) => (sfx.play(name) ? sleep(testMode ? 1 : SOUND_MS[name]) : Promise.resolve());
const clipsReady = loadClips().then((clips) => narrator.setClips(clips));

const $ = (id) => document.getElementById(id);
const app = $('app');
const taskText = $('task-text');
const tray = $('tray');
const hand = $('hand');
const jar = $('jar');

let save = loadSave();
// The grown-up corner's play history (see stats.js). The child never sees it.
let stats = loadStats();
/** The round being played: when it was asked, and what was tapped by mistake. */
let roundLog = null;
let place = PLACES[0];
let mode = modeById('colors');
let game = null;

// ---------- Noodle, everywhere she appears ----------
const FIGURES = {
  main: { box: $('noodle'), bubble: $('bubble'), id: 'noodle-img' },
  map: { box: $('map-noodle'), bubble: $('map-bubble'), id: 'map-noodle-img', pose: POSE.map },
  present: { box: $('present-noodle'), bubble: $('present-bubble'), id: 'present-noodle-img', pose: POSE.present },
  closet: { box: $('closet-noodle'), bubble: $('closet-bubble'), id: 'closet-noodle-img', pose: POSE.proud },
  start: { box: $('start-noodle'), bubble: null, id: 'start-noodle-img', pose: POSE.sit },
};
for (const f of Object.values(FIGURES)) f.box.innerHTML = noodleHtml({ id: f.id, pose: f.pose });
const noodle = FIGURES.main.box;
const noodleImg = $('noodle-img');

hand.innerHTML = handSvg();
$('present-done').innerHTML = nextArrowSvg();
$('present-box').innerHTML = presentSvg();
$('closet-btn').innerHTML = closetSvg();

const preloaded = new Set();
function preload(url) {
  if (preloaded.has(url)) return;
  preloaded.add(url);
  const img = new Image();
  img.src = url;
}
for (const id of Object.values(POSE)) {
  preload(spriteUrl(id));
  preload(collarUrl(id));
}

let poseTimer = null;
/** Swaps Noodle's picture, and her collar layer with it. */
function setPose(which, sprite) {
  if (which === 'main') clearTimeout(poseTimer);
  const f = FIGURES[which];
  const img = f.box.querySelector('.noodle-img');
  img.src = spriteUrl(sprite);
  img.dataset.pose = sprite;
  f.box.querySelector('.figure').style.setProperty('--collar', `url('${collarUrl(sprite)}')`);
  placeHat(f);
}

// Each sprite's head-top point, from the art manifest, so hats sit on every pose.
const spriteMeta = new Map();
fetch('assets/noodle/manifest.json')
  .then((res) => (res.ok ? res.json() : { assets: [] }))
  .then((manifest) => {
    for (const a of manifest.assets) spriteMeta.set(a.id, a);
    for (const f of Object.values(FIGURES)) placeHat(f);
  })
  .catch(() => {});

/** Puts Noodle's hat (if she wears one) on her head in her current pose. */
function placeHat(f) {
  const hatImg = f.box.querySelector('.worn-hat');
  const hat = giftById(save.wearing.hat);
  const meta = spriteMeta.get(baseSprite(f.box.querySelector('.noodle-img').dataset.pose));
  if (!hat || !meta || !HAT_FIT[hat.id]) {
    hatImg.hidden = true;
    delete hatImg.dataset.hat;
    return;
  }
  const at = hatPlacement(meta, HAT_FIT[hat.id]);
  if (hatImg.dataset.hat !== hat.id) hatImg.src = hat.art;
  Object.assign(hatImg.style, { left: at.left, top: at.top, width: at.width });
  hatImg.style.setProperty('--shift', at.shift);
  hatImg.style.setProperty('--tilt', at.tilt);
  hatImg.dataset.hat = hat.id;
  hatImg.hidden = false;
}

/** Puts what Noodle is wearing on every copy of her. */
function dress() {
  const collar = giftById(save.wearing.collar);
  const toy = giftById(save.wearing.toy);
  for (const f of Object.values(FIGURES)) {
    const figure = f.box.querySelector('.figure');
    if (collar) {
      figure.dataset.collar = collar.id;
      figure.style.setProperty('--paint', collarPaint(collar.look));
    } else {
      delete figure.dataset.collar;
    }
    const worn = f.box.querySelector('.worn-toy');
    worn.hidden = !toy;
    if (toy) worn.src = toy.art;
    placeHat(f);
  }
}

function setScene(id) {
  app.dataset.scene = id;
  $('scene-tall').src = `assets/scenes/${id}-tall.webp`;
  $('scene-wide').src = `assets/scenes/${id}-wide.webp`;
}

function persist() {
  storeSave(save);
}

function logGift(id, how) {
  stats = recordGift(stats, { t: Date.now(), id, how });
  storeStats(stats);
}

// ---------- Speech ----------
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

function restart(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(cls);
}

/** Noodle says a line in a speech bubble. Resolves when the line has been spoken. */
function noodleSays(lines, which = 'main') {
  const bubble = FIGURES[which].bubble;
  bubble.textContent = [].concat(lines).join(' ');
  restart(bubble, 'pop');
  return say(lines);
}


function stopTalking() {
  sayToken += 1;
  narrator.cancel();
  for (const f of Object.values(FIGURES)) if (f.bubble) f.bubble.textContent = '';
}

// ---------- Hint hand ----------
function showHand(el, where = 'below') {
  const r = el.getBoundingClientRect();
  const size = hand.offsetWidth || 74;
  hand.hidden = false;
  const x = where === 'below' ? r.left + r.width / 2 : r.left + r.width * 0.2;
  hand.style.left = `${x - size * 0.42}px`;
  hand.style.top = where === 'below' ? `${r.bottom - r.height * 0.15}px` : `${r.top + r.height * 0.35}px`;
  hand.dataset.for = el.dataset.item ?? el.dataset.place ?? el.id;
  handTarget = { el, where };
}
let handTarget = null;

function hideHand() {
  hand.hidden = true;
  handTarget = null;
  delete hand.dataset.for;
}

// ---------- Treat jar ----------
let bones = [];
let boneNums = [];
let jarBuiltFor = 0;

/** Draws the jar for its current size: 5 big bones for the first present, then 10. */
function buildJar(size) {
  const { width, spots } = boneLayout(size);
  jar.innerHTML = `${jarSvg()}<span class="jar-fill" style="bottom:${JAR_INSIDE.bottom}%"></span><span class="bones">${spots
    .map(
      ([x, y, r], i) =>
        `<img class="bone" data-i="${i}" src="assets/scenes/items/food-bone.webp" alt="" draggable="false" style="left:${x}%;top:${y}%;width:${width}%;--r:${r}deg">`,
    )
    .join('')}</span>${jarShineSvg()}<span class="bone-nums" data-size="${size}" aria-hidden="true">${spots
    .map(([x, y], i) => `<span class="bone-num" style="left:${x}%;top:${y}%">${i + 1}</span>`)
    .join('')}</span>`;
  bones = [...jar.querySelectorAll('.bone')];
  boneNums = [...jar.querySelectorAll('.bone-num')];
  jarBuiltFor = size;
}

function renderJar({ drop = false } = {}) {
  const size = jarSize(save);
  if (size !== jarBuiltFor) buildJar(size);
  const n = Math.min(save.bones, size);
  bones.forEach((bone, i) => bone.classList.toggle('in', i < n));
  boneNums.forEach((num) => num.classList.remove('shown'));
  if (drop && n > 0) restart(bones[n - 1], 'drop');
  // The treats rise with every bone, so progress is easy to see.
  jar.querySelector('.jar-fill').style.height = `${(JAR_INSIDE.height * n) / size}%`;
  jar.dataset.bones = String(n);
  jar.dataset.size = String(size);
  jar.setAttribute('aria-label', `Bones in the treat jar: ${n} of ${size}`);
  jar.classList.toggle('full', n >= size);
}

/** A bone hops from Noodle into the jar. */
async function boneToJar() {
  if (reduced) return;
  const from = noodle.getBoundingClientRect();
  const to = bones[Math.min(save.bones, bones.length - 1)].getBoundingClientRect();
  const bone = document.createElement('img');
  bone.src = 'assets/scenes/items/food-bone.webp';
  bone.className = 'flyer flying-bone';
  const size = 56;
  Object.assign(bone.style, { left: `${from.left + from.width * 0.6 - size / 2}px`, top: `${from.top + from.height * 0.4}px`, width: `${size}px` });
  document.body.append(bone);
  const dx = to.left + to.width / 2 - (from.left + from.width * 0.6);
  const dy = to.top + to.height / 2 - (from.top + from.height * 0.4 + size / 2);
  const fly = bone.animate(
    [
      { transform: 'translate(0, 0) rotate(0) scale(1)' },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 120}px) rotate(200deg) scale(1.2)` },
      { transform: `translate(${dx}px, ${dy}px) rotate(380deg) scale(.6)` },
    ],
    { duration: 700, easing: 'ease-in-out', fill: 'forwards' },
  );
  await fly.finished.catch(() => {});
  bone.remove();
}

// ---------- Fetch rounds ----------
let busy = false;
// Bumped by every new round and by leaving the game, so a fetch that is
// still finishing never opens a round somewhere else.
let roundId = 0;
let currentPrompt = '';
let autoNext = null;

function startRound() {
  roundId += 1;
  clearTimeout(autoNext);
  hideHand();
  noodle.querySelectorAll('.held, .dropped').forEach((el) => el.remove());
  delete app.dataset.found;
  noodle.classList.remove('happy');
  wakeQuietly();
  setPose('main', POSE.sit);
  FIGURES.main.bubble.textContent = '';
  stopJarCount();
  delete jar.dataset.counted;
  renderJar();
  tray.classList.remove('tallying');

  const { choices, target } = game.nextRound();
  roundLog = { t: Date.now(), wrong: [], n: choices.length, key: statKey(mode.id, target), mode: mode.id, place: place.id };
  app.dataset.target = target.id;
  tray.dataset.count = String(choices.length);
  tray.dataset.mode = mode.id;
  tray.innerHTML = '';
  const paints = mode.paint?.(choices) ?? [];
  choices.forEach((item, i) => {
    const paint = paints[i];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = mode.id === 'colors' ? 'ball' : `ball toy ${mode.id}`;
    button.dataset.item = item.id;
    button.setAttribute('aria-label', mode.label(item));
    button.innerHTML = mode.render(item, paint);
    button.addEventListener('click', () => onPick(button, item, paint));
    tray.append(button);
    const sprite = fetchSprite(mode.id, item, paint) ?? mode.fetchSprite?.(item);
    if (sprite) preload(spriteUrl(sprite));
  });
  // Mix up how Noodle asks, so it never feels like a robot repeating itself.
  const variant = Math.floor(Math.random() * (mode.promptCount ?? 1));
  currentPrompt = mode.prompt(target, variant);
  taskText.innerHTML = mode.promptHtml(target, variant);
  say(currentPrompt);
  busy = false;
  startIdle();
}

// ---------- Noodle's moods while she waits ----------
let idleTimers = [];
let sleeping = false;
let lastTap = null;
let wokeAt = 0;
function clearIdle() {
  idleTimers.forEach(clearTimeout);
  idleTimers = [];
}
/** Waiting too long? She play bows, then gets sleepy, then curls up for a nap. */
function startIdle() {
  clearIdle();
  if (!IDLE) return;
  const later = (t, fn) =>
    idleTimers.push(setTimeout(() => app.dataset.state === 'playing' && !busy && fn(), t));
  later(IDLE.bow, () => {
    setPose('main', POSE.bow);
    restart(noodle, 'bounce');
    sfx.play('bark');
    poseTimer = setTimeout(() => setPose('main', POSE.sit), IDLE.bow / 4);
  });
  later(IDLE.sleepy, () => setPose('main', POSE.sleepy));
  later(IDLE.sleep, () => {
    setPose('main', POSE.sleep);
    sleeping = true;
    noodle.classList.add('asleep');
  });
}
function wakeQuietly() {
  sleeping = false;
  noodle.classList.remove('asleep');
}
/** Any tap wakes her up with a surprised little jump, and she asks again. */
function wakeUp(event) {
  if (!sleeping || app.dataset.state !== 'playing') return;
  wakeQuietly();
  wokeAt = Date.now();
  setPose('main', POSE.surprised);
  restart(noodle, 'bounce');
  poseTimer = setTimeout(() => setPose('main', POSE.sit), ms(900));
  const yip = noise('yip');
  if (!event.target.closest('button')) yip.then(() => !sleeping && app.dataset.state === 'playing' && say(currentPrompt));
  startIdle();
}
app.addEventListener('pointerdown', wakeUp, true);

/** Tap Noodle while she waits: she winks, rolls over or wiggles, then sits again. */
noodle.addEventListener('click', () => {
  if (app.dataset.state !== 'playing' || busy || sleeping || Date.now() - wokeAt < 400) return;
  lastTap = nextTapPose(lastTap);
  setPose('main', lastTap);
  restart(noodle, 'bounce');
  sfx.play(TAP_NOISE[lastTap] ?? 'yip');
  poseTimer = setTimeout(() => setPose('main', POSE.sit), testMode ? 50 : 1600);
  startIdle();
});

/** She runs in from the side when a place starts. */
function runIn() {
  if (reduced) return;
  setPose('main', POSE.run);
  noodle
    .animate([{ transform: 'translateX(-75vw)' }, { transform: 'translateX(0)' }], {
      duration: 1100,
      easing: 'cubic-bezier(.2, .7, .3, 1)',
    })
    .finished.then(() => {
      if (noodleImg.dataset.pose === POSE.run) {
        setPose('main', POSE.sit);
        restart(noodle, 'bounce');
      }
    })
    .catch(() => {});
}

/** Where the picture actually sits inside its box (it is scaled to fit, feet at the bottom). */
function pictureRect(img) {
  const box = img.getBoundingClientRect();
  const ratio = (img.naturalWidth || 2) / (img.naturalHeight || 3);
  const width = Math.min(box.width, box.height * ratio);
  const height = width / ratio;
  return { left: box.left + (box.width - width) / 2, top: box.bottom - height, width, height };
}

/**
 * The toy arcs into Noodle's mouth while she hops toward it. Where she has a
 * painted picture holding it, the picture swaps; otherwise she holds the toy
 * in her mouth as she smiles.
 */
async function fetchToy(button, item, paint) {
  const sprite = fetchSprite(mode.id, item, paint) ?? mode.fetchSprite?.(item);
  const b = button.getBoundingClientRect();
  const n = pictureRect(noodleImg);
  const mouth = { x: n.left + n.width * MOUTH.x, y: n.top + n.height * MOUTH.y };
  let dx = mouth.x - (b.left + b.width / 2);
  let dy = mouth.y - (b.top + b.height / 2);
  let scale = (n.width * MOUTH.size) / b.width;
  // A toy she carries flies to where it hangs in her picture, at that size,
  // so the swap to the painted Noodle holding it doesn't jump.
  const hold = mode.carries && sprite ? item.hold : null;
  if (hold) {
    const t = button.querySelector('img')?.getBoundingClientRect() ?? b;
    scale = (n.width * hold.w) / t.width;
    // The box scales around its own middle, so the toy's offset from that middle scales too.
    const ox = (t.left + t.width / 2 - (b.left + b.width / 2)) * scale;
    const oy = (t.top + t.height / 2 - (b.top + b.height / 2)) * scale;
    dx = n.left + n.width * (hold.x + hold.w / 2) - ox - (b.left + b.width / 2);
    dy = n.top + n.height * (hold.y + hold.h / 2) - oy - (b.top + b.height / 2);
  }
  const lean = dx > 0 ? -1 : 1;

  const flyer = button.firstElementChild.cloneNode(true);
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
  if (sprite) {
    setPose('main', sprite);
    await noodleImg.decode().catch(() => {});
    flyer.remove();
    // Chomp: she snaps it out of the air with a little squash.
    if (!reduced) {
      noodle.animate(
        [
          { transform: 'scale(1) rotate(0)' },
          { transform: `scale(1.05, .94) rotate(${lean * -2}deg)`, offset: 0.35 },
          { transform: 'scale(.98, 1.03) rotate(0)', offset: 0.7 },
          { transform: 'scale(1) rotate(0)' },
        ],
        { duration: 320, easing: 'ease-out' },
      );
    }
    return;
  }
  setPose('main', POSE.sit);
  await noodleImg.decode().catch(() => {});
  fly.cancel();
  const size = flyer.style.getPropertyValue('--size');
  flyer.removeAttribute('style');
  if (size) flyer.style.setProperty('--size', size); // a small toy stays small in her mouth
  flyer.classList.replace('flyer', 'held');
  const pic = pictureRect(noodleImg);
  const box = noodle.getBoundingClientRect();
  const w = pic.width * MOUTH.size * 1.3;
  Object.assign(flyer.style, {
    left: `${pic.left - box.left + pic.width * MOUTH.x - w / 2}px`,
    top: `${pic.top - box.top + pic.height * MOUTH.y - w / 2}px`,
    width: `${w}px`,
    height: `${w}px`,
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
  stopJarCount();
  const result = game.guess(item.id);
  if (!result) return;

  if (!result.correct) {
    roundLog?.wrong.push(statKey(mode.id, result.guessed));
    restart(button, 'wiggle');
    restart(noodle, 'tilt');
    // A puzzled tilt, then a kind, encouraging look: try again!
    setPose('main', POSE.tilt);
    poseTimer = setTimeout(() => {
      setPose('main', POSE.encourage);
      poseTimer = setTimeout(() => setPose('main', POSE.sit), testMode ? 50 : 2600);
    }, testMode ? 50 : 1100);
    startIdle();
    noodleSays(mode.retry(result.guessed, result.target));
    if (result.showHint) {
      showHand(tray.querySelector(`[data-item="${result.target.id}"]`));
    }
    return;
  }

  busy = true;
  if (roundLog) {
    const { t, wrong, n, key, mode: m, place: p } = roundLog;
    stats = recordRound(stats, { t, d: Date.now() - t, place: p, mode: m, key, wrong, n });
    storeStats(stats);
    roundLog = null;
  }
  clearIdle();
  wakeQuietly();
  hideHand();
  const thisRound = roundId;
  // A pile of several things never goes in her mouth: it pops up bigger where it
  // is and she counts it. One toy at a time is still fetched.
  if (mode.countOnFind) {
    await countPile(button, thisRound);
    if (thisRound !== roundId) return;
    setPose('main', POSE.sit);
  } else {
    await fetchToy(button, item, paint);
    if (thisRound !== roundId) return;
  }
  // A toy gets a proud shake side to side before the happy wiggle.
  noodle.classList.add(mode.carries ? 'shaking' : 'happy');
  party(mode.carryColor(item, paint));
  const line = result.milestone ? mode.milestone(result.score) : mode.praise(item);
  const spoken = noodleSays(line);
  // Every find drops the same bone in the jar.
  const bone = addBone(save);
  await boneToJar();
  save = bone.save;
  if (result.levelUp || result.levelDown) save = setPlaceLevel(save, place.id, result.choiceCount);
  persist();
  renderJar({ drop: true });
  sfx.play('clink');
  // Wait for the whole sentence before going on. Show off the toy for at
  // least a moment, even where speech is silent.
  await Promise.all([spoken, sleep(testMode ? 0 : SHOW_OFF_MS)]);
  if (thisRound !== roundId) return;
  noodle.classList.remove('happy', 'shaking');
  if (bone.full) {
    if (mode.carries) await dropToy(item, thisRound);
    if (thisRound !== roundId) return;
    countBones(thisRound);
    return;
  }
  app.dataset.found = item.id;
  if (testMode) {
    await sleep(TEST_HOLD_MS);
    if (thisRound === roundId) startRound();
    return;
  }
  // No Next button: she celebrates, takes a breath, and asks for the next one.
  await (mode.carries ? celebrateWithToy(item, thisRound) : celebrate(thisRound));
  if (thisRound !== roundId) return;
  await sleep(ms(BREATHER_MS));
  if (thisRound === roundId) startRound();
}

/** In the park, the pile pops up bigger and Noodle counts it out loud, one thing at a time. */
async function countPile(button, thisRound) {
  button.classList.add('tallying');
  tray.classList.add('tallying');
  setPose('main', POSE.count);
  const nums = button.querySelectorAll('.thing-num');
  for (const [i, thing] of [...button.querySelectorAll('.thing')].entries()) {
    if (thisRound !== roundId) return;
    restart(thing, 'count');
    nums[i]?.classList.add('shown');
    button.dataset.counted = String(i + 1);
    FIGURES.main.bubble.textContent = NUMBERS[i];
    restart(FIGURES.main.bubble, 'pop');
    await Promise.all([say(NUMBERS[i]), sleep(ms(500))]);
  }
}

let lastCheer = null;
// What she says with each celebration: a bark for a jump, a yip for a spin...
const CHEER_NOISE = { [POSE.celebrate]: 'bark', [POSE.spin]: 'yip', [POSE.roll]: 'whine', [POSE.happy]: 'yip', [POSE.excited]: 'bark' };
// ...and with each trick when she is tapped.
const TAP_NOISE = { [POSE.wink]: 'yip', [POSE.roll]: 'whine', [POSE.excited]: 'bark', [POSE.lie]: 'whine', [POSE.dig]: 'bark', [POSE.listen]: 'yip' };
/** A little celebration between finds: a jump, a spin, a roll over or a laugh. */
async function celebrate(thisRound) {
  noodle.querySelector('.held')?.remove();
  lastCheer = nextPose(CHEER_POSES, lastCheer);
  setPose('main', lastCheer);
  await noodleImg.decode().catch(() => {});
  if (thisRound !== roundId) return;
  sfx.play(CHEER_NOISE[lastCheer] ?? 'bark');
  if (!reduced) {
    noodle.animate(
      [
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(-10%) scale(.97, 1.04)', offset: 0.3 },
        { transform: 'translateY(0) scale(1.05, .95)', offset: 0.55 },
        { transform: 'translateY(-4%) scale(1)', offset: 0.75 },
        { transform: 'translateY(0) scale(1)' },
      ],
      { duration: 900, easing: 'ease-out' },
    );
  }
  await sleep(ms(CHEER_MS));
  if (thisRound !== roundId) return;
  setPose('main', POSE.sit);
}

/** With a toy in her mouth she keeps it: two happy bounces and a bark, then she drops it. */
async function celebrateWithToy(item, thisRound) {
  sfx.play('bark');
  if (!reduced) {
    noodle.animate(
      [
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(-9%) scale(.97, 1.04)', offset: 0.22 },
        { transform: 'translateY(0) scale(1.05, .95)', offset: 0.42 },
        { transform: 'translateY(-6%) scale(.98, 1.03)', offset: 0.64 },
        { transform: 'translateY(0) scale(1.03, .97)', offset: 0.84 },
        { transform: 'translateY(0) scale(1)' },
      ],
      { duration: 1000, easing: 'ease-out' },
    );
  }
  await sleep(ms(1000));
  if (thisRound !== roundId) return;
  await dropToy(item, thisRound);
}

/**
 * She lets go of the toy: a big one drops at her paws with a bump, a small one
 * she may toss with a flick of her head. It lands, then fades away.
 */
async function dropToy(item, thisRound) {
  const hold = item.hold;
  if (reduced || !hold) {
    setPose('main', POSE.sit);
    return;
  }
  const pic = pictureRect(noodleImg);
  const box = noodle.getBoundingClientRect();
  const toy = document.createElement('img');
  toy.className = 'dropped';
  toy.src = mode.art(item);
  toy.alt = '';
  const w = pic.width * hold.w;
  const h = pic.height * hold.h;
  const left = pic.left - box.left + pic.width * hold.x;
  const top = pic.top - box.top + pic.height * hold.y;
  Object.assign(toy.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
  noodle.append(toy);
  await toy.decode().catch(() => {});
  if (thisRound !== roundId) return toy.remove();
  setPose('main', POSE.sit);
  // How far down to the floor, where its bottom meets her paws.
  const fall = box.height - (top + h) + h * 0.12;
  const toss = (item.size ?? 1) < 0.9 && Math.random() < 0.5;
  const side = toss ? box.width * 0.5 : 0;
  const spin = toss ? 340 : item.size >= 0.9 ? 18 : -24;
  const frames = toss
    ? [
        { transform: 'translate(0, 0) rotate(0)', easing: 'ease-out' },
        { transform: `translate(${side * 0.45}px, ${-h * 0.9}px) rotate(${spin * 0.5}deg)`, offset: 0.4, easing: 'ease-in' },
        { transform: `translate(${side}px, ${fall}px) rotate(${spin}deg)`, offset: 0.78, easing: 'ease-out' },
        { transform: `translate(${side * 1.06}px, ${fall - h * 0.1}px) rotate(${spin + 12}deg)`, offset: 0.89, easing: 'ease-in' },
        { transform: `translate(${side * 1.1}px, ${fall}px) rotate(${spin + 16}deg)` },
      ]
    : [
        { transform: 'translate(0, 0) rotate(0)', easing: 'ease-in' },
        { transform: `translate(0, ${fall}px) rotate(${spin}deg)`, offset: 0.62, easing: 'ease-out' },
        { transform: `translate(0, ${fall - h * 0.14}px) rotate(${spin * 1.25}deg)`, offset: 0.8, easing: 'ease-in' },
        { transform: `translate(0, ${fall}px) rotate(${spin * 1.35}deg)` },
      ];
  // She nods it out of her mouth (or flicks her head for a toss).
  noodle.animate(
    toss
      ? [{ transform: 'rotate(0)' }, { transform: 'rotate(7deg)', offset: 0.35 }, { transform: 'rotate(0)' }]
      : [{ transform: 'translateY(0)' }, { transform: 'translateY(3%) scale(1.02, .97)', offset: 0.35 }, { transform: 'translateY(0)' }],
    { duration: 420, easing: 'ease-out' },
  );
  const drop = toy.animate(frames, { duration: toss ? 760 : 600, fill: 'forwards' });
  await drop.finished.catch(() => {});
  if (thisRound !== roundId) return toy.remove();
  toy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, delay: 150, fill: 'forwards' }).finished.then(
    () => toy.remove(),
    () => toy.remove(),
  );
}

// ---------- A full jar: count the bones, then a present ----------
async function countBones(thisRound) {
  setPose('main', POSE.count);
  jar.classList.add('counting');
  await noise('howl');
  if (thisRound !== roundId) return;
  await noodleSays(TRUNK_LINES.full, 'main');
  for (let i = 0; i < bones.length; i++) {
    if (thisRound !== roundId) return;
    restart(bones[i], 'count');
    // The number pops up over the bone as she says it, and stays.
    boneNums[i].classList.add('shown');
    jar.dataset.counted = String(i + 1);
    FIGURES.main.bubble.textContent = NUMBERS[i];
    await Promise.all([say(NUMBERS[i]), sleep(ms(550))]);
  }
  jar.classList.remove('counting');
  if (thisRound !== roundId) return;
  showPresent();
}

// ---------- Tap the jar: she counts what is in it, and how many are still to come ----------
let jarTap = 0; // bumped to stop a tap count part-way
const JAR_TOLD_MS = 1500;

/** Stops a tap count (a pick, a new round), and puts the jar back down. */
function stopJarCount() {
  if (!jar.classList.contains('tapped')) return;
  jarTap += 1;
  jar.classList.remove('counting', 'tapped');
  bones.forEach((bone) => bone.classList.remove('wish'));
  boneNums.forEach((num) => num.classList.remove('shown'));
  delete jar.dataset.counted;
  delete jar.dataset.left;
  stopTalking();
  if (!busy) setPose('main', POSE.sit);
}

jar.addEventListener('click', async () => {
  if (app.dataset.state !== 'playing' || busy || sleeping || Date.now() - wokeAt < 400) return;
  if (jar.classList.contains('counting')) return;
  const size = jarSize(save);
  const n = Math.min(save.bones, size);
  if (n >= size) return; // a full jar counts itself, then a present comes
  const tap = ++jarTap;
  const still = () => tap === jarTap && app.dataset.state === 'playing';
  clearIdle();
  hideHand();
  jar.classList.add('counting', 'tapped');
  jar.dataset.counted = '0';
  setPose('main', POSE.count);
  if (n === 0) {
    await noodleSays(TRUNK_LINES.jarEmpty, 'main');
  } else {
    await noodleSays(TRUNK_LINES.jarCount, 'main');
    for (let i = 0; i < n; i++) {
      if (!still()) return;
      restart(bones[i], 'count');
      boneNums[i].classList.add('shown');
      jar.dataset.counted = String(i + 1);
      FIGURES.main.bubble.textContent = NUMBERS[i];
      await Promise.all([say(NUMBERS[i]), sleep(ms(550))]);
    }
  }
  if (!still()) return;
  // The faint empty spots wiggle: that many more bones, then a present.
  jar.dataset.left = String(size - n);
  bones.slice(n).forEach((bone) => restart(bone, 'wish'));
  await noodleSays(moreToGo(size - n), 'main');
  if (!still()) return;
  await sleep(testMode ? TEST_HOLD_MS : JAR_TOLD_MS);
  if (!still()) return;
  stopJarCount();
  startIdle();
});

let present = null; // { offer, prize, finishedPlace, picked }

function showPresent() {
  roundId += 1;
  const before = stopsDone(save, place.id);
  const opened = openPresent(save, place.id);
  save = opened.save;
  persist();
  renderJar();
  present = {
    offer: opened.offer,
    prize: opened.prize,
    finishedPlace: before < STOPS_PER_PLACE && stopsDone(save, place.id) === STOPS_PER_PLACE,
    picked: false,
    opened: false,
  };
  hideHand();
  stopTalking();
  const box = $('present-box');
  box.classList.remove('open');
  box.hidden = false;
  $('gifts').innerHTML = '';
  $('present-done').hidden = true;
  setPose('present', POSE.present);
  app.dataset.state = 'present';
  restart(box, 'bounce-in');
  noodleSays(TRUNK_LINES.present, 'present');
  // Point at the present once it has landed.
  setTimeout(() => {
    if (present && !present.opened) showHand(box);
  }, ms(800));
}

function giftCard(gift, extra = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `gift-card ${gift.kind} ${extra}`.trim();
  button.dataset.item = gift.id;
  button.setAttribute('aria-label', gift.name);
  button.innerHTML = giftPicture(gift);
  return button;
}

$('present-box').addEventListener('click', async () => {
  if (!present || present.opened) return;
  present.opened = true;
  const box = $('present-box');
  hideHand();
  box.classList.add('open');
  party('#ff7a8f');
  sfx.play('bark');
  await sleep(ms(650));
  box.hidden = true;
  const gifts = $('gifts');
  if (present.offer.length === 0) {
    if (present.prize) return givePrize();
    // Every gift is already Noodle's: a happy spin instead.
    setPose('present', POSE.spin);
    party('#86d6cf');
    await noodleSays(TRUNK_LINES.surprise, 'present');
    return presentDone();
  }
  const cards = present.offer.map((gift) => giftCard(gift));
  for (const card of cards) {
    card.addEventListener('click', () => pickGift(card));
    gifts.append(card);
  }
  // Noodle names each gift as it pops up.
  for (const [i, card] of cards.entries()) {
    if (!present || present.picked || app.dataset.state !== 'present') break;
    card.classList.add('lit');
    restart(card, 'pop');
    await Promise.all([noodleSays(present.offer[i].intro, 'present'), sleep(ms(700))]);
    card.classList.remove('lit');
  }
  if (present && !present.picked) noodleSays(TRUNK_LINES.pick, 'present');
});

async function pickGift(card) {
  if (!present || present.picked) return;
  present.picked = true;
  const gift = giftById(card.dataset.item);
  save = takeGift(save, gift.id);
  persist();
  logGift(gift.id, 'picked');
  dress();
  for (const other of $('gifts').children) if (other !== card) other.classList.add('gone');
  card.classList.add('chosen');
  setPose('present', POSE.proud);
  party('#ffd84d');
  stopTalking();
  await noise('yip');
  await noodleSays(gift.happy, 'present');
  if (present.prize) return givePrize();
  presentDone();
}

/** Finishing a place for the first time earns its special prize too. */
async function givePrize() {
  const { prize } = present;
  const gifts = $('gifts');
  gifts.innerHTML = '';
  const card = giftCard(prize, 'prize chosen');
  gifts.append(card);
  restart(card, 'pop');
  setPose('present', POSE.prize);
  party('#ffcf3f');
  save = takeGift(save, prize.id);
  persist();
  logGift(prize.id, 'prize');
  stopTalking();
  await noise('howl');
  await noodleSays(prizeLine(place), 'present');
  dress();
  setPose('present', POSE.proud);
  await noodleSays(prize.happy, 'present');
  presentDone();
}

function presentDone() {
  const done = $('present-done');
  done.hidden = false;
  showHand(done, 'over');
  if (!testMode) autoNext = setTimeout(leavePresent, AUTO_NEXT_MS + 2000);
}

function leavePresent() {
  clearTimeout(autoNext);
  if (app.dataset.state !== 'present') return;
  const finished = present?.finishedPlace;
  present = null;
  hideHand();
  if (finished) {
    showMap();
    return;
  }
  startStop();
  noodleSays(TRUNK_LINES.keepGoing, 'main').then(() => {
    if (app.dataset.state === 'playing' && !busy) say(currentPrompt);
  });
}
$('present-done').addEventListener('click', leavePresent);

// ---------- Places ----------
function startStop() {
  const stop = place.stops[currentStop(save, place.id)];
  mode = modeById(stop.mode);
  narrator.preload(undefined, LINES_BY_MODE[mode.id]());
  // Every place starts where the child left it: 2 choices at first, growing
  // to 4 with success (see createGame).
  game = createGame(mode, { startChoices: placeLevel(save, place.id) });
  setScene(place.scene);
  app.dataset.mode = mode.id;
  app.dataset.place = place.id;
  app.dataset.stop = String(currentStop(save, place.id));
  app.dataset.state = 'playing';
  startRound();
  runIn();
}

async function choosePlace(id) {
  place = placeById(id);
  hideHand();
  const card = $('places').querySelector(`[data-place="${id}"]`);
  card?.classList.add('chosen');
  await noodleSays(MAP_LINES[id], 'map');
  if (app.dataset.state !== 'map') return;
  startStop();
}

function renderPlaces() {
  const nav = $('places');
  nav.innerHTML = '';
  for (const p of PLACES) {
    const done = stopsDone(save, p.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'place-card';
    card.dataset.place = p.id;
    card.dataset.done = String(done);
    card.setAttribute('aria-label', p.name[0].toUpperCase() + p.name.slice(1));
    card.innerHTML = `<span class="place-pic"><img src="assets/scenes/${p.scene}-wide.webp" alt="" draggable="false"></span>
      <span class="place-name">${p.name[0].toUpperCase() + p.name.slice(1)}</span>
      <span class="paws">${Array.from({ length: STOPS_PER_PLACE }, (_, i) => `<span class="paw${i < done ? ' lit' : ''}">${pawSvg(i < done)}</span>`).join('')}</span>`;
    // A closed place is shown greyed out and can't be picked (see places.js).
    if (p.closed) {
      card.disabled = true;
      card.classList.add('closed');
    } else {
      card.addEventListener('click', () => choosePlace(p.id));
    }
    nav.append(card);
  }
}

let mapToken = 0;
async function showMap() {
  roundId += 1;
  clearTimeout(autoNext);
  hideHand();
  stopTalking();
  present = null;
  currentPrompt = '';
  setScene('park');
  renderPlaces();
  setPose('map', POSE.map);
  app.dataset.state = 'map';
  const token = ++mapToken;
  await noodleSays(MAP_LINES.question, 'map');
  // Paw prints suggest where to go next; every place is always open.
  if (token !== mapToken || app.dataset.state !== 'map') return;
  const next = suggestedPlace(save);
  const card = $('places').querySelector(`[data-place="${next.id}"]`);
  restart(card, 'pop');
  if (stopsDone(save, next.id) < STOPS_PER_PLACE) showHand(card);
}

// ---------- Closet ----------
function renderWardrobe() {
  const wardrobe = $('wardrobe');
  wardrobe.innerHTML = '';
  for (const gift of GIFTS.filter((g) => save.gifts.includes(g.id))) {
    const card = giftCard(gift, save.wearing[gift.kind] === gift.id ? 'on' : '');
    card.setAttribute('aria-pressed', String(save.wearing[gift.kind] === gift.id));
    card.addEventListener('click', () => {
      const wasOn = save.wearing[gift.kind] === gift.id;
      save = toggleWear(save, gift.id);
      persist();
      dress();
      renderWardrobe();
      setPose('closet', wasOn ? POSE.smile : POSE.proud);
      noodleSays(wasOn ? TRUNK_LINES.takeOff : gift.happy, 'closet');
    });
    wardrobe.append(card);
  }
  wardrobe.dataset.count = String(wardrobe.children.length);
}

function showCloset() {
  roundId += 1;
  hideHand();
  stopTalking();
  setScene('bedtime');
  renderWardrobe();
  setPose('closet', POSE.proud);
  app.dataset.state = 'closet';
  noodleSays(save.gifts.length ? TRUNK_LINES.closet : TRUNK_LINES.closetEmpty, 'closet');
}
$('closet-btn').addEventListener('click', showCloset);

// ---------- Start, buttons ----------
$('play').addEventListener('click', async () => {
  app.dataset.state = 'loading';
  keepSafe();
  // The clip list is tiny and usually loaded by now; wait for it so the very
  // first line is Noodle's real voice, then warm up the rest.
  await Promise.race([clipsReady, sleep(1500)]);
  narrator.preload(undefined, trunkLines());
  sfx.preload();
  // ?place=kitchen skips the map (for tests).
  if (params.has('place')) {
    place = placeById(params.get('place'));
    startStop();
  } else showMap();
});

$('home').addEventListener('click', showMap);

$('map-noodle').addEventListener('click', () => {
  if (app.dataset.state !== 'map') return;
  setPose('map', POSE.wink);
  setTimeout(() => app.dataset.state === 'map' && setPose('map', POSE.map), testMode ? 50 : 1400);
  noodleSays(MAP_LINES.question, 'map');
});

// On the start screen she says hello with a play bow now and then.
$('start-noodle').addEventListener('click', () => {
  setPose('start', POSE.bow);
  restart($('start-noodle'), 'bounce');
  setTimeout(() => setPose('start', POSE.sit), testMode ? 50 : 1400);
});

$('replay').addEventListener('click', () => {
  if (currentPrompt) {
    FIGURES.main.bubble.textContent = '';
    say(currentPrompt);
    restart(taskText, 'pop');
  }
});

addEventListener('resize', () => {
  if (handTarget && !hand.hidden) showHand(handTarget.el, handTarget.where);
});

// ---------- Grown-up corner (see grownup.js) ----------
setupGrownupCorner(
  {
    getSave: () => save,
    getStats: () => stats,
    setStats(next) {
      stats = next;
      storeStats(stats);
    },
    setSave(next, { reset = false } = {}) {
      save = next;
      persist();
      dress();
      renderJar();
      if (reset && app.dataset.state !== 'start') showMap();
      else if (app.dataset.state === 'map') renderPlaces();
      else if (app.dataset.state === 'closet') renderWardrobe();
    },
    // The game waits quietly while a grown-up looks.
    onOpen() {
      stopTalking();
      clearIdle();
    },
    onClose() {
      if (app.dataset.state === 'playing' && !busy) startIdle();
    },
  },
  { holdMs: testMode ? 300 : 3000 },
);

dress();
renderJar();
setScene('backyard');

fetch('version.json')
  .then((res) => (res.ok ? res.json() : null))
  .then((info) => {
    if (info?.version) $('version').textContent = info.version;
  })
  .catch(() => {});
