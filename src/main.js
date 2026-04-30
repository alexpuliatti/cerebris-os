/* ============================================================
   CEREBRIS OS — Main Entry Point
   Initializes all subsystems.
   ============================================================ */

// Styles
import './styles/tokens.css';
import './styles/reset.css';
import './styles/main.css';
import './styles/canvas.css';
import './styles/locus.css';
import './styles/modules.css';

// Core
import { store } from './core/state.js';
import { initCanvas, resetCanvas } from './core/canvas.js';
import { initLocus } from './core/locus.js';
import { initModuleManager } from './core/module-manager.js';

// Ambient
import { initAmbient } from './ambient/background.js';

// Sensing
import { initEEGSimulator } from './sensing/eeg-simulator.js';

// Intelligence
import { initCortex } from './intelligence/cortex.js';

// ── Boot Sequence ─────────────────────────────────────────
document.addEventListener('DOMContentLoaded', boot);

function boot() {
  console.log('%c◎ Cerebris OS', 'color: #5b9cf5; font-size: 16px; font-weight: 600;');
  console.log('%cA calm space for your mind.', 'color: #6b7280; font-size: 12px;');

  // Initialize subsystems
  initAmbient();
  initCanvas();
  initLocus();
  initModuleManager();
  initEEGSimulator();
  initCortex();

  // Start clock
  updateClock();
  setInterval(updateClock, 10000);

  // Update time-of-day for ambient
  updateTimeOfDay();
  setInterval(updateTimeOfDay, 60000);

  // Onboarding
  setupOnboarding();

  // System command handlers
  setupSystemCommands();

  // Center canvas
  resetCanvas();
}

// ── Clock ─────────────────────────────────────────────────
function updateClock() {
  const el = document.getElementById('status-time');
  if (!el) return;
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  el.textContent = `${h}:${m}`;
}

// ── Time of Day ───────────────────────────────────────────
function updateTimeOfDay() {
  const now = new Date();
  const hours = now.getHours() + now.getMinutes() / 60;
  // Normalize: 0 = midnight, 0.5 = noon, 1 = midnight
  store.state.timeOfDay = hours / 24;
}

// ── Onboarding ────────────────────────────────────────────
function setupOnboarding() {
  const onboarding = document.getElementById('onboarding');
  const enterBtn = document.getElementById('onboarding-enter');

  if (!onboarding || !enterBtn) return;

  enterBtn.addEventListener('click', () => {
    store.state.onboardingVisible = false;
    onboarding.setAttribute('aria-hidden', 'true');
  });

  // Also dismiss on any key press
  document.addEventListener('keydown', function dismissOnboarding(e) {
    if (store.state.onboardingVisible && e.key !== 'Meta' && e.key !== 'Control') {
      store.state.onboardingVisible = false;
      onboarding.setAttribute('aria-hidden', 'true');
      document.removeEventListener('keydown', dismissOnboarding);
    }
  });
}

// ── System Commands ───────────────────────────────────────
function setupSystemCommands() {
  document.addEventListener('cerebris:command', (e) => {
    const { action } = e.detail;

    switch (action) {
      case 'reset_view':
        resetCanvas();
        break;

      case 'toggle_eeg':
        store.state.eegPanelOpen = !store.state.eegPanelOpen;
        break;

      case 'calm_mode':
        activateCalmMode();
        break;
    }
  });

  // Passive biofeedback: auto-calm when overwhelmed
  store.subscribe('cognitiveLoad', (load) => {
    if (load > 0.75) {
      showCalmSuggestion();
    }
  });
}

// ── Calm Mode ─────────────────────────────────────────────
let calmModeActive = false;
let calmSuggestionShown = false;

function activateCalmMode() {
  calmModeActive = true;

  // Dim the entire UI
  const root = document.getElementById('cerebris-root');
  root.style.transition = 'filter 2s cubic-bezier(0.22, 1, 0.36, 1)';
  root.style.filter = 'brightness(0.8) saturate(0.7)';

  // Slow down breathing
  document.documentElement.style.setProperty('--breathe-cycle', '6s');

  // Intensify breathing overlay
  const overlay = document.getElementById('breathing-overlay');
  if (overlay) {
    overlay.style.background = 'radial-gradient(ellipse 80% 60% at 50% 50%, hsla(180, 40%, 55%, 0.06) 0%, transparent 70%)';
  }

  // Auto-deactivate after 30 seconds
  setTimeout(() => {
    if (calmModeActive) deactivateCalmMode();
  }, 30000);
}

function deactivateCalmMode() {
  calmModeActive = false;

  const root = document.getElementById('cerebris-root');
  root.style.filter = '';

  document.documentElement.style.setProperty('--breathe-cycle', '4s');

  const overlay = document.getElementById('breathing-overlay');
  if (overlay) {
    overlay.style.background = '';
  }
}

function showCalmSuggestion() {
  if (calmSuggestionShown || calmModeActive) return;
  calmSuggestionShown = true;

  // Create a subtle floating suggestion
  const suggestion = document.createElement('div');
  suggestion.style.cssText = `
    position: fixed;
    bottom: 80px;
    left: 50%;
    transform: translateX(-50%) translateY(10px);
    z-index: 150;
    padding: 10px 20px;
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--c-calm);
    background: hsla(180, 40%, 20%, 0.3);
    border: 1px solid hsla(180, 40%, 55%, 0.2);
    border-radius: 20px;
    backdrop-filter: blur(12px);
    opacity: 0;
    transition: all 0.6s cubic-bezier(0.22, 1, 0.36, 1);
    cursor: pointer;
  `;
  suggestion.textContent = 'Your cognitive load is elevated. Activate calm mode?';
  document.getElementById('cerebris-root').appendChild(suggestion);

  requestAnimationFrame(() => {
    suggestion.style.opacity = '1';
    suggestion.style.transform = 'translateX(-50%) translateY(0)';
  });

  suggestion.addEventListener('click', () => {
    activateCalmMode();
    suggestion.style.opacity = '0';
    setTimeout(() => suggestion.remove(), 600);
  });

  // Auto-dismiss after 8 seconds
  setTimeout(() => {
    suggestion.style.opacity = '0';
    setTimeout(() => {
      suggestion.remove();
      calmSuggestionShown = false;
    }, 600);
  }, 8000);
}
