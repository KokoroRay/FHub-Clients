import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  FileText,
  GitBranch,
  HelpCircle,
  BookOpen,
} from 'lucide-react';
import { seriesApi, SeriesDetailDto } from '../../services/api/contentApi';
import { useLanguage } from '../../context/LanguageContext';

type SeriesContentType = 'ARTICLE' | 'WORKFLOW' | 'QUESTION';

interface SeriesSidebarCardProps {
  currentType: SeriesContentType;
  currentId: number | string;
  variant?: 'sidebar' | 'banner' | 'footer';
  onSeriesAvailabilityChange?: (hasSeries: boolean) => void;
}

const CACHE_TTL_MS = 60_000;
let allSeriesCache: { data: SeriesDetailDto[]; fetchedAt: number } | null = null;
let allSeriesInFlight: Promise<SeriesDetailDto[]> | null = null;
const seriesByIdCache = new Map<number, { data: SeriesDetailDto; fetchedAt: number }>();

export function invalidateSeriesCache(seriesId?: number): void {
  allSeriesCache = null;
  allSeriesInFlight = null;
  if (typeof seriesId === 'number' && !isNaN(seriesId) && seriesId > 0) {
    seriesByIdCache.delete(seriesId);
  } else {
    seriesByIdCache.clear();
  }
}

async function loadSeriesByIdCached(seriesId: number): Promise<SeriesDetailDto | null> {
  const cached = seriesByIdCache.get(seriesId);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.data;
  }
  try {
    const data = await seriesApi.getSeriesById(seriesId);
    if (data) {
      seriesByIdCache.set(seriesId, { data, fetchedAt: Date.now() });
    }
    return data || null;
  } catch {
    return null;
  }
}

async function loadAllSeriesDetailsCached(): Promise<SeriesDetailDto[]> {
  if (allSeriesCache && Date.now() - allSeriesCache.fetchedAt < CACHE_TTL_MS) {
    return allSeriesCache.data;
  }
  if (allSeriesInFlight) {
    return allSeriesInFlight;
  }

  allSeriesInFlight = (async () => {
    try {
      const listRes = await seriesApi.getSeriesList({ pageSize: 50 });
      const listItems = listRes?.items || [];
      if (listItems.length === 0) {
        allSeriesCache = { data: [], fetchedAt: Date.now() };
        return [];
      }
      const details = await Promise.allSettled(
        listItems.map((s) => loadSeriesByIdCached(s.seriesId))
      );
      const valid: SeriesDetailDto[] = [];
      details.forEach((r) => {
        if (r.status === 'fulfilled' && r.value) {
          valid.push(r.value);
        }
      });
      allSeriesCache = { data: valid, fetchedAt: Date.now() };
      return valid;
    } catch {
      return [];
    } finally {
      allSeriesInFlight = null;
    }
  })();

  return allSeriesInFlight;
}

const buildItemUrl = (type: SeriesContentType, contentId: number, seriesId: number | string): string => {
  const base =
    type === 'WORKFLOW'
      ? `/workflows/${contentId}`
      : type === 'QUESTION'
      ? `/discussions/${contentId}`
      : `/articles/${contentId}`;
  return `${base}?seriesId=${seriesId}`;
};

