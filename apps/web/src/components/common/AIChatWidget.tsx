import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Sparkles,
  X,
  Send,
  Square,
  Plus,
  BookOpen,
  FileText,
  HelpCircle,
  GitBranch,
  GraduationCap,
  User as UserIcon,
  ExternalLink,
  Maximize2,
} from 'lucide-react';
import { aiChatApi, ChatHistoryTurn } from '../../services/api/aiChatApi';
import { useAuth } from '../../context/AuthContext';
import { MarkdownPreview } from './MarkdownPreview';
import {
  AIChatMessage,
  AIChatSession,
  AI_CHAT_SYNC_EVENT,
  buildSessionTitle,
  createEmptySession,
  getCitationPath,
  loadAISessions,
  loadActiveAISessionId,
  saveAISessions,
  saveActiveAISessionId,
} from '../../utils/aiChatStorage';

const STARTER_PROMPTS = [
  'Môn SWP391 học những nội dung gì và cần chuẩn bị gì?',
  'Tìm tài liệu và bài viết liên quan đến PRN212',
  'Quy trình học tập và làm đồ án hiệu quả tại FPT',
];

function getCitationIcon(entityType: string) {
  switch (String(entityType || '').toUpperCase()) {
    case 'ARTICLE':
      return <FileText className="w-3.5 h-3.5 shrink-0 text-blue-500" />;
    case 'QUESTION':
      return <HelpCircle className="w-3.5 h-3.5 shrink-0 text-amber-500" />;
    case 'STUDY_MATERIAL':
      return <BookOpen className="w-3.5 h-3.5 shrink-0 text-emerald-500" />;
    case 'WORKFLOW':
      return <GitBranch className="w-3.5 h-3.5 shrink-0 text-purple-500" />;
    case 'COURSE':
      return <GraduationCap className="w-3.5 h-3.5 shrink-0 text-sky-500" />;
    default:
      return <UserIcon className="w-3.5 h-3.5 shrink-0 text-slate-500" />;
  }
}

