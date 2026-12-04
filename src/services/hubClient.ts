import type { Compat, ConvertRequest, GenerateRequest, MessageVersionRow, ResolvedInfo } from '@/types';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Same-origin client for the hub (`/api/*`). In prod Caddy proxies these to the
 * v2x-tools-hub service; in dev Vite proxies to VITE_API_TARGET (see vite.config.ts).
 */
const BASE = import.meta.env.VITE_API_BASE ?? '';

/**
 * Identity headers. The hub derives the userId + plan from this Bearer token (the JWT minted by
 * v2x-tools-users) and ignores any client-set X-User-Id. No token → the hub treats us as anonymous
 * (userId 0 / public scope), so we send nothing.
 */
function authHeaders(): Record<string, string> {
  const token = useAuthStore.getState().token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export class HubError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = 'HubError';
  }
}

/**
 * Build a human-readable error from an ALREADY-READ response body (never re-reads the Response — a body
 * can only be read once; re-reading returns empty and silently loses the server's real message, which is
 * how a precise hub error like {"error":"no saved message: cam_v2"} used to surface as a generic toast).
 * Prefers the hub's `{error}` field, then a short plain-text body, else the fallback + HTTP status.
 */
function parseError(text: string, status: number, fallback: string): string {
  const trimmed = text.trim();
  if (trimmed) {
    try {
      const json = JSON.parse(trimmed);
      if (json?.error) return `${String(json.error)} (HTTP ${status})`;
    } catch {
      // not JSON — fall through to the raw body
    }
    if (trimmed.length <= 300) return `${trimmed} (HTTP ${status})`;
  }
  return `${fallback} (HTTP ${status})`;
}

function looksLikeDecodeError(text: string): boolean {
  return /^Error:|Message could not be decoded/i.test(text.trim());
}

function compatHeader(compat?: Compat): Record<string, string> {
  return compat && compat !== 'standard' ? { 'X-Compat': compat } : {};
}

/** The definition the hub used, from its response headers. */
function resolvedInfo(res: Response): ResolvedInfo {
  const c = res.headers.get('X-Compat');
  return {
    resolvedRef: res.headers.get('X-Resolved-Ref') ?? undefined,
    resolvedMessage: res.headers.get('X-Resolved-Message') ?? undefined,
    autoDetected: res.headers.get('X-Auto-Detected') === 'true',
    compat: c === 'asn1c' || c === 'standard' ? c : undefined,
    unwrapped: res.headers.get('X-Unwrapped') ?? undefined,
  };
}

export interface ConvertResult {
  text: string;
  info: ResolvedInfo;
}

/** POST /api/convert — body is the raw payload; format flows via headers. */
export async function convert({ payload, from, to, ref, compat }: ConvertRequest): Promise<ConvertResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'text/plain',
    'X-From': from,
    'X-To': to,
    ...compatHeader(compat),
    ...authHeaders(),
  };
  if (ref) headers['X-Ref'] = ref;

  const res = await fetch(`${BASE}/api/convert`, { method: 'POST', headers, body: payload });
  const text = await res.text();

  if (!res.ok) {
    const fallback = res.status === 400 ? 'Bad request — check your input' : 'Conversion failed';
    throw new HubError(parseError(text, res.status, fallback), res.status);
  }
  if (looksLikeDecodeError(text)) throw new HubError(text.trim());
  return { text, info: resolvedInfo(res) };
}

/** GET /api/messages — name → how its version is called ("CAM 2.3.1 (ETSI TS 103 900)"), for the selectors. */
export async function messageLabels(): Promise<Record<string, string>> {
  const res = await fetch(`${BASE}/api/messages`, { headers: authHeaders() });
  if (!res.ok) throw new HubError('Could not load the messages', res.status);
  const data = (await res.json()) as { name?: unknown; version?: unknown }[];
  const out: Record<string, string> = {};
  for (const m of Array.isArray(data) ? data : [])
    if (typeof m.name === 'string' && typeof m.version === 'string') out[m.name] = m.version;
  return out;
}

/** GET /api/messages/versions — per header identity: the versions, the public default and the user's own. */
export async function messageVersions(): Promise<MessageVersionRow[]> {
  const res = await fetch(`${BASE}/api/messages/versions`, { headers: authHeaders() });
  const text = await res.text();
  if (!res.ok) throw new HubError(parseError(text, res.status, 'Could not load the versions'), res.status);
  const data = JSON.parse(text);
  return (Array.isArray(data) ? data : (data?.identities ?? [])) as MessageVersionRow[];
}

