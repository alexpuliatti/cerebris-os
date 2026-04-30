/* ============================================================
   CEREBRIS OS — Spatial Canvas
   Infinite pan/zoom canvas with grid, minimap, and momentum.
   ============================================================ */

import { store } from './state.js';

const ZOOM_MIN = 0.15;
const ZOOM_MAX = 3;
const ZOOM_SENSITIVITY = 0.001;
const PAN_DECELERATION = 0.92;
const GRID_FADE_MIN = 0.4;
const GRID_FADE_MAX = 1.8;

let canvasEl, worldEl, gridEl, minimapEl, viewportEl, zoomIndicatorEl;
let isPanning = false;
let panStart = { x: 0, y: 0 };
let velocity = { x: 0, y: 0 };
let lastMouse = { x: 0, y: 0 };
let lastTime = 0;
let momentumRaf = null;
let zoomTimeout = null;

export function initCanvas() {
  canvasEl = document.getElementById('spatial-canvas');
  worldEl = document.getElementById('canvas-world');
  gridEl = document.getElementById('canvas-grid');
  minimapEl = document.getElementById('minimap');
  viewportEl = document.getElementById('minimap-viewport');

  // Create zoom indicator
  zoomIndicatorEl = document.createElement('div');
  zoomIndicatorEl.className = 'canvas-zoom-indicator';
  document.getElementById('cerebris-root').appendChild(zoomIndicatorEl);

  // Event listeners
  canvasEl.addEventListener('pointerdown', onPointerDown);
  canvasEl.addEventListener('pointermove', onPointerMove);
  canvasEl.addEventListener('pointerup', onPointerUp);
  canvasEl.addEventListener('pointercancel', onPointerUp);
  canvasEl.addEventListener('wheel', onWheel, { passive: false });

  // Touch support
  canvasEl.addEventListener('touchstart', e => {
    if (e.touches.length === 1) return; // let pointer events handle single touch
    e.preventDefault();
  }, { passive: false });

  // Subscribe to state changes
  store.subscribe('canvasX', applyTransform);
  store.subscribe('canvasY', applyTransform);
  store.subscribe('canvasZoom', applyTransform);

  // Initial transform
  applyTransform();
  updateGrid();
}

function onPointerDown(e) {
  // Don't pan if clicking on a module
  if (e.target.closest('.module')) return;

  isPanning = true;
  panStart.x = e.clientX - store.state.canvasX;
  panStart.y = e.clientY - store.state.canvasY;
  lastMouse = { x: e.clientX, y: e.clientY };
  lastTime = performance.now();
  velocity = { x: 0, y: 0 };

  canvasEl.classList.add('grabbing');
  canvasEl.setPointerCapture(e.pointerId);

  if (momentumRaf) {
    cancelAnimationFrame(momentumRaf);
    momentumRaf = null;
  }
}

function onPointerMove(e) {
  if (!isPanning) return;

  const now = performance.now();
  const dt = now - lastTime;

  const newX = e.clientX - panStart.x;
  const newY = e.clientY - panStart.y;

  if (dt > 0) {
    velocity.x = (e.clientX - lastMouse.x) / dt * 16;
    velocity.y = (e.clientY - lastMouse.y) / dt * 16;
  }

  store.state.canvasX = newX;
  store.state.canvasY = newY;

  lastMouse = { x: e.clientX, y: e.clientY };
  lastTime = now;

  showMinimap();
}

function onPointerUp(e) {
  if (!isPanning) return;
  isPanning = false;
  canvasEl.classList.remove('grabbing');

  // Apply momentum
  if (Math.abs(velocity.x) > 0.5 || Math.abs(velocity.y) > 0.5) {
    applyMomentum();
  }
}

