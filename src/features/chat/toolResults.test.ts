import { expect, test } from 'vitest';
import { tabFromToolResult, toolErrorText, toolsUsedLine } from './toolResults';

// The MCP answers with a JSON envelope (APL step 4).

test('envelope: generate opens its data in `to`, with create and apl on the Input', () => {
  const tab = tabFromToolResult({
    name: 'generate',
    args: { ref: 'CAM', create: 'minimal', to: 'UPER', apl: ['speed=13.89 m/s'], comment: 'A CAM at 50 km/h' },
    output: JSON.stringify({ message: '_Cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: null, to: 'UPER', data: '0202ab', apl: ['speed=13.89 m/s'] }),
    error: null,
  });
  expect(tab?.format).toBe('UPER');
  expect(tab?.content).toBe('0202ab');
  expect(tab?.info).toEqual({ resolvedRef: '_cam_v2_3:CAM', resolvedMessage: '_Cam_v2_3', autoDetected: false });
  expect(tab?.originalInput).toBe('# A CAM at 50 km/h\n# generate ref=CAM create=MINIMAL to=UPER\n# apl speed=13.89 m/s');
});

test('envelope: convert with auto-detect; big integers in data keep every digit', () => {
  const data = '{"id":123456789012345678901234567890}';
  const tab = tabFromToolResult({
    name: 'convert',
    args: { payload: '0202ab', from: 'UPER', to: 'JER' },
    output: JSON.stringify({ message: '_Cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: { header: '2:2', defaultOf: 'CAM' }, to: 'JER', data, apl: [] }),
    error: null,
  });
  expect(tab?.format).toBe('JER');
  expect(tab?.content.replace(/\s/g, '')).toBe(data);
  expect(tab?.info?.autoDetected).toBe(true);
  expect(tab?.originalInput).toBe('# convert from=UPER to=JER\n0202ab');
});

test('envelope: validate keeps the message in its format', () => {
  const tab = tabFromToolResult({
    name: 'validate',
    args: { payload: '{"map":{}}', from: 'JER', ref: 'MAPEM' },
    output: JSON.stringify({ message: '_Mapem_v2', ref: '_mapem_v2:MAPEM', autoDetected: null, to: 'UPER', data: '{"map":{}}', apl: [], valid: true, bytes: 42 }),
    error: null,
  });
  expect(tab?.format).toBe('JER');
  expect(tab?.content.replace(/\s/g, '')).toBe('{"map":{}}');
  expect(tab?.info?.resolvedRef).toBe('_mapem_v2:MAPEM');
});

test('envelope: a failed read or read/modify open no tab', () => {
  const failed = JSON.stringify({ message: '_Cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: null, to: 'JER', data: null, apl: [], failurePath: 'cam.header.stationId', failureBit: 16 });
  expect(tabFromToolResult({ name: 'convert', args: { from: 'UPER', to: 'JER' }, output: failed, error: null })).toBeNull();
  const read = JSON.stringify({ message: '_Cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: null, apl: ['speed=13.89 m/s'] });
  expect(tabFromToolResult({ name: 'read', args: {}, output: read, error: null })).toBeNull();
});

test('envelope: a failure with error first in key order opens no tab; a bare type is not auto-detected', () => {
  const failed = JSON.stringify({ error: 'bad payload', message: '_Cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: null, failurePath: 'header.stationId', failureBit: 19 });
  expect(tabFromToolResult({ name: 'generate', args: { ref: 'CAM' }, output: failed, error: null })).toBeNull();
  const ok = JSON.stringify({ message: '_Cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: { defaultOf: 'CAM' }, to: 'UPER', data: 'uper:0202ab', apl: [] });
  const tab = tabFromToolResult({ name: 'generate', args: { ref: 'CAM', create: 'minimal', to: 'UPER' }, output: ok, error: null });
  expect(tab?.content).toBe('uper:0202ab');
  expect(tab?.info?.autoDetected).toBe(false);
});

test('output that is not an envelope (a parameter error, plain text) opens no tab', () => {
  expect(tabFromToolResult({ name: 'generate', args: {}, output: '{"error":"to is required"}', error: null })).toBeNull();
  expect(tabFromToolResult({ name: 'convert', args: {}, output: '{"header":{}}', error: null })).toBeNull();
});

test('a failed envelope as a tool error becomes a readable line', () => {
  const e = JSON.stringify({ error: 'Cannot decode UPER', message: '_Cam_v2_3', autoDetected: null, failurePath: 'header.stationId', failureBit: 19 });
  expect(toolErrorText(e)).toBe('Cannot decode UPER at header.stationId (bit 19)');
  expect(toolErrorText(JSON.stringify({ error: 'APL errors', errors: [{ line: 1, message: 'unknown path foo' }] }))).toBe('APL errors\nunknown path foo');
  expect(toolErrorText('timeout')).toBe('timeout');
});

test('toolsUsedLine lists the calls and their arguments, long values cut', () => {
  expect(toolsUsedLine([])).toBe('');
  const line = toolsUsedLine([
    { name: 'describe', done: true, args: { ref: 'CAM' } },
    { name: 'generate', done: true, args: { ref: 'CAM', create: 'minimal', to: 'UPER', apl: ['speed=50 km/h'], show: null } },
    { name: 'convert', done: true, args: { payload: 'a'.repeat(400) }, error: 'bad hex' },
  ]);
  expect(line).toContain('[tools used: describe(ref=CAM); generate(ref=CAM, create=minimal, to=UPER, apl=["speed=50 km/h"]);');
  expect(line).toContain('…) failed]');
  expect(line.startsWith('\n\n')).toBe(true);
});
