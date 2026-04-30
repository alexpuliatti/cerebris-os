/* ============================================================
   CEREBRIS OS — EEG Simulator
   Generates synthetic brainwave data for demo/dev mode.
   ============================================================ */

import { store } from '../core/state.js';

// ── Band Power Profiles for Each State ────────────────────
// Values represent relative power (0-1) for each brainwave band
const stateProfiles = {
  focused:     { delta: 0.1, theta: 0.2, alpha: 0.7, beta: 0.5, gamma: 0.3 },
  relaxed:     { delta: 0.15, theta: 0.35, alpha: 0.8, beta: 0.2, gamma: 0.1 },
  flow:        { delta: 0.1, theta: 0.3, alpha: 0.75, beta: 0.35, gamma: 0.4 },
  overwhelmed: { delta: 0.1, theta: 0.15, alpha: 0.25, beta: 0.8, gamma: 0.6 },
  drowsy:      { delta: 0.6, theta: 0.7, alpha: 0.3, beta: 0.1, gamma: 0.05 },
};

let currentProfile = stateProfiles.relaxed;
let targetProfile = stateProfiles.relaxed;
let simulatedBands = { ...stateProfiles.relaxed };
let interval = null;
let waveCanvas = null;
let waveCtx = null;
let waveData = [];
const WAVE_HISTORY = 100;

export function initEEGSimulator() {
  // Initialize wave display
  const waveContainer = document.getElementById('eeg-wave-display');
  if (waveContainer) {
    waveCanvas = document.createElement('canvas');
    waveContainer.appendChild(waveCanvas);
    waveCtx = waveCanvas.getContext('2d');
    resizeWaveCanvas();
  }

  // EEG panel toggle
  const eegIndicator = document.getElementById('eeg-indicator');
  eegIndicator?.addEventListener('click', () => {
    store.state.eegPanelOpen = !store.state.eegPanelOpen;
  });

  store.subscribe('eegPanelOpen', (open) => {
    document.getElementById('eeg-panel')?.setAttribute('aria-hidden', !open);
  });

  document.getElementById('eeg-panel-close')?.addEventListener('click', () => {
    store.state.eegPanelOpen = false;
  });

  // State buttons
  document.querySelectorAll('.eeg-state-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const state = btn.dataset.state;
      setSimulatedState(state);
      document.querySelectorAll('.eeg-state-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Start simulation
  startSimulation();

  // Mark as simulated
  const dot = document.querySelector('.eeg-dot');
  if (dot) dot.classList.add('simulated');
}

function setSimulatedState(state) {
  store.state.eegState = state;
  targetProfile = stateProfiles[state] || stateProfiles.relaxed;
}

function startSimulation() {
  // Update at ~15Hz
  interval = setInterval(() => {
    // Smoothly lerp toward target profile
    const lerpSpeed = 0.05;
    for (const band of Object.keys(simulatedBands)) {
      simulatedBands[band] += (targetProfile[band] - simulatedBands[band]) * lerpSpeed;
      // Add noise for realism
      simulatedBands[band] += (Math.random() - 0.5) * 0.04;
      simulatedBands[band] = Math.max(0, Math.min(1, simulatedBands[band]));
    }

    // Compute cognitive load: high beta+gamma, low alpha = high load
    const cogLoad = Math.max(0, Math.min(1,
      (simulatedBands.beta * 0.5 + simulatedBands.gamma * 0.3 - simulatedBands.alpha * 0.3 + 0.2)
    ));

    // Compute attention: alpha + moderate beta = good attention
    const attention = Math.max(0, Math.min(1,
      (simulatedBands.alpha * 0.5 + simulatedBands.beta * 0.3 + simulatedBands.gamma * 0.2)
    ));

    store.state.cognitiveLoad = cogLoad;
    store.state.attentionLevel = attention;

    // Update cognitive load bar UI
    updateCognitiveLoadBar(cogLoad);

    // Push wave data
    waveData.push({ ...simulatedBands, t: Date.now() });
    if (waveData.length > WAVE_HISTORY) waveData.shift();

    drawWaveform();
  }, 66); // ~15fps
}

function updateCognitiveLoadBar(load) {
  const fill = document.querySelector('.cognitive-load__fill');
  if (!fill) return;

  fill.style.width = `${load * 100}%`;
  fill.classList.remove('moderate', 'high');
  if (load > 0.65) fill.classList.add('high');
  else if (load > 0.4) fill.classList.add('moderate');
}

function resizeWaveCanvas() {
  if (!waveCanvas || !waveCanvas.parentElement) return;
  const rect = waveCanvas.parentElement.getBoundingClientRect();
  waveCanvas.width = rect.width * 2;
  waveCanvas.height = rect.height * 2;
}

function drawWaveform() {
  if (!waveCtx || !waveCanvas) return;

  const w = waveCanvas.width;
  const h = waveCanvas.height;

  waveCtx.clearRect(0, 0, w, h);

  // Draw each band as a line
  const bands = [
    { key: 'alpha', color: 'hsla(180, 60%, 60%, 0.8)' },
    { key: 'beta',  color: 'hsla(15, 80%, 60%, 0.6)' },
    { key: 'theta', color: 'hsla(270, 50%, 65%, 0.5)' },
  ];

  bands.forEach(({ key, color }) => {
    waveCtx.beginPath();
    waveCtx.strokeStyle = color;
    waveCtx.lineWidth = 1.5;

    waveData.forEach((d, i) => {
      const x = (i / WAVE_HISTORY) * w;
      const y = h - d[key] * h * 0.8 - h * 0.1;
      if (i === 0) waveCtx.moveTo(x, y);
      else waveCtx.lineTo(x, y);
    });

    waveCtx.stroke();
  });
}

export function destroyEEGSimulator() {
  clearInterval(interval);
}
