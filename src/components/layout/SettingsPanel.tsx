import { useEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { Binary, MessageSquare, Minus, Moon, Palette, Plus, Rows3, Settings as SettingsIcon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { setTheme, useTheme } from '@/hooks/useTheme';
import { FONT_DEFAULT, useFontSize } from '@/hooks/useFontSize';
import { useConverterStore } from '@/stores/useConverterStore';
import { useChatStore } from '@/features/chat/useChatStore';
import { MessageVersionsTable } from '@/features/converter/components/VersionsDialog';
import { COMPAT_OPTIONS, type Format } from '@/types';
import type { SettingsSection } from '@/stores/useUiStore';

/** The formats the chat can show generated messages in (same list as the chat's own selector). */
const CHAT_FORMATS: { value: Format; label: string; hint: string; isDefault?: boolean }[] = [
  { value: 'JER', label: 'JSON (JER)', hint: 'Readable', isDefault: true },
  { value: 'XER', label: 'XML (XER)', hint: 'For XML tooling' },
  { value: 'UPER', label: 'UPER (hex)', hint: 'The bytes on the air' },
];

type SectionId = SettingsSection;

const SECTIONS: { id: SectionId; label: string; saved: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: 'theme', label: 'Theme', saved: 'Saved in this browser.', icon: Palette },
  { id: 'chat', label: 'Chat preferences', saved: 'Saved in this browser.', icon: MessageSquare },
  { id: 'conversion', label: 'Conversion', saved: 'Encoding rules: saved in this browser. Message versions: saved in your account (signed in only).', icon: Binary },
  { id: 'results', label: 'Results', saved: 'Saved in this browser.', icon: Rows3 },
];

function Group({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b border-border pb-6 last:border-0">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** One option of a group, selected or not (like a segmented control). */
function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'flex-1 rounded-md border px-4 py-3 text-left text-sm transition-colors',
        selected ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'
      )}
    >
      {children}
    </button>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', on ? 'bg-primary' : 'bg-muted-foreground/30')}
    >
      <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}

function ThemeSection() {
  const { theme } = useTheme();
  return (
    <Group title="Theme" hint="How the web tools look in this browser. Your account's theme is applied when you sign in.">
      <div className="flex gap-3">
        <Choice selected={theme === 'light'} onClick={() => setTheme('light')}>
          <Sun className="mb-1 h-4 w-4" /> Light
        </Choice>
        <Choice selected={theme === 'dark'} onClick={() => setTheme('dark')}>
          <Moon className="mb-1 h-4 w-4" /> Dark
        </Choice>
      </div>
    </Group>
  );
}

function ChatSection() {
  const { displayFormat, setDisplayFormat, alwaysSendInputResult, setAlwaysSendInputResult, showSuggestions, setShowSuggestions } =
    useChatStore();
  return (
    <>
      <Group title="Show generated messages as" hint="The format of the messages the AI generates or changes. You can also ask for another one in the chat.">
        <div className="flex flex-col gap-2 sm:flex-row">
          {CHAT_FORMATS.map((f) => (
            <Choice key={f.value} selected={displayFormat === f.value} onClick={() => setDisplayFormat(f.value)}>
              <span className="flex items-center gap-2 font-medium text-foreground">
                {f.label}
                {f.isDefault && (
                  <span className="rounded border border-border px-1.5 py-px text-[10px] font-normal uppercase tracking-wide text-muted-foreground">
                    Default
                  </span>
                )}
              </span>
              <span className="block text-xs text-muted-foreground">{f.hint}</span>
            </Choice>
          ))}
        </div>
      </Group>
      <Group title="Send the input and the open result">
        <div className="flex items-start justify-between gap-6">
          <p className="text-sm text-muted-foreground">
            Send what's in the input editor and the selected result tab with every message, so you can ask about them
            without pasting. Off: send them only when you click "+ Send … with this message".
          </p>
          <Toggle on={alwaysSendInputResult} onChange={setAlwaysSendInputResult} label="Send the input and the open result with every message" />
        </div>
      </Group>
      <Group title="Follow-up suggestions">
        <div className="flex items-start justify-between gap-6">
          <p className="text-sm text-muted-foreground">
            Show the suggested next questions under each answer. Clicking one puts it in the message box.
          </p>
          <Toggle on={showSuggestions} onChange={setShowSuggestions} label="Show follow-up suggestions" />
        </div>
      </Group>
    </>
  );
}

function ConversionSection() {
  const { compat, setCompat } = useConverterStore();
  return (
    <>
      <Group title="Encoding rules" hint="How UPER is encoded and decoded.">
        <div className="flex flex-col gap-2">
          {COMPAT_OPTIONS.map((o) => (
            <Choice key={o.value} selected={compat === o.value} onClick={() => setCompat(o.value)}>
              <span className="block font-medium text-foreground">{o.label}</span>
              <span className="block text-xs text-muted-foreground">{o.hint}</span>
            </Choice>
          ))}
        </div>
      </Group>
      <Group title="Message versions">
        <MessageVersionsTable />
      </Group>
    </>
  );
}

function ResultsSection() {
  const font = useFontSize();
  return (
    <Group title="Text size" hint="Of the result tabs. Also with − / + on the results bar.">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" onClick={font.decrease} disabled={!font.canDecrease} aria-label="Smaller">
          <Minus className="h-4 w-4" />
        </Button>
        <span className="w-14 text-center font-mono text-sm">{font.size}px</span>
        <Button variant="outline" size="icon" onClick={font.increase} disabled={!font.canIncrease} aria-label="Larger">
          <Plus className="h-4 w-4" />
        </Button>
        {font.size !== FONT_DEFAULT && (
          <Button variant="ghost" size="sm" onClick={font.reset}>
            Reset ({FONT_DEFAULT}px)
          </Button>
        )}
      </div>
      <pre className="rounded-md border border-border bg-background p-3 font-mono" style={{ fontSize: font.size }}>
        {'{ "header": { "protocolVersion": 2, "messageId": 2 } }'}
      </pre>
    </Group>
  );
}

/**
 * Settings of this browser, as a right-hand panel (NetBeans-style tab): every section one below the other; it
 * scrolls to `section` when that changes (e.g. "Message versions" in the user menu → conversion).
 * (Account settings live in the account app.)
 */
export function SettingsPanel({ section }: { section: SectionId }) {
  const refs = useRef<Partial<Record<SectionId, HTMLElement | null>>>({});
  useEffect(() => {
    refs.current[section]?.scrollIntoView({ block: 'start' });
  }, [section]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-border px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <SettingsIcon className="h-3.5 w-3.5" /> Settings
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-10 p-5">
          {SECTIONS.map(({ id, label, saved, icon: Icon }) => (
            <section key={id} ref={(el) => (refs.current[id] = el)} className="scroll-mt-4">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Icon className="h-4 w-4 text-primary" /> {label}
              </h2>
              <p className="mb-5 text-xs text-muted-foreground">{saved}</p>
              <div className="space-y-6">
                {id === 'theme' && <ThemeSection />}
                {id === 'chat' && <ChatSection />}
                {id === 'conversion' && <ConversionSection />}
                {id === 'results' && <ResultsSection />}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
