// Sunset Cove Karts — a three-lap kart race around a sunset island:
// eight karts on a painted grid, item boxes (Turbo / Shield / Banana),
// drift boosts, boost pads, AI rivals, a live minimap and a finish line
// you can cross first. Plain canvas, no libraries, fully offline.

import { SAMPLES, TRACK_LENGTH, HALF, WORLD, pointAt, nearestOnTrack, paintWorld, ITEM_ROWS, BOOST_PADS } from './track.js';
import { drawKart, drawItemBox, drawBanana, drawItemIcon, KART_COLORS } from './art.js';
import { LANGS, LANG_LABELS, setLang, getLang, t } from './i18n.js';
import { initAudio, setMuted, isMuted, engineSound, sfx } from './audio.js';

const VIEW_W = 1280, VIEW_H = 768;
const TOTAL_LAPS = 3;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W; canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
if (params.get('lang')) setLang(params.get('lang'));

// ---------------------------------------------------------------- state
let state = 'title'; // title | countdown | race | finished
let stateTime = 0;
let raceTime = 0;
let countdown = 0;
let lastCountBeep = 9;
let banner = null; // {text, until}
let resultsShown = false;
let finishSlowmo = 0;

const karts = [];
const bananas = [];
const particles = [];
const skidMarks = [];
let itemBoxes = [];

const camera = { x: 900, y: 1400, zoom: 0.8 };
const keys = new Set();
const touch = { left: false, right: false, gas: false, brake: false, drift: false };

const AI_SKILL = [0.985, 0.972, 0.962, 0.952, 0.942, 0.932, 0.92];
const AI_EARS = ['cat', null, 'fin', null, 'cat', null, 'fin'];

function makeKart(index) {
  const row = Math.floor(index / 2), col = index % 2;
  const s = -122 - row * 102;
  const lat = col === 0 ? -50 : 50;
  const p = pointAt(s, lat);
  return {
    index, number: index + 1, isPlayer: index === 7,
    colorIndex: index === 7 ? 0 : index + 1, ears: index === 7 ? null : AI_EARS[index],
    x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0, speed: 0,
    steerVisual: 0, driftCharge: 0, drifting: false,
    boostTime: 0, shieldTime: 0, spinTime: 0, spinAngle: 0,
    item: null, roulette: 0, itemUseAt: 0,
    totalDist: s, lastS: ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH,
    hintIndex: p.index, lateral: lat, offTrack: false,
    lap: 1, lapStart: 0, bestLap: null, gatesPassed: 0,
    position: index + 1, finished: false, finishTime: null,
    skill: index === 7 ? 1 : AI_SKILL[index],
    laneBias: (index % 3 - 1) * 34, wobbleSeed: index * 1.7 + 0.6,
    padCooldown: 0, bananaImmuneUntil: 0,
  };
}

function resetRace() {
  karts.length = 0;
  // Player starts 8th on the grid; rivals fill slots 1-7.
  const order = [0, 1, 2, 3, 4, 5, 6, 7];
  for (const i of order) karts.push(makeKart(i));
  bananas.length = 0; particles.length = 0; skidMarks.length = 0;
  itemBoxes = [];
  for (const s of ITEM_ROWS) {
    for (const lat of [-72, -24, 24, 72]) {
      const p = pointAt(s, lat);
      itemBoxes.push({ s, lat, x: p.x, y: p.y, active: true, respawnAt: 0, phase: (s + lat) * 0.01 });
    }
  }
  raceTime = 0; banner = null; resultsShown = false; finishSlowmo = 0;
  updatePositions();
  snapCameraToPlayer(0.8);
}

function player() { return karts.find((k) => k.isPlayer); }

function snapCameraToPlayer(zoom) {
  const p = player();
  camera.x = p.x + Math.cos(p.angle) * 130;
  camera.y = p.y + Math.sin(p.angle) * 130;
  camera.zoom = zoom;
}

function showBanner(text, seconds = 2.2) {
  const nowS = performance.now() / 1000;
  banner = { text, born: nowS, until: nowS + seconds };
}

// ---------------------------------------------------------------- items
const ITEM_KINDS = ['turbo', 'shield', 'banana'];
function grantItem(kart) {
  // Racers further back draw stronger help, like every good kart game.
  const back = (kart.position - 1) / 7;
  const r = Math.random();
  if (r < 0.28 + back * 0.4) return 'turbo';
  if (r < 0.62 + back * 0.15) return 'shield';
  return 'banana';
}

