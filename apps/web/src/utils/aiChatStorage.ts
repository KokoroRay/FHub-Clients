import { ChatCitation } from '../services/api/aiChatApi';

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: ChatCitation[];
  isError?: boolean;
  isStreaming?: boolean;
  createdAt?: string;
}

export interface AIChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AIChatMessage[];
}

const SESSIONS_KEY_PREFIX = 'fhub_ai_chat_sessions_v2_';
const ACTIVE_SESSION_KEY_PREFIX = 'fhub_ai_chat_active_v2_';
const LEGACY_SESSION_STORAGE_KEY = 'fhub_ai_chat_messages_v1';
export const AI_CHAT_SYNC_EVENT = 'fhub:ai-chat:updated';

function getScope(userId?: string | number | null): string {
  return userId ? String(userId) : 'guest';
}

export function buildSessionTitle(firstUserMessage: string): string {
  const clean = firstUserMessage.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Cuộc trò chuyện mới';
  return clean.length > 48 ? `${clean.slice(0, 48)}...` : clean;
}

export function createEmptySession(): AIChatSession {
  const now = new Date().toISOString();
  return {
    id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'Cuộc trò chuyện mới',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function loadAISessions(userId?: string | number | null): AIChatSession[] {
  const key = `${SESSIONS_KEY_PREFIX}${getScope(userId)}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((s) => s && typeof s.id === 'string' && Array.isArray(s.messages));
      }
    }

    // Di chuyển dữ liệu cũ từ sessionStorage nếu có
    const legacyRaw = sessionStorage.getItem(LEGACY_SESSION_STORAGE_KEY);
    if (legacyRaw) {
      const legacyMsgs = JSON.parse(legacyRaw);
      if (Array.isArray(legacyMsgs) && legacyMsgs.length > 0) {
        const firstUser = legacyMsgs.find((m: any) => m?.role === 'user');
        const now = new Date().toISOString();
        const migrated: AIChatSession = {
          id: `ai-migrated-${Date.now()}`,
          title: buildSessionTitle(firstUser?.content || 'Cuộc trò chuyện trước'),
          createdAt: now,
          updatedAt: now,
          messages: legacyMsgs.map((m: any) => ({ ...m, isStreaming: false })),
        };
        saveAISessions(userId, [migrated]);
        return [migrated];
      }
    }
  } catch {
    // Bỏ qua lỗi đọc storage
  }
  return [];
}

export function saveAISessions(userId: string | number | null | undefined, sessions: AIChatSession[]): void {
  const key = `${SESSIONS_KEY_PREFIX}${getScope(userId)}`;
  try {
    const sanitized = sessions
      .slice(0, 50)
      .map((s) => ({
        ...s,
        messages: s.messages
          .filter((m) => !m.isStreaming)
          .slice(-60),
      }));
    localStorage.setItem(key, JSON.stringify(sanitized));
    window.dispatchEvent(new CustomEvent(AI_CHAT_SYNC_EVENT));
  } catch {
    // Bỏ qua lỗi quota localStorage
  }
}

export function loadActiveAISessionId(userId?: string | number | null): string | null {
  try {
    return localStorage.getItem(`${ACTIVE_SESSION_KEY_PREFIX}${getScope(userId)}`);
  } catch {
    return null;
  }
}

export function saveActiveAISessionId(userId: string | number | null | undefined, sessionId: string | null): void {
  const key = `${ACTIVE_SESSION_KEY_PREFIX}${getScope(userId)}`;
  try {
    if (sessionId) {
      localStorage.setItem(key, sessionId);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Bỏ qua lỗi storage
  }
}

export function getCitationPath(c: ChatCitation): string {
  const type = String(c.entity_type || '').toUpperCase();
  if (type === 'ARTICLE') return `/articles/${c.entity_id}`;
  if (type === 'QUESTION') return `/discussions/${c.entity_id}`;
  if (type === 'STUDY_MATERIAL') return `/materials/${c.entity_id}`;
  if (type === 'WORKFLOW') return `/workflows/${c.entity_id}`;
  if (type === 'COURSE') return `/courses/${c.course_code || c.entity_id}`;
  if (type === 'USER') return `/profile/${c.entity_id}`;
  return '/search';
}
