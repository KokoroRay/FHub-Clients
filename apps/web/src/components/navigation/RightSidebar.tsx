import { extractStudentIdFromEmail, formatDisplayDate } from '../../utils/fptEmailValidator';
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Tag,
  Award,
  Sparkles,
  ArrowRight,
  Flame,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCampusDetails } from '../../hooks/useCampusDetails';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import { questionApi, articleApi } from '../../services/api/contentApi';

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

  const shortcuts = [
    { name: t('sidebar.bookmarks', 'Bookmarks List'), path: '/bookmarks', icon: Tag },
    { name: t('sidebar.preferences', 'Preferences & Privacy'), path: '/settings', icon: Sparkles },
    { name: t('sidebar.notifications', 'Notifications Center'), path: '/notifications', icon: Award },
    { name: t('sidebar.tickets', 'Support Tickets'), path: '/tickets', icon: Flame },
  ];

  return (
    <aside className="w-[260px] shrink-0 hidden xl:block sticky top-[calc(var(--header-height,64px)+1rem)] max-h-[calc(100vh-var(--header-height,64px)-2.5rem)] overflow-y-auto overflow-x-hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pt-1 pb-4 px-1.5 space-y-4">
      {/* CARD 1: My Academic Profile */}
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
            {studentId && (
              <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-950/60 text-[#0076D1] dark:text-blue-400 border border-blue-100 dark:border-blue-900">
                {studentId}
              </span>
            )}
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

      {/* CARD 2: Recent Community Activity */}
      <div className="soft-ambient-glow-card bg-white dark:bg-[#272727] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-slate-400" />
          <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {t('sidebar.communityActivity', 'HOẠT ĐỘNG CỘNG ĐỒNG')}
          </h4>
        </div>

        {loadingActivities ? (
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
        )}
      </div>

      {/* CARD 3: Personal Shortcuts */}
      <div className="soft-ambient-glow-card bg-white dark:bg-[#272727] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <Tag className="w-3.5 h-3.5 text-slate-400" />
          <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {t('sidebar.personalShortcuts', 'LỐI TẮT CỦA BẠN')}
          </h4>
        </div>

        <div className="space-y-1">
          {shortcuts.map((sc) => {
            const Icon = sc.icon;
            return (
              <Link
                key={sc.path}
                to={sc.path}
                className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0076D1] dark:group-hover:text-blue-400 transition-colors" />
                  <span>{sc.name}</span>
                </div>
                <ArrowRight className="w-3 h-3 text-slate-300 group-hover:text-[#0076D1] dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
              </Link>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
