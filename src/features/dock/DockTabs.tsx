import type { ComponentType } from 'react';
import { FileCode2, Rows3, Settings, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { DockId } from '@/stores/useUiStore';
import { closeDock, selectDock } from './dock';

const META: Record<DockId, { label: string; icon: ComponentType<{ className?: string }> }> = {
  results: { label: 'Results', icon: Rows3 },
  settings: { label: 'Settings', icon: Settings },
  modules: { label: 'Modules', icon: FileCode2 },
};

/**
 * The panels' tabs. Vertical (NetBeans-style, text turned) on the right edge of wide screens; a horizontal strip on
 * narrow ones. Results can't be closed (it goes with its last result); tool panels have a ×.
 */
export function DockTabs({
  tabs,
  active,
  open,
  vertical,
}: {
  tabs: DockId[];
  active: DockId;
  /** The panel is showing (not collapsed): the active tab is highlighted. */
  open: boolean;
  vertical: boolean;
}) {
  if (!tabs.length) return null;
  return (
    <div
      role="tablist"
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      className={cn(
        'flex shrink-0 bg-background',
        vertical ? 'w-8 flex-col gap-1 border-l border-border py-2' : 'h-9 items-stretch gap-1 overflow-x-auto border-b border-border px-1'
      )}
    >
      {tabs.map((id) => {
        const { label, icon: Icon } = META[id];
        const current = open && id === active;
        return (
          <div
            key={id}
            className={cn(
              'group relative flex items-center rounded-sm text-xs font-medium transition-colors',
              vertical ? 'flex-col' : 'flex-row',
              current ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
          >
            <button
              type="button"
              role="tab"
              aria-selected={current}
              title={current ? `Hide ${label}` : label}
              onClick={() => selectDock(id)}
              className={cn('flex items-center gap-1.5', vertical ? 'flex-col px-1.5 pb-1 pt-2' : 'px-2')}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span style={vertical ? { writingMode: 'vertical-rl' } : undefined}>{label}</span>
            </button>
            {id !== 'results' && (
              <button
                type="button"
                aria-label={`Close ${label}`}
                title={`Close ${label}`}
                onClick={() => closeDock(id)}
                className={cn('grid place-items-center rounded-sm hover:bg-foreground/10', vertical ? 'mb-1 h-5 w-5' : 'mr-1 h-5 w-5')}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
