import type { ChatMessage } from '@/types';
import type { IChatService } from '../types';
import { mockChatMessages } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

const messages: ChatMessage[] = [...mockChatMessages];

export class MockChatService implements IChatService {
  async getGroupMessages(groupId: string): Promise<ChatMessage[]> {
    await delay();
    return messages
      .filter((m) => m.groupId === groupId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async sendMessage(
    groupId: string,
    userId: string,
    text: string,
  ): Promise<ChatMessage> {
    await delay(100);
    const msg: ChatMessage = {
      id: `cm_${Date.now()}`,
      groupId,
      userId,
      text,
      type: 'text',
      createdAt: new Date().toISOString(),
    };
    messages.push(msg);
    return msg;
  }
}
