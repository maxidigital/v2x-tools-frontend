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

/** The MCP's decode prefixes "Decoded as CAM v2 (_cam_v2:CAM), auto-detected …" + blank line when it auto-detected. */
const NOTE = /^Decoded as (.+?)(?: \(([^)]+)\))?, auto-detected[^\n]*\n\n/;
/** generate/encode with a bare type (ref "MAPEM"): "Generated as _mapem_v2, the default version of MAPEM\n\n". */
const DEFAULT_NOTE = /^(?:Generated|Encoded) as (\S+), the default version of [^\n]*\n\n/;

/** validate: "Valid as _mapem_v2 (123 bytes in UPER)\n\n" + the same message. */
const VALID_NOTE = /^Valid as (\S+) \((\d+) bytes in UPER\)\n\n/;

function splitDefaultNote(output: string): { body: string; info?: ResolvedInfo } {
  const m = DEFAULT_NOTE.exec(output);
  return m ? { body: output.slice(m[0].length), info: { resolvedRef: m[1], autoDetected: false } } : { body: output };
}

function splitNote(output: string): { body: string; info?: ResolvedInfo } {
  const m = NOTE.exec(output);
  if (!m) return { body: output };
  const info: ResolvedInfo = m[2]
    ? { resolvedMessage: m[1], resolvedRef: m[2], autoDetected: true }
    : { resolvedRef: m[1], autoDetected: true };
  return { body: output.slice(m[0].length), info };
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

/**
 * The envelope, or null for the pre-step-4 text output. Detected by its fields, not by key order: every envelope
 * (also a failed one, which adds error/failurePath) carries autoDetected; a JER message (legacy generate) never does
 * at its top level. The parse is only kept for envelopes, so legacy JER never goes through JSON.parse.
 */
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
  if (env) {
    if (typeof env.data !== 'string' || env.error || env.failurePath) return null;   // a failure: nothing to open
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
        return null;   // read, modify, diagnose…: no tab (the chat doesn't offer read/modify for now)
    }
  }

  // Before APL step 4: text with a note line on top.
  switch (r.name) {
    case 'decode': {
      const { body, info } = splitNote(r.output);
      const to = fmt(a.to, 'JER');
      return { format: to, content: body, originalInput: origin('decode', fmt(a.from, 'UPER'), to, str(a.payload)), info: info ?? refInfo };
    }
    case 'convert': {
      const { body, info } = splitNote(r.output);
      const to = fmt(a.to, 'JER');
      return { format: to, content: body, originalInput: origin('convert', fmt(a.from, 'UPER'), to, str(a.payload)), info: info ?? refInfo };
    }
    case 'encode': {
      const { body, info } = splitDefaultNote(r.output);
      const to = fmt(a.to, 'UPER');
      return { format: to, content: body, originalInput: origin('encode', fmt(a.from, 'JER'), to, str(a.payload)), info: info ?? refInfo };
    }
    case 'validate': {
      const m = VALID_NOTE.exec(r.output);
      if (!m) return null;
      const from = fmt(a.from, 'JER');
      return {
        format: from,
        content: r.output.slice(m[0].length),
        originalInput: origin('validate', from, undefined, ''),
        info: { resolvedRef: m[1], autoDetected: false },
      };
    }
    case 'generate': {
      const { body, info } = splitDefaultNote(r.output);
      const to = fmt(a.format, 'JER');
      const create = typeof a.content === 'string' ? a.content.toUpperCase() : undefined;
      return {
        format: to,
        content: body,
        originalInput: origin('generate', undefined, to, '', { create, apl: strList(a.set), legacy: true }),
        info: info ?? refInfo,
      };
    }
    default:
      return null;
  }
}
