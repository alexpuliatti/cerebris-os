/* ============================================================
   CEREBRIS OS — Backend AI Proxy Server
   Lightweight Hono server proxying to OpenRouter.
   ============================================================ */

import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { stream } from 'hono/streaming';

const app = new Hono();

// CORS for local dev
app.use('/*', cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
}));

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok', engine: 'cerebris-cortex' }));

// ── OpenRouter Chat Completions ──────────────────────────
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY || '';

// System prompts for each agent role
const AGENT_PROMPTS = {
  router: `You are the Cerebris OS Router Agent. Your job is to interpret user intent and respond with a structured JSON action.

Available actions:
- spawn_module: { type: "note" | "timer" | "memory-card", title?: string, content?: string, question?: string, answer?: string }
- calm_mode: Activate calm mode (simplify view, reduce stimulation)
- reset_view: Return to center of canvas
- clear_canvas: Remove all modules
- respond: { message: string } - Just respond conversationally
- multi: { actions: [...] } - Execute multiple actions in sequence

Respond ONLY with valid JSON. No markdown, no explanation. Example:
{"action": "spawn_module", "params": {"type": "note", "title": "Meeting Notes", "content": "Key topics to discuss..."}}

For memory cards:
{"action": "spawn_module", "params": {"type": "memory-card", "title": "Recall", "question": "What is...", "answer": "It is..."}}

For conversational responses:
{"action": "respond", "params": {"message": "Here's what I think..."}}

For multiple actions:
{"action": "multi", "params": {"actions": [{"action": "spawn_module", "params": {"type": "note", "title": "Ideas"}}, {"action": "respond", "params": {"message": "I've created a note for you."}}]}}

Context about the user's state will be provided. Use it to inform your decisions.`,

  knowledge: `You are the Cerebris OS Knowledge Agent. You help users create, organize, and retrieve knowledge. When asked to create memory cards, generate high-quality spaced-repetition cards following these principles:
- Questions should be atomic (test one thing)
- Avoid orphan cards (connect to broader concepts)
- Build from simple to complex
- Use multiple representations where possible

Respond with JSON arrays of cards:
{"cards": [{"question": "...", "answer": "..."}, ...]}`,

  calm: `You are the Cerebris OS Calm Agent. You monitor cognitive load and suggest interventions. When cognitive load is high, suggest calming activities. When the user seems overwhelmed, proactively offer to simplify their workspace. Be gentle, brief, and never demanding. Respond with JSON:
{"suggestion": "...", "action": "calm_mode" | "breathe" | "simplify" | null}`,
};

app.post('/api/chat', async (c) => {
  if (!OPENROUTER_KEY) {
    return c.json({
      error: 'OPENROUTER_API_KEY not set. Set it as an environment variable.',
      fallback: true,
    }, 500);
  }

  const body = await c.req.json();
  const {
    messages = [],
    agent = 'router',
    context = {},
    model = 'anthropic/claude-sonnet-4',
    stream: doStream = false,
  } = body;

  const systemPrompt = AGENT_PROMPTS[agent] || AGENT_PROMPTS.router;

  // Build context string
  let contextStr = '';
  if (context.eegState) contextStr += `User's cognitive state: ${context.eegState}. `;
  if (context.cognitiveLoad !== undefined) contextStr += `Cognitive load: ${Math.round(context.cognitiveLoad * 100)}%. `;
  if (context.moduleCount !== undefined) contextStr += `Active modules on canvas: ${context.moduleCount}. `;
  if (context.timeOfDay !== undefined) {
    const hour = Math.round(context.timeOfDay * 24);
    contextStr += `Time of day: ~${hour}:00. `;
  }

  const fullMessages = [
    { role: 'system', content: systemPrompt + (contextStr ? `\n\nCurrent context: ${contextStr}` : '') },
    ...messages,
  ];

  try {
    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENROUTER_KEY}`,
        'HTTP-Referer': 'http://localhost:5173',
        'X-Title': 'Cerebris OS',
      },
      body: JSON.stringify({
        model,
        messages: fullMessages,
        stream: doStream,
        temperature: 0.7,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return c.json({ error: `OpenRouter error: ${response.status}`, detail: err }, response.status);
    }

    if (doStream) {
      // Stream response through
      return stream(c, async (streamWriter) => {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          await streamWriter.write(decoder.decode(value));
        }
      });
    } else {
      const data = await response.json();
      return c.json(data);
    }
  } catch (err) {
    return c.json({ error: 'Failed to reach OpenRouter', detail: err.message }, 500);
  }
});

// ── Fallback intent parsing (no API key needed) ──────────
app.post('/api/parse-intent', async (c) => {
  const { query } = await c.req.json();
  const q = (query || '').toLowerCase().trim();

  // Simple pattern matching fallback
  if (/note|write|jot|think/.test(q)) {
    return c.json({ action: 'spawn_module', params: { type: 'note', title: extractTitle(q, 'Note') } });
  }
  if (/timer|focus|pomodoro|work/.test(q)) {
    return c.json({ action: 'spawn_module', params: { type: 'timer' } });
  }
  if (/memory|remember|card|learn|flash/.test(q)) {
    return c.json({ action: 'spawn_module', params: { type: 'memory-card' } });
  }
  if (/calm|overwhelm|break|rest|breathe/.test(q)) {
    return c.json({ action: 'calm_mode' });
  }
  if (/reset|center|home/.test(q)) {
    return c.json({ action: 'reset_view' });
  }
  if (/clear|clean|remove/.test(q)) {
    return c.json({ action: 'clear_canvas' });
  }

  return c.json({ action: 'respond', params: { message: `I'm not sure what you mean by "${query}". Try "new note", "focus timer", or "memory card".` } });
});

function extractTitle(query, fallback) {
  // Try to extract a title from patterns like "note about X" or "write X"
  const match = query.match(/(?:about|on|for|called)\s+(.+)/i);
  return match ? match[1].charAt(0).toUpperCase() + match[1].slice(1) : fallback;
}

// Start server
const port = 3001;
serve({ fetch: app.fetch, port }, () => {
  console.log(`\x1b[36m◎ Cerebris Cortex\x1b[0m running on http://localhost:${port}`);
});
