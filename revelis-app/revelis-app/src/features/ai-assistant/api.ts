// Typed data-access for the Revelis AI assistant. The frontend never talks to
// Gemini directly — every request goes through this backend endpoint.

import { apiRequest } from '@/lib/http/client';
import type { AiChatHistoryMessage, AiChatReply } from './types';
import { ENDPOINTS } from '@/lib/http/endpoints';

export const aiAssistantApi = {
  sendMessage: (message: string, history: AiChatHistoryMessage[]): Promise<AiChatReply> =>
    apiRequest<AiChatReply>(ENDPOINTS.ai.chat, {
      method: 'POST',
      body: { message, history },
    }),
};
