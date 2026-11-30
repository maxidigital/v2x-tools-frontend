import type { ReactNode } from 'react';
import { Minus, Moon, Plus, Sun } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { setTheme, useTheme } from '@/hooks/useTheme';
import { FONT_DEFAULT, useFontSize } from '@/hooks/useFontSize';
import { useConverterStore } from '@/stores/useConverterStore';
import { COMPAT_OPTIONS } from '@/types';

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-sm font-medium">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** A row of options, one selected (like a segmented control). */
function Choice({ selected, onClick, children, title }: { selected: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={selected}
      className={cn(
        'flex-1 rounded-md border px-3 py-2 text-left text-xs transition-colors',
        selected ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'
      )}
    >
      {children}
    </button>
  );
}

/** Settings of this browser: theme, encoding rules, result text size. (Account settings live in the account app.) */
export function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { theme } = useTheme();
  const { compat, setCompat } = useConverterStore();
  const font = useFontSize();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Saved in this browser.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <Section title="Theme">
            <div className="flex gap-2">
              <Choice selected={theme === 'light'} onClick={() => setTheme('light')}>
                <Sun className="mr-1.5 inline h-3.5 w-3.5" /> Light
              </Choice>
              <Choice selected={theme === 'dark'} onClick={() => setTheme('dark')}>
                <Moon className="mr-1.5 inline h-3.5 w-3.5" /> Dark
              </Choice>
            </div>
          </Section>

          <Section title="Encoding rules" hint="How UPER is encoded and decoded.">
            <div className="flex flex-col gap-2">
              {COMPAT_OPTIONS.map((o) => (
                <Choice key={o.value} selected={compat === o.value} onClick={() => setCompat(o.value)}>
                  <span className="block font-medium text-foreground">{o.label}</span>
                  <span className="block text-muted-foreground">{o.hint}</span>
                </Choice>
              ))}
            </div>
          </Section>

          <Section title="Result text size">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={font.decrease} disabled={!font.canDecrease} aria-label="Smaller">
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-12 text-center font-mono text-sm">{font.size}px</span>
              <Button variant="outline" size="icon" onClick={font.increase} disabled={!font.canIncrease} aria-label="Larger">
                <Plus className="h-4 w-4" />
              </Button>
              {font.size !== FONT_DEFAULT && (
                <Button variant="ghost" size="sm" onClick={font.reset}>
                  Reset
                </Button>
              )}
            </div>
          </Section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
