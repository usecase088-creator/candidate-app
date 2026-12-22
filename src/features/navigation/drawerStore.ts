// Client 2026-12-21 ("a sidebar, static for all pages"): one app-wide drawer, mounted once in the root layout. Any
// screen opens it through this store (the Home hero's menu button, the TopBar and StackHeader hamburgers).
import { create } from 'zustand';

type DrawerState = {
  open: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggle: () => void;
};

export const useDrawerStore = create<DrawerState>((set) => ({
  open: false,
  openDrawer: () => set({ open: true }),
  closeDrawer: () => set({ open: false }),
  toggle: () => set((s) => ({ open: !s.open })),
}));