export const SeriesSidebarCard: React.FC<SeriesSidebarCardProps> = ({
  currentType,
  currentId,
  variant = 'sidebar',
  onSeriesAvailabilityChange,
}) => {
  const [searchParams] = useSearchParams();
  const { t } = useLanguage();
  const seriesIdParam = searchParams.get('seriesId');

  const [series, setSeries] = useState<SeriesDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);

  const numericCurrentId = Number(String(currentId).replace(/\D/g, ''));

  useEffect(() => {
    if (!numericCurrentId || isNaN(numericCurrentId)) {
      setSeries(null);
      return;
    }

    let isMounted = true;
    const load = async () => {
      const numericSeriesId = seriesIdParam ? Number(seriesIdParam) : 0;
      if (numericSeriesId > 0 && !isNaN(numericSeriesId)) {
        const cached = seriesByIdCache.get(numericSeriesId);
        if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
          if (isMounted) setSeries(cached.data);
          return;
        }
        setIsLoading(true);
        try {
          const data = await loadSeriesByIdCached(numericSeriesId);
          if (isMounted) setSeries(data);
        } finally {
          if (isMounted) setIsLoading(false);
        }
        return;
      }

      // Tự động dò tìm Series chứa bài viết/workflow/câu hỏi hiện tại khi mở trực tiếp không có ?seriesId=
      setIsLoading(true);
      try {
        const allSeries = await loadAllSeriesDetailsCached();
        const matched = allSeries.find((s) =>
          (s.items || []).some(
            (item) =>
              (item.contentType || 'ARTICLE').toUpperCase() === currentType &&
              Number(item.contentId) === numericCurrentId
          )
        );
        if (isMounted) setSeries(matched || null);
      } catch (err) {
        console.warn('Could not auto-detect series for content:', err);
        if (isMounted) setSeries(null);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void load();
    return () => {
      isMounted = false;
    };
  }, [seriesIdParam, currentType, numericCurrentId]);

  useEffect(() => {
    if (!onSeriesAvailabilityChange) return;
    const hasValidSeries = Boolean(series && series.items && series.items.length > 0);
    onSeriesAvailabilityChange(hasValidSeries);
  }, [series, onSeriesAvailabilityChange]);

  if (isLoading && !series && seriesIdParam && variant !== 'footer') {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-2xs">
        <div className="h-4 w-32 bg-slate-100 dark:bg-slate-800 rounded animate-pulse mb-3" />
        <div className="space-y-2">
          <div className="h-8 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
          <div className="h-8 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!series || !series.items || series.items.length === 0) return null;

  const orderedItems = [...series.items].sort((a, b) => (a.position || 0) - (b.position || 0));

  const currentIndex = orderedItems.findIndex(
    (item) =>
      (item.contentType || 'ARTICLE').toUpperCase() === currentType &&
      Number(item.contentId) === numericCurrentId
  );

  const prevItem = currentIndex > 0 ? orderedItems[currentIndex - 1] : null;
  const nextItem =
    currentIndex >= 0 && currentIndex < orderedItems.length - 1
      ? orderedItems[currentIndex + 1]
      : null;

  const progressPct =
    currentIndex >= 0 ? Math.round(((currentIndex + 1) / orderedItems.length) * 100) : 0;

  const renderTypeIcon = (type: SeriesContentType) => {
    if (type === 'WORKFLOW') return <GitBranch className="w-3 h-3 text-violet-500 shrink-0" />;
    if (type === 'QUESTION') return <HelpCircle className="w-3 h-3 text-amber-500 shrink-0" />;
    return <FileText className="w-3 h-3 text-[#0076D1] shrink-0" />;
  };

  // Biến thể thanh điều hướng cuối bài viết (Prev / Next trực tiếp trong Series)
  if (variant === 'footer') {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200/80 dark:border-blue-900/60 shadow-2xs overflow-hidden">
        <div className="px-5 py-3 bg-gradient-to-r from-blue-50/90 via-indigo-50/60 to-purple-50/40 dark:from-blue-950/40 dark:to-indigo-950/30 border-b border-blue-100/80 dark:border-blue-900/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#0076D1]/10 text-[#0076D1] dark:text-blue-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#0076D1] dark:text-blue-400">
                {t('Thuộc Series')} {currentIndex >= 0 ? `• ${t('Phần')} ${currentIndex + 1}/${orderedItems.length}` : ''}
              </div>
              <Link
                to={`/series/${series.seriesId}`}
                className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 hover:text-[#0076D1] transition-colors truncate block"
              >
                {series.title}
              </Link>
            </div>
          </div>
          <Link
            to={`/series/${series.seriesId}`}
            className="text-[11px] font-semibold text-[#0076D1] hover:underline shrink-0"
          >
            {t('Xem tất cả')} →
          </Link>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {prevItem ? (
            <Link
              to={buildItemUrl(
                ((prevItem.contentType || 'ARTICLE').toUpperCase() as SeriesContentType),
                prevItem.contentId,
                series.seriesId
              )}
              className="group flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-all"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 group-hover:bg-[#0076D1] group-hover:text-white text-slate-500 flex items-center justify-center shrink-0 transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {t('Bài trước')}
                </div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-[#0076D1] line-clamp-1">
                  {prevItem.title || `${t('Phần')} ${currentIndex}`}
                </div>
              </div>
            </Link>
          ) : (
            <div className="hidden sm:block" />
          )}

          {nextItem ? (
            <Link
              to={buildItemUrl(
                ((nextItem.contentType || 'ARTICLE').toUpperCase() as SeriesContentType),
                nextItem.contentId,
                series.seriesId
              )}
              className="group flex items-center justify-between gap-3 p-3 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 hover:border-[#0076D1] hover:bg-blue-50/80 dark:hover:bg-blue-950/40 transition-all text-right sm:text-left"
            >
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#0076D1] dark:text-blue-400">
                  {t('Bài tiếp theo')}
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0076D1] line-clamp-1">
                  {nextItem.title || `${t('Phần')} ${currentIndex + 2}`}
                </div>
              </div>
              <div className="w-8 h-8 rounded-lg bg-[#0076D1] text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                <ChevronRight className="w-4 h-4" />
              </div>
            </Link>
          ) : (
            <div />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200/90 dark:border-blue-900/60 shadow-xs overflow-hidden">
      {/* Header + Progress Bar */}
      <div className="px-4 py-3.5 bg-gradient-to-r from-blue-50/90 via-indigo-50/60 to-purple-50/40 dark:from-blue-950/40 dark:to-indigo-950/30 border-b border-blue-100/80 dark:border-blue-900/50">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0076D1] dark:text-blue-400">
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>{t('Series')}</span>
              {currentIndex >= 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#0076D1] text-white text-[10px] font-bold leading-none">
                  {currentIndex + 1} / {orderedItems.length}
                </span>
              )}
            </div>
            <Link
              to={`/series/${series.seriesId}`}
              className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-slate-100 hover:text-[#0076D1] transition-colors line-clamp-2 mt-1 block leading-snug"
              title={series.title}
            >
              {series.title}
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label={isExpanded ? t('Thu gọn') : t('Mở rộng')}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {/* Thanh tiến độ đọc Series */}
        {currentIndex >= 0 && (
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-blue-100/90 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0076D1] to-indigo-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </div>

      {/* Items List */}
      {isExpanded && (
        <div
          className={`p-2 space-y-1 overflow-y-auto ${
            variant === 'sidebar' ? 'max-h-80' : 'max-h-60'
          }`}
        >
          {orderedItems.map((item, idx) => {
            const itemType = ((item.contentType || 'ARTICLE').toUpperCase() as SeriesContentType);
            const isActive = idx === currentIndex;
            const url = buildItemUrl(itemType, item.contentId, series.seriesId);
            const label = item.title || `${t('Phần')} ${idx + 1} (#${item.contentId})`;

            return (
              <Link
                key={item.seriesItemId}
                to={url}
                className={`relative flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-all ${
                  isActive
                    ? 'bg-blue-50/90 dark:bg-blue-950/50 text-[#0076D1] dark:text-blue-300 font-bold border border-blue-200/90 dark:border-blue-800/80 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-lg text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                    isActive
                      ? 'bg-[#0076D1] text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="line-clamp-2 leading-snug block">{label}</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
                      {renderTypeIcon(itemType)}
                      {itemType === 'WORKFLOW'
                        ? t('Workflow')
                        : itemType === 'QUESTION'
                        ? t('Q&A')
                        : t('Article')}
                    </span>
                    {isActive && (
                      <span className="text-[10px] font-bold text-[#0076D1] dark:text-blue-400">
                        • {t('Đang đọc')}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Prev / Next Controls */}
      {(prevItem || nextItem) && (
        <div className="px-3 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/30 flex items-center justify-between gap-2 text-[11px]">
          {prevItem ? (
            <Link
              to={buildItemUrl(
                ((prevItem.contentType || 'ARTICLE').toUpperCase() as SeriesContentType),
                prevItem.contentId,
                series.seriesId
              )}
              className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0076D1] transition-colors truncate max-w-[48%]"
              title={prevItem.title || ''}
            >
              <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('Bài trước')}</span>
            </Link>
          ) : (
            <span />
          )}

          {nextItem ? (
            <Link
              to={buildItemUrl(
                ((nextItem.contentType || 'ARTICLE').toUpperCase() as SeriesContentType),
                nextItem.contentId,
                series.seriesId
              )}
              className="inline-flex items-center gap-1 font-semibold text-[#0076D1] hover:underline transition-colors truncate max-w-[48%] ml-auto"
              title={nextItem.title || ''}
            >
              <span className="truncate">{t('Bài tiếp theo')}</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
};