function useItem(kart) {
  if (!kart.item || kart.spinTime > 0 || state !== 'race') return;
  const kind = kart.item;
  kart.item = null;
  if (kind === 'turbo') {
    kart.boostTime = Math.max(kart.boostTime, 2.4);
    if (kart.isPlayer) sfx.boost();
    spawnParticles(kart.x, kart.y, 16, '#ffb347', 130);
  } else if (kind === 'shield') {
    kart.shieldTime = 9;
    if (kart.isPlayer) sfx.shield();
  } else if (kind === 'banana') {
    const bx = kart.x - Math.cos(kart.angle) * 52;
    const by = kart.y - Math.sin(kart.angle) * 52;
    bananas.push({ x: bx, y: by, angle: kart.angle + 0.6, owner: kart, bornAt: raceTime });
    kart.bananaImmuneUntil = raceTime + 1.2;
    if (kart.isPlayer) sfx.bananaDrop();
  }
}

// ---------------------------------------------------------------- fx
function spawnParticles(x, y, count, color, speed, life = 0.6, size = 4) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + Math.random() * 0.8), maxLife: life, color, size: size * (0.6 + Math.random()),
    });
  }
  if (particles.length > 700) particles.splice(0, particles.length - 700);
}

function confetti(x, y) {
  const colors = ['#e4573d', '#f2c14e', '#4ea5c9', '#7fb069', '#c97fb8', '#f6ead2'];
  for (let i = 0; i < 160; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 320, y: y - 60 - Math.random() * 140,
      vx: (Math.random() - 0.5) * 90, vy: 40 + Math.random() * 130,
      life: 1.6 + Math.random(), maxLife: 2.4,
      color: colors[i % colors.length], size: 4 + Math.random() * 4, confetti: true,
    });
  }
}

// ---------------------------------------------------------------- driving
const MAX_SPEED = 438;
function driveKart(kart, input, dt) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  const forwardSpeed = kart.vx * fx + kart.vy * fy;
  kart.speed = forwardSpeed;

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.spinAngle += dt * 11;
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    if (kart.spinTime <= 0) kart.spinAngle = 0;
  } else {
    // Steering bites harder at speed, and drifting turns sharper.
    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 150);
    const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && forwardSpeed > 215;
    if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftCharge = 0; }
    if (kart.drifting) {
      if (input.drift && forwardSpeed > 170) {
        kart.driftCharge += dt;
        if (Math.random() < 0.75) {
          spawnParticles(kart.x - fx * 34, kart.y - fy * 34, 2,
            kart.driftCharge > 0.75 ? '#ffd94d' : '#e8e2d2', 55, 0.45, 5);
        }
        skidMarks.push({ x: kart.x - fx * 26, y: kart.y - fy * 26, angle: kart.angle, life: 6 });
        if (skidMarks.length > 520) skidMarks.shift();
      } else {
        if (kart.driftCharge > 0.75) {
          kart.boostTime = Math.max(kart.boostTime, 1.15);
          if (kart.isPlayer) sfx.driftBoost();
        }
        kart.drifting = false; kart.driftCharge = 0;
      }
    }
    const turnRate = (kart.drifting ? 2.55 : 1.92) * speedFactor * Math.sign(forwardSpeed || 1);
    kart.angle += input.steer * turnRate * dt;
    kart.steerVisual += (input.steer - kart.steerVisual) * Math.min(1, dt * 10);

    const boosting = kart.boostTime > 0;
    const topSpeed = (boosting ? MAX_SPEED * 1.34 : MAX_SPEED * kart.skill)
      * (kart.offTrack ? 0.46 : 1);
    if (input.gas) {
      const accel = boosting ? 560 : 335;
      kart.vx += fx * accel * dt; kart.vy += fy * accel * dt;
    }
    if (input.brake) {
      if (forwardSpeed > 24) { kart.vx -= fx * 460 * dt; kart.vy -= fy * 460 * dt; }
      else { kart.vx -= fx * 210 * dt; kart.vy -= fy * 210 * dt; }
    }
    // Grip: kill sideways velocity, less of it while drifting.
    const rx = -fy, ry = fx;
    const lateralVel = kart.vx * rx + kart.vy * ry;
    const grip = kart.drifting ? 2.1 : 7.5;
    kart.vx -= rx * lateralVel * Math.min(1, grip * dt);
    kart.vy -= ry * lateralVel * Math.min(1, grip * dt);
    // Drag toward the (possibly grass-capped) top speed.
    const drag = kart.offTrack ? 1.5 : 0.32;
    kart.vx *= Math.pow(1 - drag * 0.28, dt * 3.2);
    kart.vy *= Math.pow(1 - drag * 0.28, dt * 3.2);
    const sp = Math.hypot(kart.vx, kart.vy);
    const cap = forwardSpeed < 0 ? 150 : topSpeed;
    if (sp > cap && !boosting) {
      const pull = Math.pow(0.25, dt);
      const target = cap + (sp - cap) * pull;
      kart.vx *= target / sp; kart.vy *= target / sp;
    } else if (sp > MAX_SPEED * 1.42) {
      kart.vx *= (MAX_SPEED * 1.42) / sp; kart.vy *= (MAX_SPEED * 1.42) / sp;
    }
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.x = Math.max(40, Math.min(WORLD.w - 40, kart.x));
  kart.y = Math.max(40, Math.min(WORLD.h - 40, kart.y));
  if (kart.boostTime > 0) kart.boostTime -= dt;
  if (kart.shieldTime > 0) kart.shieldTime -= dt;
  if (kart.padCooldown > 0) kart.padCooldown -= dt;
  if (kart.offTrack && Math.abs(kart.speed) > 120 && Math.random() < 0.5) {
    spawnParticles(kart.x, kart.y, 2, '#c9b078', 70, 0.5, 5);
  }
}

