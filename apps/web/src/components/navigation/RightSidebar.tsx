import { extractStudentIdFromEmail, formatDisplayDate, isUserExternal } from '../../utils/fptEmailValidator';
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCampusDetails } from '../../hooks/useCampusDetails';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import { questionApi, articleApi } from '../../services/api/contentApi';
import { PeopleYouMayKnowCard } from '../../features/feed/PeopleYouMayKnowCard';

export const RightSidebar: React.FC = () => {
  const { currentUser, currentCampus } = useAuth();
  const { t } = useLanguage();
  const campusInfo = useCampusDetails(currentUser?.campus || currentCampus);

  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [currentUser?.avatarUrl]);

  const studentName = currentUser?.fullName || (currentUser as any)?.displayName || t('common.fhubStudent', 'Sinh viên FHub');
  const studentId = currentUser?.studentId || (currentUser?.email ? extractStudentIdFromEmail(currentUser.email) : '') || '';
  const avatarInitials = studentName.split(' ').filter(Boolean).map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() || 'FH';
  const majorDisplay = (currentUser as any)?.majorName || (currentUser as any)?.major || t('taxonomy.defaultMajor', 'Công nghệ thông tin');

  const [activities, setActivities] = useState<Array<{
    id: string;
    author: string;
    action: string;
    target: string;
    targetColor: string;
    dotColor: string;
    time: string;
    link: string;
  }>>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setLoadingActivities(true);
    Promise.allSettled([
      questionApi.getQuestions({ pageSize: 4 }),
      articleApi.getArticles({ pageSize: 3 }),
    ]).then(([questionsRes, articlesRes]) => {
      if (!isMounted) return;
      const combined: Array<{
        id: string;
        author: string;
        action: string;
        target: string;
        targetColor: string;
        dotColor: string;
        time: string;
        link: string;
        rawDate: number;
      }> = [];

      if (questionsRes.status === 'fulfilled' && questionsRes.value?.items) {
        questionsRes.value.items.forEach((q: any) => {
          const author = q.authorDisplayName || q.author?.fullName || (q.isAnonymous ? t('common.anonymous', 'Ẩn danh FPTer') : 'Sinh viên FHub');
          const title = q.title || '';
          const id = q.questionId || q.id;
          combined.push({
            id: `q-${id}`,
            author,
            action: t('sidebar.askedQuestion', 'đã đặt câu hỏi'),
            target: title.length > 32 ? `${title.slice(0, 32)}...` : title,
            targetColor: 'text-blue-600 dark:text-blue-400 font-semibold',
            dotColor: 'bg-blue-500',
            time: formatDisplayDate(q.createdAt) || 'Mới đây',
            link: `/discussions/${id}`,
            rawDate: new Date(q.createdAt || 0).getTime(),
          });
        });
      }

      if (articlesRes.status === 'fulfilled' && articlesRes.value?.items) {
        articlesRes.value.items.forEach((a: any) => {
          const author = a.authorDisplayName || a.authorName || 'Sinh viên FHub';
          const title = a.title || '';
          const id = a.articleId || a.id;
          combined.push({
            id: `art-${id}`,
            author,
            action: t('sidebar.publishedArticle', 'đã viết bài'),
            target: title.length > 32 ? `${title.slice(0, 32)}...` : title,
            targetColor: 'text-pink-600 dark:text-pink-400 font-semibold',
            dotColor: 'bg-pink-500',
            time: formatDisplayDate(a.createdAt || a.publishedAt) || 'Mới đây',
            link: `/articles/${id}`,
            rawDate: new Date(a.createdAt || a.publishedAt || 0).getTime(),
          });
        });
      }

      combined.sort((a, b) => b.rawDate - a.rawDate);
      setActivities(combined.slice(0, 5));
    }).finally(() => {
      if (isMounted) setLoadingActivities(false);
    });

    return () => { isMounted = false; };
  }, []);

  return (
    <aside className="w-[260px] shrink-0 hidden xl:block sticky top-[calc(var(--header-height,64px)+1rem)] max-h-[calc(100vh-var(--header-height,64px)-2.5rem)] overflow-y-auto overflow-x-hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pt-1 pb-4 px-1.5 space-y-4">
      {/* CARD 1: My Academic Profile (hoặc lời mời đăng nhập cho Khách) */}
      {currentUser ? (
        <div className="soft-ambient-glow-card bg-white dark:bg-[#272727] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#0076D1] text-white flex items-center justify-center font-bold text-sm ring-2 ring-blue-100 dark:ring-blue-900 shrink-0">
              {currentUser?.avatarUrl && !imgError ? (
                <img src={normalizeMediaUrl(currentUser.avatarUrl)} alt={studentName} onError={() => setImgError(true)} className="w-full h-full rounded-full object-cover" />
              ) : (
                <span>{avatarInitials}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate leading-tight">{studentName}</h4>
              {isUserExternal(currentUser) ? (
                <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                  {t('Sinh viên ngoài hệ thống')}
                </span>
              ) : studentId ? (
                <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-950/60 text-[#0076D1] dark:text-blue-400 border border-blue-100 dark:border-blue-900">
                  {studentId}
                </span>
              ) : null}
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 shrink-0">{t('common.campus', 'Campus')}:</span>
              <span
                className="font-medium text-slate-700 dark:text-slate-300 truncate text-right cursor-default"
                title={`${t(campusInfo.fullName)}${campusInfo.address ? `\n${t('Địa chỉ:')} ${campusInfo.address}` : ''}`}
              >
                {(currentUser as any)?.campus || t(campusInfo.shortName)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">{t('common.major', 'Major')}:</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">{majorDisplay}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <Link
              to="/profile"
              className="flex items-center justify-between text-xs font-semibold text-[#0076D1] dark:text-blue-400 hover:underline"
            >
              <span>{t('common.viewDetails', 'View Profile')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="soft-ambient-glow-card bg-white dark:bg-[#272727] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
          <div className="space-y-1">
            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {t('Chế độ xem khách')}
            </span>
            <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {t('Chào mừng đến với FHub')}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t('Bạn đang xem nội dung công khai. Đăng nhập hoặc đăng ký để đặt câu hỏi, bình luận, nhắn tin và xem hồ sơ cá nhân.')}
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Link
              to="/login"
              className="flex-1 text-center py-2 px-3 rounded-xl text-xs font-bold bg-[#0076D1] hover:bg-blue-700 text-white transition-colors"
            >
              {t('Đăng nhập')}
            </Link>
            <Link
              to="/register"
              className="flex-1 text-center py-2 px-3 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
            >
              {t('Đăng ký')}
            </Link>
          </div>
        </div>
      )}

      {/* CARD 2: Recent Community Activity */}
      <div className="soft-ambient-glow-card bg-white dark:bg-[#272727] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
        <button
          type="button"
          onClick={() => setIsActivityCollapsed((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
          title={isActivityCollapsed ? 'Mở rộng hoạt động cộng đồng' : 'Thu gọn hoạt động cộng đồng'}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-slate-400" />
            <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors">
              {t('sidebar.communityActivity', 'HOẠT ĐỘNG CỘNG ĐỒNG')}
            </h4>
          </div>
          {isActivityCollapsed ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300" />
          )}
        </button>

        {!isActivityCollapsed && (loadingActivities ? (
          <div className="py-4 flex items-center justify-center text-xs text-slate-400 gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0076D1]" />
            <span>{t('common.loading', 'Đang tải...')}</span>
          </div>
        ) : activities.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-slate-500 py-3 text-center">
            {t('common.noData', 'Chưa có hoạt động gần đây')}
          </p>
        ) : (
          <div className="space-y-3">
            {activities.map((act) => (
              <Link key={act.id} to={act.link} className="flex items-start gap-2.5 text-xs group block">
                <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${act.dotColor}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-slate-700 dark:text-slate-300 leading-snug group-hover:text-blue-600 transition-colors">
                    <span className="font-bold text-slate-800 dark:text-slate-200">{act.author}</span> {act.action}{' '}
                    <span className={act.targetColor}>{act.target}</span>
                  </p>
                  <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">{act.time}</span>
                </div>
              </Link>
            ))}
          </div>
        ))}
      </div>

      {/* CARD 3: Gợi ý kết nối (chỉ hiển thị khi đã đăng nhập) */}
      {currentUser && <PeopleYouMayKnowCard />}
    </aside>
  );
};
