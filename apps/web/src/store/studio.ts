import { create } from 'zustand';

export type StudioSection =
  | 'overview'
  | 'sources'
  | 'pipelines'
  | 'playground'
  | 'evaluation'
  | 'members'
  | 'connectors'
  | 'architecture'
  | 'rollout';

const TOKEN_STORAGE_KEY = 'map-studio-token';

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    return value !== null && value.trim() !== '' ? value : null;
  } catch {
    return null;
  }
}

type StudioState = {
  activeSection: StudioSection;
  darkMode: boolean;
  token: string | null;
  setActiveSection: (section: StudioSection) => void;
  toggleDarkMode: () => void;
  setToken: (token: string | null) => void;
  logout: () => void;
};

/** Client-seitiger UI-Zustand (Zustand) – Server-State bleibt in TanStack Query. */
export const useStudioStore = create<StudioState>((set) => ({
  activeSection: 'overview',
  darkMode: false,
  token: readStoredToken(),
  setActiveSection: (activeSection) => set({ activeSection }),
  toggleDarkMode: () => set((state) => ({ darkMode: !state.darkMode })),
  setToken: (token) => {
    if (typeof window !== 'undefined') {
      try {
        if (token === null) window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        else window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } catch {
        // Storage optional (private mode)
      }
    }
    set({ token });
  },
  logout: () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    set({ token: null, activeSection: 'overview' });
  },
}));
