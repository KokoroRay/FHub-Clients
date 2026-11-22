import { normalizeMediaUrl } from './mediaUtils';

/**
 * Shared formatting utilities for FHub Mobile
 */

export function extractImagesFromContent(raw?: string | null): string[] {
  if (!raw) return [];
  const urls: string[] = [];
  const add = (u: string) => {
    const clean = normalizeMediaUrl(u.trim());
    if (clean && !urls.includes(clean)) urls.push(clean);
  };

  // HTML <img src="...">
  const imgTagRe = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = imgTagRe.exec(raw)) !== null) {
    if (m[1]) add(m[1]);
  }

  // Markdown ![alt](url)
  const mdImgRe = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  while ((m = mdImgRe.exec(raw)) !== null) {
    if (m[1]) add(m[1]);
  }

  // Markdown [file.png](url)
  const mdFileImgRe = /\[[^\]]+\.(?:png|jpe?g|webp|gif)\]\(([^)\s]+)\)/gi;
  while ((m = mdFileImgRe.exec(raw)) !== null) {
    if (m[1]) add(m[1]);
  }

  return urls;
}

export function formatRelativeTime(dateInput?: string | Date | null): string {
  if (!dateInput) return '';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return typeof dateInput === 'string' ? dateInput : '';

  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} ngày trước`;

  return formatShortDate(date);
}

export function formatShortDate(dateInput?: string | Date | null): string {
  if (!dateInput) return '';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

export function stripHtmlAndMarkdown(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*_`>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function extractApiError(err: any, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.'): string {
  if (!err) return fallback;
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (data?.message) return String(data.message);
  if (data?.title) return String(data.title);
  if (data?.error) return String(data.error);
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return String(data.errors[0]);
  }
  if (data?.errors && typeof data.errors === 'object') {
    const firstKey = Object.keys(data.errors)[0];
    if (firstKey && Array.isArray(data.errors[firstKey]) && data.errors[firstKey][0]) {
      return String(data.errors[firstKey][0]);
    }
  }
  if (err?.message === 'Network Error') {
    return 'Không thể kết nối đến máy chủ FHub. Vui lòng kiểm tra kết nối mạng.';
  }
  if (err?.code === 'ECONNABORTED') {
    return 'Yêu cầu quá thời gian chờ. Vui lòng thử lại.';
  }
  return err?.message || fallback;
}

export function getInitials(name?: string | null): string {
  if (!name?.trim()) return 'FH';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
