/** Wire encodings supported by the hub codec. */
export type Format = 'UPER' | 'WER' | 'XER' | 'JER';

export const FORMATS: Format[] = ['UPER', 'WER', 'XER', 'JER'];

/** Human labels (JER≈JSON / X.697, XER≈XML / X.693). */
export const FORMAT_LABELS: Record<Format, string> = {
  UPER: 'UPER',
  WER: 'WER',
  XER: 'XER (XML)',
  JER: 'JER (JSON)',
};

/** What a generated sample contains (hub `content`). */
export type GenerateContent = 'MINIMAL' | 'RANDOM' | 'FULL';

export const GENERATE_CONTENTS: { value: GenerateContent; label: string; hint: string }[] = [
  { value: 'MINIMAL', label: 'Minimal', hint: 'Only the mandatory fields, with minimal values' },
  { value: 'RANDOM', label: 'Random', hint: 'A typical message: random optional fields, short lists and strings' },
  { value: 'FULL', label: 'Full', hint: 'Every optional field present once: each field of the schema appears' },
];

/**
 * Built-in ETSI ITS messages (X-Ref): a system message is named like its module, capitalised (_Cam_v2 ↔ _cam_v2).
 * The order of the selector; the labels are a fallback for the hub's own `version` (GET /api/messages).
 */
export interface MessageType {
  ref: string;
  label: string;
}

export const MESSAGE_TYPES: MessageType[] = [
  { ref: '_Cam_v2_3', label: 'CAM 2.3.1 (ETSI TS 103 900)' },
  { ref: '_Cam_v2', label: 'CAM (ETSI EN 302 637-2 v1.4.1)' },
  { ref: '_Denm_v2_3', label: 'DENM 2.3.1 (ETSI TS 103 831)' },
  { ref: '_Denm_v2_2', label: 'DENM 2.2.1 (ETSI TS 103 831)' },
  { ref: '_Cpm_v1_1', label: 'CPM 2.1.1 (ETSI TS 103 324)' },
  { ref: '_Vam_v3_1', label: 'VAM 2.3.1 (ETSI TS 103 300-3)' },
  { ref: '_Mapem_v2', label: 'MAPEM v2 (ETSI TS 103 301)' },
  { ref: '_Spatem_v2', label: 'SPATEM v2 (ETSI TS 103 301)' },
  { ref: '_Srem_v2', label: 'SREM v2 (ETSI TS 103 301)' },
  { ref: '_Ssem_v2', label: 'SSEM v2 (ETSI TS 103 301)' },
  { ref: '_Ivim_v2', label: 'IVIM v2 (ETSI TS 103 301)' },
];

/**
 * Encoding rules. `standard` = X.691 as written. `asn1c` = like asn1c-based stacks (Vanetza), which depart from
 * X.691 in a few constraints (extension additions such as PathPredicted, CAM extension container ids).
 * Sent as the hub's X-Compat header.
 */
export type Compat = 'standard' | 'asn1c';

export const COMPAT_OPTIONS: { value: Compat; label: string; hint: string }[] = [
  { value: 'standard', label: 'X.691 standard', hint: 'As the standard says (ObjSys, asn1tools)' },
  { value: 'asn1c', label: 'asn1c / Vanetza', hint: 'Like asn1c-based stacks (Vanetza), which differ in a few constraints' },
];

/** Which definition the hub used (its X-Resolved-* / X-Auto-Detected / X-Compat response headers). */
export interface ResolvedInfo {
  resolvedRef?: string;
  resolvedMessage?: string;
  autoDetected: boolean;
  compat?: Compat;
  /** The capture layers taken off a pasted packet (X-Unwrapped), e.g. "GeoNetworking (SHB); IEEE 1609.2 signed (psid 36); BTP-B port 2001 (CAM)". */
  unwrapped?: string;
}

/** GET /api/messages/versions: one row per V2X header identity ("2v2" = messageId v protocolVersion). */
export interface MessageVersionRow {
  identity: string;
  versions: { name: string; module: string; rootElement: string; description?: string; version?: string; scope: string }[];
  publicDefault: string | null;
  userDefault: string | null;
  effective: string | null;
}

export interface ConvertRequest {
  payload: string;
  from: Format;
  to: Format;
  /** Optional message/type ref; omitted → hub auto-detects from the ITS header. */
  ref?: string;
  compat?: Compat;
}

export interface GenerateRequest {
  ref: string;
  format: Format;
  content: GenerateContent;
  compat?: Compat;
}

/** One output tab in the right panel. Mirrors the legacy TabManager model. */
export interface ResultTab {
  id: string;
  format: Format;
  content: string;
  originalInput: string;
  timestamp: string;
  number: number;
  customName?: string;
  /** Which definition decoded it (absent for same-format echoes). */
  info?: ResolvedInfo;
}
