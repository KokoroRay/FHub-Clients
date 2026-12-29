import { apiClient } from './client';

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatCitation {
  index: number;
  entity_type: string;
  entity_id: number | string;
  title: string;
  course_code?: string | null;
  snippet?: string;
  score?: number;
}

export interface ChatStreamRequest {
  message: string;
  history?: ChatHistoryTurn[];
  entity_types?: string[];
  campus_id?: number;
  major_id?: number;
  course_id?: number;
  top_k?: number;
}

export interface ChatResponse {
  answer: string;
  citations: ChatCitation[];
  model: string;
  rewritten_query: string;
}

export interface ChatStatusResponse {
  configured: boolean;
  model: string;
  rag_collection: string;
}

export interface ChatStreamCallbacks {
  onMeta?: (meta: { model: string; rewritten_query: string; citations: ChatCitation[] }) => void;
  onToken?: (token: string) => void;
  onDone?: () => void;
  onError?: (message: string) => void;
}

function getApiBaseUrl(): string {
  const rawBaseUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  return rawBaseUrl === '/api' ? '' : rawBaseUrl.replace(/\/api$/, '');
}

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  const token = localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token');
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export const aiChatApi = {
  getStatus: async (): Promise<ChatStatusResponse> => {
    const res = await apiClient.get<ChatStatusResponse>('/api/ai/chat/status');
    return res.data;
  },

  sendMessage: async (req: ChatStreamRequest): Promise<ChatResponse> => {
    const res = await apiClient.post<ChatResponse>('/api/ai/chat', req, { timeout: 65000 });
    return res.data;
  },

  streamMessage: async (
    req: ChatStreamRequest,
    callbacks: ChatStreamCallbacks,
    signal?: AbortSignal
  ): Promise<void> => {
    const url = `${getApiBaseUrl()}/api/ai/chat/stream`;
    const response = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(req),
      signal,
    });

    if (!response.ok || !response.body) {
      let errMsg = `Không thể kết nối FHub AI (HTTP ${response.status})`;
      try {
        const text = await response.text();
        if (text) {
          const parsed = JSON.parse(text);
          errMsg = parsed.detail || parsed.message || errMsg;
        }
      } catch {
        // Bỏ qua lỗi parse body
      }
      callbacks.onError?.(errMsg);
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const lines = rawEvent.split('\n');
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr) continue;

            try {
              const payload = JSON.parse(jsonStr);
              if (payload.type === 'meta') {
                callbacks.onMeta?.({
                  model: payload.model || '',
                  rewritten_query: payload.rewritten_query || '',
                  citations: Array.isArray(payload.citations) ? payload.citations : [],
                });
              } else if (payload.type === 'token' && typeof payload.content === 'string') {
                callbacks.onToken?.(payload.content);
              } else if (payload.type === 'done') {
                callbacks.onDone?.();
              } else if (payload.type === 'error') {
                callbacks.onError?.(payload.message || 'Đã xảy ra lỗi khi sinh câu trả lời.');
              }
            } catch {
              // Bỏ qua chunk JSON không hợp lệ
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  },
};
