import type { WalletTransaction } from '@/types';
import type { IWalletService } from '../types';
import { mockWalletTransactions, walletState, mockUsers } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

const transactions: WalletTransaction[] = [...mockWalletTransactions];

export class MockWalletService implements IWalletService {
  async getBalance(
    userId: string,
  ): Promise<{ balance: number; rewardPoints: number }> {
    await delay();
    return walletState[userId] ?? { balance: 0, rewardPoints: 0 };
  }

  async getTransactions(userId: string): Promise<WalletTransaction[]> {
    await delay();
    return transactions
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async addMoney(userId: string, amount: number): Promise<WalletTransaction> {
    await delay(300);
    if (!walletState[userId]) {
      walletState[userId] = { balance: 0, rewardPoints: 0 };
    }
    walletState[userId].balance += amount;

    const txn: WalletTransaction = {
      id: `wt_${Date.now()}`,
      userId,
      type: 'credit',
      amount,
      description: 'Added via UPI',
      relatedBookingId: '',
      createdAt: new Date().toISOString(),
    };
    transactions.push(txn);
    return txn;
  }

  async sendToFriend(
    userId: string,
    friendId: string,
    amount: number,
  ): Promise<WalletTransaction> {
    await delay(300);
    const state = walletState[userId];
    if (!state || state.balance < amount) throw new Error('Insufficient balance');

    state.balance -= amount;
    if (!walletState[friendId]) {
      walletState[friendId] = { balance: 0, rewardPoints: 0 };
    }
    walletState[friendId].balance += amount;

    const friend = mockUsers.find((u) => u.id === friendId);
    const txn: WalletTransaction = {
      id: `wt_${Date.now()}`,
      userId,
      type: 'debit',
      amount,
      description: `Sent to ${friend?.name ?? friendId}`,
      relatedBookingId: '',
      createdAt: new Date().toISOString(),
    };
    transactions.push(txn);
    return txn;
  }

  async getWallet(): Promise<{ balance: number; rewardPoints: number; transactions: WalletTransaction[] }> {
    await delay();
    return { balance: 1000, rewardPoints: 50, transactions: [] };
  }

  async createRechargeOrder(amount: number): Promise<any> {
    await delay();
    return { razorpayOrderId: 'mock_order_123', amount, currency: 'INR', keyId: 'mock_key' };
  }

  async verifyRecharge(input: any): Promise<any> {
    await delay();
    return { success: true, balance: 1000 + input.amount };
  }
}
