// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the real rules
// forward from a fresh garden for a fixed number of days, steered by a simple autopilot
// (harvest what is ripe, shovel weeds and withered crops, plant a spread of crops in empty
// beds, water what is thirsty), so every frame is what a real game looks like and the same
// seed always gives the same frame.
import { BEDS, CROP_ORDER, CROPS, DAYS_PER_SEASON } from './config.js';
import { EVENT_OVER, LAST_DAY } from './garden.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Tend one morning: harvest, clear, plant and water, in that order. */
function tendMorning(garden, random) {
  const state = garden.state;
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.crop && plot.crop.ready) garden.harvestCrop(index);
    if (plot.weed || (plot.crop && plot.crop.withered)) garden.clearPlot(index);
  }
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.crop || plot.weed) continue;
    // Plant a spread: favour the season's star, then whatever the seed says.
    const star = garden.starCrop();
    const pick = random() < 0.4 ? star : CROP_ORDER[Math.floor(random() * CROP_ORDER.length)];
    if (state.seeds[pick] <= 0 && state.coins >= CROPS[pick].cost) garden.buySeed(pick);
    if (state.seeds[pick] > 0) {
      garden.selectSeed(pick);
      garden.plantSeed(index);
    }
  }
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.crop && !plot.crop.ready && plot.moisture < 70) garden.waterPlot(index);
  }
}

/** Play `days` mornings forward, stopping early if the year ends. */
function playDays(garden, random, days) {
  for (let day = 0; day < days; day += 1) {
    tendMorning(garden, random);
    if (garden.endDay() & EVENT_OVER) break;
  }
}

/**
 * Set `garden` to the named scene (start, play, action or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, garden, random) {
  garden.reset();
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    // Title scene: a young garden, a few sprouts up, some beds watered.
    tendMorning(garden, random);
    garden.endDay();
    tendMorning(garden, random);
    garden.state.gardener.x = 640;
    garden.state.gardener.y = 560;
    garden.state.gardener.watering = 0;
    garden.state.floaters = [];
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    playDays(garden, random, LAST_DAY + 1);
    garden.state.grade = garden.grade();
    garden.state.floaters = [];
    return { screen: SCREEN_OVER, best: garden.state.earned };
  }
  // Mid-game: nine days in, beds at every stage of growth.
  playDays(garden, random, 9);
  tendMorning(garden, random);
  // Stock the seed packets back up so the inventory reads as a working shop.
  for (const type of CROP_ORDER) {
    if (garden.state.coins >= CROPS[type].cost) garden.buySeed(type);
    if (garden.state.coins >= CROPS[type].cost) garden.buySeed(type);
  }
  if (name === 'action') {
    // Freeze the gardener mid-water in front of a bed with a nearly ripe crop, can tipped
    // and droplets in the air — the play scene keeps the gardener on the path instead.
    let target = 0;
    for (let index = 0; index < garden.state.plots.length; index += 1) {
      const plot = garden.state.plots[index];
      if (plot.crop && !plot.crop.ready && plot.crop.progress >= 1) {
        target = index;
        break;
      }
    }
    const centre = garden.plotCentre(target);
    garden.state.gardener.x = centre.x + 90;
    garden.state.gardener.y = centre.y + BEDS.h / 2 + 26;
    garden.state.gardener.targetX = garden.state.gardener.x;
    garden.state.gardener.targetY = garden.state.gardener.y;
    garden.state.gardener.facing = -1;
    garden.waterPlot(target);
    garden.state.gardener.watering = 0.6;
  }
  // Floaters are messages from play, not part of a still frame: clear them.
  garden.state.floaters = [];
  return { screen: SCREEN_PLAY, best: 0 };
}

// Re-exported for the dossier's outline: how long a garden year runs.
export { DAYS_PER_SEASON };
