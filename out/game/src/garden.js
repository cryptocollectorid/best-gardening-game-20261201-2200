// The garden's rules and state, with no drawing and no browser in it: the beds and their
// crops, soil moisture that carries between days, weeds, weather, the seasons, the seed and
// harvest inventories, and the coins. Every action returns what happened as bit flags, so the
// caller can play a sound or float a message without the garden knowing about screens.

import { BEDS, CROPS, CROP_ORDER, DAYS_PER_SEASON, MOISTURE, SEASONS, SEASON_COUNT, START_COINS, WEATHER_WEIGHTS, WEED, WITHER_DRY_DAYS } from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_CLEAR = 8;
export const EVENT_BUY = 16;
export const EVENT_ERROR = 32;
export const EVENT_DAY = 64;
export const EVENT_SEASON = 128;
export const EVENT_OVER = 256;

export const TOOL_CAN = 'can';
export const TOOL_SHOVEL = 'shovel';
export const TOOL_HAND = 'hand';

/** The last day of the garden year, after which the harvest festival ends the game. */
export const LAST_DAY = DAYS_PER_SEASON * SEASON_COUNT;

function drawWeather(random) {
  const roll = random();
  if (roll < WEATHER_WEIGHTS.sunny) return 'sunny';
  if (roll < WEATHER_WEIGHTS.sunny + WEATHER_WEIGHTS.cloudy) return 'cloudy';
  return 'rain';
}

