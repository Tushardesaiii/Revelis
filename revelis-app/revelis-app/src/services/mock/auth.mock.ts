import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@/types';
import type { IAuthService } from '../types';
import { mockUsers } from './data';
import ENV from '@/config/env';

const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));
const SESSION_KEY = 'revelis_session';

export class MockAuthService implements IAuthService {
  async sendOtp(phone: string): Promise<{ success: boolean; message: string }> {
    await delay(300);
    const user = mockUsers.find((u) => u.phone === phone);
    if (!user) return { success: true, message: 'OTP sent to new number' };
    return { success: true, message: 'OTP sent' };
  }

  async verifyOtp(
    phone: string,
    otp: string,
  ): Promise<{ user: User; token: string }> {
    await delay(300);
    if (otp !== ENV.OTP_BYPASS) throw new Error('Invalid OTP');

    let user = mockUsers.find((u) => u.phone === phone);
    if (!user) {
      // Auto-create for unknown numbers
      user = {
        ...mockUsers[0],
        id: `u_${Date.now()}`,
        phone,
        name: 'New User',
        isVerified: false,
      };
    }

    const token = `mock_token_${user.id}_${Date.now()}`;
    await AsyncStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ user, token }),
    );
    return { user, token };
  }

  async getSession(): Promise<{ user: User | null; token: string | null }> {
    await delay(100);
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw) return { user: null, token: null };
    return JSON.parse(raw);
  }

  async logout(): Promise<void> {
    await delay(100);
    await AsyncStorage.removeItem(SESSION_KEY);
  }

  async deleteAccount(): Promise<void> {
    await delay(200);
    await AsyncStorage.removeItem(SESSION_KEY);
  }
}
