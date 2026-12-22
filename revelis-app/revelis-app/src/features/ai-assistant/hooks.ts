import { useMutation } from '@tanstack/react-query';
import { aiAssistantApi } from './api';
import type { AiChatHistoryMessage } from './types';

// Chat is inherently stateful per-turn (not cacheable server state), so this
// is a mutation rather than a query — the screen owns the message list.
export function useSendAiMessage() {
  return useMutation({
    mutationFn: ({ message, history }: { message: string; history: AiChatHistoryMessage[] }) =>
      aiAssistantApi.sendMessage(message, history),
  });
}