function applyMomentum() {
  if (Math.abs(velocity.x) < 0.1 && Math.abs(velocity.y) < 0.1) {
    momentumRaf = null;
    return;
  }

  store.state.canvasX += velocity.x;
  store.state.canvasY += velocity.y;
  velocity.x *= PAN_DECELERATION;
  velocity.y *= PAN_DECELERATION;

  momentumRaf = requestAnimationFrame(applyMomentum);
}

function onWheel(e) {
  e.preventDefault();

  const delta = -e.deltaY * ZOOM_SENSITIVITY;
  const newZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, store.state.canvasZoom + delta * store.state.canvasZoom));

  // Zoom toward cursor position
  const rect = canvasEl.getBoundingClientRect();
  const cx = e.clientX - rect.left;
  const cy = e.clientY - rect.top;

  const zoomRatio = newZoom / store.state.canvasZoom;

  store.state.canvasX = cx - (cx - store.state.canvasX) * zoomRatio;
  store.state.canvasY = cy - (cy - store.state.canvasY) * zoomRatio;
  store.state.canvasZoom = newZoom;

  updateGrid();
  showZoomIndicator();
  showMinimap();
}

function applyTransform() {
  const { canvasX, canvasY, canvasZoom } = store.state;
  worldEl.style.transform = `translate(${canvasX}px, ${canvasY}px) scale(${canvasZoom})`;

  // Update grid background position
  gridEl.style.backgroundPosition = `${canvasX}px ${canvasY}px`;
  gridEl.style.backgroundSize = `${40 * canvasZoom}px ${40 * canvasZoom}px`;
}

function updateGrid() {
  const zoom = store.state.canvasZoom;
  const visible = zoom >= GRID_FADE_MIN && zoom <= GRID_FADE_MAX;
  gridEl.classList.toggle('visible', visible);
}

function showZoomIndicator() {
  const pct = Math.round(store.state.canvasZoom * 100);
  zoomIndicatorEl.textContent = `${pct}%`;
  zoomIndicatorEl.classList.add('visible');

  clearTimeout(zoomTimeout);
  zoomTimeout = setTimeout(() => {
    zoomIndicatorEl.classList.remove('visible');
  }, 1200);
}

function showMinimap() {
  minimapEl.classList.add('visible');
  clearTimeout(minimapEl._hideTimeout);
  minimapEl._hideTimeout = setTimeout(() => {
    minimapEl.classList.remove('visible');
  }, 2000);

  // Update viewport indicator
  const { canvasX, canvasY, canvasZoom } = store.state;
  const mapW = 120;
  const mapH = 80;
  const worldSize = 4000; // virtual world size for minimap scaling
  const scale = mapW / worldSize;

  const vpW = (window.innerWidth / canvasZoom) * scale;
  const vpH = (window.innerHeight / canvasZoom) * scale;
  const vpX = (-canvasX / canvasZoom) * scale + mapW / 2 - vpW / 2;
  const vpY = (-canvasY / canvasZoom) * scale + mapH / 2 - vpH / 2;

  viewportEl.style.width = `${Math.max(8, vpW)}px`;
  viewportEl.style.height = `${Math.max(6, vpH)}px`;
  viewportEl.style.left = `${vpX}px`;
  viewportEl.style.top = `${vpY}px`;
}

/**
 * Center the canvas view on a specific world coordinate.
 * @param {number} wx - World X coordinate
 * @param {number} wy - World Y coordinate
 * @param {number} [zoom] - Optional zoom level
 */
export function panTo(wx, wy, zoom) {
  const targetZoom = zoom ?? store.state.canvasZoom;
  store.state.canvasX = window.innerWidth / 2 - wx * targetZoom;
  store.state.canvasY = window.innerHeight / 2 - wy * targetZoom;
  if (zoom) store.state.canvasZoom = targetZoom;
  updateGrid();
}

/** Reset canvas to center (0,0). */
export function resetCanvas() {
  store.state.canvasX = window.innerWidth / 2;
  store.state.canvasY = window.innerHeight / 2;
  store.state.canvasZoom = 1;
  updateGrid();
}
