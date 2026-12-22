// Wire types for the /ai/chat endpoint — mirrors the backend contract in
// backend/src/modules/ai-chat/types.ts.

export type AiChatRole = 'user' | 'assistant';

export interface AiChatHistoryMessage {
  role: AiChatRole;
  content: string;
}

export interface AiChatReply {
  reply: string;
  createdAt: string;
}
