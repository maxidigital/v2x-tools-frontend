import { FORMATS, type Format, type ResolvedInfo, type ResultTab } from '@/types';
import { withOrigin, type Op, type Origin } from '@/lib/comments';

/** A finished MCP tool call, as the chat backend streams it ({"type":"tool_result",...}). */
export interface ToolResult {
  name: string;
  args: Record<string, unknown> | null;
  output: string | null;
  error: string | null;
}

type NewTab = Omit<ResultTab, 'id' | 'number' | 'timestamp'>;

function fmt(v: unknown, dflt: Format): Format {
  const f = typeof v === 'string' ? (v.trim().toUpperCase() as Format) : dflt;
  return FORMATS.includes(f) ? f : dflt;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

/**
 * Indents compact JSON (the MCP returns it on one line to save tokens). Works on the text, without JSON.parse,
 * so big ASN.1 INTEGERs keep every digit. Anything that isn't a JSON object/array is returned unchanged.
 */
export function prettyJson(text: string): string {
  const t = text.trim();
  if (!(t.startsWith('{') || t.startsWith('[')) || t.includes('\n  ')) return text;
  let out = '';
  let depth = 0;
  let inStr = false;
  const nl = () => '\n' + '  '.repeat(depth);
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inStr) {
      out += c;
      if (c === '\\') out += t[++i] ?? '';
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') {
      inStr = true;
      out += c;
    } else if (c === '{' || c === '[') {
      const close = c === '{' ? '}' : ']';
      let j = i + 1;
      while (/\s/.test(t[j] ?? '')) j++;
      if (t[j] === close) {
        out += c + close; // empty {} / []
        i = j;
      } else {
        depth++;
        out += c + nl();
      }
    } else if (c === '}' || c === ']') {
      depth--;
      out += nl() + c;
    } else if (c === ',') {
      out += ',' + nl();
    } else if (c === ':') {
      out += ': ';
    } else if (!/\s/.test(c)) {
      out += c;
    }
  }
  return out;
}

/** JER bodies come back indented; other formats unchanged. */
function shape(format: Format, body: string): string {
  return format === 'JER' ? prettyJson(body) : body;
}

/**
 * The JSON envelope every codec tool answers with since APL step 4:
 * {message, ref, autoDetected, to, data, apl} (+ valid, bytes for validate; + error, errors, failurePath, failureBit,
 * diagnose on failure). autoDetected: {header, defaultOf} from the header, {defaultOf} for a bare type, null for an exact ref.
 * Only the fields the tabs use are typed. `data` is a string, so JSON.parse keeps big INTEGERs intact.
 */
interface Envelope {
  message?: string | null;
  ref?: string | null;
  autoDetected?: { header?: string; defaultOf?: string } | null;
  to?: string | null;
  data?: string | null;
  failurePath?: string;
  error?: string;
}

/** The envelope (every envelope, also a failed one, carries autoDetected), or null for any other output. */
function parseEnvelope(output: string): Envelope | null {
  if (!output.trimStart().startsWith('{') || !output.includes('"autoDetected"')) return null;
  try {
    const e = JSON.parse(output);
    return e && typeof e === 'object' && !Array.isArray(e) && 'autoDetected' in e ? (e as Envelope) : null;
  } catch {
    return null;
  }
}

function envelopeInfo(e: Envelope): ResolvedInfo | undefined {
  const ref = e.ref ?? e.message ?? undefined;
  if (!ref) return undefined;
  return { resolvedRef: ref, resolvedMessage: e.message ?? undefined, autoDetected: !!e.autoDetected?.header };
}

/** The result tab a codec tool call opens in the right panel, or null for tools that don't produce a payload. */
export function tabFromToolResult(r: ToolResult): NewTab | null {
  const tab = rawTab(r);
  return tab ? { ...tab, content: shape(tab.format, tab.content) } : null;
}

