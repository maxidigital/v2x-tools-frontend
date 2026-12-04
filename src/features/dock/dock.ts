import { useChatStore } from '@/features/chat/useChatStore';
import { useConverterStore } from '@/stores/useConverterStore';
import { useUiStore, type DockId, type SettingsSection, type ToolDock } from '@/stores/useUiStore';

/**
 * The right-hand panels, NetBeans-style: each open panel has a vertical tab at the right edge. Results is there
 * while there are results (always outside Ask mode); Settings and Modules appear when opened and go when closed.
 * "Collapsed" (chat store `outputHidden`) hides the panel but keeps the tabs; on narrow screens the panel is a full
 * screen view (chat store `mobileResults`).
 */

/** The tabs to show, in order: results first, then the tool panels in opening order. */
export function dockTabs(inputMode: string, hasResults: boolean, tools: ToolDock[]): DockId[] {
  return [...(inputMode !== 'ask' || hasResults ? (['results'] as DockId[]) : []), ...tools];
}

function show() {
  useChatStore.getState().setOutputHidden(false);
  useChatStore.getState().setMobileResults(true);
}

/** Opens a tool panel (adds its tab if needed) and shows it. */
export function openDock(id: ToolDock, section?: SettingsSection) {
  const { dockTools, setDock } = useUiStore.getState();
  setDock({
    dockTools: dockTools.includes(id) ? dockTools : [...dockTools, id],
    dockActive: id,
    ...(section ? { settingsSection: section } : id === 'settings' ? { settingsSection: 'theme' } : {}),
  });
  show();
}

/** Closes a tool panel: its tab goes; if it was showing, the next one (results first) takes its place. */
export function closeDock(id: ToolDock) {
  const { dockTools, dockActive, inputMode, setDock } = useUiStore.getState();
  const tools = dockTools.filter((t) => t !== id);
  const left = dockTabs(inputMode, useConverterStore.getState().tabs.length > 0, tools);
  setDock({ dockTools: tools, dockActive: dockActive === id ? (left[0] ?? 'results') : dockActive });
  if (!left.length) useChatStore.getState().setMobileResults(false);
}

/** A click on a tab: shows that panel; on the one already showing, collapses / expands the panel. */
export function selectDock(id: DockId) {
  const { dockActive, setDock } = useUiStore.getState();
  const chat = useChatStore.getState();
  if (id === dockActive && !chat.outputHidden) chat.setOutputHidden(true);
  else {
    setDock({ dockActive: id });
    show();
  }
}

/** A new result arrived or was picked: Results comes to the front. */
export function showResults() {
  useUiStore.getState().setDock({ dockActive: 'results' });
  show();
}
