/* ============================================================
   CEREBRIS OS — The Cortex (AI Agent Orchestrator)
   Client-side orchestrator connecting the Locus to AI agents.
   ============================================================ */

import { store } from '../core/state.js';
import { getModules } from '../core/module-manager.js';

const API_BASE = 'http://localhost:3001';

let conversationHistory = [];

/**
 * Initialize the Cortex — listens for natural language intents
 * that don't match any built-in command.
 */
export function initCortex() {
  // Listen for unmatched queries from the Locus
  document.addEventListener('cerebris:ai-query', async (e) => {
    const { query } = e.detail;
    await processQuery(query);
  });
}

/**
 * Send a natural language query to the AI backend.
 * Falls back to local intent parsing if backend is unavailable.
 */
export async function processQuery(query) {
  // Build context from current state
  const context = {
    eegState: store.state.eegState,
    cognitiveLoad: store.state.cognitiveLoad,
    moduleCount: getModules().size,
    timeOfDay: store.state.timeOfDay,
  };

  // Add to conversation history
  conversationHistory.push({ role: 'user', content: query });

  // Keep history manageable
  if (conversationHistory.length > 20) {
    conversationHistory = conversationHistory.slice(-16);
  }

  try {
    // Try AI-powered parsing first
    const response = await fetch(`${API_BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: conversationHistory,
        agent: 'router',
        context,
      }),
    });

    if (!response.ok) {
      // Fallback to local intent parsing
      return await fallbackParse(query);
    }

    const data = await response.json();

    if (data.fallback) {
      return await fallbackParse(query);
    }

    // Extract AI response
    const aiMessage = data.choices?.[0]?.message?.content;
    if (!aiMessage) {
      return await fallbackParse(query);
    }

    // Add AI response to history
    conversationHistory.push({ role: 'assistant', content: aiMessage });

    // Parse the JSON action from the AI
    try {
      const action = JSON.parse(aiMessage);
      executeAction(action);
    } catch {
      // If AI didn't return valid JSON, treat as a conversational response
      showResponse(aiMessage);
    }
  } catch (err) {
    console.warn('Cortex: AI backend unavailable, using fallback', err.message);
    return await fallbackParse(query);
  }
}

/**
 * Fallback: use the local intent parser endpoint.
 */
async function fallbackParse(query) {
  try {
    const response = await fetch(`${API_BASE}/api/parse-intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });

    if (response.ok) {
      const action = await response.json();
      executeAction(action);
      return;
    }
  } catch {
    // Even fallback failed — use ultra-local parsing
  }

  // Ultra-local fallback (no server needed)
  localParse(query);
}

/**
 * Ultra-local intent parsing — no network needed.
 */
function localParse(query) {
  const q = query.toLowerCase().trim();

  if (/note|write|jot|think/.test(q)) {
    executeAction({ action: 'spawn_module', params: { type: 'note' } });
  } else if (/timer|focus|pomodoro/.test(q)) {
    executeAction({ action: 'spawn_module', params: { type: 'timer' } });
  } else if (/memory|remember|card|learn/.test(q)) {
    executeAction({ action: 'spawn_module', params: { type: 'memory-card' } });
  } else if (/calm|overwhelm|break|breathe/.test(q)) {
    executeAction({ action: 'calm_mode' });
  } else {
    showResponse(`I heard "${query}" but I'm not sure what to do. Try asking for a note, timer, or memory card.`);
  }
}

/**
 * Execute a parsed action from the AI or fallback.
 */
function executeAction(action) {
  if (!action || !action.action) return;

  switch (action.action) {
    case 'spawn_module':
      document.dispatchEvent(new CustomEvent('cerebris:command', {
        detail: { action: 'spawn_module', params: action.params || {} }
      }));
      if (action.params?.message) {
        showResponse(action.params.message);
      }
      break;

    case 'calm_mode':
      document.dispatchEvent(new CustomEvent('cerebris:command', {
        detail: { action: 'calm_mode' }
      }));
      break;

    case 'reset_view':
      document.dispatchEvent(new CustomEvent('cerebris:command', {
        detail: { action: 'reset_view' }
      }));
      break;

    case 'clear_canvas':
      document.dispatchEvent(new CustomEvent('cerebris:command', {
        detail: { action: 'clear_canvas' }
      }));
      break;

    case 'respond':
      showResponse(action.params?.message || 'I understand.');
      break;

    case 'multi':
      // Execute multiple actions in sequence
      if (Array.isArray(action.params?.actions)) {
        action.params.actions.forEach(a => executeAction(a));
      }
      break;

    default:
      console.warn('Cortex: Unknown action', action.action);
  }
}

/**
 * Show a conversational response as a floating toast.
 */
function showResponse(message) {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position: fixed;
    bottom: 80px;
    left: 50%;
    transform: translateX(-50%) translateY(10px);
    z-index: 150;
    max-width: 480px;
    padding: 12px 20px;
    font-family: var(--font-body);
    font-size: 13px;
    line-height: 1.5;
    color: var(--c-text-primary);
    background: var(--glass-bg);
    border: 1px solid var(--glass-border);
    border-radius: var(--r-lg);
    backdrop-filter: blur(20px);
    box-shadow: var(--shadow-lg);
    opacity: 0;
    transition: all 0.5s cubic-bezier(0.22, 1, 0.36, 1);
    pointer-events: auto;
    cursor: pointer;
  `;
  toast.textContent = message;
  document.getElementById('cerebris-root').appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
  });

  toast.addEventListener('click', () => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 500);
  });

  // Auto-dismiss after 6 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 500);
  }, 6000);
}