function aiInput(kart, dt) {
  const lookAhead = 150 + Math.abs(kart.speed) * 0.42;
  const lane = kart.laneBias + Math.sin(raceTime * 0.35 + kart.wobbleSeed) * 26;
  const target = pointAt(kart.totalDist + lookAhead, lane);
  let desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  // Steer around banana peels just ahead.
  for (const b of bananas) {
    const dx = b.x - kart.x, dy = b.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const side = -dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle);
    if (ahead > 30 && ahead < 190 && Math.abs(side) < 46) {
      desired += side > 0 ? -0.42 : 0.42;
    }
  }
  let diff = desired - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  // Brake for the bend ahead according to its curvature.
  const bend = pointAt(kart.totalDist + 260).curve;
  const cornerSpeed = MAX_SPEED * kart.skill * (bend > 0.62 ? 0.58 : bend > 0.4 ? 0.74 : bend > 0.24 ? 0.88 : 1.02);
  // Gentle rubber-banding keeps the pack honest but beatable.
  const gap = kart.totalDist - player().totalDist;
  const rubber = gap > 900 ? 0.94 : gap < -900 ? 1.045 : 1;
  const gas = kart.speed < cornerSpeed * rubber || kart.boostTime > 0;
  const brake = kart.speed > cornerSpeed * rubber + 46;
  const drift = Math.abs(diff) > 0.62 && kart.speed > 300;
  // Use items with a human-ish delay.
  if (kart.item && raceTime > kart.itemUseAt) {
    if (kart.item === 'banana') {
      const someoneBehind = karts.some((o) => o !== kart && kart.totalDist - o.totalDist > 0 && kart.totalDist - o.totalDist < 330);
      if (someoneBehind || Math.random() < dt * 0.25) useItem(kart);
    } else if (kart.item === 'turbo') {
      if (bend < 0.3) useItem(kart);
    } else useItem(kart);
  }
  return { steer, gas, brake, drift };
}

function playerInput() {
  const left = keys.has('ArrowLeft') || keys.has('KeyA') || touch.left;
  const right = keys.has('ArrowRight') || keys.has('KeyD') || touch.right;
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    gas: keys.has('ArrowUp') || keys.has('KeyW') || touch.gas,
    brake: keys.has('ArrowDown') || keys.has('KeyS') || touch.brake,
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.drift,
  };
}

