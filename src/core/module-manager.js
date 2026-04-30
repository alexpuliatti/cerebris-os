/* ============================================================
   CEREBRIS OS — Module Manager
   Lifecycle management for modules on the spatial canvas.
   ============================================================ */

import { store } from './state.js';
import { icon } from './icons.js';

let worldEl;
let modules = new Map(); // id -> { el, data, cleanup }
let moduleCounter = 0;
let dragState = null;
let resizeState = null;

export function initModuleManager() {
  worldEl = document.getElementById('canvas-world');

  // Listen for commands from the Locus
  document.addEventListener('cerebris:command', (e) => {
    const { action, params } = e.detail;
    switch (action) {
      case 'spawn_module':
        spawnModule(params.type, params);
        break;
      case 'clear_canvas':
        clearAllModules();
        break;
    }
  });

  // Global pointer events for drag/resize
  document.addEventListener('pointermove', onGlobalPointerMove);
  document.addEventListener('pointerup', onGlobalPointerUp);
}

/**
 * Spawn a new module on the canvas.
 * @param {string} type - Module type: 'note' | 'timer' | 'memory-card'
 * @param {object} [opts] - Optional configuration
 * @returns {string} Module ID
 */
export function spawnModule(type, opts = {}) {
  const id = `mod-${++moduleCounter}-${Date.now()}`;

  // Position near center of current viewport
  const { canvasX, canvasY, canvasZoom } = store.state;
  const cx = (window.innerWidth / 2 - canvasX) / canvasZoom;
  const cy = (window.innerHeight / 2 - canvasY) / canvasZoom;

  // Offset slightly with some randomness to avoid stacking
  const offsetX = (Math.random() - 0.5) * 120;
  const offsetY = (Math.random() - 0.5) * 80;

  const data = {
    id,
    type,
    x: cx + offsetX,
    y: cy + offsetY,
    width: opts.width || getDefaultWidth(type),
    height: opts.height || getDefaultHeight(type),
    title: opts.title || getDefaultTitle(type),
    ...opts,
  };

  const el = createModuleElement(data);
  worldEl.appendChild(el);

  const cleanup = () => el.remove();
  modules.set(id, { el, data, cleanup });

  // Animate in
  el.style.opacity = '0';
  el.style.transform = `translate(${data.x}px, ${data.y}px) scale(0.9)`;
  requestAnimationFrame(() => {
    el.style.transition = 'opacity 0.4s cubic-bezier(0.22, 1, 0.36, 1), transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)';
    el.style.opacity = '1';
    el.style.transform = `translate(${data.x}px, ${data.y}px) scale(1)`;
    setTimeout(() => {
      el.style.transition = '';
    }, 450);
  });

  return id;
}

function getDefaultWidth(type) {
  switch (type) {
    case 'note': return 280;
    case 'timer': return 200;
    case 'memory-card': return 300;
    default: return 260;
  }
}

function getDefaultHeight(type) {
  switch (type) {
    case 'note': return 200;
    case 'timer': return 170;
    case 'memory-card': return 180;
    default: return 160;
  }
}

function getDefaultTitle(type) {
  switch (type) {
    case 'note': return 'Note';
    case 'timer': return 'Focus Timer';
    case 'memory-card': return 'Memory Card';
    default: return 'Module';
  }
}

function getTypeIcon(type) {
  const map = { note: 'note', timer: 'timer', 'memory-card': 'memory' };
  return icon(map[type] || 'note');
}

function createModuleElement(data) {
  const el = document.createElement('div');
  el.className = `module module--${data.type}`;
  el.id = data.id;
  el.style.position = 'absolute';
  el.style.left = '0';
  el.style.top = '0';
  el.style.width = `${data.width}px`;
  el.style.transform = `translate(${data.x}px, ${data.y}px)`;

  // Header
  const header = document.createElement('div');
  header.className = 'module__header';
  header.innerHTML = `
    <span class="module__type-icon">${getTypeIcon(data.type)}</span>
    <span class="module__title">${data.title}</span>
    <div class="module__actions">
      <button class="module__action-btn close" data-action="close" aria-label="Close">${icon('close')}</button>
    </div>
  `;
  el.appendChild(header);

  // Body
  const body = document.createElement('div');
  body.className = 'module__body';
  body.appendChild(createModuleContent(data));
  el.appendChild(body);

  // Resize handle
  const resize = document.createElement('div');
  resize.className = 'module__resize';
  el.appendChild(resize);

  // ── Event bindings ──
  // Drag via header
  header.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.module__action-btn')) return;
    e.stopPropagation();
    startDrag(e, data.id);
  });

  // Close
  header.querySelector('[data-action="close"]').addEventListener('click', (e) => {
    e.stopPropagation();
    removeModule(data.id);
  });

  // Resize
  resize.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    startResize(e, data.id);
  });

  // Focus on click
  el.addEventListener('pointerdown', (e) => {
    store.state.activeModuleId = data.id;
    // Bring to front
    el.style.zIndex = ++moduleCounter;
    document.querySelectorAll('.module.focused').forEach(m => m.classList.remove('focused'));
    el.classList.add('focused');
  });

  return el;
}

