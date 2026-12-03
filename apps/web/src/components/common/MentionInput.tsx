import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, User as UserIcon } from 'lucide-react';
import { searchApi, SemanticSearchResultItem } from '../../services/api/searchApi';
import { normalizeMediaUrl } from '../../utils/mediaUtils';

interface MentionInputProps {
  value: string;
  onChange: (value: string) => void;
  onTypingChange?: (isTyping: boolean) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
  disabled?: boolean;
}

// Ô nhập liệu hỗ trợ @Mention (gõ @tên để gợi ý sinh viên) và phát sự kiện đang nhập (typing)
export const MentionInput: React.FC<MentionInputProps> = ({
  value,
  onChange,
  onTypingChange,
  placeholder = 'Nhập nội dung... (gõ @ để gắn thẻ bạn bè)',
  rows = 3,
  className = '',
  disabled = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState<number>(-1);
  const [suggestions, setSuggestions] = useState<SemanticSearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);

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
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [mentionQuery]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextVal = e.target.value;
    onChange(nextVal);

    if (onTypingChange) {
      onTypingChange(true);
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = window.setTimeout(() => {
        onTypingChange(false);
      }, 2500);
    }

    const cursor = e.target.selectionStart ?? nextVal.length;
    const textBeforeCursor = nextVal.slice(0, cursor);
    const match = textBeforeCursor.match(/(^|\s)@([^\s@\[\]]{1,30})$/);
    if (match) {
      setMentionQuery(match[2]);
      setMentionStartIndex(cursor - match[2].length - 1);
    } else {
      setMentionQuery(null);
      setMentionStartIndex(-1);
    }
  };

  const handleSelectUser = (user: SemanticSearchResultItem) => {
    const displayName = (user.full_name || user.display_name || user.title || `User ${user.entity_id}`).replace(/[\[\]]/g, '');
    const tag = `@[${displayName}](${user.entity_id}) `;
    const before = value.slice(0, mentionStartIndex);
    const afterStart = mentionStartIndex + 1 + (mentionQuery?.length ?? 0);
    const after = value.slice(afterStart);
    const updated = `${before}${tag}${after}`;
    onChange(updated);
    setMentionQuery(null);
    setMentionStartIndex(-1);
    setSuggestions([]);
    textareaRef.current?.focus();
  };

  return (
    <div className="relative w-full">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleInputChange}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        className={`w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40 ${className}`}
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
            suggestions.map((u) => {
              const name = u.full_name || u.display_name || u.title || `Sinh viên #${u.entity_id}`;
              return (
                <button
                  key={u.entity_id}
                  type="button"
                  onClick={() => handleSelectUser(u)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-orange-50 dark:hover:bg-slate-700/60 transition-colors"
                >
                  {u.avatar_url ? (
                    <img
                      src={normalizeMediaUrl(u.avatar_url)}
                      alt={name}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-900/40 text-orange-600">
                      <UserIcon className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900 dark:text-slate-100">{name}</p>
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

// Hiển thị nội dung có chứa @[DisplayName](userId) thành link có thể bấm vào trang cá nhân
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
        className="inline-flex items-center rounded bg-orange-50 dark:bg-orange-900/30 px-1.5 py-0.5 font-semibold text-orange-600 dark:text-orange-400 hover:underline"
      >
        @{name}
      </Link>,
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <span className={className}>{parts}</span>;
};
