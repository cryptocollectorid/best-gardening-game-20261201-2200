// Every tuning number, crop and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on the
// screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A season lasts this many days; four seasons make one garden year. */
export const DAYS_PER_SEASON = 7;
export const SEASON_COUNT = 4;

/** Coins the gardener starts with, and the seed packet the gardener starts holding. */
export const START_COINS = 40;

/** How much moisture a plot loses overnight, and how much one watering adds. */
export const MOISTURE = { dryLossSunny: 35, dryLossCloudy: 20, rainGain: 60, waterGain: 55, needToGrow: 40 };

/** A crop left dry this many mornings in a row withers and must be cleared. */
export const WITHER_DRY_DAYS = 2;

/** Chance a random plot sprouts a weed overnight, and the most weeds at once. */
export const WEED = { chance: 0.22, max: 3 };

/** Weather weights when the next day is drawn: sunny, cloudy, rain. */
export const WEATHER_WEIGHTS = { sunny: 0.5, cloudy: 0.3, rain: 0.2 };

/**
 * The five crops. `growDays` is watered mornings needed to ripen; `cost` is the seed price;
 * `price` is what one harvested crop sells for. Each season stars one crop: it pays double.
 */
export const CROPS = {
  lettuce:   { name: 'Lettuce',   growDays: 1, cost: 2, price: 6,  leaf: '#7ed957', fruit: '#a8e063', blurb: 'Quick and leafy' },
  carrot:    { name: 'Carrot',    growDays: 2, cost: 3, price: 9,  leaf: '#4caf50', fruit: '#ff8c42', blurb: 'Sweet underground' },
  sunflower: { name: 'Sunflower', growDays: 2, cost: 4, price: 11, leaf: '#43a047', fruit: '#ffd93d', blurb: 'Tall and sunny' },
  tomato:    { name: 'Tomato',    growDays: 3, cost: 5, price: 16, leaf: '#2e7d32', fruit: '#e63946', blurb: 'Vine-ripened' },
  pumpkin:   { name: 'Pumpkin',   growDays: 4, cost: 8, price: 26, leaf: '#1b5e20', fruit: '#f4841f', blurb: 'Slow but grand' },
};
export const CROP_ORDER = ['lettuce', 'carrot', 'sunflower', 'tomato', 'pumpkin'];

/** The seasons in order, each with its star crop (worth double) and its palette. */
export const SEASONS = [
  { name: 'Spring', star: 'lettuce',   sky: '#bfe8ff', grass: '#8fce6e', accent: '#ff8fab' },
  { name: 'Summer', star: 'tomato',    sky: '#ffe9a8', grass: '#79c25f', accent: '#ff6b35' },
  { name: 'Autumn', star: 'pumpkin',   sky: '#ffd9b0', grass: '#a8b45a', accent: '#e76f51' },
  { name: 'Winter', star: 'carrot',    sky: '#dfe9f5', grass: '#9db98a', accent: '#7fb3d5' },
];

/** The garden beds: 4 columns by 3 rows of plots. */
export const BEDS = { cols: 4, rows: 3, x: 90, y: 150, w: 252, h: 118, gapX: 24, gapY: 18 };

/** The gardener's walk speed across the garden, in pixels per second. */
export const GARDENER = { speed: 420, startX: 640, startY: 560 };

export const PALETTE = {
  backdrop: '#2f5d3a',
  soil: '#6b4226',
  soilWet: '#4a2c17',
  soilDry: '#8a5a33',
  bedEdge: '#4e7a3a',
  panel: '#fff8e7',
  panelEdge: '#d9c9a3',
  text: '#3a2c1c',
  muted: '#8a7a5f',
  coin: '#f2c94c',
  water: '#4fc3f7',
  hud: '#fff8e7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best season earnings are kept between visits (this browser only). */
export const BEST_KEY = 'sunny-acres.best';
