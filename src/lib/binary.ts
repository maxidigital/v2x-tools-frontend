import { stripComments } from './comments';

/**
 * Binary payloads (UPER, WER) as text: hex, or Base64 (2026-12-02; V2X messages often travel as Base64 in MQTT,
 * Kafka and JSON logs). Same rule as the hub (`BinaryText`): an optional `uper:`/`wer:` prefix, `base64:` forces
 * Base64; otherwise valid hex is hex, and text that is not hex but decodes as Base64 (standard or URL-safe,
 * padding optional, at least 8 characters) is Base64.
 */
export interface BinaryText {
  prefix: '' | 'uper:' | 'wer:';
  encoding: 'hex' | 'base64';
  bytes: Uint8Array;
}

const HEX = /^[0-9a-fA-F]*$/;
const B64 = /^[A-Za-z0-9+/_-]+={0,2}$/;

export function parseBinary(raw: string): BinaryText | null {
  let s = stripComments(raw).trim();
  let prefix: BinaryText['prefix'] = '';
  const m = /^(uper|wer)\s*:/i.exec(s);
  if (m) {
    prefix = `${m[1].toLowerCase()}:` as BinaryText['prefix'];
    s = s.slice(m[0].length).trim();
  }
  const forced = /^(base64|b64)\s*:/i.exec(s);
  if (forced) s = s.slice(forced[0].length);
  const compact = s.replace(/\s/g, '');
  if (!forced) {
    const hex = compact.replace(/0x/gi, '').replace(/[:,-]/g, '');
    if (hex.length > 0 && hex.length % 2 === 0 && HEX.test(hex)) return { prefix, encoding: 'hex', bytes: hexBytes(hex) };
  }
  const bytes = base64Bytes(compact, forced ? 1 : 8);
  return bytes ? { prefix, encoding: 'base64', bytes } : null;
}

function hexBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

function base64Bytes(s: string, min: number): Uint8Array | null {
  if (s.length < min || !B64.test(s)) return null;
  const core = s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (core.length % 4 === 1) return null;
  try {
    const bin = atob(core + '=='.slice(0, (4 - (core.length % 4)) % 4));
    if (bin.length === 0) return null;
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

export function bytesToHex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export function bytesToBase64(b: Uint8Array): string {
  let bin = '';
  b.forEach((x) => (bin += String.fromCharCode(x)));
  return btoa(bin);
}

/** The same binary payload re-written as hex or Base64, keeping its `uper:`/`wer:` prefix; null if not binary. */
export function rewriteBinary(raw: string, to: 'hex' | 'base64'): string | null {
  const p = parseBinary(raw);
  if (!p) return null;
  return p.prefix + (to === 'hex' ? bytesToHex(p.bytes) : bytesToBase64(p.bytes));
}
