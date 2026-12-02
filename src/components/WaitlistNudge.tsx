import { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { joinWaitlist, HubError } from '@/services/hubClient';
import { analytics } from '@/services/analytics';
import { useAuth } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';

/** Set when the visitor closes the strip: it never shows again on this browser (the bell still works). */
const DISMISSED_KEY = 'v2x-waitlist-nudge-dismissed';

function dismissedBefore(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) != null;
  } catch {
    return false;
  }
}

/**
 * Small strip under a fresh result asking for an email for updates. Shown only after something worked
 * (the moment the tool has proven useful), never over the content, and gone for good once closed or joined.
 */
export function WaitlistNudge() {
  const { user } = useAuth();
  const joinedBefore = useUiStore((s) => s.waitlistJoined);
  const setWaitlistJoined = useUiStore((s) => s.setWaitlistJoined);
  const [hidden, setHidden] = useState(() => joinedBefore || dismissedBefore());
  const [joined, setJoined] = useState(false);
  const [email, setEmail] = useState(user?.email ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hidden) analytics.waitlistShown('result');
    // once per mount: the strip stays while the result tabs are open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // joined from the bell meanwhile: nothing left to ask
  if (hidden || (joinedBefore && !joined)) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // blocked storage: it just shows again next time
    }
    if (!joined) analytics.waitlistDismissed();
    setHidden(true);
  }

  async function submit() {
    const trimmed = email.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      await joinWaitlist(trimmed);
      try {
        localStorage.setItem('v2x-waitlist-joined', '1');
      } catch {
        // ignore
      }
      setJoined(true);
      setWaitlistJoined();
      analytics.waitlistJoined();
    } catch (e) {
      const message = e instanceof HubError ? e.message.replace(/ \(HTTP \d+\)$/, '') : 'Connection error. Please try again.';
      setError(message);
      analytics.waitlistFailed(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border bg-muted/40 px-3 py-2 text-sm">
      {joined ? (
        <p className="flex flex-1 items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          Thanks! We'll email you when something new ships.
        </p>
      ) : (
        <form
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <span className="text-muted-foreground">
            Want an email when new message types or API features ship?
          </span>
          <Input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy}
            aria-label="Email"
            className="h-8 w-56"
          />
          <Button type="submit" size="sm" disabled={busy || !email.trim()}>
            {busy ? 'Sending…' : 'Notify me'}
          </Button>
          {error && <span className="text-destructive">{error}</span>}
        </form>
      )}
      <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label="Close" onClick={dismiss}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
