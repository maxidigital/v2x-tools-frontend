import { FAQ_URL, CHANGELOG_URL } from '@/components/layout/Footer';
import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { joinWaitlist, HubError } from '@/services/hubClient';
import { analytics } from '@/services/analytics';
import { useAuth } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';

/** Set once the visitor leaves their email (also read by useUiStore and WaitlistNudge). */
const JOINED_KEY = 'v2x-waitlist-joined';

function write(storage: () => Storage, key: string): void {
  try {
    storage().setItem(key, '1');
  } catch {
    // private mode / blocked storage: the screen just shows again next time
  }
}

/**
 * Updates sign-up dialog, opened from the bell in the TopBar. Since 2026-12-02 it no longer opens on entry:
 * the ask moved to a strip under the first result (WaitlistNudge), after the tool has proven useful.
 */
export function WelcomeDialog() {
  const { user } = useAuth();
  const open = useUiStore((s) => s.welcomeOpen);
  const setOpen = useUiStore((s) => s.setWelcomeOpen);
  const setWaitlistJoined = useUiStore((s) => s.setWaitlistJoined);
  const joinedBefore = useUiStore((s) => s.waitlistJoined);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Reopened from the bell after signing up earlier: straight to the thank-you state.
  const [joined, setJoined] = useState(joinedBefore);

  // Signed-in users opening it from the bell: start from their account email.
  useEffect(() => {
    if (open && user?.email) setEmail((e) => e || user.email!);
  }, [open, user?.email]);

  function close() {
    if (!joined) analytics.waitlistDismissed();
    setOpen(false);
  }

  async function submit() {
    const trimmed = email.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      await joinWaitlist(trimmed);
      write(() => localStorage, JOINED_KEY);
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
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      {/* A stray click outside must not throw the form away: only the buttons, X or Esc close it. */}
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Get asn1click updates</DialogTitle>
          <DialogDescription className="pt-1 leading-relaxed">
            An email when something new ships: new message types and versions, API and MCP features.
            Only then, no newsletter.
          </DialogDescription>
          <p className="pt-1 text-xs text-muted-foreground">
            New here? Read the{' '}
            <a href={FAQ_URL} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              FAQ
            </a>{' '}
            or see{' '}
            <a href={CHANGELOG_URL} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              what's new
            </a>
            .
          </p>
        </DialogHeader>

        {joined ? (
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              Thanks! We'll email you when something new ships.
            </p>
            <Button onClick={close}>Continue to the tool</Button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Input
              autoFocus
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
              aria-label="Email"
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={busy || !email.trim()}>
              {busy ? 'Sending…' : 'Notify me'}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={close}>
              Continue to the tool
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
