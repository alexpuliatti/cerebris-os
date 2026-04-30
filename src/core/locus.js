/* ============================================================
   CEREBRIS OS — The Locus (Intent Command Bar)
   Central interface for expressing intent.
   ============================================================ */

import { store } from './state.js';
import { icon } from './icons.js';

// ── Command Registry ──────────────────────────────────────
const commands = [
  { id: 'new-note',    iconName: 'note',    title: 'New Note',         desc: 'Create a blank note module',         keywords: ['note', 'write', 'text', 'think'], action: 'spawn_module', params: { type: 'note' } },
  { id: 'new-timer',   iconName: 'timer',   title: 'Focus Timer',      desc: 'Start a focus session',              keywords: ['timer', 'focus', 'pomodoro', 'work'], action: 'spawn_module', params: { type: 'timer' } },
  { id: 'new-memory',  iconName: 'memory',  title: 'Memory Card',      desc: 'Create a spaced-repetition card',    keywords: ['memory', 'card', 'remember', 'learn', 'flash'], action: 'spawn_module', params: { type: 'memory-card' } },
  { id: 'calm-mode',   iconName: 'calm',    title: 'Calm Mode',        desc: 'Simplify view, reduce stimulation',  keywords: ['calm', 'overwhelm', 'break', 'rest', 'quiet', 'breathe'], action: 'calm_mode' },
  { id: 'reset-view',  iconName: 'reset',   title: 'Reset View',       desc: 'Return to center of canvas',         keywords: ['reset', 'center', 'home', 'origin'], action: 'reset_view' },
  { id: 'toggle-eeg',  iconName: 'eeg',     title: 'EEG Simulator',    desc: 'Toggle the EEG simulation panel',    keywords: ['eeg', 'brain', 'simulate', 'neuro', 'biofeedback'], action: 'toggle_eeg' },
  { id: 'clear-all',   iconName: 'clear',   title: 'Clear Canvas',     desc: 'Remove all modules from the canvas', keywords: ['clear', 'clean', 'remove', 'delete', 'empty'], action: 'clear_canvas' },
];

let locusEl, inputEl, suggestionsEl;
let activeIndex = -1;
let filteredCommands = [];

export function initLocus() {
  locusEl = document.getElementById('locus');
  inputEl = document.getElementById('locus-input');
  suggestionsEl = document.getElementById('locus-suggestions');

  // Keyboard shortcut to open
  document.addEventListener('keydown', (e) => {
    const isMeta = e.metaKey || e.ctrlKey;
    if ((isMeta && e.key === 'k') || (e.key === '/' && !isInputFocused())) {
      e.preventDefault();
      toggleLocus();
    }
    if (e.key === 'Escape' && store.state.locusOpen) {
      closeLocus();
    }
  });

  // Locus trigger button
  document.getElementById('locus-trigger')?.addEventListener('click', toggleLocus);

  // Input events
  inputEl.addEventListener('input', onInput);
  inputEl.addEventListener('keydown', onKeyDown);

  // Backdrop click to close
  locusEl.querySelector('.locus__backdrop')?.addEventListener('click', closeLocus);

  // State subscription
  store.subscribe('locusOpen', (open) => {
    locusEl.setAttribute('aria-hidden', !open);
    if (open) {
      inputEl.value = '';
      inputEl.focus();
      showSuggestions('');
    }
  });
}

function isInputFocused() {
  const el = document.activeElement;
  return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

function toggleLocus() {
  store.state.locusOpen = !store.state.locusOpen;
}

export function openLocus() {
  store.state.locusOpen = true;
}

export function closeLocus() {
  store.state.locusOpen = false;
  activeIndex = -1;
}

function onInput(e) {
  const query = e.target.value;
  store.state.locusQuery = query;
  showSuggestions(query);
  activeIndex = -1;
}

function onKeyDown(e) {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeIndex = Math.min(activeIndex + 1, filteredCommands.length - 1);
    updateActiveHighlight();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeIndex = Math.max(activeIndex - 1, -1);
    updateActiveHighlight();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const query = inputEl.value.trim();
    if (activeIndex >= 0 && filteredCommands[activeIndex]) {
      executeCommand(filteredCommands[activeIndex]);
    } else if (filteredCommands.length > 0) {
      executeCommand(filteredCommands[0]);
    } else if (query) {
      // No matching command — send to AI Cortex
      closeLocus();
      document.dispatchEvent(new CustomEvent('cerebris:ai-query', {
        detail: { query }
      }));
    }
  }
}

function showSuggestions(query) {
  const q = query.toLowerCase().trim();

  if (!q) {
    filteredCommands = commands;
  } else {
    filteredCommands = commands.filter(cmd => {
      return cmd.title.toLowerCase().includes(q) ||
             cmd.desc.toLowerCase().includes(q) ||
             cmd.keywords.some(k => k.includes(q));
    });
  }

  renderSuggestions();
}

function renderSuggestions() {
  suggestionsEl.innerHTML = '';

  if (filteredCommands.length === 0) {
    suggestionsEl.classList.remove('has-items');
    return;
  }

  suggestionsEl.classList.add('has-items');

  filteredCommands.forEach((cmd, i) => {
    const el = document.createElement('div');
    el.className = `locus__suggestion${i === activeIndex ? ' active' : ''}`;
    el.innerHTML = `
      <span class="locus__suggestion-icon">${icon(cmd.iconName)}</span>
      <div class="locus__suggestion-text">
        <div class="locus__suggestion-title">${cmd.title}</div>
        <div class="locus__suggestion-desc">${cmd.desc}</div>
      </div>
    `;
    el.addEventListener('click', () => executeCommand(cmd));
    el.addEventListener('mouseenter', () => {
      activeIndex = i;
      updateActiveHighlight();
    });
    suggestionsEl.appendChild(el);
  });
}

function updateActiveHighlight() {
  const items = suggestionsEl.querySelectorAll('.locus__suggestion');
  items.forEach((el, i) => {
    el.classList.toggle('active', i === activeIndex);
  });
}

function executeCommand(cmd) {
  closeLocus();

  // Dispatch a custom event that other modules can listen to
  const event = new CustomEvent('cerebris:command', {
    detail: { action: cmd.action, params: cmd.params || {}, command: cmd }
  });
  document.dispatchEvent(event);
}

/**
 * Register a new command dynamically.
 * @param {object} cmd - Command definition
 */
export function registerCommand(cmd) {
  commands.push(cmd);
}
