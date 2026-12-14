import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, User as UserIcon } from 'lucide-react';
import { searchApi, SemanticSearchResultItem } from '../../services/api/searchApi';
import { normalizeMediaUrl } from '../../utils/mediaUtils';

interface MentionInputProps {
  value: string;
  onChange: (value: string) => void;
  onTypingChange?: (isTyping: boolean) => void;
  onSubmit?: () => void;
  placeholder?: string;
  rows?: number;
  className?: string;
  disabled?: boolean;
}

const MENTION_REGEX = /@\[([^\]]+)\]\((\d+)\)/g;

// Trích xuất danh sách UserId duy nhất được gắn thẻ @[Name](userId) trong nội dung
export function extractMentionedUserIds(text: string): number[] {
  if (!text) return [];
  const ids = new Set<number>();
  const regex = new RegExp(MENTION_REGEX.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const uid = Number(match[2]);
    if (uid > 0 && !isNaN(uid)) ids.add(uid);
  }
  return Array.from(ids);
}

// Hiển thị nội dung gọn đẹp cho thông báo (đổi @[Tên](id) -> @Tên)
export function formatMentionPreview(text: string): string {
  return (text || '').replace(new RegExp(MENTION_REGEX.source, 'g'), '@$1').trim();
}

// Chuyển đổi chuỗi @[Name](id) -> DOM HTML có thẻ pill giống Facebook
function serializeValueToHtml(val: string): string {
  if (!val) return '';
  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  let html = '';
  let lastIdx = 0;
  const regex = new RegExp(MENTION_REGEX.source, 'g');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(val)) !== null) {
    if (match.index > lastIdx) {
      html += escapeHtml(val.slice(lastIdx, match.index)).replace(/\n/g, '<br>');
    }
    const name = escapeHtml(match[1]);
    const id = escapeHtml(match[2]);
    html += `<span contenteditable="false" data-mention-id="${id}" data-mention-name="${name}" class="inline-flex items-center rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-200 font-semibold px-1.5 py-0.2 mx-0.5 select-all align-baseline">${name}</span>`;
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < val.length) {
    html += escapeHtml(val.slice(lastIdx)).replace(/\n/g, '<br>');
  }
  return html;
}

// Chuyển đổi DOM trong contentEditable -> chuỗi @[Name](id) để gửi API
function serializeDomToValue(root: HTMLElement): string {
  let result = '';
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      result += (node.textContent || '').replace(/\u00A0/g, ' ');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const mentionId = el.getAttribute('data-mention-id');
    const mentionName = el.getAttribute('data-mention-name');
    if (mentionId && mentionName) {
      result += `@[${mentionName}](${mentionId})`;
      return;
    }

    if (el.tagName === 'BR') {
      result += '\n';
      return;
    }

    const isBlock = el.tagName === 'DIV' || el.tagName === 'P';
    if (isBlock && result.length > 0 && !result.endsWith('\n')) {
      result += '\n';
    }
    el.childNodes.forEach(walk);
  };

  root.childNodes.forEach(walk);
  return result;
}

// Lấy chuỗi @query ngay trước con trỏ hiện tại trong contentEditable
function getMentionQueryAtCursor(root: HTMLElement): { query: string; range: Range } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;

  const range = sel.getRangeAt(0);
  if (!root.contains(range.startContainer) || range.startContainer.nodeType !== Node.TEXT_NODE) {
    return null;
  }

  const textNode = range.startContainer as Text;
  const textBefore = (textNode.textContent || '').slice(0, range.startOffset);
  const match = textBefore.match(/(^|\s|\u00A0)@([^\s@\u00A0]{1,30})$/);
  if (!match) return null;

  const atIndex = range.startOffset - match[2].length - 1;
  const replaceRange = document.createRange();
  replaceRange.setStart(textNode, atIndex);
  replaceRange.setEnd(textNode, range.startOffset);

  return { query: match[2], range: replaceRange };
}

