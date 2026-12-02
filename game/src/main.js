// Boot and the one loop: input is read every frame, the garden advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between five screens:
// title, play, paused, the morning summary after a day ends, and the harvest festival at
// the end of the year. The gardener walks to the bed being worked, and every click answers
// at once: plant, water, harvest, shovel or buy.
//
// ?seed=N fixes the weather and weeds. ?shot=start|play|action|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.
import { BEST_KEY, FIELD, GARDENER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGarden, EVENT_BUY, EVENT_CLEAR, EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_SEASON, EVENT_WATER, TOOL_CAN, TOOL_HAND, TOOL_SHOVEL } from './garden.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, hitTest, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden, createRandom(seed));
  garden.state.best = scene.best;
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, scene.screen, scene.best, -1, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    return { x: (clientX - rect.left - offsetX) / scale, y: (clientY - rect.top - offsetY) / scale };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let hoverPlot = -1;
  let time = 0;
  let accumulator = 0;
  let last = performance.now();
  // When the morning summary appeared: a confirm inside the first 400 ms is a key the
  // player was already holding to end the day, not a choice to skip the summary.
  let summaryShownAt = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_PLANT) audio.playPlant();
    if (events & EVENT_WATER) audio.playWater();
    if (events & EVENT_HARVEST) {
      audio.playHarvest();
      audio.playCoin();
    }
    if (events & EVENT_CLEAR) audio.playClear();
    if (events & EVENT_BUY) audio.playCoin();
    if (events & EVENT_ERROR) audio.playError();
    if (events & EVENT_SEASON) audio.playSeason();
    else if (events & EVENT_DAY) audio.playDayChime();
  }

  function startYear() {
    garden.reset();
    garden.state.best = best;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water the beds, harvest ripe crops.');
  }

  function endYear() {
    screen = SCREEN_OVER;
    garden.state.grade = garden.grade();
    if (garden.state.earned > best) {
      best = garden.state.earned;
      saveBest(best);
    }
    garden.state.best = best;
    announce(`Harvest festival. You earned ${garden.state.earned} coins. Grade ${garden.state.grade}.`);
  }

  function endDay() {
    const events = garden.endDay();
    playEvents(events);
    if (events & EVENT_OVER) {
      endYear();
      return;
    }
    screen = SCREEN_SUMMARY;
    summaryShownAt = performance.now();
    const report = garden.state.dayReport;
    announce(`Day ${garden.state.day}. ${report.grew} crops grew, ${report.ripened} ripened.`);
  }

  function handleClick(point) {
    const hit = hitTest(point.x, point.y);
    if (!hit) return;
    if (hit.kind === 'plot') {
      const centre = garden.plotCentre(hit.index);
      garden.state.gardener.targetX = centre.x;
      garden.state.gardener.targetY = centre.y + 70;
      playEvents(garden.useToolOn(hit.index));
    } else if (hit.kind === 'seed') {
      garden.selectSeed(hit.crop);
      audio.playPlant();
    } else if (hit.kind === 'buy') {
      playEvents(garden.buySeed(hit.crop));
    } else if (hit.kind === 'tool') {
      garden.selectTool(hit.tool);
      audio.playPlant();
    } else if (hit.kind === 'endday') {
      endDay();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    const seedKey = input.takeSeedKey();
    const click = input.takeClick();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startYear();
      return;
    }
    if (toolKey && screen === SCREEN_PLAY) {
      garden.selectTool(toolKey === 'can' ? TOOL_CAN : toolKey === 'shovel' ? TOOL_SHOVEL : TOOL_HAND);
    }
    if (seedKey && screen === SCREEN_PLAY) garden.selectSeed(seedKey);
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startYear();
      return;
    }
    if (screen === SCREEN_SUMMARY) {
      if ((actions & ACTION_CONFIRM) && performance.now() - summaryShownAt > 400) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // Playing: a click works a bed or the inventory; Space ends the day.
    if (click) handleClick(click);
    else if ((actions & ACTION_CONFIRM) || (actions & ACTION_END_DAY)) endDay();
  }

  function step(dt) {
    time += dt;
    const state = garden.state;
    garden.step(dt);
    // The gardener walks toward the bed being worked, or steers with the arrow keys.
    const steer = input.steer();
    if (steer.x !== 0 || steer.y !== 0) {
      state.gardener.targetX = state.gardener.x + steer.x * GARDENER.speed * dt;
      state.gardener.targetY = state.gardener.y + steer.y * GARDENER.speed * dt;
      if (steer.x !== 0) state.gardener.facing = steer.x > 0 ? 1 : -1;
    }
    state.gardener.targetX = Math.min(1240, Math.max(40, state.gardener.targetX));
    state.gardener.targetY = Math.min(596, Math.max(470, state.gardener.targetY));
    const dx = state.gardener.targetX - state.gardener.x;
    const dy = state.gardener.targetY - state.gardener.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const move = Math.min(dist, GARDENER.speed * dt);
      state.gardener.x += (dx / dist) * move;
      state.gardener.y += (dy / dist) * move;
      if (Math.abs(dx) > 4) state.gardener.facing = dx > 0 ? 1 : -1;
    }
    // The hovered bed is highlighted; the gardener leans toward the pointer.
    const hover = input.hover();
    hoverPlot = -1;
    if (screen === SCREEN_PLAY) {
      const hit = hitTest(hover.x, hover.y);
      if (hit && hit.kind === 'plot') hoverPlot = hit.index;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    audio.unlock();
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      time += 1 / 60;
    }
    renderer.draw(garden.state, screen, best, hoverPlot, time);
  }

  // Leaving the tab pauses a running game rather than letting a day pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  garden.state.best = best;
  announce('Sunny Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
