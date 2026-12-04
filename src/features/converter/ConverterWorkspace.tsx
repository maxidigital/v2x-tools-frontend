import { Suspense, lazy, useEffect, useRef, type ReactNode } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InputPanel } from './components/InputPanel';
import { OutputPanel } from './components/OutputPanel';
import { useUiStore, type DockId, type SettingsSection } from '@/stores/useUiStore';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useConverterStore } from '@/stores/useConverterStore';
import { useChatStore } from '@/features/chat/useChatStore';
import { DockTabs } from '@/features/dock/DockTabs';
import { dockTabs } from '@/features/dock/dock';
import { SettingsPanel } from '@/components/layout/SettingsPanel';
import { ModulesPanel } from '@/features/modules/ModulesPanel';

// Generate is off the critical path → load on demand.
const ChatPanel = lazy(() => import('@/features/chat/ChatPanel').then((m) => ({ default: m.ChatPanel })));

const GeneratePanel = lazy(() =>
  import('@/features/generate/GeneratePanel').then((m) => ({ default: m.GeneratePanel }))
);

function PanelFallback() {
  return (
    <div className="grid h-full place-items-center text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin" />
    </div>
  );
}

/** What the right-hand panel shows for each tab. */
function DockPanel({ id, section }: { id: DockId; section: SettingsSection }) {
  if (id === 'settings') return <SettingsPanel section={section} />;
  if (id === 'modules') return <ModulesPanel />;
  return <OutputPanel />;
}

/**
 * Left: the chat (Ask), the input (Convert) or Generate. Right: the panel of the active tab (results, settings,
 * modules), NetBeans-style: the tabs stand vertically at the right edge, only for the panels that are open; a
 * click on the active one collapses the panel (the left side takes the whole width, the tabs stay).
 */
export function ConverterWorkspace() {
  const inputMode = useUiStore((s) => s.inputMode);
  const dockTools = useUiStore((s) => s.dockTools);
  const dockActive = useUiStore((s) => s.dockActive);
  const section = useUiStore((s) => s.settingsSection);
  const isWide = useMediaQuery('(min-width: 768px)');
  const direction = isWide ? 'horizontal' : 'vertical';
  const resultCount = useConverterStore((s) => s.tabs.length);
  const collapsed = useChatStore((s) => s.outputHidden);
  const mobileResults = useChatStore((s) => s.mobileResults);
  const setMobileResults = useChatStore((s) => s.setMobileResults);

  const tabs = dockTabs(inputMode, resultCount > 0, dockTools);
  const active: DockId | undefined = tabs.includes(dockActive) ? dockActive : tabs[0];

  // A new result brings Results to the front (the other panels keep their tabs).
  const seen = useRef(resultCount);
  useEffect(() => {
    if (resultCount > seen.current) useUiStore.getState().setDock({ dockActive: 'results' });
    seen.current = resultCount;
  }, [resultCount]);

  const left: ReactNode =
    inputMode === 'ask' ? (
      <Suspense fallback={<PanelFallback />}>
        <ChatPanel />
      </Suspense>
    ) : inputMode === 'generate' ? (
      <Suspense fallback={<PanelFallback />}>
        <GeneratePanel />
      </Suspense>
    ) : (
      <InputPanel />
    );
  const leftBg = inputMode === 'ask' ? 'bg-chat' : 'bg-card';

  // Narrow screens, Ask: the chat, or (from a chip, "Results" or the menu) the panels full screen with a way back.
  if (inputMode === 'ask' && !isWide) {
    if (active && mobileResults)
      return (
        <div className="flex min-h-0 flex-1 flex-col bg-card">
          <div className="flex h-10 shrink-0 items-center border-b border-border px-2">
            <Button variant="ghost" size="sm" onClick={() => setMobileResults(false)}>
              <ArrowLeft /> Back to chat
            </Button>
          </div>
          <DockTabs tabs={tabs} active={active} open vertical={false} />
          <div className="flex min-h-0 flex-1 flex-col">
            <DockPanel id={active} section={section} />
          </div>
        </div>
      );
    return <div className="min-h-0 flex-1 bg-chat chat-grid">{left}</div>;
  }

  const showPanel = !!active && (!collapsed || !isWide);

  return (
    <div className="flex min-h-0 flex-1">
      {showPanel ? (
        <PanelGroup
          key={direction}
          direction={direction}
          autoSaveId={`v2x-workspace-${inputMode === 'ask' ? 'ask-' : ''}${direction}`}
          className="min-h-0 flex-1 bg-background"
        >
          <Panel defaultSize={inputMode === 'ask' ? 55 : 50} minSize={28} className={`flex flex-col ${leftBg}`}>
            {left}
          </Panel>
          <PanelResizeHandle className={`group relative bg-background ${isWide ? 'w-2' : 'h-2'}`}>
            <div
              className={`absolute bg-border transition-colors group-hover:bg-primary group-data-[resize-handle-state=drag]:bg-primary ${
                isWide ? 'inset-y-0 left-1/2 w-px -translate-x-1/2' : 'inset-x-0 top-1/2 h-px -translate-y-1/2'
              }`}
            />
          </PanelResizeHandle>
          <Panel defaultSize={50} minSize={28} className="flex flex-col bg-card">
            {!isWide && <DockTabs tabs={tabs} active={active!} open vertical={false} />}
            <div className="flex min-h-0 flex-1 flex-col">
              <DockPanel id={active!} section={section} />
            </div>
          </Panel>
        </PanelGroup>
      ) : (
        <div className={`flex min-h-0 flex-1 flex-col ${leftBg} ${inputMode === 'ask' ? 'chat-grid' : ''}`}>{left}</div>
      )}
      {isWide && active && <DockTabs tabs={tabs} active={active} open={showPanel} vertical />}
    </div>
  );
}
