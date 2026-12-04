import { create } from 'zustand';

export type InputMode = 'paste' | 'generate' | 'ask';
export type SettingsSection = 'theme' | 'chat' | 'conversion' | 'results';

interface UiState {
  inputMode: InputMode;
  setInputMode: (m: InputMode) => void;
  /** Updates sign-up dialog, opened from the bell in the TopBar. */
  welcomeOpen: boolean;
  setWelcomeOpen: (open: boolean) => void;
  /** Settings dialog (rail gear, user menu); `settingsSection` = the section it opens on. */
  settingsOpen: boolean;
  settingsSection: SettingsSection;
  openSettings: (section?: SettingsSection) => void;
  setSettingsOpen: (open: boolean) => void;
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
  settingsOpen: false,
  settingsSection: 'theme',
  openSettings: (section = 'theme') => set({ settingsOpen: true, settingsSection: section }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  waitlistJoined: joinedBefore(),
  setWaitlistJoined: () => set({ waitlistJoined: true }),
}));
