import { create } from 'zustand';
import type { WalletTransaction } from '@/types';
import { walletService } from '@/services';

interface WalletState {
  balance: number;
  rewardPoints: number;
  transactions: WalletTransaction[];
  isLoading: boolean;
  error: string | null;
}

interface WalletActions {
  loadWallet: (userId: string) => Promise<void>;
  addMoney: (userId: string, amount: number) => Promise<void>;
  sendToFriend: (
    userId: string,
    friendId: string,
    amount: number,
  ) => Promise<void>;
  clearError: () => void;
  /** Wipe all wallet state. Called on logout/session-expiry so the next account
   *  on this device never briefly sees the previous user's balance. */
  reset: () => void;
}

const initialState: WalletState = {
  balance: 0,
  rewardPoints: 0,
  transactions: [],
  isLoading: false,
  error: null,
};

export const useWalletStore = create<WalletState & WalletActions>()(
  (set, get) => ({
    ...initialState,

    reset: () => set({ ...initialState }),

    clearError: () => set({ error: null }),

    // One GET /consumer/wallet. The endpoint already returns balance, points and
    // transactions together — asking getBalance() and getTransactions() for them
    // separately fired the same request twice for a single screen load, since
    // each of those just calls getWallet() internally.
    loadWallet: async (userId) => {
      set({ isLoading: true, error: null });
      try {
        const { balance, rewardPoints, transactions } = await walletService.getWallet();
        set({ balance, rewardPoints, transactions });
      } catch (e: any) {
        set({ error: e?.message || 'Failed to load wallet' });
      } finally {
        set({ isLoading: false });
      }
    },

    addMoney: async (userId, amount) => {
      set({ isLoading: true, error: null });
      try {
        const tx = await walletService.addMoney(userId, amount);
        set({
          balance: get().balance + amount,
          transactions: [tx, ...get().transactions],
        });
      } catch (e: any) {
        set({ error: e?.message || 'Failed to add money' });
      } finally {
        set({ isLoading: false });
      }
    },

    sendToFriend: async (userId, friendId, amount) => {
      set({ isLoading: true, error: null });
      try {
        const tx = await walletService.sendToFriend(userId, friendId, amount);
        set({
          balance: get().balance - amount,
          transactions: [tx, ...get().transactions],
        });
      } catch (e: any) {
        set({ error: e?.message || 'Failed to send money' });
      } finally {
        set({ isLoading: false });
      }
    },
  }),
);