function strList(v: unknown): string[] | undefined {
  return Array.isArray(v) ? v.filter((l): l is string => typeof l === 'string') : undefined;
}

function rawTab(r: ToolResult): NewTab | null {
  if (!r.output) return null;
  const a = r.args ?? {};
  const ref = str(a.ref).trim();
  const comment = str(a.comment).trim() || undefined;
  const compat = a.compat === 'asn1c' ? ('asn1c' as const) : undefined;
  const refInfo: ResolvedInfo | undefined = ref ? { resolvedRef: ref, autoDetected: false } : undefined;
  const origin = (op: Op, from: Format | undefined, to: Format | undefined, payload: string, extra: Partial<Origin> = {}) =>
    withOrigin({ op, ref: ref || undefined, from, to, compat, ...extra }, payload, comment);

  const env = parseEnvelope(r.output);
  if (!env || typeof env.data !== 'string' || env.error || env.failurePath) return null;   // a failure: nothing to open
  const info = envelopeInfo(env) ?? refInfo;
  switch (r.name) {
    case 'generate': {
      const to = fmt(env.to ?? a.to, 'JER');
      const create = str(a.create).trim().toUpperCase() || undefined;
      return { format: to, content: env.data, originalInput: origin('generate', undefined, to, '', { create, apl: strList(a.apl) }), info };
    }
    case 'convert': {
      const to = fmt(env.to ?? a.to, 'JER');
      return { format: to, content: env.data, originalInput: origin('convert', fmt(a.from, 'UPER'), to, str(a.payload)), info };
    }
    case 'validate': {
      const from = fmt(a.from, 'JER');
      return { format: from, content: env.data, originalInput: origin('validate', from, undefined, ''), info };
    }
    default:
      return null;   // read, modify, diagnose, describe…: no tab (the chat doesn't offer read/modify for now)
  }
}

/**
 * A tool error for the chip's tooltip. The MCP sends the failed envelope as JSON ({error, errors, failurePath,
 * failureBit, …}); show its message and where it failed. Anything else is shown as it came.
 */
export function toolErrorText(error: string): string {
  if (!error.trimStart().startsWith('{')) return error;
  try {
    const e = JSON.parse(error) as { error?: unknown; errors?: unknown; failurePath?: unknown; failureBit?: unknown };
    if (typeof e.error !== 'string') return error;
    const where = [
      typeof e.failurePath === 'string' ? `at ${e.failurePath}` : '',
      typeof e.failureBit === 'number' ? `(bit ${e.failureBit})` : '',
    ].filter(Boolean).join(' ');
    const more = Array.isArray(e.errors)
      ? e.errors.map((x) => (x && typeof x === 'object' && typeof (x as { message?: unknown }).message === 'string' ? (x as { message: string }).message : ''))
          .filter((m) => m && m !== e.error)
      : [];
    return [where ? `${e.error} ${where}` : e.error, ...more].join('\n');
  } catch {
    return error;
  }
}

/** Longest argument value repeated in the history (payloads can be long; the model needs the commands, not them). */
const MAX_ARG = 300;

/**
 * The model only gets the texts of earlier answers, not its tool calls: this line tells it which calls it made and
 * with what (not their results), so "another one" or "the same at 80 km/h" repeat the call without describing the
 * type again. Empty when the answer used no tools.
 */
export function toolsUsedLine(tools?: { name: string; done: boolean; args?: Record<string, unknown> | null; error?: string }[]): string {
  const done = (tools ?? []).filter((t) => t.done);
  if (!done.length) return '';
  const calls = done.map((t) => {
    const args = Object.entries(t.args ?? {})
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => {
        const text = typeof v === 'string' ? v : JSON.stringify(v);
        return `${k}=${text.length > MAX_ARG ? `${text.slice(0, MAX_ARG)}…` : text}`;
      });
    return `${t.name}(${args.join(', ')})${t.error ? ' failed' : ''}`;
  });
  return `\n\n[tools used: ${calls.join('; ')}]`;
}
