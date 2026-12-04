import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  Bell,
  Bot,
  Code2,
  FileCode2,
  FileInput,
  GitBranch,
  HelpCircle,
  Home,
  Info,
  LifeBuoy,
  LogIn,
  LogOut,
  Mail,
  Map as MapIcon,
  Menu,
  Newspaper,
  Plug,
  Settings,
  Shield,
  Shuffle,
  Sparkles,
  Sparkle,
  Ticket,
  User,
  UserCog,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu';
import { CHANGELOG_URL, FAQ_URL } from './Footer';
import { ThemeToggle } from './ThemeToggle';
import { RedeemDialog } from '@/components/auth/RedeemDialog';
import { MyModulesDialog } from '@/features/modules/MyModulesDialog';
import { analytics } from '@/services/analytics';
import { useAuth, type Plan } from '@/stores/useAuthStore';
import { useUiStore, type InputMode } from '@/stores/useUiStore';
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

const BLOG_URL = import.meta.env.VITE_BLOG_URL ?? 'https://asn1click.com/blog';
const ROADMAP_URL = '/doc/roadmap.html';
const PRIVACY_URL = '/doc/privacy.html';
const MCP_URL = '/doc/mcp.html';
const CONTACT_URL = '/contact.html';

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

/** An external or docs link inside a menu (new tab). */
function LinkItem({ href, icon: Icon, children }: { href: string; icon: typeof Home; children: ReactNode }) {
  return (
    <DropdownMenuItem asChild>
      <a href={href} target="_blank" rel="noreferrer">
        <Icon className="mr-2 h-4 w-4" />
        {children}
      </a>
    </DropdownMenuItem>
  );
}

/**
 * Left ☰: shortcuts, like GitHub's navigation drawer. The web tools' modes (also in the rail) and the other
 * asn1click places.
 */
function NavMenu() {
  const setInputMode = useUiStore((s) => s.setInputMode);
  const mode = (m: InputMode) => () => setInputMode(m);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="-ml-2" aria-label="Navigation">
          <Menu />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>Web Tools</DropdownMenuLabel>
        <DropdownMenuItem onSelect={mode('ask')}>
          <Sparkles className="mr-2 h-4 w-4" /> Ask AI
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={mode('paste')}>
          <FileInput className="mr-2 h-4 w-4" /> Convert
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={mode('generate')}>
          <Shuffle className="mr-2 h-4 w-4" /> Generate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>asn1click</DropdownMenuLabel>
        <LinkItem href={LANDING_URL} icon={Home}>Home</LinkItem>
        <LinkItem href={API_URL} icon={Code2}>API</LinkItem>
        <LinkItem href={MCP_URL} icon={Plug}>MCP for AI assistants</LinkItem>
        <LinkItem href="/doc/" icon={BookOpen}>Docs</LinkItem>
        <LinkItem href={BLOG_URL} icon={Newspaper}>Blog</LinkItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Right: the user's menu, ordered like Claude's account menu: who you are; your things (modules, versions,
 * settings, help); plan + learn more; account + log out. Anonymous visitors get the same menu (minus the
 * account part) behind a plain user icon, next to Sign in.
 */
function UserMenu({ onModules, onRedeem }: { onModules: () => void; onRedeem: () => void }) {
  const { user, logout, isAuthenticated } = useAuth();
  const openSettings = useUiStore((s) => s.openSettings);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="ml-1 grid h-8 w-8 place-items-center overflow-hidden rounded-full border border-border bg-secondary text-secondary-foreground"
          aria-label="User menu"
        >
          {user?.pictureUrl ? (
            <img src={user.pictureUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <User className="h-4 w-4" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {isAuthenticated ? (
          <div className="px-2 py-1.5">
            <p className="truncate text-sm font-medium">{user?.displayName ?? user?.email}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            <div className="mt-1.5 flex items-center gap-1.5">
              {user && <Badge variant={PLAN_BADGE[user.plan].variant}>{PLAN_BADGE[user.plan].label}</Badge>}
              {user?.organization && (
                <span className="truncate text-xs text-muted-foreground">{user.organization.name}</span>
              )}
            </div>
          </div>
        ) : (
          <DropdownMenuItem onSelect={signIn}>
            <LogIn className="mr-2 h-4 w-4" /> Sign in
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onModules}>
          <FileCode2 className="mr-2 h-4 w-4" /> My modules
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openSettings('conversion')}>
          <GitBranch className="mr-2 h-4 w-4" /> Message versions
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openSettings()}>
          <Settings className="mr-2 h-4 w-4" /> Settings
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <LifeBuoy className="mr-2 h-4 w-4" /> Get help
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-48">
            <LinkItem href={FAQ_URL} icon={HelpCircle}>FAQ</LinkItem>
            <LinkItem href={CONTACT_URL} icon={Mail}>Contact us</LinkItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        {user?.plan === 'FREE' && (
          <DropdownMenuItem onSelect={onRedeem}>
            <Ticket className="mr-2 h-4 w-4" /> Redeem invite code
          </DropdownMenuItem>
        )}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Info className="mr-2 h-4 w-4" /> Learn more
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-48">
            <LinkItem href="/doc/" icon={BookOpen}>Docs</LinkItem>
            <LinkItem href={API_URL} icon={Code2}>API</LinkItem>
            <LinkItem href={MCP_URL} icon={Bot}>MCP</LinkItem>
            <LinkItem href={CHANGELOG_URL} icon={Sparkle}>What&apos;s new</LinkItem>
            <LinkItem href={ROADMAP_URL} icon={MapIcon}>Roadmap</LinkItem>
            <LinkItem href={PRIVACY_URL} icon={Shield}>Privacy</LinkItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {isAuthenticated && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a href={`${APP_URL}/account`} onClick={() => allowNavigation()}>
                <UserCog className="mr-2 h-4 w-4" /> Account
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => logout()}>
              <LogOut className="mr-2 h-4 w-4" /> Log out
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TopBar() {
  const { isAuthenticated } = useAuth();
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [modulesOpen, setModulesOpen] = useState(false);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
      <div className="flex items-center gap-2.5">
        <NavMenu />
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
        <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex" onClick={() => analytics.apiDocsClick()}>
          <a href="/doc/" target="_blank" rel="noreferrer">Docs</a>
        </Button>
        <NotifyButton />
        <ThemeToggle />
        {!isAuthenticated && (
          <Button variant="outline" size="sm" onClick={signIn} aria-label="Sign in">
            <LogIn className="h-4 w-4" />
            <span className="hidden sm:inline">Sign in</span>
          </Button>
        )}
        <UserMenu onModules={() => setModulesOpen(true)} onRedeem={() => setRedeemOpen(true)} />
      </nav>

      <RedeemDialog open={redeemOpen} onOpenChange={setRedeemOpen} />
      <MyModulesDialog open={modulesOpen} onOpenChange={setModulesOpen} />
    </header>
  );
}
