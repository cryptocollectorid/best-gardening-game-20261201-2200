// Drawing only: the garden's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text: beds with crops at every stage of growth, the
// gardener with the watering can in hand, the seed and harvest inventories, and the season's
// calendar strip. This module also owns the layout, so it answers hit tests for clicks.
import { BEDS, CROPS, CROP_ORDER, DAYS_PER_SEASON, FIELD, FONT, GARDENER, PALETTE, SEASONS, SEASON_COUNT } from './config.js';
import { LAST_DAY, TOOL_CAN, TOOL_HAND, TOOL_SHOVEL } from './garden.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SUMMARY = 'summary';
export const SCREEN_OVER = 'over';

const HUD_H = 60;
const CAL_Y = 64;
const CAL_H = 76;
const INV_Y = 596;
const INV_H = 124;
const PACKET = { x: 16, w: 104, gap: 8, h: 92 };
const TOOLS_X = 600;
const TOOL_W = 88;
const END_DAY = { x: 1088, y: 612, w: 176, h: 72 };

function lerpColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

function plotRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.x + col * (BEDS.w + BEDS.gapX),
    y: BEDS.y + row * (BEDS.h + BEDS.gapY),
    w: BEDS.w,
    h: BEDS.h,
  };
}

function packetRect(i) {
  return { x: PACKET.x + i * (PACKET.w + PACKET.gap), y: INV_Y + 20, w: PACKET.w, h: PACKET.h };
}

function toolRect(i) {
  return { x: TOOLS_X + i * (TOOL_W + 10), y: INV_Y + 24, w: TOOL_W, h: 84 };
}

