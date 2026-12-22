import { create } from 'zustand';

interface TabBarState {
  /** When true, the floating tab bar slides off-screen. */
  hidden: boolean;
  /** Last seen scroll offset, used for direction detection. */
  lastY: number;
  setHidden: (hidden: boolean) => void;
  /** Feed a scroll offset; hides on scroll-down, shows on scroll-up. */
  handleScroll: (y: number) => void;
  /** Reset to visible (e.g. on screen focus / tab switch). */
  reset: () => void;
}

// Ignore jitter below this many pixels so a tiny finger wobble doesn't toggle.
const THRESHOLD = 10;

export const useTabBarStore = create<TabBarState>((set, get) => ({
  hidden: false,
  lastY: 0,

  setHidden: (hidden) => {
    if (get().hidden !== hidden) set({ hidden });
  },

  handleScroll: (y) => {
    const { lastY, hidden } = get();
    // Near the top: always show, and don't treat overscroll bounce as movement.
    if (y <= 0) {
      set({ lastY: 0, hidden: false });
      return;
    }
    const dy = y - lastY;
    if (Math.abs(dy) < THRESHOLD) return;
    const nextHidden = dy > 0; // scrolling down hides, up shows
    set({ lastY: y, ...(hidden !== nextHidden ? { hidden: nextHidden } : {}) });
  },

  reset: () => set({ hidden: false, lastY: 0 }),
}));