// ---------------------------------------------------------------- progress
function updateProgress(kart) {
  const near = nearestOnTrack(kart.x, kart.y, kart.hintIndex);
  kart.hintIndex = near.index;
  kart.lateral = near.lateral;
  kart.offTrack = Math.abs(near.lateral) > HALF + 6;
  let delta = near.s - kart.lastS;
  if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
  if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
  kart.totalDist += delta;
  kart.lastS = ((near.s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;

  // Quarter gates must be passed in order before a lap counts.
  const frac = (((kart.totalDist % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH) / TRACK_LENGTH;
  const gateFracs = [0.25, 0.5, 0.75];
  if (kart.gatesPassed < 3 && frac > gateFracs[kart.gatesPassed] && frac < gateFracs[kart.gatesPassed] + 0.2) {
    kart.gatesPassed++;
  }
  const lapNow = Math.floor(kart.totalDist / TRACK_LENGTH) + 1;
  if (lapNow > kart.lap && kart.gatesPassed >= 3) {
    kart.gatesPassed = 0;
    kart.lap = lapNow;
    if (kart.isPlayer && state === 'race') {
      const lapTime = raceTime - kart.lapStart;
      if (kart.lapStart > 0 && (!kart.bestLap || lapTime < kart.bestLap)) kart.bestLap = lapTime;
      kart.lapStart = raceTime;
      if (kart.lap === TOTAL_LAPS) { showBanner(t('finalLap')); sfx.finalLap(); }
      else if (kart.lap <= TOTAL_LAPS) { showBanner(`${t('lap')} ${kart.lap} / ${TOTAL_LAPS}`); sfx.lap(); }
    }
    if (kart.lap > TOTAL_LAPS && !kart.finished) {
      kart.finished = true;
      kart.finishTime = raceTime;
      if (kart.isPlayer) onPlayerFinish();
    }
  } else if (lapNow > kart.lap) {
    kart.lap = lapNow; // crossed without gates (shouldn't happen): no lap credit line
    kart.gatesPassed = 0;
  }
}

function updatePositions() {
  const sorted = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalDist - a.totalDist;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  return sorted;
}

function onPlayerFinish() {
  state = 'finished';
  stateTime = 0;
  finishSlowmo = 1.5;
  showBanner(t('finish'), 3);
  sfx.fanfare();
  const p = player();
  confetti(p.x, p.y);
}

// ---------------------------------------------------------------- pickups & hazards
function updatePickupsAndHazards(dt) {
  for (const box of itemBoxes) {
    if (!box.active && raceTime >= box.respawnAt) box.active = true;
    if (!box.active) continue;
    for (const kart of karts) {
      if (kart.item || kart.roulette > 0 || kart.finished) continue;
      const dx = kart.x - box.x, dy = kart.y - box.y;
      if (dx * dx + dy * dy < 42 * 42) {
        box.active = false;
        box.respawnAt = raceTime + 6;
        kart.roulette = 0.75;
        spawnParticles(box.x, box.y, 12, '#ffd94d', 110, 0.5, 4);
        if (kart.isPlayer) sfx.pickup();
        break;
      }
    }
  }
  for (const kart of karts) {
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.roulette <= 0) {
        kart.item = grantItem(kart);
        kart.itemUseAt = raceTime + 1.2 + Math.random() * 2.6;
        if (kart.isPlayer) sfx.itemReady();
      }
    }
    // Boost pads.
    if (kart.padCooldown <= 0 && state === 'race') {
      for (const padS of BOOST_PADS) {
        let d = Math.abs(kart.lastS - padS);
        d = Math.min(d, TRACK_LENGTH - d);
        if (d < 48 && Math.abs(Math.abs(kart.lateral) - 48) < 42) {
          kart.boostTime = Math.max(kart.boostTime, 1.15);
          kart.padCooldown = 2.5;
          if (kart.isPlayer) sfx.boost();
          spawnParticles(kart.x, kart.y, 10, '#7fd4ff', 120, 0.45, 4);
        }
      }
    }
  }
  for (let i = bananas.length - 1; i >= 0; i--) {
    const b = bananas[i];
    for (const kart of karts) {
      if (kart.spinTime > 0 || kart.finished) continue;
      if (kart === b.owner && raceTime < kart.bananaImmuneUntil) continue;
      const dx = kart.x - b.x, dy = kart.y - b.y;
      if (dx * dx + dy * dy < 36 * 36) {
        bananas.splice(i, 1);
        if (kart.shieldTime > 0) {
          kart.shieldTime = 0;
          spawnParticles(kart.x, kart.y, 18, '#aee6ff', 150, 0.55, 4);
          if (kart.isPlayer) sfx.shield();
        } else {
          kart.spinTime = 1.15;
          kart.boostTime = 0;
          spawnParticles(kart.x, kart.y, 14, '#ffd94d', 120, 0.6, 5);
          if (kart.isPlayer) sfx.spin();
        }
        break;
      }
    }
  }
  // Kart-to-kart bumps: soft circles pushing apart.
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.01 && d2 < 62 * 62) {
        const d = Math.sqrt(d2), push = (62 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < -60 && (a.isPlayer || b.isPlayer)) sfx.bump();
        const impulse = rel * 0.42;
        a.vx += nx * impulse; a.vy += ny * impulse;
        b.vx -= nx * impulse; b.vy -= ny * impulse;
      }
    }
  }
}

