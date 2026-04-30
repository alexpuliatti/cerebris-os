/* ============================================================
   CEREBRIS OS — Reactive State Store
   Lightweight Proxy-based reactive state with subscriptions.
   ============================================================ */

/**
 * Creates a reactive state store.
 * @param {object} initial - Initial state object
 * @returns {{ state: Proxy, subscribe: Function, getSnapshot: Function }}
 */
export function createStore(initial) {
  const listeners = new Map();
  let snapshot = { ...initial };

  const handler = {
    set(target, prop, value) {
      const old = target[prop];
      if (old === value) return true;
      target[prop] = value;
      snapshot = { ...target };
      // Notify listeners for this specific key
      if (listeners.has(prop)) {
        listeners.get(prop).forEach(fn => fn(value, old));
      }
      // Notify wildcard listeners
      if (listeners.has('*')) {
        listeners.get('*').forEach(fn => fn(snapshot));
      }
      return true;
    }
  };

  const state = new Proxy({ ...initial }, handler);

  /**
   * Subscribe to state changes.
   * @param {string} key - Property name to watch, or '*' for all
   * @param {Function} fn - Callback (newValue, oldValue) or (snapshot) for '*'
   * @returns {Function} Unsubscribe function
   */
  function subscribe(key, fn) {
    if (!listeners.has(key)) {
      listeners.set(key, new Set());
    }
    listeners.get(key).add(fn);
    return () => listeners.get(key)?.delete(fn);
  }

  function getSnapshot() {
    return { ...snapshot };
  }

  return { state, subscribe, getSnapshot };
}

// ── Global App State ──────────────────────────────────────
export const store = createStore({
  // Canvas
  canvasX: 0,
  canvasY: 0,
  canvasZoom: 1,

  // Locus
  locusOpen: false,
  locusQuery: '',

  // Modules
  modules: [],
  activeModuleId: null,

  // EEG / Biofeedback
  eegConnected: false,
  eegSimulated: true,
  cognitiveLoad: 0.2,
  attentionLevel: 0.6,
  eegState: 'relaxed', // focused | relaxed | flow | overwhelmed | drowsy

  // Onboarding
  onboardingVisible: true,

  // EEG Panel
  eegPanelOpen: false,

  // Time of day (0-1, for ambient color shifting)
  timeOfDay: 0.5,
});
