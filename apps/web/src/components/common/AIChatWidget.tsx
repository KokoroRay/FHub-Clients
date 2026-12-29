import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Sparkles,
  X,
  Send,
  Square,
  Trash2,
  BookOpen,
  FileText,
  HelpCircle,
  GitBranch,
  GraduationCap,
  User as UserIcon,
  ExternalLink,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { aiChatApi, ChatCitation, ChatHistoryTurn } from '../../services/api/aiChatApi';
import { useAuth } from '../../context/AuthContext';
import { MarkdownPreview } from './MarkdownPreview';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: ChatCitation[];
  isError?: boolean;
  isStreaming?: boolean;
}

const STORAGE_KEY = 'fhub_ai_chat_messages_v1';

const STARTER_PROMPTS = [
  'Môn SWP391 học những nội dung gì và cần chuẩn bị gì?',
  'Tìm tài liệu và bài viết liên quan đến PRN212',
  'Quy trình học tập và làm đồ án hiệu quả tại FPT',
];

function getCitationPath(c: ChatCitation): string {
  const type = String(c.entity_type || '').toUpperCase();
  if (type === 'ARTICLE') return `/articles/${c.entity_id}`;
  if (type === 'QUESTION') return `/discussions/${c.entity_id}`;
  if (type === 'STUDY_MATERIAL') return `/materials/${c.entity_id}`;
  if (type === 'WORKFLOW') return `/workflows/${c.entity_id}`;
  if (type === 'COURSE') return `/courses/${c.course_code || c.entity_id}`;
  if (type === 'USER') return `/profile/${c.entity_id}`;
  return '/search';
}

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
      return <GraduationCap className="w-3.5 h-3.5 shrink-0 text-orange-500" />;
    default:
      return <UserIcon className="w-3.5 h-3.5 shrink-0 text-slate-500" />;
  }
}

function loadStoredMessages(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const AIChatWidget: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(loadStoredMessages);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isMessagesPage = location.pathname.startsWith('/messages');

  useEffect(() => {
    try {
      const toSave = messages.filter((m) => !m.isStreaming).slice(-30);
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // Bỏ qua lỗi quota sessionStorage
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m))
    );
  }, []);

  const clearChat = useCallback(() => {
    stopStreaming();
    setMessages([]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, [stopStreaming]);

  const sendMessage = useCallback(
    async (rawText?: string) => {
      const question = (rawText ?? input).trim();
      if (!question || isStreaming) return;

      const history: ChatHistoryTurn[] = messages
        .filter((m) => !m.isError && m.content.trim())
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: question,
      };
      const assistantId = `a-${Date.now() + 1}`;
      const assistantPlaceholder: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        citations: [],
        isStreaming: true,
      };

      setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
      setInput('');
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const userAny = currentUser as (Record<string, unknown> | null);
      const campusId = typeof userAny?.campusId === 'number' ? userAny.campusId : undefined;
      const majorId = typeof userAny?.majorId === 'number' ? userAny.majorId : undefined;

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
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, citations: meta.citations } : m
                )
              );
            },
            onToken: (token) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + token } : m
                )
              );
            },
            onDone: () => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, isStreaming: false } : m
                )
              );
              setIsStreaming(false);
            },
            onError: (errMsg) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: errMsg,
                        isError: true,
                        isStreaming: false,
                      }
                    : m
                )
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
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: 'Không thể kết nối tới FHub AI. Vui lòng thử lại sau.',
                  isError: true,
                  isStreaming: false,
                }
              : m
          )
        );
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, isStreaming: false } : m))
        );
      }
    },
    [input, isStreaming, messages, currentUser]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (isMessagesPage && !isOpen) {
    return null;
  }

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Mở trợ lý FHub AI"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-500/30 hover:from-orange-600 hover:to-amber-600 active:scale-95 transition-all cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span className="hidden sm:inline">Hỏi FHub AI</span>
        </button>
      )}

      {isOpen && (
        <div
          className={`fixed z-50 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden transition-all duration-200 ${
            isExpanded
              ? 'inset-4 sm:inset-8 rounded-2xl'
              : 'bottom-4 right-4 left-4 sm:left-auto sm:w-[420px] h-[580px] max-h-[82vh] rounded-2xl'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold leading-tight truncate">FHub AI Assistant</h3>
                <p className="text-[11px] text-white/85 truncate">
                  RAG Knowledge Base · DeepSeek V4.1-Flash
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearChat}
                  title="Xóa cuộc trò chuyện"
                  className="p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                title={isExpanded ? 'Thu gọn' : 'Mở rộng'}
                className="hidden sm:inline-flex p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Đóng"
                className="p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-slate-50/60 dark:bg-slate-950/40">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-2 py-6">
                <div className="w-12 h-12 rounded-2xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center mb-3">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  Chào bạn! Tôi có thể giúp gì hôm nay?
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 max-w-[300px]">
                  Tôi tìm kiếm trực tiếp trên bài viết, thảo luận, môn học, quy trình và tài liệu của FHub để trả lời kèm nguồn trích dẫn.
                </p>
                <div className="w-full space-y-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="w-full text-left text-xs px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-orange-400 dark:hover:border-orange-500 hover:bg-orange-50/50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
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
                        ? 'bg-orange-500 text-white rounded-br-sm whitespace-pre-wrap'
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
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-bounce" />
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-bounce [animation-delay:150ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-bounce [animation-delay:300ms]" />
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
                              navigate(getCitationPath(c));
                              setIsExpanded(false);
                            }}
                            title={c.snippet || c.title}
                            className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-orange-400 dark:hover:border-orange-500 text-[11px] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                          >
                            <span className="font-semibold text-orange-600 dark:text-orange-400">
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
                className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 max-h-28"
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
                  className="p-2.5 rounded-xl bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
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
