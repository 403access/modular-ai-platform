import { create } from 'zustand';

export type StudioSection = 'overview' | 'connectors' | 'architecture' | 'rollout';

type StudioState = {
  activeSection: StudioSection;
  darkMode: boolean;
  setActiveSection: (section: StudioSection) => void;
  toggleDarkMode: () => void;
};

/** Client-seitiger UI-Zustand (Zustand) – Server-State bleibt in TanStack Query. */
export const useStudioStore = create<StudioState>((set) => ({
  activeSection: 'overview',
  darkMode: false,
  setActiveSection: (activeSection) => set({ activeSection }),
  toggleDarkMode: () => set((state) => ({ darkMode: !state.darkMode })),
}));
