import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Plus,
  Send,
  Square,
  Trash2,
  Search,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  BookOpen,
  FileText,
  HelpCircle,
  GitBranch,
  GraduationCap,
  User as UserIcon,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import { aiChatApi, ChatHistoryTurn } from '../../services/api/aiChatApi';
import { useAuth } from '../../context/AuthContext';
import { MarkdownPreview } from '../../components/common/MarkdownPreview';
import {
  AIChatMessage,
  AIChatSession,
  buildSessionTitle,
  createEmptySession,
  getCitationPath,
  loadAISessions,
  loadActiveAISessionId,
  saveAISessions,
  saveActiveAISessionId,
} from '../../utils/aiChatStorage';

const STARTER_PROMPTS = [
  {
    title: 'Tìm hiểu môn học',
    prompt: 'Môn SWP391 học những nội dung gì và cần chuẩn bị gì?',
  },
  {
    title: 'Tra cứu tài liệu & bài viết',
    prompt: 'Tìm tài liệu và bài viết liên quan đến PRN212',
  },
  {
    title: 'Kinh nghiệm học tập',
    prompt: 'Quy trình học tập và làm đồ án hiệu quả tại FPT',
  },
  {
    title: 'Hỏi đáp cộng đồng',
    prompt: 'Tổng hợp các câu hỏi thường gặp về thực tập OJT tại FPTU',
  },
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

function formatSessionTime(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    if (diffDays === 1) return 'Hôm qua';
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return d.toLocaleDateString('vi-VN');
  } catch {
    return '';
  }
}