function createModuleContent(data) {
  const frag = document.createDocumentFragment();

  switch (data.type) {
    case 'note': {
      const textarea = document.createElement('textarea');
      textarea.className = 'note-editor';
      textarea.placeholder = 'Start writing...';
      textarea.value = data.content || '';
      frag.appendChild(textarea);
      break;
    }
    case 'timer': {
      const display = document.createElement('div');
      display.className = 'timer-display';
      display.textContent = '25:00';

      const controls = document.createElement('div');
      controls.className = 'timer-controls';

      const startBtn = document.createElement('button');
      startBtn.className = 'timer-btn';
      startBtn.textContent = 'Start';

      const resetBtn = document.createElement('button');
      resetBtn.className = 'timer-btn';
      resetBtn.textContent = 'Reset';

      let seconds = 25 * 60;
      let interval = null;
      let running = false;

      function updateDisplay() {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        display.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      }

      startBtn.addEventListener('click', () => {
        if (running) {
          clearInterval(interval);
          startBtn.textContent = 'Start';
          startBtn.classList.remove('active');
        } else {
          interval = setInterval(() => {
            if (seconds > 0) { seconds--; updateDisplay(); }
            else { clearInterval(interval); running = false; startBtn.textContent = 'Start'; startBtn.classList.remove('active'); }
          }, 1000);
          startBtn.textContent = 'Pause';
          startBtn.classList.add('active');
        }
        running = !running;
      });

      resetBtn.addEventListener('click', () => {
        clearInterval(interval);
        running = false;
        seconds = 25 * 60;
        updateDisplay();
        startBtn.textContent = 'Start';
        startBtn.classList.remove('active');
      });

      controls.appendChild(startBtn);
      controls.appendChild(resetBtn);
      frag.appendChild(display);
      frag.appendChild(controls);
      break;
    }
    case 'memory-card': {
      const question = document.createElement('div');
      question.className = 'memory-card__question';
      question.textContent = data.question || 'What is the key insight here?';

      const answer = document.createElement('div');
      answer.className = 'memory-card__answer';
      answer.textContent = data.answer || 'Click reveal to see the answer.';

      const revealBtn = document.createElement('button');
      revealBtn.className = 'memory-card__reveal-btn';
      revealBtn.textContent = 'Reveal Answer';
      revealBtn.addEventListener('click', () => {
        answer.classList.toggle('revealed');
        revealBtn.textContent = answer.classList.contains('revealed') ? 'Hide Answer' : 'Reveal Answer';
      });

      frag.appendChild(question);
      frag.appendChild(answer);
      frag.appendChild(revealBtn);
      break;
    }
  }

  return frag;
}

// ── Drag Logic ────────────────────────────────────────────
function startDrag(e, moduleId) {
  const mod = modules.get(moduleId);
  if (!mod) return;

  mod.el.classList.add('dragging');
  dragState = {
    moduleId,
    startX: e.clientX,
    startY: e.clientY,
    origX: mod.data.x,
    origY: mod.data.y,
  };
}

// ── Resize Logic ──────────────────────────────────────────
function startResize(e, moduleId) {
  const mod = modules.get(moduleId);
  if (!mod) return;

  resizeState = {
    moduleId,
    startX: e.clientX,
    startY: e.clientY,
    origW: mod.data.width,
    origH: mod.el.offsetHeight,
  };
}

function onGlobalPointerMove(e) {
  if (dragState) {
    const mod = modules.get(dragState.moduleId);
    if (!mod) return;

    const zoom = store.state.canvasZoom;
    const dx = (e.clientX - dragState.startX) / zoom;
    const dy = (e.clientY - dragState.startY) / zoom;

    mod.data.x = dragState.origX + dx;
    mod.data.y = dragState.origY + dy;
    mod.el.style.transform = `translate(${mod.data.x}px, ${mod.data.y}px)`;
  }

  if (resizeState) {
    const mod = modules.get(resizeState.moduleId);
    if (!mod) return;

    const zoom = store.state.canvasZoom;
    const dw = (e.clientX - resizeState.startX) / zoom;
    const dh = (e.clientY - resizeState.startY) / zoom;

    mod.data.width = Math.max(160, resizeState.origW + dw);
    mod.el.style.width = `${mod.data.width}px`;
  }
}

function onGlobalPointerUp() {
  if (dragState) {
    const mod = modules.get(dragState.moduleId);
    if (mod) mod.el.classList.remove('dragging');
    dragState = null;
  }
  resizeState = null;
}

function removeModule(id) {
  const mod = modules.get(id);
  if (!mod) return;

  // Animate out
  mod.el.style.transition = 'opacity 0.3s, transform 0.3s';
  mod.el.style.opacity = '0';
  mod.el.style.transform += ' scale(0.9)';

  setTimeout(() => {
    mod.cleanup();
    modules.delete(id);
  }, 300);
}

function clearAllModules() {
  modules.forEach((mod, id) => removeModule(id));
}

export function getModules() {
  return modules;
}
