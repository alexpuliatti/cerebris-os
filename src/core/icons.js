/* ============================================================
   CEREBRIS OS — SVG Icon System
   Clean, monochrome inline SVG icons.
   ============================================================ */

const ICONS = {
  // Module types
  note: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M13 1H3a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h7l4-4V2a1 1 0 0 0-1-1Z"/><path d="M10 14v-4h4"/><path d="M5 5h6M5 8h4"/></svg>`,

  timer: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="9" r="5.5"/><path d="M8 6v3l2 1.5"/><path d="M6.5 1.5h3"/><path d="M8 1.5V3"/></svg>`,

  memory: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1C5 1 2.5 3 2.5 5.5c0 1.6.8 3 2 3.8V11a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1V9.3c1.2-.9 2-2.2 2-3.8C13.5 3 11 1 8 1Z"/><path d="M5.5 13h5M6 15h4"/></svg>`,

  // System actions
  calm: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M1 8c2-3 4-4 7-4s5 1.5 7 4c-2 3-4 4-7 4s-5-1.5-7-4Z"/><circle cx="8" cy="8" r="2"/></svg>`,

  reset: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="1.5"/><path d="M8 2v2M8 12v2M2 8h2M12 8h2"/></svg>`,

  eeg: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M1 8h2l1.5-4 2 8 2-6 1.5 4H14"/></svg>`,

  clear: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>`,

  close: `<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2 2l6 6M8 2l-6 6"/></svg>`,

  minimize: `<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2 5h6"/></svg>`,

  // Locus
  locus: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="7" r="6"/><circle cx="7" cy="7" r="2"/></svg>`,

  // Compass module
  compass: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6.5"/><path d="M10.5 5.5l-1.2 3.8-3.8 1.2 1.2-3.8z"/></svg>`,

  // Summary / AI
  summary: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h10v10H3z"/><path d="M5.5 6h5M5.5 8h5M5.5 10h3"/></svg>`,

  // Web clip
  webclip: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6.5"/><path d="M2 8h12M8 1.5c-2 2-3 4-3 6.5s1 4.5 3 6.5c2-2 3-4 3-6.5s-1-4.5-3-6.5Z"/></svg>`,

  // Chat / AI agent
  agent: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h12v8H9l-3 2v-2H2V3Z"/><path d="M5.5 7h.01M8 7h.01M10.5 7h.01"/></svg>`,
};

/**
 * Get an SVG icon string by name.
 * @param {string} name - Icon name
 * @returns {string} SVG markup string
 */
export function icon(name) {
  return ICONS[name] || ICONS.note;
}

/**
 * Create an SVG icon DOM element.
 * @param {string} name - Icon name
 * @param {string} [className] - Optional CSS class
 * @returns {HTMLElement} Span wrapping the SVG
 */
export function iconEl(name, className = '') {
  const span = document.createElement('span');
  span.className = `icon ${className}`.trim();
  span.innerHTML = ICONS[name] || ICONS.note;
  span.style.display = 'inline-flex';
  span.style.alignItems = 'center';
  span.style.justifyContent = 'center';
  return span;
}

export default ICONS;