/** POST /api/messages/default — a logged-in user picks the version auto-detect uses for one identity. */
export async function setMessageDefault(identity: string, name: string): Promise<void> {
  const res = await fetch(`${BASE}/api/messages/default`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ identity, name }),
  });
  if (!res.ok) throw new HubError(parseError(await res.text(), res.status, 'Could not set the default'), res.status);
}

/** DELETE /api/messages/default — back to the public default for one identity. */
export async function clearMessageDefault(identity: string): Promise<void> {
  const res = await fetch(`${BASE}/api/messages/default?identity=${encodeURIComponent(identity)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new HubError(parseError(await res.text(), res.status, 'Could not reset the default'), res.status);
}

/** POST /api/generate — returns the generated payload text. */
export async function generate({ ref, format, content, compat }: GenerateRequest): Promise<string> {
  const res = await fetch(`${BASE}/api/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Ref': ref,
      ...compatHeader(compat),
      ...authHeaders(),
    },
    body: JSON.stringify({ format, content }),
  });
  const text = await res.text();
  if (!res.ok) throw new HubError(parseError(text, res.status, 'Generation failed'), res.status);
  return text;
}


/** POST /api/waitlist — welcome screen: "tell me when the site is fully working". */
export async function joinWaitlist(email: string): Promise<void> {
  const res = await fetch(`${BASE}/api/waitlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new HubError(parseError(await res.text(), res.status, 'Could not save your email'), res.status);
}

// ── My modules: the user's own ASN.1 modules (upload in parts, list, delete) ──────────────────────────────

/** A stored module as GET /api/modules lists it. */
export interface StoredModule {
  id: number;
  moduleId: string;
  oid: string;
  elementCount: number;
  uploadedAt: string;
  scope: 'public' | 'private';
}

/** The pending upload (staging folder): what arrived, what is still missing, errors; `saved` once stored. */
export interface UploadStatus {
  staged: string[];
  missing: { module: string; oid: string; importedBy: string[] }[];
  errors: string[];
  saved: { moduleName: string; oid: string; status: string; error?: string }[];
  complete: boolean;
}

/** GET /api/modules — only the user's own (private) modules, newest first. */
export async function myModules(): Promise<StoredModule[]> {
  const res = await fetch(`${BASE}/api/modules?sort=uploaded`, { headers: authHeaders() });
  const text = await res.text();
  if (!res.ok) throw new HubError(parseError(text, res.status, 'Could not load your modules'), res.status);
  return (JSON.parse(text) as StoredModule[]).filter((m) => m.scope === 'private').reverse();
}

/** GET /api/modules/upload — the pending upload. */
export async function uploadStatus(): Promise<UploadStatus> {
  const res = await fetch(`${BASE}/api/modules/upload`, { headers: authHeaders() });
  const text = await res.text();
  if (!res.ok) throw new HubError(parseError(text, res.status, 'Could not load the pending upload'), res.status);
  return JSON.parse(text) as UploadStatus;
}

/** POST /api/modules/upload — stages one file; stores everything once nothing is missing. */
export async function uploadModule(content: string): Promise<UploadStatus> {
  const res = await fetch(`${BASE}/api/modules/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain', ...authHeaders() },
    body: content,
  });
  const text = await res.text();
  if (!res.ok) throw new HubError(parseError(text, res.status, 'Upload failed'), res.status);
  return JSON.parse(text) as UploadStatus;
}

/** DELETE /api/modules/upload — drops one staged module, or the whole pending upload. */
export async function discardStaged(module?: string): Promise<UploadStatus> {
  const q = module ? `?module=${encodeURIComponent(module)}` : '';
  const res = await fetch(`${BASE}/api/modules/upload${q}`, { method: 'DELETE', headers: authHeaders() });
  const text = await res.text();
  if (!res.ok) throw new HubError(parseError(text, res.status, 'Could not discard'), res.status);
  return JSON.parse(text) as UploadStatus;
}

/** DELETE /api/modules/{id} — deletes one of the user's own stored modules. */
export async function deleteMyModule(id: number): Promise<void> {
  const res = await fetch(`${BASE}/api/modules/${id}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) throw new HubError(parseError(await res.text(), res.status, 'Could not delete the module'), res.status);
}
