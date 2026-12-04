import { create } from 'zustand';

export type InputMode = 'paste' | 'generate' | 'ask';
export type SettingsSection = 'theme' | 'chat' | 'conversion' | 'results';
/** The right-hand panels (NetBeans-style): results, plus tool panels that appear when opened. */
export type DockId = 'results' | 'settings' | 'modules';
export type ToolDock = Exclude<DockId, 'results'>;

interface UiState {
  inputMode: InputMode;
  setInputMode: (m: InputMode) => void;
  /** Updates sign-up dialog, opened from the bell in the TopBar. */
  welcomeOpen: boolean;
  setWelcomeOpen: (open: boolean) => void;
  /** Tool panels opened (each shows a vertical tab at the right edge until closed), in opening order. */
  dockTools: ToolDock[];
  /** The panel shown on the right. */
  dockActive: DockId;
  /** The section Settings scrolls to when opened (e.g. Message versions → conversion). */
  settingsSection: SettingsSection;
  setDock: (patch: Partial<Pick<UiState, 'dockTools' | 'dockActive' | 'settingsSection'>>) => void;
  /** The visitor left their email on this browser: the footer link goes away. */
  waitlistJoined: boolean;
  setWaitlistJoined: () => void;
}

function joinedBefore(): boolean {
  try {
    return localStorage.getItem('v2x-waitlist-joined') != null;
  } catch {
    return false;
  }
}

export const useUiStore = create<UiState>((set) => ({
  inputMode: 'ask', // first thing a visitor sees: the chat
  setInputMode: (inputMode) => set({ inputMode }),
  welcomeOpen: false,
  setWelcomeOpen: (welcomeOpen) => set({ welcomeOpen }),
  dockTools: [],
  dockActive: 'results',
  settingsSection: 'theme',
  setDock: (patch) => set(patch),
  waitlistJoined: joinedBefore(),
  setWaitlistJoined: () => set({ waitlistJoined: true }),
}));