// ---------------------------------------------------------------- update
function update(dt) {
  stateTime += dt;
  if (state === 'countdown') {
    countdown -= dt;
    const beep = Math.ceil(countdown);
    if (beep !== lastCountBeep && beep >= 1 && beep <= 3) { lastCountBeep = beep; sfx.countBeep(); }
    if (countdown <= 0) {
      state = 'race'; stateTime = 0; raceTime = 0;
      for (const kart of karts) kart.lapStart = 0;
      showBanner('GO!', 1.1);
      sfx.goBeep();
    }
  }
  if (state === 'race' || state === 'finished') {
    raceTime += dt;
    for (const kart of karts) {
      const input = kart.isPlayer && state === 'race'
        ? playerInput()
        : aiInput(kart, dt);
      driveKart(kart, input, dt);
      updateProgress(kart);
    }
    updatePickupsAndHazards(dt);
    updatePositions();
    if (state === 'finished' && finishSlowmo > 0) {
      finishSlowmo -= dt;
      if (finishSlowmo <= 0 && !resultsShown) showResults();
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.confetti) { p.vy += 60 * dt; p.vx *= 0.99; }
    else { p.vx *= 0.92; p.vy *= 0.92; }
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = skidMarks.length - 1; i >= 0; i--) {
    skidMarks[i].life -= dt;
    if (skidMarks[i].life <= 0) skidMarks.splice(i, 1);
  }
  // Camera follows the player with a little look-ahead.
  const p = player();
  const targetZoom = state === 'title' ? 0.8 : 1.0;
  camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 2.2);
  const tx = p.x + p.vx * 0.34 + Math.cos(p.angle) * 60;
  const ty = p.y + p.vy * 0.34 + Math.sin(p.angle) * 60;
  camera.x += (tx - camera.x) * Math.min(1, dt * 4.2);
  camera.y += (ty - camera.y) * Math.min(1, dt * 4.2);
  const halfW = VIEW_W / 2 / camera.zoom, halfH = VIEW_H / 2 / camera.zoom;
  camera.x = Math.max(halfW - 260, Math.min(WORLD.w - halfW + 260, camera.x));
  camera.y = Math.max(halfH - 200, Math.min(WORLD.h - halfH + 200, camera.y));
  engineSound(Math.min(1, Math.abs(p.speed) / MAX_SPEED), state === 'race' || state === 'countdown');
}