// Trang trò chuyện FHub AI toàn màn hình kèm thanh lịch sử hội thoại giống Gemini / ChatGPT
export const AIAssistantPage: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const userId = currentUser?.id ?? null;

  const [sessions, setSessions] = useState<AIChatSession[]>(() => {
    const existing = loadAISessions(userId);
    return existing.length > 0 ? existing : [createEmptySession()];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const existing = loadAISessions(userId);
    const savedActive = loadActiveAISessionId(userId);
    if (savedActive && existing.some((s) => s.id === savedActive)) {
      return savedActive;
    }
    return existing[0]?.id ?? '';
  });

  const [historyQuery, setHistoryQuery] = useState('');
  const [isHistoryOpen, setIsHistoryOpen] = useState(true);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Đồng bộ khi thay đổi người dùng
  useEffect(() => {
    const list = loadAISessions(userId);
    if (list.length > 0) {
      setSessions(list);
      const savedActive = loadActiveAISessionId(userId);
      const resolvedId = savedActive && list.some((s) => s.id === savedActive) ? savedActive : list[0].id;
      setActiveSessionId(resolvedId);
    } else {
      const fresh = createEmptySession();
      setSessions([fresh]);
      setActiveSessionId(fresh.id);
    }
  }, [userId]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? null,
    [sessions, activeSessionId]
  );

  const messages: AIChatMessage[] = activeSession?.messages ?? [];

  useEffect(() => {
    if (activeSession?.id) {
      saveActiveAISessionId(userId, activeSession.id);
    }
  }, [activeSession?.id, userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isStreaming]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [activeSession?.id]);

  const filteredSessions = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [sessions, historyQuery]);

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

  const handleNewChat = useCallback(() => {
    stopStreaming();
    // Nếu đang ở sẵn 1 phiên trống thì dùng lại luôn
    const existingEmpty = sessions.find((s) => s.messages.length === 0);
    if (existingEmpty) {
      setActiveSessionId(existingEmpty.id);
      saveActiveAISessionId(userId, existingEmpty.id);
      setInput('');
      textareaRef.current?.focus();
      return;
    }
    const fresh = createEmptySession();
    const next = [fresh, ...sessions];
    setSessions(next);
    setActiveSessionId(fresh.id);
    saveAISessions(userId, next);
    saveActiveAISessionId(userId, fresh.id);
    setInput('');
    textareaRef.current?.focus();
  }, [stopStreaming, sessions, userId]);

  const handleSelectSession = (sessionId: string) => {
    if (isStreaming) stopStreaming();
    setActiveSessionId(sessionId);
    saveActiveAISessionId(userId, sessionId);
  };

  const handleDeleteSession = (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (sessionId === activeSession?.id && isStreaming) {
      stopStreaming();
    }
    const remaining = sessions.filter((s) => s.id !== sessionId);
    if (remaining.length === 0) {
      const fresh = createEmptySession();
      setSessions([fresh]);
      setActiveSessionId(fresh.id);
      saveAISessions(userId, []);
      saveActiveAISessionId(userId, fresh.id);
      return;
    }
    setSessions(remaining);
    saveAISessions(userId, remaining);
    if (sessionId === activeSession?.id) {
      setActiveSessionId(remaining[0].id);
      saveActiveAISessionId(userId, remaining[0].id);
    }
  };

  const handleCopy = (msgId: string, content: string) => {
    navigator.clipboard?.writeText(content).catch(() => {});
    setCopiedId(msgId);
    setTimeout(() => setCopiedId((prev) => (prev === msgId ? null : prev)), 1500);
  };

  const sendMessage = useCallback(
    async (rawText?: string) => {
      const question = (rawText ?? input).trim();
      if (!question || isStreaming) return;

      let targetSessionId = activeSession?.id;
      let baseSessions = sessions;

      if (!targetSessionId || !baseSessions.some((s) => s.id === targetSessionId)) {
        const fresh = createEmptySession();
        targetSessionId = fresh.id;
        baseSessions = [fresh, ...baseSessions];
      }

      const currentSession = baseSessions.find((s) => s.id === targetSessionId)!;
      const history: ChatHistoryTurn[] = currentSession.messages
        .filter((m) => !m.isError && m.content.trim())
        .slice(-12)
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
      const updated = baseSessions.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              title: isFirstUserMessage ? buildSessionTitle(question) : s.title,
              updatedAt: nowIso,
              messages: [...s.messages, userMsg, assistantPlaceholder],
            }
          : s
      );

      const ordered = [
        updated.find((s) => s.id === targetSessionId)!,
        ...updated.filter((s) => s.id !== targetSessionId),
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
    [input, isStreaming, activeSession, sessions, currentUser, userId]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="h-[calc(100dvh-64px-2rem)] min-h-[560px] flex rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
      {/* Cột trái: Lịch sử trò chuyện (giống Gemini / ChatGPT) */}
      {isHistoryOpen && (
        <aside className="w-72 shrink-0 border-r border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col">
          <div className="p-3 border-b border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <button
              type="button"
              onClick={handleNewChat}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#0076D1] hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cuộc trò chuyện mới</span>
            </button>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Tìm lịch sử trò chuyện..."
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0076D1]/20 focus:border-[#0076D1]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Lịch sử trò chuyện ({filteredSessions.length})
            </div>

            {filteredSessions.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6 px-3">
                Không tìm thấy cuộc trò chuyện nào.
              </p>
            ) : (
              filteredSessions.map((session) => {
                const isActive = session.id === activeSession?.id;
                return (
                  <div
                    key={session.id}
                    onClick={() => handleSelectSession(session.id)}
                    className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-[#0076D1] dark:text-sky-300 border border-blue-200/70 dark:border-blue-800/60'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-transparent'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <MessageSquare
                        className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                          isActive ? 'text-[#0076D1] dark:text-sky-400' : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs truncate ${isActive ? 'font-bold' : 'font-medium'}`}>
                          {session.title}
                        </p>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {formatSessionTime(session.updatedAt)} · {session.messages.length} tin nhắn
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(e, session.id)}
                      title="Xóa cuộc trò chuyện"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Khu vực hội thoại chính */}
      <div className="flex-1 min-w-0 flex flex-col bg-white dark:bg-slate-900">
        {/* Header tối giản: chỉ hiển thị FHub AI Assistant */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsHistoryOpen((v) => !v)}
              title={isHistoryOpen ? 'Ẩn lịch sử trò chuyện' : 'Hiện lịch sử trò chuyện'}
              className="p-2 rounded-xl text-slate-500 hover:text-[#0076D1] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isHistoryOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0076D1] dark:text-sky-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              FHub AI Assistant
            </h1>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Đoạn chat mới</span>
          </button>
        </div>

        {/* Danh sách tin nhắn */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 bg-[#F8F9FA]/60 dark:bg-slate-950/30">
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.length === 0 ? (
              <div className="min-h-[360px] flex flex-col items-center justify-center text-center py-8">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#0076D1] dark:text-sky-400 border border-blue-100 dark:border-blue-900 flex items-center justify-center mb-4 shadow-xs">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                  Xin chào{currentUser?.fullName ? `, ${currentUser.fullName}` : ''}!
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-8">
                  Tôi có thể hỗ trợ tra cứu môn học, tài liệu, bài viết, thảo luận và quy trình học tập trên FHub.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                  {STARTER_PROMPTS.map((item) => (
                    <button
                      key={item.prompt}
                      type="button"
                      onClick={() => sendMessage(item.prompt)}
                      className="text-left p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-[#0076D1] dark:hover:border-sky-500 hover:shadow-sm transition-all cursor-pointer group"
                    >
                      <span className="text-xs font-bold text-[#0076D1] dark:text-sky-400 block mb-1">
                        {item.title}
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed group-hover:text-slate-900 dark:group-hover:text-white">
                        {item.prompt}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0076D1] dark:text-sky-400 border border-blue-100 dark:border-blue-900 flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end max-w-[80%]' : 'items-start flex-1 min-w-0'
                    }`}
                  >
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#0076D1] text-white rounded-br-sm whitespace-pre-wrap shadow-xs'
                          : msg.isError
                            ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 rounded-bl-sm w-full'
                            : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200/90 dark:border-slate-800 rounded-bl-sm shadow-2xs w-full'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        msg.content
                      ) : msg.content ? (
                        <MarkdownPreview content={msg.content} className="!space-y-2.5 !text-sm" />
                      ) : (
                        <div className="flex items-center gap-1.5 py-1 text-slate-400">
                          <span className="w-2 h-2 rounded-full bg-[#0076D1] animate-bounce" />
                          <span className="w-2 h-2 rounded-full bg-[#0076D1] animate-bounce [animation-delay:150ms]" />
                          <span className="w-2 h-2 rounded-full bg-[#0076D1] animate-bounce [animation-delay:300ms]" />
                          <span className="ml-1.5 text-xs">Đang tra cứu dữ liệu FHub...</span>
                        </div>
                      )}
                    </div>

                    {/* Nút sao chép nội dung trả lời */}
                    {msg.role === 'assistant' && msg.content && !msg.isStreaming && !msg.isError && (
                      <div className="mt-1.5 flex items-center gap-2 px-1">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-[#0076D1] transition-colors cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              <span className="text-emerald-600">Đã sao chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Nguồn tham khảo */}
                    {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                      <div className="mt-2.5 w-full space-y-1.5">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                          Nguồn tham khảo trên FHub ({msg.citations.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citations.map((c) => (
                            <button
                              key={`${c.entity_type}-${c.entity_id}-${c.index}`}
                              type="button"
                              onClick={() => navigate(getCitationPath(c))}
                              title={c.snippet || c.title}
                              className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#0076D1] dark:hover:border-sky-500 text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                            >
                              <span className="font-bold text-[#0076D1] dark:text-sky-400">
                                [{c.index}]
                              </span>
                              {getCitationIcon(c.entity_type)}
                              <span className="truncate max-w-[240px]">{c.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Khung nhập tin nhắn cố định đáy (kiểu Gemini / ChatGPT) */}
        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-[#0076D1]/25 focus-within:border-[#0076D1] transition-all">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Nhập câu hỏi cho FHub AI Assistant..."
                disabled={isStreaming}
                className="flex-1 resize-none bg-transparent px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none max-h-36"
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
      </div>
    </div>
  );
};
