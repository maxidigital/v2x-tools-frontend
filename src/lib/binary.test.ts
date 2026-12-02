import { describe, it, expect } from 'vitest';
import { parseBinary, rewriteBinary } from './binary';

describe('binary text', () => {
  it('reads hex and Base64 the same', () => {
    expect(parseBinary('02 02 00 00 04 d2')?.encoding).toBe('hex');
    expect(parseBinary('AgIAAATS')?.encoding).toBe('base64');
    expect(rewriteBinary('AgIAAATS', 'hex')).toBe('0202000004d2');
    expect(rewriteBinary('uper:0202000004d2', 'base64')).toBe('uper:AgIAAATS');
    expect(rewriteBinary('-_-_-_-_', 'hex')).toBe('fbffbffbffbf');
  });

  it('keeps hex as hex unless forced, and rejects short or invalid text', () => {
    expect(rewriteBinary('ABCD', 'hex')).toBe('abcd');
    expect(rewriteBinary('base64:ABCD', 'hex')).toBe('001083');
    expect(parseBinary('abc')).toBeNull();
    expect(parseBinary('{"a":1}')).toBeNull();
  });
});