// Ô nhập liệu hỗ trợ @Mention trực quan kiểu Facebook (hiển thị pill tên xanh thay vì cú pháp thô)
export const MentionInput: React.FC<MentionInputProps> = ({
  value,
  onChange,
  onTypingChange,
  onSubmit,
  placeholder = 'Nhập nội dung... (gõ @ để gắn thẻ bạn bè)',
  rows = 3,
  className = '',
  disabled = false,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastSerializedRef = useRef<string>(value);
  const typingTimeoutRef = useRef<number | null>(null);
  const activeMentionRangeRef = useRef<Range | null>(null);

  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SemanticSearchResultItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  // Đồng bộ khi value bên ngoài thay đổi (ví dụ reset về '' sau khi gửi)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastSerializedRef.current) {
      el.innerHTML = serializeValueToHtml(value);
      lastSerializedRef.current = value;
    }
  }, [value]);

  useEffect(() => {
    if (mentionQuery === null || mentionQuery.trim().length < 1) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchApi.searchUsers({ query: mentionQuery.trim(), limit: 6, score_threshold: 0.1 });
        setSuggestions(res.results || []);
        setActiveIndex(0);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => window.clearTimeout(timer);
  }, [mentionQuery]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const syncValueFromDom = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const serialized = serializeDomToValue(el);
    lastSerializedRef.current = serialized;
    onChange(serialized);

    if (onTypingChange) {
      onTypingChange(true);
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = window.setTimeout(() => {
        onTypingChange(false);
      }, 2500);
    }

    const found = getMentionQueryAtCursor(el);
    if (found) {
      activeMentionRangeRef.current = found.range;
      setMentionQuery(found.query);
    } else {
      activeMentionRangeRef.current = null;
      setMentionQuery(null);
    }
  }, [onChange, onTypingChange]);

  const handleSelectUser = (user: SemanticSearchResultItem) => {
    const el = editorRef.current;
    const range = activeMentionRangeRef.current;
    if (!el || !range) return;

    const displayName = (user.full_name || user.display_name || user.title || `User ${user.entity_id}`).replace(/[\[\]]/g, '');

    const pill = document.createElement('span');
    pill.contentEditable = 'false';
    pill.setAttribute('data-mention-id', String(user.entity_id));
    pill.setAttribute('data-mention-name', displayName);
    pill.className =
      'inline-flex items-center rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-200 font-semibold px-1.5 py-0.2 mx-0.5 select-all align-baseline';
    pill.textContent = displayName;

    const spaceNode = document.createTextNode('\u00A0');

    range.deleteContents();
    range.insertNode(spaceNode);
    range.insertNode(pill);

    // Đặt con trỏ ngay sau khoảng trắng phía sau pill
    const sel = window.getSelection();
    if (sel) {
      const nextRange = document.createRange();
      nextRange.setStartAfter(spaceNode);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }

    activeMentionRangeRef.current = null;
    setMentionQuery(null);
    setSuggestions([]);
    syncValueFromDom();
    el.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (mentionQuery !== null && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const picked = suggestions[activeIndex];
        if (picked) handleSelectUser(picked);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionQuery(null);
        setSuggestions([]);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && rows === 1 && onSubmit) {
      e.preventDefault();
      onSubmit();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
  };

  const minHeightClass = rows === 1 ? 'min-h-[38px]' : rows <= 3 ? 'min-h-[80px]' : 'min-h-[140px]';
  const isEmpty = !value || value.length === 0;

  return (
    <div className="relative w-full">
      {isEmpty && (
        <div className="pointer-events-none absolute left-3.5 top-2.5 right-3.5 truncate text-sm text-slate-400 select-none">
          {placeholder}
        </div>
      )}

      <div
        ref={editorRef}
        contentEditable={!disabled}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline={rows > 1}
        onInput={syncValueFromDom}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        className={`w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40 whitespace-pre-wrap break-words ${minHeightClass} ${
          disabled ? 'opacity-60 cursor-not-allowed' : ''
        } ${className}`}
      />

      {mentionQuery !== null && (loading || suggestions.length > 0) && (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg">
          {loading && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Đang tìm sinh viên...
            </div>
          )}
          {!loading &&
            suggestions.map((u, idx) => {
              const name = u.full_name || u.display_name || u.title || `Sinh viên #${u.entity_id}`;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={u.entity_id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectUser(u);
                  }}
                  className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-900/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-700/60'
                  }`}
                >
                  {u.avatar_url ? (
                    <img
                      src={normalizeMediaUrl(u.avatar_url)}
                      alt={name}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600">
                      <UserIcon className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{name}</p>
                    {u.student_code && (
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">{u.student_code}</p>
                    )}
                  </div>
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
};

// Hiển thị nội dung có chứa @[DisplayName](userId) thành thẻ tên nổi bật kiểu Facebook
export const MentionText: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => {
  const parts: React.ReactNode[] = [];
  const regex = /@\[([^\]]+)\]\((\d+)\)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const name = match[1];
    const userId = match[2];
    parts.push(
      <Link
        key={`${userId}-${match.index}`}
        to={`/profile/${userId}`}
        className="inline-flex items-center rounded bg-blue-100/80 dark:bg-blue-900/50 px-1.5 py-0.2 font-semibold text-blue-700 dark:text-blue-200 hover:underline"
      >
        {name}
      </Link>,
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <span className={className}>{parts}</span>;
};
