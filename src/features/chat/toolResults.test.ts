import { expect, test } from 'vitest';
import { tabFromToolResult } from './toolResults';

test('generate with a bare type: the default-version note becomes the tab info, not content', () => {
  const tab = tabFromToolResult({
    name: 'generate',
    args: { ref: 'MAPEM', content: 'MINIMAL', comment: 'Minimal MAP' },
    output: 'Generated as _mapem_v2, the default version of MAPEM\n\n{"map":{}}',
    error: null,
  });
  expect(tab?.content.startsWith('{')).toBe(true);
  expect(tab?.info?.resolvedRef).toBe('_mapem_v2');
  expect(tab?.originalInput).toBe('# Minimal MAP\n# generate ref=MAPEM format=JER content=MINIMAL');
});

test('validate keeps the message in its format, with the check on the Input', () => {
  const tab = tabFromToolResult({
    name: 'validate',
    args: { ref: 'MAPEM', payload: '{"map":{}}', comment: 'Check the Barcelona MAP' },
    output: 'Valid as _mapem_v2 (42 bytes in UPER)\n\n{"map":{}}',
    error: null,
  });
  expect(tab?.format).toBe('JER');
  expect(tab?.content.replace(/\s/g, '')).toBe('{"map":{}}');
  expect(tab?.info?.resolvedRef).toBe('_mapem_v2');
  expect(tab?.originalInput).toBe('# Check the Barcelona MAP\n# validate ref=MAPEM from=JER');
});

test('generate with set: the lines are on the Input, so the message can be changed later', () => {
  const tab = tabFromToolResult({
    name: 'generate',
    args: { ref: 'CAM', set: ['header.stationId=1234', 'cam.camParameters.basicContainer.stationType=passengerCar'] },
    output: '{"header":{}}',
    error: null,
  });
  expect(tab?.originalInput).toBe(
    '# generate ref=CAM format=JER content=MINIMAL\n# set header.stationId=1234\n# set cam.camParameters.basicContainer.stationType=passengerCar'
  );
});

// Since APL step 4 the MCP answers with a JSON envelope.

test('envelope: generate opens its data in `to`, with create and apl on the Input', () => {
  const tab = tabFromToolResult({
    name: 'generate',
    args: { ref: 'CAM', create: 'minimal', to: 'UPER', apl: ['speed=13.89 m/s'], comment: 'A CAM at 50 km/h' },
    output: JSON.stringify({ message: '_cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: null, to: 'UPER', data: '0202ab', apl: ['speed=13.89 m/s'] }),
    error: null,
  });
  expect(tab?.format).toBe('UPER');
  expect(tab?.content).toBe('0202ab');
  expect(tab?.info).toEqual({ resolvedRef: '_cam_v2_3:CAM', resolvedMessage: '_cam_v2_3', autoDetected: false });
  expect(tab?.originalInput).toBe('# A CAM at 50 km/h\n# generate ref=CAM create=MINIMAL to=UPER\n# apl speed=13.89 m/s');
});

test('envelope: convert with auto-detect; big integers in data keep every digit', () => {
  const data = '{"id":123456789012345678901234567890}';
  const tab = tabFromToolResult({
    name: 'convert',
    args: { payload: '0202ab', from: 'UPER', to: 'JER' },
    output: JSON.stringify({ message: '_cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: { header: '2:2', defaultOf: 'CAM' }, to: 'JER', data, apl: [] }),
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
    output: JSON.stringify({ message: '_mapem_v2', ref: '_mapem_v2:MAPEM', autoDetected: null, to: 'UPER', data: '{"map":{}}', apl: [], valid: true, bytes: 42 }),
    error: null,
  });
  expect(tab?.format).toBe('JER');
  expect(tab?.content.replace(/\s/g, '')).toBe('{"map":{}}');
  expect(tab?.info?.resolvedRef).toBe('_mapem_v2:MAPEM');
});

test('envelope: a failed read or read/modify open no tab', () => {
  const failed = JSON.stringify({ message: '_cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: null, to: 'JER', data: null, apl: [], failurePath: 'cam.header.stationId', failureBit: 16 });
  expect(tabFromToolResult({ name: 'convert', args: { from: 'UPER', to: 'JER' }, output: failed, error: null })).toBeNull();
  const read = JSON.stringify({ message: '_cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: null, apl: ['speed=13.89 m/s'] });
  expect(tabFromToolResult({ name: 'read', args: {}, output: read, error: null })).toBeNull();
});

test('envelope: a failure with error first in key order opens no tab; a bare type is not auto-detected', () => {
  const failed = JSON.stringify({ error: 'bad payload', message: '_cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: null, failurePath: 'header.stationId', failureBit: 19 });
  expect(tabFromToolResult({ name: 'generate', args: { ref: 'CAM' }, output: failed, error: null })).toBeNull();
  const ok = JSON.stringify({ message: '_cam_v2_3', ref: '_cam_v2_3:CAM', autoDetected: { defaultOf: 'CAM' }, to: 'UPER', data: 'uper:0202ab', apl: [] });
  const tab = tabFromToolResult({ name: 'generate', args: { ref: 'CAM', create: 'minimal', to: 'UPER' }, output: ok, error: null });
  expect(tab?.content).toBe('uper:0202ab');
  expect(tab?.info?.autoDetected).toBe(false);
});