export const AIChatWidget: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const userId = currentUser?.id ?? null;

  const [isOpen, setIsOpen] = useState(false);
  const [sessions, setSessions] = useState<AIChatSession[]>(() => loadAISessions(userId));
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const savedId = loadActiveAISessionId(userId);
    const list = loadAISessions(userId);
    if (savedId && list.some((s) => s.id === savedId)) return savedId;
    return list[0]?.id ?? null;
  });
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isMessagesPage = location.pathname.startsWith('/messages');
  const isAIPage = location.pathname.startsWith('/ai-assistant');

  // Đồng bộ lịch sử khi đổi tài khoản hoặc khi trang /ai-assistant cập nhật
  const syncFromStorage = useCallback(() => {
    const list = loadAISessions(userId);
    setSessions(list);
    const savedActive = loadActiveAISessionId(userId);
    if (savedActive && list.some((s) => s.id === savedActive)) {
      setActiveSessionId(savedActive);
    } else {
      setActiveSessionId(list[0]?.id ?? null);
    }
  }, [userId]);

  useEffect(() => {
    syncFromStorage();
  }, [syncFromStorage]);

  useEffect(() => {
    const handleSync = () => {
      if (!isStreaming) {
        syncFromStorage();
      }
    };
    window.addEventListener(AI_CHAT_SYNC_EVENT, handleSync);
    return () => window.removeEventListener(AI_CHAT_SYNC_EVENT, handleSync);
  }, [isStreaming, syncFromStorage]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const messages: AIChatMessage[] = activeSession?.messages ?? [];

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isOpen, isStreaming]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const persistSessions = useCallback(
    (nextSessions: AIChatSession[], nextActiveId?: string | null) => {
      setSessions(nextSessions);
      saveAISessions(userId, nextSessions);
      if (nextActiveId !== undefined) {
        setActiveSessionId(nextActiveId);
        saveActiveAISessionId(userId, nextActiveId);
      }
    },
    [userId]
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setSessions((prev) => {
      const next = prev.map((s) => ({
        ...s,
        messages: s.messages.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
      }));
      saveAISessions(userId, next);
      return next;
    });
  }, [userId]);

  const startNewChat = useCallback(() => {
    stopStreaming();
    const fresh = createEmptySession();
    const next = [fresh, ...sessions.filter((s) => s.messages.length > 0)];
    persistSessions(next, fresh.id);
    setInput('');
  }, [stopStreaming, sessions, persistSessions]);

  const handleExpandToFullPage = () => {
    if (activeSessionId) {
      saveActiveAISessionId(userId, activeSessionId);
    }
    setIsOpen(false);
    navigate('/ai-assistant');
  };

  const sendMessage = useCallback(
    async (rawText?: string) => {
      const question = (rawText ?? input).trim();
      if (!question || isStreaming) return;

      let targetSessionId = activeSessionId;
      let baseSessions = sessions;

      if (!targetSessionId || !baseSessions.some((s) => s.id === targetSessionId)) {
        const fresh = createEmptySession();
        targetSessionId = fresh.id;
        baseSessions = [fresh, ...baseSessions];
      }

      const currentSession = baseSessions.find((s) => s.id === targetSessionId)!;
      const history: ChatHistoryTurn[] = currentSession.messages
        .filter((m) => !m.isError && m.content.trim())
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const nowIso = new Date().toISOString();
      const userMsg: AIChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: question,
        createdAt: nowIso,
      };
      const assistantId = `a-${Date.now() + 1}`;
      const assistantPlaceholder: AIChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        citations: [],
        isStreaming: true,
        createdAt: nowIso,
      };

      const isFirstUserMessage = currentSession.messages.filter((m) => m.role === 'user').length === 0;
      const updatedSessions = baseSessions.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              title: isFirstUserMessage ? buildSessionTitle(question) : s.title,
              updatedAt: nowIso,
              messages: [...s.messages, userMsg, assistantPlaceholder],
            }
          : s
      );

      // Đưa phiên hiện tại lên đầu danh sách
      const ordered = [
        updatedSessions.find((s) => s.id === targetSessionId)!,
        ...updatedSessions.filter((s) => s.id !== targetSessionId),
      ];

      setSessions(ordered);
      setActiveSessionId(targetSessionId);
      saveActiveAISessionId(userId, targetSessionId);
      setInput('');
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const userAny = currentUser as Record<string, unknown> | null;
      const campusId = typeof userAny?.campusId === 'number' ? userAny.campusId : undefined;
      const majorId = typeof userAny?.majorId === 'number' ? userAny.majorId : undefined;

      const updateAssistant = (updater: (m: AIChatMessage) => AIChatMessage, shouldSave = false) => {
        setSessions((prev) => {
          const next = prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  updatedAt: new Date().toISOString(),
                  messages: s.messages.map((m) => (m.id === assistantId ? updater(m) : m)),
                }
              : s
          );
          if (shouldSave) {
            saveAISessions(userId, next);
          }
          return next;
        });
      };

      try {
        await aiChatApi.streamMessage(
          {
            message: question,
            history,
            campus_id: campusId,
            major_id: majorId,
            top_k: 6,
          },
          {
            onMeta: (meta) => {
              updateAssistant((m) => ({ ...m, citations: meta.citations }));
            },
            onToken: (token) => {
              updateAssistant((m) => ({ ...m, content: m.content + token }));
            },
            onDone: () => {
              updateAssistant((m) => ({ ...m, isStreaming: false }), true);
              setIsStreaming(false);
            },
            onError: (errMsg) => {
              updateAssistant(
                (m) => ({ ...m, content: errMsg, isError: true, isStreaming: false }),
                true
              );
              setIsStreaming(false);
            },
          },
          controller.signal
        );
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
        updateAssistant(
          (m) => ({
            ...m,
            content: 'Không thể kết nối tới FHub AI. Vui lòng thử lại sau.',
            isError: true,
            isStreaming: false,
          }),
          true
        );
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
        updateAssistant((m) => ({ ...m, isStreaming: false }), true);
      }
    },
    [input, isStreaming, activeSessionId, sessions, currentUser, userId]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!currentUser || isAIPage || (isMessagesPage && !isOpen)) {
    return null;
  }

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Mở trợ lý FHub AI"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-[#0076D1] hover:bg-blue-700 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#0076D1]/30 active:scale-95 transition-all cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span className="hidden sm:inline">Hỏi FHub AI</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed z-50 bottom-4 right-4 left-4 sm:left-auto sm:w-[420px] h-[580px] max-h-[82vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden transition-all duration-200">
          {/* Header đồng bộ giao diện FHub, chỉ giữ tiêu đề cơ bản */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#0076D1] text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <h3 className="text-sm font-bold leading-tight truncate">FHub AI Assistant</h3>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={startNewChat}
                  title="Cuộc trò chuyện mới"
                  className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleExpandToFullPage}
                title="Mở toàn màn hình"
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Đóng"
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#F8F9FA] dark:bg-slate-950/60">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-2 py-6">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#0076D1] dark:text-sky-400 border border-blue-100 dark:border-blue-900 flex items-center justify-center mb-3">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                  Chào bạn! Tôi có thể giúp gì hôm nay?
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 max-w-[300px]">
                  Hỏi nhanh về môn học, bài viết, thảo luận, quy trình và tài liệu học tập trên FHub.
                </p>
                <div className="w-full space-y-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="w-full text-left text-xs px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0076D1] dark:hover:border-sky-500 hover:bg-blue-50/40 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#0076D1] text-white rounded-br-sm whitespace-pre-wrap'
                        : msg.isError
                          ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 rounded-bl-sm'
                          : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm shadow-xs'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      msg.content
                    ) : msg.content ? (
                      <MarkdownPreview content={msg.content} className="!space-y-2 !text-xs sm:!text-sm" />
                    ) : (
                      <div className="flex items-center gap-1.5 py-1 text-slate-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0076D1] animate-bounce" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0076D1] animate-bounce [animation-delay:150ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0076D1] animate-bounce [animation-delay:300ms]" />
                        <span className="ml-1 text-xs">Đang tra cứu dữ liệu FHub...</span>
                      </div>
                    )}
                  </div>

                  {/* Citations */}
                  {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                    <div className="mt-2 max-w-[92%] w-full space-y-1.5">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">
                        Nguồn tham khảo trên FHub ({msg.citations.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.citations.map((c) => (
                          <button
                            key={`${c.entity_type}-${c.entity_id}-${c.index}`}
                            type="button"
                            onClick={() => {
                              setIsOpen(false);
                              navigate(getCitationPath(c));
                            }}
                            title={c.snippet || c.title}
                            className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#0076D1] dark:hover:border-sky-500 text-[11px] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                          >
                            <span className="font-semibold text-[#0076D1] dark:text-sky-400">
                              [{c.index}]
                            </span>
                            {getCitationIcon(c.entity_type)}
                            <span className="truncate max-w-[200px]">{c.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Hỏi về môn học, tài liệu, thảo luận FHub..."
                disabled={isStreaming}
                className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0076D1]/25 focus:border-[#0076D1] max-h-28"
              />
              {isStreaming ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  title="Dừng trả lời"
                  className="p-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors cursor-pointer shrink-0"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => sendMessage()}
                  disabled={!input.trim()}
                  title="Gửi câu hỏi"
                  className="p-2.5 rounded-xl bg-[#0076D1] text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
