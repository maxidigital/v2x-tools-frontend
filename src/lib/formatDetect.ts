import type { Format } from '@/types';
import { stripComments } from './comments';
import { parseBinary } from './binary';

/**
 * Sniff the wire format of a pasted payload.
 * Ported from the legacy `autoDetectFormat()`:
 *  - JER  → valid JSON object/array
 *  - XER  → starts with `<` ends with `>`
 *  - UPER → hex, or `uper:` prefix, or hex starting with `02` (ETSI ITS header)
 *  - WER  → `wer:` prefix over hex
 *  - Base64 (UPER, or WER with `wer:`): `base64:`, or Base64 whose first byte is an ITS protocolVersion (1-3)
 * Returns null when nothing matches.
 */
export function detectFormat(raw: string): Format | null {
  const input = stripComments(raw).trim();
  if (input.length === 0) return null;

  // JSON (JER)
  if (
    (input.startsWith('{') && input.endsWith('}')) ||
    (input.startsWith('[') && input.endsWith(']'))
  ) {
    try {
      JSON.parse(input);
      return 'JER';
    } catch {
      // fall through
    }
  }

  // XML (XER)
  if (input.startsWith('<') && input.endsWith('>')) return 'XER';

  // Hex-based: UPER / WER
  const clean = input.replace(/^(uper:|wer:)/i, '');
  if (/^[0-9A-Fa-f]+$/.test(clean)) {
    if (input.toLowerCase().startsWith('wer:')) return 'WER';
    if (input.toLowerCase().startsWith('uper:') || clean.startsWith('02')) return 'UPER';
    // any other whole bytes: a message with another header, or a captured packet (GeoNetworking 11/12…,
    // IEEE 1609.2 0381…, Ethernet) that the hub unwraps (2026-12-02)
    if (clean.length >= 8 && clean.length % 2 === 0) return 'UPER';
  }

  // Base64: forced, prefixed, or starting with an ITS header (protocolVersion 1-3)
  const b = parseBinary(input);
  if (b && b.encoding === 'base64') {
    if (b.prefix === 'wer:') return 'WER';
    const explicit = b.prefix === 'uper:' || /^(base64|b64)\s*:/i.test(clean);
    if (explicit || (b.bytes[0] >= 1 && b.bytes[0] <= 3)) return 'UPER';
  }

  return null;
}

/** Byte length of a binary payload, hex or Base64 (legacy `updateBytesLen`); null when not binary. */
export function hexByteLength(raw: string): number | null {
  const b = parseBinary(raw);
  return b ? b.bytes.length : null;
}
