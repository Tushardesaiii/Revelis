// Realtime client for vibe chat. Opens a websocket to the backend's /ws/vibes
// endpoint for a specific match/group room and invokes `onMessage` for every
// incoming message. Sending is done over REST (ApiVibesService.sendChatMessage),
// which the backend persists and fans out to all other connected room members.

import ENV from '@/config/env';
import { getAccessToken } from '@/lib/http/tokens';
import type { VibeChatMessage } from '@/types';
import type { VibeRoomType } from '../types';
import { ENDPOINTS } from '@/lib/http/endpoints';

function wsBaseUrl(): string {
  // Derive ws(s):// from the configured http(s) API base.
  return ENV.API_URL.replace(/^http/i, 'ws').replace(/\/$/, '');
}

export interface VibeChatSocket {
  close: () => void;
}

/**
 * Connect to a vibe chat room. Returns a handle with `close()`. Auto-reconnects
 * with backoff while `active`. `onMessage` fires for each realtime message;
 * `onStatus` reports connection state for optional UI.
 */
export function connectVibeChat(opts: {
  roomType: VibeRoomType;
  roomId: string;
  onMessage: (msg: VibeChatMessage) => void;
  onStatus?: (status: 'connecting' | 'open' | 'closed') => void;
}): VibeChatSocket {
  let socket: WebSocket | null = null;
  let active = true;
  let attempts = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const open = async () => {
    if (!active) return;
    opts.onStatus?.('connecting');
    const token = await getAccessToken();
    if (!token || !active) return;
    const url = `${wsBaseUrl()}${ENDPOINTS.vibes.ws}?token=${encodeURIComponent(token)}&roomType=${opts.roomType}&roomId=${encodeURIComponent(opts.roomId)}`;
    try {
      socket = new WebSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }

    socket.onopen = () => {
      attempts = 0;
      opts.onStatus?.('open');
    };
    socket.onmessage = (e) => {
      try {
        const data = JSON.parse(typeof e.data === 'string' ? e.data : '');
        if (data?.type === 'message' && data.message) opts.onMessage(data.message as VibeChatMessage);
      } catch {
        // ignore malformed frames
      }
    };
    socket.onclose = () => {
      opts.onStatus?.('closed');
      scheduleReconnect();
    };
    socket.onerror = () => {
      try {
        socket?.close();
      } catch {
        // already closed
      }
    };
  };

  const scheduleReconnect = () => {
    if (!active) return;
    attempts += 1;
    const delay = Math.min(15000, 1000 * 2 ** Math.min(attempts, 4));
    reconnectTimer = setTimeout(open, delay);
  };

  void open();

  return {
    close: () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try {
        socket?.close();
      } catch {
        // already closed
      }
      socket = null;
    },
  };
}
