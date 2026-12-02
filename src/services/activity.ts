/**
 * Tells the developer (Telegram, via hub POST /api/activity) that a visitor got a result. Metadata only, never the
 * payload. Skipped on the developer's own browsers (localStorage `umami.disabled`, the same flag that keeps them out
 * of Umami) and anywhere but the production host (dev servers, previews). Fire and forget: never breaks the app.
 */
const BASE = import.meta.env.VITE_API_BASE ?? '';
const PROD_HOST = 'tools.asn1click.com';

type Kind = 'convert' | 'convert_failed' | 'generate' | 'generate_failed' | 'chat';

export function reportActivity(kind: Kind, detail: Record<string, string | number | boolean | null | undefined> = {}): void {
  try {
    if (location.hostname !== PROD_HOST) return;
    if (localStorage.getItem('umami.disabled')) return;
    void fetch(`${BASE}/api/activity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, ...detail }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // blocked storage or fetch: nothing to report
  }
}
