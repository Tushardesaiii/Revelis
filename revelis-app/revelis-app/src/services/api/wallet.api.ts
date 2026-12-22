import { apiRequest } from '@/lib/http/client';
import type { WalletTransaction } from '@/types';
import type { IWalletService, WalletRechargeOrder, WalletVerifyInput } from '../types';
import { ENDPOINTS } from '@/lib/http/endpoints';

export class ApiWalletService implements IWalletService {
  async getBalance(userId: string): Promise<{ balance: number; rewardPoints: number }> {
    const res = await this.getWallet();
    return { balance: res.balance, rewardPoints: res.rewardPoints };
  }

  async getTransactions(userId: string): Promise<WalletTransaction[]> {
    const res = await this.getWallet();
    return res.transactions;
  }

  async addMoney(userId: string, amount: number): Promise<WalletTransaction> {
    throw new Error('Use createRechargeOrder and verifyRecharge instead.');
  }

  async sendToFriend(userId: string, friendId: string, amount: number): Promise<WalletTransaction> {
    throw new Error('Not implemented.');
  }

  async getWallet(): Promise<{ balance: number; rewardPoints: number; transactions: WalletTransaction[] }> {
    const res = await apiRequest<any>(ENDPOINTS.wallet.root, {
      method: 'GET',
    });

    const wallet = res?.wallet || {};
    const transactions = (res?.transactions || []).map((t: any) => ({
      id: t.id,
      userId: t.userId,
      type: t.type,
      amount: parseFloat(t.amount),
      description: t.description,
      relatedBookingId: t.referenceType === 'ticket_purchase' ? t.referenceId : '',
      createdAt: t.createdAt,
    }));

    return {
      balance: parseFloat(wallet.balance || '0'),
      rewardPoints: parseInt(wallet.rewardPoints || '0', 10),
      transactions,
    };
  }

  async createRechargeOrder(amount: number): Promise<WalletRechargeOrder> {
    const data = await apiRequest<any>(ENDPOINTS.wallet.recharge, {
      method: 'POST',
      timeoutMs: 60_000,
      body: { amount },
    });
    return {
      razorpayOrderId: data.razorpayOrderId,
      amount: data.amount,
      currency: data.currency,
      keyId: data.keyId,
    };
  }

  async verifyRecharge(input: WalletVerifyInput): Promise<{ success: boolean; balance: number }> {
    const data = await apiRequest<any>(ENDPOINTS.wallet.rechargeVerify, {
      method: 'POST',
      timeoutMs: 60_000,
      body: input,
    });
    return {
      success: !!data.success,
      balance: parseFloat(data.balance || '0'),
    };
  }
}
