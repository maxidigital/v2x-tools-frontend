import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { useConverterStore } from '@/stores/useConverterStore';
import type { ResultTab } from '@/types';

function TabButton({ tab, active }: { tab: ResultTab; active: boolean }) {
  const { setActiveTab, closeTab, closeOthers, closeAll, renameTab } = useConverterStore();
  // Blinks if it was just added (also the first tab, whose strip mounts with it); restored tabs don't.
  const [isNew] = useState(() => {
    const last = useConverterStore.getState().lastAdded;
    return last?.id === tab.id && Date.now() - last.at < 1500;
  });
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const title = tab.customName ?? `${tab.format} ${tab.timestamp}`;

  const commit = () => {
    const v = draft.trim();
    if (v) renameTab(tab.id, v);
    setEditing(false);
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={ref}
          role="tab"
          aria-selected={active}
          onClick={() => setActiveTab(tab.id)}
          onDoubleClick={() => {
            setDraft(title);
            setEditing(true);
          }}
          className={cn(
            // fixed height: the strip's scrollbar never squashes the tabs
            'group flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-t-md border border-b-0 px-3 text-xs transition-colors',
            isNew && 'tab-flash',
            active
              ? 'border-border bg-card text-foreground shadow-[inset_0_2px_0_hsl(var(--primary))]'
              : 'border-border/60 bg-muted/60 text-muted-foreground hover:bg-accent hover:text-foreground'
          )}
        >
          {editing ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit();
                if (e.key === 'Escape') setEditing(false);
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-24 bg-transparent outline-none"
            />
          ) : (
            <span className="font-mono">{title}</span>
          )}
          <button
            aria-label="Close tab"
            onClick={(e) => {
              e.stopPropagation();
              closeTab(tab.id);
            }}
            className="rounded opacity-0 transition-opacity hover:bg-accent group-hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem
          onSelect={() => {
            setDraft(title);
            setEditing(true);
          }}
        >
          Rename
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => closeTab(tab.id)}>Close</ContextMenuItem>
        <ContextMenuItem onSelect={() => closeOthers(tab.id)}>Close others</ContextMenuItem>
        <ContextMenuItem onSelect={() => closeAll()}>Close all</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function ResultTabs() {
  const { tabs, activeTabId } = useConverterStore();
  const strip = useRef<HTMLDivElement>(null);
  // A thin scrollbar (4px, it fits under the tabs without squashing them); the mouse wheel also scrolls the strip
  // sideways, and the active tab is scrolled into view.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  return (
    <div ref={strip} className="tab-scrollbar flex h-full items-end gap-1 overflow-x-auto overflow-y-hidden px-2">
      {tabs.map((t) => (
        <TabButton key={t.id} tab={t} active={t.id === activeTabId} />
      ))}
    </div>
  );
}
