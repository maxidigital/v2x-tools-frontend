import { useState } from 'react';
import { Bell, Code2, FileCode2, LayoutGrid, LogIn, LogOut, Menu, Settings, Ticket, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from './ThemeToggle';
import { RedeemDialog } from '@/components/auth/RedeemDialog';
import { MyModulesDialog } from '@/features/modules/MyModulesDialog';
import { analytics } from '@/services/analytics';
import { useAuth, type Plan } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';
import { allowNavigation } from '@/hooks/useReloadGuard';
import { leaveApp } from '@/lib/leaveApp';

// Single asn1click login, shared by all products (Lovable design + wired OAuth in v2x-connect-now).
// Bounces back here with #token via ?redirect=<origin>. Swap to asn1click.io/login once that's a
// direct custom domain (override via VITE_LOGIN_URL).
const CENTRAL_LOGIN_URL =
  import.meta.env.VITE_LOGIN_URL ?? 'https://asn1click.com/asn1click/login';

// The asn1click account app (account/dashboard) — a separate product surface under *.asn1click.com.
// Override with VITE_APP_URL.
const APP_URL = import.meta.env.VITE_APP_URL ?? 'https://app.asn1click.com';

// Product-level destinations: the asn1click landing (brand wordmark) and the sibling API tool.
const LANDING_URL = import.meta.env.VITE_LANDING_URL ?? 'https://asn1click.com';
const API_URL = import.meta.env.VITE_API_URL ?? 'https://asn1click.com/api';

/** Go to the central login and come back here (work in the converter is preserved). */
export function signIn() {
  analytics.loginClick();
  leaveApp(`${CENTRAL_LOGIN_URL}?redirect=${encodeURIComponent(window.location.origin)}`, { preserve: true });
}

const ACCOUNT_LINKS = [
  { href: `${APP_URL}/account`, label: 'Overview', icon: LayoutGrid },
  { href: `${APP_URL}/account/profile`, label: 'Profile', icon: User },
  { href: `${APP_URL}/account/settings`, label: 'Settings', icon: Settings },
] as const;

const PLAN_BADGE: Record<Plan, { label: string; variant: 'default' | 'primary' | 'success' }> = {
  FREE: { label: 'Free', variant: 'default' },
  BETA: { label: 'Beta', variant: 'success' },
  PRO: { label: 'Pro', variant: 'primary' },
  ORG: { label: 'Org', variant: 'primary' },
};

/**
 * Bell that (re)opens the welcome / waitlist dialog. Always there; while an anonymous visitor hasn't left
 * their email yet it carries a red "1", like a pending notification.
 */
function NotifyButton() {
  const { ready, isAuthenticated } = useAuth();
  const joined = useUiStore((s) => s.waitlistJoined);
  const setWelcomeOpen = useUiStore((s) => s.setWelcomeOpen);
  const pending = ready && !isAuthenticated && !joined;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={pending ? 'Get notified (1 pending)' : 'Get notified'}
          onClick={() => {
            setWelcomeOpen(true);
            analytics.waitlistShown('header');
          }}
        >
          <Bell />
          {pending && (
            <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white">
              1
            </span>
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {joined ? "You're on the list" : 'Get an email when something new ships'}
      </TooltipContent>
    </Tooltip>
  );
}

export function TopBar() {
  const { user, logout, isAuthenticated } = useAuth();
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [modulesOpen, setModulesOpen] = useState(false);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
      <div className="flex items-center gap-2.5">
        {/* Brand: the logo (kept) + the asn1click wordmark → product landing, then this tool's name. */}
        <a
          href={LANDING_URL}
          className="flex items-center gap-2.5 transition-opacity hover:opacity-80"
          aria-label="asn1click home"
        >
          <span className="grid h-7 w-7 place-items-center rounded-md bg-primary/15 text-primary">
            <Code2 className="h-4 w-4" />
          </span>
          <span className="text-base font-semibold tracking-tight">asn1click</span>
        </a>
        <span className="hidden text-sm font-medium text-muted-foreground sm:inline">Web Tools</span>
        <Badge variant="primary" className="ml-0.5 hidden sm:inline-flex">
          BETA
        </Badge>
      </div>

      <nav className="flex items-center gap-1">
        {/* Product switcher: sibling tools (the current one, Web Tools, is named in the brand). */}
        <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
          <a href={API_URL} target="_blank" rel="noreferrer">API</a>
        </Button>
        <Button variant="ghost" size="sm" asChild onClick={() => analytics.apiDocsClick()}>
          <a href="/doc/" target="_blank" rel="noreferrer">Docs</a>
        </Button>
        <NotifyButton />
        <ThemeToggle />

        {!isAuthenticated ? (
          <Button
            variant="outline"
            size="sm"
            onClick={signIn}
            aria-label="Sign in"
          >
            <LogIn className="h-4 w-4" />
            <span className="hidden sm:inline">Sign in</span>
          </Button>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="ml-1 grid h-8 w-8 place-items-center overflow-hidden rounded-full border border-border bg-secondary text-secondary-foreground"
                aria-label="Account menu"
              >
                {user?.pictureUrl ? (
                  <img src={user.pictureUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <div className="px-2 py-1.5">
                <p className="truncate text-sm font-medium">{user?.displayName ?? user?.email}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  {user && (
                    <Badge variant={PLAN_BADGE[user.plan].variant}>{PLAN_BADGE[user.plan].label}</Badge>
                  )}
                  {user?.organization && (
                    <span className="truncate text-xs text-muted-foreground">{user.organization.name}</span>
                  )}
                </div>
              </div>
              <DropdownMenuSeparator />
              {ACCOUNT_LINKS.map(({ href, label, icon: Icon }) => (
                <DropdownMenuItem key={href} asChild>
                  <a href={href} onClick={() => allowNavigation()}>
                    <Icon className="mr-2 h-4 w-4" />
                    {label}
                  </a>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              {user?.plan === 'FREE' && (
                <DropdownMenuItem onSelect={() => setRedeemOpen(true)}>
                  <Ticket className="mr-2 h-4 w-4" />
                  Redeem invite code
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => logout()}>
                <LogOut className="mr-2 h-4 w-4" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* Work menu (the avatar is for the account): the user's own things in the web tools. */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="ml-1" aria-label="Menu">
              <Menu />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onSelect={() => setModulesOpen(true)}>
              <FileCode2 className="mr-2 h-4 w-4" />
              My modules
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>

      <RedeemDialog open={redeemOpen} onOpenChange={setRedeemOpen} />
      <MyModulesDialog open={modulesOpen} onOpenChange={setModulesOpen} />
    </header>
  );
}