export function createGarden(random) {
  const plots = [];
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) {
    plots.push({ crop: null, moisture: 55, weed: false });
  }
  const state = {
    plots,
    day: 1,
    season: 0,
    coins: START_COINS,
    earned: 0,
    harvestedCount: 0,
    seeds: { lettuce: 3, carrot: 2, sunflower: 1, tomato: 2, pumpkin: 1 },
    harvest: { lettuce: 0, carrot: 0, sunflower: 0, tomato: 0, pumpkin: 0 },
    weather: 'sunny',
    forecast: ['cloudy', 'sunny', 'rain'],
    selected: { tool: TOOL_CAN, crop: 'tomato' },
    gardener: { x: 640, y: 560, targetX: 640, targetY: 560, watering: 0, facing: 1 },
    floaters: [],
    dayReport: null,
    best: 0,
  };

  function seasonDay() {
    return ((state.day - 1) % DAYS_PER_SEASON) + 1;
  }

  function starCrop() {
    return SEASONS[state.season].star;
  }

  function sellPrice(cropType) {
    const crop = CROPS[cropType];
    return cropType === starCrop() ? crop.price * 2 : crop.price;
  }

  function reset() {
    for (const plot of plots) {
      plot.crop = null;
      plot.moisture = 55;
      plot.weed = false;
    }
    state.day = 1;
    state.season = 0;
    state.coins = START_COINS;
    state.earned = 0;
    state.harvestedCount = 0;
    state.seeds = { lettuce: 3, carrot: 2, sunflower: 1, tomato: 2, pumpkin: 1 };
    state.harvest = { lettuce: 0, carrot: 0, sunflower: 0, tomato: 0, pumpkin: 0 };
    state.weather = 'sunny';
    state.forecast = ['cloudy', 'sunny', 'rain'];
    state.selected = { tool: TOOL_CAN, crop: 'tomato' };
    state.gardener = { x: 640, y: 560, targetX: 640, targetY: 560, watering: 0, facing: 1 };
    state.floaters = [];
    state.dayReport = null;
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 1.4 });
  }

  function plotCentre(index) {
    const col = index % BEDS.cols;
    const row = Math.floor(index / BEDS.cols);
    return {
      x: BEDS.x + col * (BEDS.w + BEDS.gapX) + BEDS.w / 2,
      y: BEDS.y + row * (BEDS.h + BEDS.gapY) + BEDS.h / 2,
    };
  }

  /** Plant the selected seed in a plot: empty, weed-free, and a seed in hand. */
  function plantSeed(index) {
    const plot = plots[index];
    const type = state.selected.crop;
    if (!plot || plot.crop || plot.weed) return EVENT_ERROR;
    if (state.seeds[type] <= 0) return EVENT_ERROR;
    state.seeds[type] -= 1;
    plot.crop = { type, progress: 0, dryDays: 0, ready: false };
    plot.moisture = Math.max(plot.moisture, 30);
    const centre = plotCentre(index);
    addFloater(centre.x, centre.y - 20, `Planted ${CROPS[type].name}`, '#2e7d32');
    return EVENT_PLANT;
  }

  /** Water a plot: soil moisture rises, and the gardener's can tips over the bed. */
  function waterPlot(index) {
    const plot = plots[index];
    if (!plot) return EVENT_ERROR;
    plot.moisture = Math.min(100, plot.moisture + MOISTURE.waterGain);
    const centre = plotCentre(index);
    state.gardener.targetX = centre.x;
    state.gardener.targetY = centre.y + BEDS.h / 2 + 26;
    state.gardener.watering = 0.6;
    return EVENT_WATER;
  }

  /** Harvest a ripe crop: it joins the harvest basket and sells at once. */
  function harvestCrop(index) {
    const plot = plots[index];
    if (!plot || !plot.crop || !plot.crop.ready) return EVENT_ERROR;
    const type = plot.crop.type;
    const price = sellPrice(type);
    plot.crop = null;
    state.coins += price;
    state.earned += price;
    state.harvestedCount += 1;
    state.harvest[type] += 1;
    const centre = plotCentre(index);
    const star = type === starCrop() ? ' ★' : '';
    addFloater(centre.x, centre.y - 20, `+${price} coins${star}`, '#b8860b');
    return EVENT_HARVEST;
  }

  /** Clear a weed or a withered crop with the shovel. */
  function clearPlot(index) {
    const plot = plots[index];
    if (!plot) return EVENT_ERROR;
    if (plot.weed) {
      plot.weed = false;
      return EVENT_CLEAR;
    }
    if (plot.crop && plot.crop.withered) {
      plot.crop = null;
      return EVENT_CLEAR;
    }
    return EVENT_ERROR;
  }

  /** Buy one seed packet of a crop, when the coins cover it. */
  function buySeed(type) {
    const crop = CROPS[type];
    if (!crop || state.coins < crop.cost) return EVENT_ERROR;
    state.coins -= crop.cost;
    state.seeds[type] += 1;
    return EVENT_BUY;
  }

  /** Act on a plot with the tool currently in hand. */
  function useToolOn(index) {
    const plot = plots[index];
    if (!plot) return EVENT_ERROR;
    const tool = state.selected.tool;
    if (tool === TOOL_CAN) return waterPlot(index);
    if (tool === TOOL_SHOVEL) return clearPlot(index);
    // The hand harvests ripe crops, and plants the selected seed on an empty bed.
    if (plot.crop && plot.crop.ready) return harvestCrop(index);
    if (!plot.crop && !plot.weed) return plantSeed(index);
    return EVENT_ERROR;
  }

  /** Pick a seed packet: it becomes the planting seed and the hand the active tool. */
  function selectSeed(type) {
    state.selected.crop = type;
    state.selected.tool = TOOL_HAND;
  }

  function selectTool(tool) {
    state.selected.tool = tool;
  }

  /**
   * End the day: rain waters every bed, watered crops grow a stage, dry crops stall and
   * wither after two dry mornings, weeds sprout, and a new day dawns with fresh weather.
   */
  function endDay() {
    const report = { grew: 0, ripened: 0, withered: 0, weeds: 0, rained: state.weather === 'rain' };
    for (const plot of plots) {
      if (state.weather === 'rain') plot.moisture = Math.min(100, plot.moisture + MOISTURE.rainGain);
      if (plot.crop && !plot.crop.withered) {
        if (plot.moisture >= MOISTURE.needToGrow && !plot.weed) {
          plot.crop.progress += 1;
          report.grew += 1;
          if (plot.crop.progress >= CROPS[plot.crop.type].growDays) {
            plot.crop.ready = true;
            report.ripened += 1;
          }
          plot.crop.dryDays = 0;
        } else {
          plot.crop.dryDays += 1;
          if (plot.crop.dryDays >= WITHER_DRY_DAYS) {
            plot.crop.withered = true;
            report.withered += 1;
          }
        }
      }
      const loss = state.weather === 'sunny' ? MOISTURE.dryLossSunny : MOISTURE.dryLossCloudy;
      plot.moisture = Math.max(0, plot.moisture - loss);
    }
    let weeds = 0;
    for (const plot of plots) if (plot.weed) weeds += 1;
    if (weeds < WEED.max) {
      for (const plot of plots) {
        if (!plot.weed && random() < WEED.chance) {
          plot.weed = true;
          report.weeds += 1;
          break;
        }
      }
    }
    state.day += 1;
    state.season = Math.min(SEASON_COUNT - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON));
    state.weather = state.forecast.shift() ?? drawWeather(random);
    state.forecast.push(drawWeather(random));
    state.dayReport = report;
    let events = EVENT_DAY;
    if (state.day > LAST_DAY) events |= EVENT_OVER;
    else if (seasonDay() === 1 && state.day > 1) events |= EVENT_SEASON;
    return events;
  }

  /** A grade for the finished year, from the coins the garden earned. */
  function grade() {
    if (state.earned >= 2000) return 'Master Gardener';
    if (state.earned >= 1200) return 'Green Thumb';
    if (state.earned >= 600) return 'Keen Grower';
    return 'Sprout';
  }

  /** Seconds of watering animation left, and the floaters drifting up. */
  function step(dt) {
    if (state.gardener.watering > 0) state.gardener.watering = Math.max(0, state.gardener.watering - dt);
    for (const floater of state.floaters) floater.life -= dt;
    state.floaters = state.floaters.filter((floater) => floater.life > 0);
  }

  reset();
  return {
    state, reset, plantSeed, waterPlot, harvestCrop, clearPlot, buySeed, useToolOn,
    selectSeed, selectTool, endDay, step, seasonDay, starCrop, sellPrice, grade,
    plotCentre, addFloater,
  };
}

/** The crop names, in shop order, for the inventory bar. */
export function cropList() {
  return [...CROP_ORDER];
}