/** What a click at playfield (x, y) hits: a plot, a seed packet, a buy button, a tool, the end-day button, or nothing. */
export function hitTest(x, y) {
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'plot', index: i };
  }
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    const r = packetRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      if (y >= r.y + r.h - 28) return { kind: 'buy', crop: CROP_ORDER[i] };
      return { kind: 'seed', crop: CROP_ORDER[i] };
    }
  }
  const tools = [TOOL_CAN, TOOL_SHOVEL, TOOL_HAND];
  for (let i = 0; i < tools.length; i += 1) {
    const r = toolRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'tool', tool: tools[i] };
  }
  if (x >= END_DAY.x && x <= END_DAY.x + END_DAY.w && y >= END_DAY.y && y <= END_DAY.y + END_DAY.h) return { kind: 'endday' };
  return null;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function circle(x, y, r) {
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function weatherIcon(weather, x, y, size) {
    if (weather === 'sunny') {
      context.fillStyle = '#ffb703';
      circle(x, y, size * 0.45);
      context.strokeStyle = '#ffb703';
      context.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(x + Math.cos(a) * size * 0.6, y + Math.sin(a) * size * 0.6);
        context.lineTo(x + Math.cos(a) * size * 0.85, y + Math.sin(a) * size * 0.85);
        context.stroke();
      }
    } else if (weather === 'cloudy') {
      context.fillStyle = '#e8e8e8';
      circle(x - size * 0.25, y + size * 0.08, size * 0.3);
      circle(x + size * 0.2, y, size * 0.38);
      circle(x + size * 0.45, y + size * 0.12, size * 0.25);
    } else {
      context.fillStyle = '#b8c4d0';
      circle(x - size * 0.25, y - size * 0.08, size * 0.3);
      circle(x + size * 0.2, y - size * 0.15, size * 0.38);
      context.fillStyle = '#4fc3f7';
      for (let i = -1; i <= 1; i += 1) {
        context.fillRect(x + i * size * 0.35 - 1.5, y + size * 0.25, 3, size * 0.35);
      }
    }
  }

  /** One crop plant at a growth stage: 0 seed, 1 sprout, 2 growing, 3 ripe. */
  function drawCrop(type, stage, ready, withered, cx, cy, time) {
    const crop = CROPS[type];
    if (withered) {
      context.strokeStyle = '#7a5a2e';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx - 12, cy + 8);
      context.quadraticCurveTo(cx - 16, cy - 8, cx - 22, cy - 12);
      context.moveTo(cx + 10, cy + 8);
      context.quadraticCurveTo(cx + 14, cy - 6, cx + 20, cy - 10);
      context.stroke();
      text('✕', cx, cy - 16, 16, '#7a5a2e', 'center');
      return;
    }
    if (stage === 0) {
      context.fillStyle = '#5d4037';
      circle(cx - 8, cy + 6, 4);
      circle(cx + 8, cy + 6, 4);
      context.strokeStyle = '#66bb6a';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx - 8, cy + 2);
      context.lineTo(cx - 10, cy - 6);
      context.moveTo(cx + 8, cy + 2);
      context.lineTo(cx + 10, cy - 6);
      context.stroke();
      return;
    }
    const s = stage === 1 ? 0.55 : stage === 2 ? 0.85 : 1.15;
    if (type === 'lettuce') {
      context.fillStyle = crop.leaf;
      circle(cx - 10 * s, cy, 12 * s);
      circle(cx + 10 * s, cy, 12 * s);
      circle(cx, cy - 8 * s, 13 * s);
      context.fillStyle = crop.fruit;
      circle(cx, cy - 4 * s, 8 * s);
    } else if (type === 'carrot') {
      context.strokeStyle = crop.leaf;
      context.lineWidth = 3;
      for (const dx of [-8, 0, 8]) {
        context.beginPath();
        context.moveTo(cx + dx * s, cy + 4);
        context.quadraticCurveTo(cx + dx * s - 4, cy - 14 * s, cx + dx * s + 2, cy - 22 * s);
        context.stroke();
      }
      if (stage >= 2) {
        context.fillStyle = crop.fruit;
        context.beginPath();
        context.moveTo(cx - 9 * s, cy + 2);
        context.lineTo(cx + 9 * s, cy + 2);
        context.lineTo(cx, cy + 16 * s);
        context.closePath();
        context.fill();
      }
    } else if (type === 'sunflower') {
      context.strokeStyle = crop.leaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx, cy + 14);
      context.lineTo(cx, cy - 26 * s);
      context.stroke();
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.ellipse(cx - 10 * s, cy - 6 * s, 10 * s, 5 * s, -0.5, 0, Math.PI * 2);
      context.ellipse(cx + 10 * s, cy - 2 * s, 10 * s, 5 * s, 0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = crop.fruit;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        circle(cx + Math.cos(a) * 15 * s, cy - 30 * s + Math.sin(a) * 15 * s, 5 * s);
      }
      context.fillStyle = '#8d5a2b';
      circle(cx, cy - 30 * s, 9 * s);
    } else if (type === 'tomato') {
      context.fillStyle = crop.leaf;
      circle(cx - 12 * s, cy - 4, 13 * s);
      circle(cx + 12 * s, cy - 4, 13 * s);
      circle(cx, cy - 12 * s, 14 * s);
      context.fillStyle = crop.fruit;
      const fruits = stage >= 3 ? [[-12, -6], [10, -10], [0, 2], [14, 4]] : [[-8, -4], [8, -8]];
      for (const [dx, dy] of fruits) circle(cx + dx * s, cy + dy * s, 6 * s);
    } else {
      // pumpkin: sprawling leaves and one grand fruit
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.ellipse(cx - 14 * s, cy + 2, 16 * s, 8 * s, -0.3, 0, Math.PI * 2);
      context.ellipse(cx + 14 * s, cy + 2, 16 * s, 8 * s, 0.3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = crop.fruit;
      circle(cx, cy + 2, (stage >= 3 ? 17 : 11) * s);
      context.strokeStyle = '#d35400';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx, cy - 14 * s);
      context.quadraticCurveTo(cx + 3, cy - 22 * s, cx + 8, cy - 24 * s);
      context.stroke();
    }
    if (ready) {
      const tw = 0.6 + 0.4 * Math.sin(time * 4 + cx);
      context.fillStyle = `rgba(255, 215, 0, ${tw})`;
      for (const [dx, dy] of [[-22, -26], [22, -30], [0, -38]]) {
        context.beginPath();
        context.moveTo(cx + dx, cy + dy - 5);
        context.lineTo(cx + dx + 2, cy + dy);
        context.lineTo(cx + dx + 5, cy + dy - 2);
        context.lineTo(cx + dx, cy + dy + 5);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawPlot(state, index, hover, time) {
    const plot = state.plots[index];
    const r = plotRect(index);
    const wet = plot.moisture / 100;
    context.fillStyle = lerpColor(PALETTE.soilDry, PALETTE.soilWet, wet);
    roundRect(r.x, r.y, r.w, r.h, 12);
    context.fill();
    context.strokeStyle = hover === index ? '#ffd93d' : PALETTE.bedEdge;
    context.lineWidth = hover === index ? 4 : 3;
    roundRect(r.x, r.y, r.w, r.h, 12);
    context.stroke();
    // Furrows.
    context.strokeStyle = 'rgba(0,0,0,0.15)';
    context.lineWidth = 2;
    for (let i = 1; i < 4; i += 1) {
      context.beginPath();
      context.moveTo(r.x + 12, r.y + (r.h / 4) * i);
      context.lineTo(r.x + r.w - 12, r.y + (r.h / 4) * i);
      context.stroke();
    }
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2 + 6;
    if (plot.crop) {
      const crop = CROPS[plot.crop.type];
      const stage = plot.crop.ready ? 3 : Math.min(2, Math.floor((plot.crop.progress / crop.growDays) * 3));
      drawCrop(plot.crop.type, stage, plot.crop.ready, !!plot.crop.withered, cx, cy, time);
      if (plot.crop.ready) {
        text('READY!', cx, r.y + 20, 13, '#ffd93d', 'center');
      } else if (plot.moisture < MOISTURE_NEED) {
        text('💧 thirsty', cx, r.y + 20, 12, '#bfe8ff', 'center');
      }
    } else if (plot.weed) {
      context.strokeStyle = '#2d5016';
      context.lineWidth = 3;
      for (const dx of [-16, -6, 4, 14]) {
        context.beginPath();
        context.moveTo(cx + dx, cy + 10);
        context.quadraticCurveTo(cx + dx - 3, cy - 12, cx + dx + 4, cy - 20);
        context.stroke();
      }
      text('weed — shovel it!', cx, r.y + 20, 12, '#dcedc8', 'center');
    } else {
      text('empty bed', cx, cy, 13, 'rgba(255,248,231,0.45)', 'center');
    }
    // Moisture meter along the bed's bottom edge.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(r.x + 10, r.y + r.h - 12, r.w - 20, 6, 3);
    context.fill();
    context.fillStyle = '#4fc3f7';
    roundRect(r.x + 10, r.y + r.h - 12, (r.w - 20) * wet, 6, 3);
    context.fill();
  }

  /** The gardener, straw hat and overalls, watering can in hand. */
  function drawGardener(state, time) {
    const g = state.gardener;
    const bob = Math.sin(time * 2) * 1.5;
    const x = g.x;
    const y = g.y + bob;
    const dir = g.facing;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.2)';
    context.beginPath();
    context.ellipse(x, y + 34, 26, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Legs and overalls.
    context.fillStyle = '#3b6ea5';
    context.fillRect(x - 13, y + 8, 11, 24);
    context.fillRect(x + 2, y + 8, 11, 24);
    context.fillStyle = '#5b8fd6';
    roundRect(x - 15, y - 12, 30, 24, 6);
    context.fill();
    // Arms.
    context.strokeStyle = '#f2c184';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x - 12, y - 6);
    context.lineTo(x - 20, y + 8);
    context.moveTo(x + 12, y - 6);
    context.lineTo(x + 20, y + 6);
    context.stroke();
    // Head and straw hat.
    context.fillStyle = '#f2c184';
    circle(x, y - 22, 11);
    context.fillStyle = '#f7d774';
    context.beginPath();
    context.ellipse(x, y - 30, 20, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e9b949';
    context.beginPath();
    context.ellipse(x, y - 34, 11, 7, 0, Math.PI, 0);
    context.fill();
    // The watering can, held out in front.
    const canX = x + dir * 26;
    const canY = y + 2;
    context.fillStyle = '#4fc3f7';
    roundRect(canX - 12, canY - 8, 24, 18, 5);
    context.fill();
    context.strokeStyle = '#0288d1';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(canX + dir * 12, canY - 2);
    context.lineTo(canX + dir * 26, canY + 6);
    context.stroke();
    context.fillStyle = '#0288d1';
    circle(canX + dir * 27, canY + 7, 4);
    context.beginPath();
    context.arc(canX - dir * 12, canY - 2, 7, Math.PI / 2, Math.PI * 1.5);
    context.stroke();
    // Watering: droplets arcing from the spout to the bed.
    if (g.watering > 0) {
      const drops = 7;
      for (let i = 0; i < drops; i += 1) {
        const t = ((time * 2 + i / drops) % 1);
        const dx = canX + dir * 27 + dir * t * 46;
        const dy = canY + 7 + t * t * 46;
        context.fillStyle = `rgba(79,195,247,${1 - t * 0.5})`;
        circle(dx, dy, 3.5);
      }
    }
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, HUD_H);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, HUD_H - 3, FIELD.width, 3);
    text('🌻 Sunny Acres', 20, 38, 28, PALETTE.text, 'left');
    text(`🪙 ${state.coins}`, 300, 38, 26, '#b8860b', 'left');
    const season = SEASONS[state.season];
    text(`Day ${Math.min(state.day, LAST_DAY)} of ${LAST_DAY} · ${season.name}`, 640, 38, 24, PALETTE.text, 'center');
    weatherIcon(state.weather, 1000, 30, 26);
    text(state.weather, 1020, 38, 20, PALETTE.text, 'left');
    text(`Best ${state.best}`, 1170, 38, 18, PALETTE.muted, 'right');
  }

  /** The season's calendar: four seasons, seven day dots each, today's ring, the star crop. */
  function drawCalendar(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(16, CAL_Y, 844, CAL_H, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(16, CAL_Y, 844, CAL_H, 10);
    context.stroke();
    text('SEASON CALENDAR', 32, CAL_Y + 28, 14, PALETTE.muted, 'left');
    const blockW = 168;
    for (let s = 0; s < SEASON_COUNT; s += 1) {
      const x0 = 170 + s * blockW;
      const season = SEASONS[s];
      const current = s === state.season;
      if (current) {
        context.fillStyle = 'rgba(255,217,61,0.35)';
        roundRect(x0 - 8, CAL_Y + 8, blockW - 6, CAL_H - 16, 8);
        context.fill();
      }
      text(season.name, x0, CAL_Y + 30, 15, current ? PALETTE.text : PALETTE.muted, 'left');
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dx = x0 + 12 + d * 21;
        const dy = CAL_Y + 56;
        const dayNumber = s * DAYS_PER_SEASON + d + 1;
        const past = dayNumber < state.day;
        const today = dayNumber === state.day;
        context.fillStyle = past ? season.accent : '#ffffff';
        circle(dx, dy, 8);
        context.strokeStyle = today ? '#b8860b' : season.accent;
        context.lineWidth = today ? 3 : 1.5;
        context.beginPath();
        context.arc(dx, dy, 8, 0, Math.PI * 2);
        context.stroke();
        text(String(d + 1), dx, dy + 3, 9, past ? '#ffffff' : PALETTE.text, 'center');
      }
    }
    // Star crop and forecast, in the open sky beside the calendar.
    const star = CROPS[SEASONS[state.season].star];
    text('★ Star crop: ' + star.name, 880, CAL_Y + 26, 16, '#8a5a00', 'left');
    text('pays double this season', 880, CAL_Y + 48, 13, '#5d4a1f', 'left');
    text('Next:', 880, CAL_Y + 70, 12, '#5d4a1f', 'left');
    state.forecast.forEach((w, i) => weatherIcon(w, 928 + i * 26, CAL_Y + 64, 16));
  }

  function drawCropIcon(type, x, y, size) {
    const crop = CROPS[type];
    context.fillStyle = crop.leaf;
    circle(x - size * 0.3, y, size * 0.32);
    circle(x + size * 0.3, y, size * 0.32);
    circle(x, y - size * 0.25, size * 0.36);
    context.fillStyle = crop.fruit;
    circle(x, y + size * 0.1, size * 0.3);
  }

  /** Seed packets, tools and the harvest basket along the bottom bar. */
  function drawInventory(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, INV_Y, FIELD.width, INV_H);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, INV_Y, FIELD.width, 3);
    text('SEEDS — click to plant · + to buy', PACKET.x, INV_Y + 12, 13, PALETTE.muted, 'left');
    const starType = SEASONS[state.season].star;
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const type = CROP_ORDER[i];
      const crop = CROPS[type];
      const r = packetRect(i);
      const selected = state.selected.tool === TOOL_HAND && state.selected.crop === type;
      context.fillStyle = selected ? '#fff3c4' : '#ffffff';
      roundRect(r.x, r.y, r.w, r.h, 8);
      context.fill();
      context.strokeStyle = selected ? '#e9b949' : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 1.5;
      roundRect(r.x, r.y, r.w, r.h, 8);
      context.stroke();
      drawCropIcon(type, r.x + r.w / 2, r.y + 24, 22);
      text(crop.name, r.x + r.w / 2, r.y + 48, 14, PALETTE.text, 'center');
      const sell = type === starType ? `${crop.price * 2} ★` : `${crop.price}`;
      text(`${crop.growDays}d · sells ${sell}`, r.x + r.w / 2, r.y + 64, 12, PALETTE.muted, 'center');
      text(`seeds ×${state.seeds[type]}`, r.x + 8, r.y + r.h - 12, 13, state.seeds[type] > 0 ? PALETTE.text : '#c0392b', 'left');
      context.fillStyle = state.coins >= crop.cost ? '#2e7d32' : '#b0a892';
      roundRect(r.x + r.w - 34, r.y + r.h - 26, 28, 20, 5);
      context.fill();
      text(`+${crop.cost}`, r.x + r.w - 20, r.y + r.h - 12, 12, '#ffffff', 'center');
    }
    const tools = [
      { tool: TOOL_CAN, label: 'Watering can', key: 'Q' },
      { tool: TOOL_SHOVEL, label: 'Shovel', key: 'X' },
      { tool: TOOL_HAND, label: 'Hand', key: 'H' },
    ];
    text('TOOLS', TOOLS_X, INV_Y + 12, 13, PALETTE.muted, 'left');
    for (let i = 0; i < tools.length; i += 1) {
      const r = toolRect(i);
      const active = state.selected.tool === tools[i].tool;
      context.fillStyle = active ? '#d6ecff' : '#ffffff';
      roundRect(r.x, r.y, r.w, r.h, 8);
      context.fill();
      context.strokeStyle = active ? '#0288d1' : PALETTE.panelEdge;
      context.lineWidth = active ? 3 : 1.5;
      roundRect(r.x, r.y, r.w, r.h, 8);
      context.stroke();
      const icon = tools[i].tool === TOOL_CAN ? '🚿' : tools[i].tool === TOOL_SHOVEL ? '⛏' : '✋';
      text(icon, r.x + r.w / 2, r.y + 34, 28, PALETTE.text, 'center');
      text(tools[i].label, r.x + r.w / 2, r.y + 56, 12, PALETTE.text, 'center');
      text(`[${tools[i].key}]`, r.x + r.w / 2, r.y + 72, 11, PALETTE.muted, 'center');
    }
    // Harvest basket: one icon per crop, its count underneath.
    const bx = 900;
    text('HARVEST BASKET', bx, INV_Y + 12, 13, PALETTE.muted, 'left');
    CROP_ORDER.forEach((type, i) => {
      const cx = bx + 12 + i * 40;
      drawCropIcon(type, cx, INV_Y + 40, 18);
      text(`×${state.harvest[type]}`, cx, INV_Y + 64, 13, PALETTE.text, 'center');
    });
    text(`Harvested ${state.harvestedCount} crops`, bx, INV_Y + 88, 13, PALETTE.text, 'left');
    // End Day button.
    context.fillStyle = '#2e7d32';
    roundRect(END_DAY.x, END_DAY.y, END_DAY.w, END_DAY.h, 10);
    context.fill();
    text('🌙 End Day', END_DAY.x + END_DAY.w / 2, END_DAY.y + 32, 22, '#ffffff', 'center');
    text('[E] or Space', END_DAY.x + END_DAY.w / 2, END_DAY.y + 56, 13, '#dcedc8', 'center');
  }

  function drawSky(state, time) {
    const season = SEASONS[state.season];
    context.fillStyle = season.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // The sun and clouds live in the open sky at the top right, beside the calendar.
    context.fillStyle = '#ffd93d';
    circle(1200, 106, 26);
    // Drifting clouds.
    context.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i += 1) {
      const cx = 880 + ((time * 6 + i * 430) % 480);
      const cy = 82 + i * 22;
      circle(cx, cy, 20);
      circle(cx + 22, cy + 4, 16);
      circle(cx - 22, cy + 5, 14);
    }
    // Grass, and a fence rail along its top edge.
    context.fillStyle = season.grass;
    context.fillRect(0, 140, FIELD.width, FIELD.height - 140);
    context.fillStyle = '#8b5e3c';
    context.fillRect(0, 142, FIELD.width, 6);
    // Path the gardener walks.
    context.fillStyle = 'rgba(214,178,110,0.7)';
    context.fillRect(0, 548, FIELD.width, 48);
  }

  function drawFloaters(state) {
    for (const f of state.floaters) {
      context.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y - (1.4 - f.life) * 30, 16, f.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 14);
    context.stroke();
    text(title, FIELD.width / 2, y + 62, 40, PALETTE.text, 'center');
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 108 + i * 34, 19, PALETTE.muted, 'center'));
    text(prompt, FIELD.width / 2, y + height - 30, 20, '#2e7d32', 'center');
  }

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, hover, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state, time);
    for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) drawPlot(state, i, hover, time);
    drawGardener(state, time);
    drawHud(state);
    drawCalendar(state);
    drawInventory(state);
    drawFloaters(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('🌻 Sunny Acres', [
        'Plant seeds, water the beds, harvest ripe crops.',
        'Water carries between days — a thirsty crop stalls,',
        'a dry one withers. Each season stars one crop: it pays double.',
        `Best season: ${best} coins earned`,
      ], 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden will wait for you.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_SUMMARY) {
      const r = state.dayReport ?? { grew: 0, ripened: 0, withered: 0, weeds: 0, rained: false };
      drawPanel(`Morning of Day ${state.day} · ${SEASONS[state.season].name}`, [
        `${r.grew} crops grew · ${r.ripened} ripened and are ready to pick`,
        r.withered > 0 ? `${r.withered} crop(s) withered from thirst — clear them with the shovel` : 'Nothing withered overnight',
        r.weeds > 0 ? `${r.weeds} weed(s) sprouted — shovel them before they choke a bed` : 'No new weeds overnight',
        r.rained ? 'Rain fell — every bed drank for free' : `Today looks ${state.weather}`,
      ], 'Press Space to keep gardening');
    } else if (screen === SCREEN_OVER) {
      drawPanel('🎉 Harvest Festival!', [
        `You earned ${state.earned} coins and picked ${state.harvestedCount} crops`,
        `Grade: ${state.grade} · Best season: ${best} coins`,
        'The beds rest for winter. The garden remembers.',
      ], 'Press Space or click to plant a new year');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

// Moisture below this, and a crop shows thirsty. Kept beside the renderer that paints it.
const MOISTURE_NEED = 40;