// ---------------------------------------------------------------- drawing
function panel(x, y, w, h, alpha = 0.78) {
  ctx.save();
  ctx.fillStyle = `rgba(16,42,52,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.85)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
  ctx.restore();
}

function formatTime(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawWorld(now) {
  ctx.fillStyle = '#0f4c6b';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(paintWorld(), 0, 0);
  // Skid marks under the karts.
  for (const mark of skidMarks) {
    ctx.save();
    ctx.translate(mark.x, mark.y); ctx.rotate(mark.angle);
    ctx.fillStyle = `rgba(24,24,30,${Math.min(0.5, mark.life * 0.16)})`;
    ctx.fillRect(-16, -26, 32, 9);
    ctx.fillRect(-16, 17, 32, 9);
    ctx.restore();
  }
  for (const box of itemBoxes) {
    if (box.active) drawItemBox(ctx, box.x, box.y, now, box.phase);
  }
  for (const b of bananas) drawBanana(ctx, b.x, b.y, b.angle, now);
  const sorted = [...karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, now);
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    if (p.confetti) ctx.fillRect(p.x - p.size / 2, p.y - p.size / 3, p.size, p.size * 0.62);
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Sunset vignette.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(60,20,40,0)');
  vig.addColorStop(1, 'rgba(60,20,40,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawMinimap() {
  const w = 252, h = 182, x = VIEW_W - w - 18, y = VIEW_H - h - 18;
  panel(x, y, w, h, 0.72);
  const sx = (w - 28) / WORLD.w, sy = (h - 28) / WORLD.h;
  const ox = x + 14, oy = y + 14;
  ctx.save();
  ctx.beginPath();
  SAMPLES.forEach((p, i) => {
    const px = ox + p.x * sx, py = oy + p.y * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(246,234,210,0.92)'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#4a4a52'; ctx.lineWidth = 4; ctx.stroke();
  // Start tick.
  const s0 = pointAt(0);
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(ox + s0.x * sx - 3, oy + s0.y * sy - 7, 6, 14);
  for (const kart of karts) {
    ctx.fillStyle = KART_COLORS[kart.colorIndex].body;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.45)';
    ctx.lineWidth = kart.isPlayer ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.arc(ox + kart.x * sx, oy + kart.y * sy, kart.isPlayer ? 6.4 : 4.6, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawHUD(now) {
  const p = player();
  const names = t('names'), ordinals = t('ordinal');
  // Position / lap / time, top-left painted sign.
  panel(18, 16, 282, 128);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(ordinals[p.position - 1], 36, 78);
  const ordW = ctx.measureText(ordinals[p.position - 1]).width;
  ctx.fillStyle = '#f6ead2';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(`/ 8`, 36 + ordW + 12, 78);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${t('lap')} ${Math.min(p.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 36, 116);
  ctx.fillStyle = 'rgba(246,234,210,0.82)';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(formatTime(raceTime), 284, 48);
  ctx.font = '600 16px system-ui, sans-serif';
  if (p.bestLap) ctx.fillText(`${t('best')} ${formatTime(p.bestLap)}`, 284, 72);

  // Standings, top-right.
  const sorted = updatePositions();
  panel(VIEW_W - 252, 16, 234, 34 + sorted.length * 27);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(t('position'), VIEW_W - 234, 42);
  sorted.forEach((kart, i) => {
    const y = 70 + i * 27;
    ctx.fillStyle = KART_COLORS[kart.colorIndex].body;
    ctx.beginPath(); ctx.arc(VIEW_W - 224, y - 6, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd94d' : '#f6ead2';
    ctx.font = `${kart.isPlayer ? 'bold' : '600'} 18px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}. ${names[kart.isPlayer ? 0 : kart.index + 1]}`, VIEW_W - 208, y);
  });

  // Item slot, bottom-left.
  panel(18, VIEW_H - 138, 122, 120);
  ctx.textAlign = 'center';
  if (p.roulette > 0) {
    const kind = ITEM_KINDS[Math.floor(now * 11) % 3];
    drawItemIcon(ctx, kind, 79, VIEW_H - 92, 58);
  } else if (p.item) {
    const pulse = 1 + Math.sin(now * 5) * 0.05;
    drawItemIcon(ctx, p.item, 79, VIEW_H - 94, 62 * pulse);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(t(p.item), 79, VIEW_H - 44);
    ctx.fillStyle = 'rgba(246,234,210,0.8)';
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillText(t('itemHint'), 79, VIEW_H - 26);
  } else {
    ctx.strokeStyle = 'rgba(246,234,210,0.4)'; ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.roundRect(46, VIEW_H - 122, 66, 66, 12); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(246,234,210,0.65)';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('?', 79, VIEW_H - 76);
  }

  // Speedometer, bottom centre-right.
  const gx = VIEW_W - 392, gy = VIEW_H - 76;
  panel(gx - 86, gy - 62, 172, 124);
  const kmh = Math.round(Math.abs(p.speed) * 0.315);
  ctx.strokeStyle = 'rgba(246,234,210,0.35)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(gx, gy + 16, 52, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  const frac = Math.min(1, kmh / 170);
  ctx.strokeStyle = p.boostTime > 0 ? '#ffb347' : '#7fd4ff';
  ctx.beginPath(); ctx.arc(gx, gy + 16, 52, Math.PI * 0.95, Math.PI * (0.95 + 1.1 * frac)); ctx.stroke();
  ctx.fillStyle = '#f6ead2';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(kmh), gx, gy + 22);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(246,234,210,0.8)';
  ctx.fillText(t('kmh'), gx, gy + 46);

  drawMinimap();

  // Drift charge bar.
  if (p.drifting) {
    const w = 190, x = VIEW_W / 2 - w / 2, y = VIEW_H - 64;
    panel(x - 12, y - 14, w + 24, 40, 0.66);
    ctx.fillStyle = 'rgba(246,234,210,0.25)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
    ctx.fillStyle = p.driftCharge > 0.75 ? '#ffd94d' : '#7fd4ff';
    ctx.beginPath();
    ctx.roundRect(x, y, w * Math.min(1, p.driftCharge / 0.75), 13, 6); ctx.fill();
  }

  // Wrong-way warning.
  const near = nearestOnTrack(p.x, p.y, p.hintIndex);
  const facing = Math.cos(p.angle - near.angle);
  if (state === 'race' && facing < -0.45 && p.speed > 70) {
    ctx.fillStyle = '#ff6b57';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (Math.sin(now * 7) > -0.2) ctx.fillText(t('wrongWay'), VIEW_W / 2, 128);
  }

  // Countdown lights.
  if (state === 'countdown') {
    const lit = countdown > 2 ? 1 : countdown > 1 ? 2 : countdown > 0 ? 3 : 0;
    panel(VIEW_W / 2 - 118, 84, 236, 84);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < lit ? '#e4573d' : 'rgba(246,234,210,0.22)';
      ctx.beginPath(); ctx.arc(VIEW_W / 2 - 66 + i * 66, 126, 25, 0, Math.PI * 2); ctx.fill();
      if (i < lit) {
        const glow = ctx.createRadialGradient(VIEW_W / 2 - 66 + i * 66, 126, 4, VIEW_W / 2 - 66 + i * 66, 126, 44);
        glow.addColorStop(0, 'rgba(255,110,80,0.55)'); glow.addColorStop(1, 'rgba(255,110,80,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(VIEW_W / 2 - 66 + i * 66, 126, 44, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Centre banner (GO / FINAL LAP / FINISH).
  if (banner && now < banner.until) {
    const remain = banner.until - now;
    const age = now - banner.born;
    const scale = age < 0.28 ? 1.38 - age * 1.36 : 1;
    ctx.save();
    ctx.translate(VIEW_W / 2, 218);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, remain * 1.6);
    ctx.font = 'bold 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(90,32,44,0.9)';
    ctx.strokeText(banner.text, 0, 0);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(banner.text, 0, 0);
    ctx.restore();
  }
}

function render(now) {
  drawWorld(now);
  if (state !== 'title') drawHUD(now);
}

// ---------------------------------------------------------------- DOM overlays
const titleEl = document.getElementById('title');
const resultsEl = document.getElementById('results');
const langBar = document.getElementById('langbar');

function refreshTexts() {
  document.getElementById('game-title').textContent = t('title');
  document.getElementById('game-subtitle').textContent = t('subtitle');
  document.getElementById('start-btn').textContent = t('start');
  document.getElementById('howto').textContent = t('howto');
  document.getElementById('howto2').textContent = t('howto2');
  document.getElementById('again-btn').textContent = t('raceAgain');
  document.getElementById('results-title').textContent = t('podium');
  document.getElementById('mute-btn').textContent = `${t('mute')}: ${isMuted() ? 'OFF' : 'ON'}`;
  for (const btn of langBar.querySelectorAll('button[data-lang]')) {
    btn.classList.toggle('active', btn.dataset.lang === getLang());
  }
}

for (const lang of LANGS) {
  const btn = document.createElement('button');
  btn.dataset.lang = lang;
  btn.textContent = LANG_LABELS[lang];
  btn.addEventListener('click', () => { setLang(lang); refreshTexts(); });
  langBar.appendChild(btn);
}
langBar.appendChild(document.getElementById('mute-btn'));
document.getElementById('mute-btn').addEventListener('click', () => {
  initAudio();
  setMuted(!isMuted());
  refreshTexts();
});

function startRace() {
  initAudio();
  resetRace();
  titleEl.classList.add('hidden');
  resultsEl.classList.add('hidden');
  state = 'countdown';
  countdown = 3.4;
  lastCountBeep = 9;
  stateTime = 0;
}
document.getElementById('start-btn').addEventListener('click', startRace);
document.getElementById('again-btn').addEventListener('click', startRace);

function showResults() {
  resultsShown = true;
  const sorted = updatePositions();
  const p = player();
  const names = t('names'), ordinals = t('ordinal');
  document.getElementById('results-headline').textContent =
    p.position === 1 ? t('youWin') : t('placeLine')(ordinals[p.position - 1]);
  const list = document.getElementById('results-list');
  list.innerHTML = '';
  sorted.forEach((kart, i) => {
    const li = document.createElement('li');
    if (kart.isPlayer) li.className = 'you';
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = KART_COLORS[kart.colorIndex].body;
    const label = document.createElement('span');
    label.textContent = `${ordinals[i]} — ${names[kart.isPlayer ? 0 : kart.index + 1]}`;
    const time = document.createElement('span');
    time.className = 'rtime';
    time.textContent = kart.finishTime != null ? formatTime(kart.finishTime) : '';
    li.append(dot, label, time);
    list.appendChild(li);
  });
  const meta = document.getElementById('results-meta');
  meta.textContent = `${t('time')} ${formatTime(p.finishTime)}`
    + (p.bestLap ? ` · ${t('best')} ${formatTime(p.bestLap)}` : '')
    + ` · ${t('pressR')}`;
  resultsEl.classList.remove('hidden');
}

// ---------------------------------------------------------------- input
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  initAudio();
  if (e.code === 'Space' && state === 'race') useItem(player());
  if (e.code === 'KeyR' && (state === 'finished' || state === 'race')) startRace();
  if (e.code === 'Enter' && state === 'title') startRace();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

for (const [id, key] of [['touch-left', 'left'], ['touch-right', 'right'],
  ['touch-gas', 'gas'], ['touch-brake', 'brake'], ['touch-drift', 'drift']]) {
  const el = document.getElementById(id);
  const on = (e) => { e.preventDefault(); touch[key] = true; initAudio(); };
  const off = (e) => { e.preventDefault(); touch[key] = false; };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('pointercancel', off);
}
document.getElementById('touch-item').addEventListener('pointerdown', (e) => {
  e.preventDefault(); initAudio();
  if (state === 'race') useItem(player());
});
if ('ontouchstart' in window || innerWidth < 820) {
  document.getElementById('touch').classList.add('show');
}

// ---------------------------------------------------------------- shot scenes
function placeKart(kart, s, lat, lap, speed = 0) {
  const p = pointAt(s, lat);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed; kart.vy = Math.sin(p.angle) * speed;
  kart.speed = speed;
  kart.totalDist = (lap - 1) * TRACK_LENGTH + s;
  kart.lastS = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  kart.hintIndex = p.index; kart.lateral = lat; kart.lap = lap;
  kart.gatesPassed = 3;
}

function setupShot(kind) {
  resetRace();
  titleEl.classList.add('hidden');
  resultsEl.classList.add('hidden');
  const p = player();
  const rivals = karts.filter((k) => !k.isPlayer);
  if (kind === 'grid') {
    state = 'countdown'; countdown = 1.6; raceTime = 0;
    camera.x = 1060; camera.y = 1380; camera.zoom = 0.73;
  } else if (kind === 'race') {
    state = 'race'; raceTime = 74.6;
    const s = TRACK_LENGTH * 0.345;
    placeKart(rivals[0], s + 330, -38, 2, 405);
    placeKart(rivals[1], s + 215, 44, 2, 398);
    placeKart(p, s, -18, 2, 412);
    p.boostTime = 1.6; p.item = 'turbo'; p.bestLap = 38.4; p.lapStart = 38.4;
    placeKart(rivals[2], s - 150, 52, 2, 390);
    placeKart(rivals[3], s - 265, -55, 2, 382);
    placeKart(rivals[4], s - 430, 20, 2, 375);
    placeKart(rivals[5], s - 610, -30, 2, 368);
    placeKart(rivals[6], s - 820, 40, 2, 360);
    for (const kart of karts) kart.steerVisual = 0.25;
    updatePositions();
    snapCameraToPlayer(1.0);
  } else if (kind === 'item') {
    state = 'race'; raceTime = 96.2;
    const s = TRACK_LENGTH * 0.615;
    placeKart(rivals[0], s + 260, 30, 2, 402);
    placeKart(p, s, -30, 2, 396);
    p.shieldTime = 6; p.bestLap = 37.9; p.lapStart = 58.3;
    placeKart(rivals[1], s - 120, 58, 2, 210);
    rivals[1].spinTime = 0.8; rivals[1].spinAngle = 2.4;
    placeKart(rivals[2], s - 300, -48, 2, 388);
    placeKart(rivals[3], s - 520, 36, 2, 378);
    placeKart(rivals[4], s - 760, -22, 2, 370);
    placeKart(rivals[5], s - 990, 48, 2, 362);
    placeKart(rivals[6], s - 1240, -40, 2, 355);
    const bp = pointAt(s + 150, -6);
    bananas.push({ x: bp.x, y: bp.y, angle: bp.angle + 0.7, owner: rivals[0], bornAt: 90 });
    const bp2 = pointAt(s - 210, 12);
    bananas.push({ x: bp2.x, y: bp2.y, angle: bp2.angle - 0.4, owner: p, bornAt: 94 });
    updatePositions();
    snapCameraToPlayer(1.0);
  } else if (kind === 'finish') {
    state = 'finished'; raceTime = 118.4;
    placeKart(p, 26, -22, 4, 420);
    p.finished = true; p.finishTime = 118.4; p.bestLap = 37.6; p.lap = 4;
    placeKart(rivals[0], -190, 40, 3, 404);
    placeKart(rivals[1], -420, -46, 3, 396);
    placeKart(rivals[2], -700, 30, 3, 388);
    placeKart(rivals[3], -1010, -34, 3, 380);
    placeKart(rivals[4], -1360, 44, 3, 372);
    placeKart(rivals[5], -1740, -26, 3, 365);
    placeKart(rivals[6], -2150, 36, 3, 358);
    updatePositions();
    confetti(p.x, p.y);
    for (const particle of particles) { particle.x += particle.vx * 0.5; particle.y += particle.vy * 0.5; }
    showBanner(t('finish'), 30);
    camera.x = 1040; camera.y = 1385; camera.zoom = 0.8;
  }
  updatePositions();
}

// ---------------------------------------------------------------- boot & loop
resetRace();
refreshTexts();
if (SHOT) setupShot(SHOT);

let lastFrame = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  let dt = Math.min(0.05, (nowMs - lastFrame) / 1000);
  lastFrame = nowMs;
  if (!SHOT) {
    // Two physics substeps keep kart bumps stable at low frame rates.
    update(dt / 2);
    update(dt / 2);
  }
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for headless self-tests (not shown in the game).
window.__kart = {
  get state() { return state; },
  get player() { return player(); },
  get karts() { return karts; },
  get raceTime() { return raceTime; },
  start: startRace,
  useItem: () => useItem(player()),
  giveItem: (kind) => { player().item = kind; },
  teleport: (s, lat = 0, lap = null) => {
    const p = player();
    placeKart(p, s, lat, lap ?? p.lap, 380);
  },
  skipCountdown: () => { if (state === 'countdown') countdown = 0.01; },
  trackLength: TRACK_LENGTH,
};
