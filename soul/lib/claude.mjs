// Claude for soul's local UI: the Messages API with tools, no dependencies (Node's own fetch).
//
// The API key comes from ANTHROPIC_API_KEY or a line `ANTHROPIC_API_KEY=…` in the repository's .env
// (git-ignored). It stays in the local server: the browser never sees it, and it is never printed.
// SOUL_CLAUDE_MODEL picks the model (default claude-sonnet-5-5); ANTHROPIC_BASE_URL switches the
// server (the tests' mock). Sampling settings are left at their defaults: newer models reject others.
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './paths.mjs';

export const claudeModel = () => process.env.SOUL_CLAUDE_MODEL || 'claude-sonnet-5-5';
const base = () => (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, '');

export function claudeKey() {
	if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY.trim();
	const env = path.join(REPO_ROOT, '.env');
	if (fs.existsSync(env))
		for (const line of fs.readFileSync(env, 'utf8').split(/\r?\n/)) {
			const m = /^\s*(?:export\s+)?ANTHROPIC_API_KEY\s*=\s*["']?([^"'\s#]+)/.exec(line);
			if (m) return m[1];
		}
	return null;
}

export class ClaudeError extends Error {}

/** One Messages API call. Throws ClaudeError with a message a person can act on. */
export async function callClaude({ system, messages, tools, maxTokens = 4096 }) {
	const key = claudeKey();
	if (!key) throw new ClaudeError('No Anthropic API key: add ANTHROPIC_API_KEY=<key> to .env at the repository root, then restart soul.');
	let res;
	try {
		res = await fetch(`${base()}/v1/messages`, {
			method: 'POST',
			headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
			body: JSON.stringify({ model: claudeModel(), max_tokens: maxTokens, system, messages, ...(tools?.length ? { tools } : {}) }),
		});
	} catch (e) {
		throw new ClaudeError(`could not reach the Claude API (${e.cause?.code || e.message})`);
	}
	if (!res.ok) {
		let detail = '';
		try {
			const j = await res.json();
			detail = j?.error?.message || '';
		} catch {
			/* not JSON */
		}
		const why = { 401: 'the API key was rejected', 403: 'this key may not use that model', 429: 'rate limited: wait a moment', 529: 'Claude is overloaded: try again shortly' }[res.status] || `the API answered ${res.status}`;
		throw new ClaudeError(`Claude: ${why}${detail ? ` (${detail})` : ''}`);
	}
	return res.json();
}

/**
 * Run Claude with tools until it answers. `tools` maps a name to { description, input_schema, run }.
 * `run(input)` returns any JSON value; a thrown error goes back to Claude as an error result.
 * Returns { messages, text, steps: [{ tool, input, error? }] } (messages include every tool turn).
 */
export async function runAgent({ system, messages, tools, maxSteps = 10, onStep }) {
	const defs = Object.entries(tools).map(([name, t]) => ({ name, description: t.description, input_schema: t.input_schema }));
	const history = [...messages];
	const steps = [];
	for (let i = 0; i < maxSteps; i++) {
		const reply = await callClaude({ system, messages: history, tools: defs });
		history.push({ role: 'assistant', content: reply.content });
		const uses = (reply.content || []).filter((b) => b.type === 'tool_use');
		if (reply.stop_reason !== 'tool_use' || !uses.length) {
			const text = (reply.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n\n').trim();
			return { messages: history, text, steps };
		}
		const results = [];
		for (const use of uses) {
			const tool = tools[use.name];
			const step = { tool: use.name, input: use.input };
			try {
				if (!tool) throw new Error(`no tool called ${use.name}`);
				const out = await tool.run(use.input || {});
				results.push({ type: 'tool_result', tool_use_id: use.id, content: typeof out === 'string' ? out : JSON.stringify(out) });
			} catch (e) {
				step.error = e.message;
				results.push({ type: 'tool_result', tool_use_id: use.id, content: e.message, is_error: true });
			}
			steps.push(step);
			onStep?.(step);
		}
		history.push({ role: 'user', content: results });
	}
	return { messages: history, text: 'I stopped after too many steps. Ask again, or narrow the question.', steps };
}
