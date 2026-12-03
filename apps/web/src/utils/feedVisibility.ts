export interface FeedVisibilitySettings {
  hideWelcomeBanner: boolean;
  hideQuickShortcuts: boolean;
  hideResourceLibrary: boolean;
}

const STORAGE_KEY = 'fhub_feed_visibility_settings';
export const FEED_VISIBILITY_EVENT = 'fhub:feed-visibility-changed';

const DEFAULT_SETTINGS: FeedVisibilitySettings = {
  hideWelcomeBanner: false,
  hideQuickShortcuts: false,
  hideResourceLibrary: false,
};

export function getFeedVisibilitySettings(): FeedVisibilitySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      hideWelcomeBanner: Boolean(parsed?.hideWelcomeBanner),
      hideQuickShortcuts: Boolean(parsed?.hideQuickShortcuts),
      hideResourceLibrary: Boolean(parsed?.hideResourceLibrary),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function setFeedVisibilitySettings(next: FeedVisibilitySettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(FEED_VISIBILITY_EVENT, { detail: next }));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}
