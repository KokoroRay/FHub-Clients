import React, { useState, useEffect, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Compass,
  BookOpen,
  HelpCircle,
  FileText,
  Workflow,
  Download,
  Bookmark,
  Users,
  LifeBuoy,
  Megaphone,
  Newspaper,
  Radio,
  GraduationCap,
  Award,
  Settings2,
  Sparkles,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { extractStudentIdFromEmail } from '../../utils/fptEmailValidator';
import { notificationApi } from '../../services/api/studentApi';

// Cấu hình một mục điều hướng trên thanh bên trái
interface NavItemConfig {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
  end?: boolean;
  color: {
    bg: string;
    text: string;
    darkBg: string;
    darkText: string;
  };
}

// Props cho thanh điều hướng bên trái LeftSidebar
export interface LeftSidebarProps {
  isPinned?: boolean;
  isExpanded?: boolean;
  onTogglePin?: () => void;
  onHoverChange?: (hovered: boolean) => void;
}

// Component thanh điều hướng bên trái hỗ trợ ghim mở rộng, thu gọn và phím tắt Ctrl+[
export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  isPinned: externalPinned,
  isExpanded: externalExpanded,
  onTogglePin: externalTogglePin,
  onHoverChange,
}) => {
  const { currentUser } = useAuth();
  const { t } = useLanguage();

  // State nội bộ dự phòng khi không được điều khiển từ layout cha
  const [internalPinned, setInternalPinned] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('fhub_sidebar_pinned') === 'true';
  });
  const [internalHovered, setInternalHovered] = useState<boolean>(false);

  const isPinned = externalPinned !== undefined ? externalPinned : internalPinned;
  const isExpanded = externalExpanded !== undefined ? externalExpanded : (isPinned || internalHovered);

  // Huy hiệu số lượng động (ví dụ: thông báo chưa đọc)
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    notificationApi
      .getNotifications({ pageSize: 20 })
      .then((items) => {
        if (isMounted && Array.isArray(items)) {
          const count = items.filter((n: any) => !n.isRead && !n.is_read).length;
          setUnreadNotifications(count);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const handleTogglePin = useCallback(() => {
    if (externalTogglePin) {
      externalTogglePin();
    } else {
      setInternalPinned((prev) => {
        const next = !prev;
        try {
          localStorage.setItem('fhub_sidebar_pinned', String(next));
        } catch {}
        return next;
      });
    }
  }, [externalTogglePin]);

  // Phím tắt (Ctrl + [ hoặc Cmd + [) để bật/tắt ghim sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.getAttribute('role') === 'textbox')
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.key === '[' || e.code === 'BracketLeft')) {
        e.preventDefault();
        handleTogglePin();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleTogglePin]);

  const handleMouseEnter = () => {
    if (onHoverChange) {
      onHoverChange(true);
    } else {
      setInternalHovered(true);
    }
  };

  const handleMouseLeave = () => {
    if (onHoverChange) {
      onHoverChange(false);
    } else {
      setInternalHovered(false);
    }
  };

  const myStudentCode =
    (currentUser as any)?.studentCode ||
    currentUser?.studentId ||
    extractStudentIdFromEmail(currentUser?.email);
  const myProfilePath = myStudentCode
    ? `/profile/${myStudentCode}`
    : currentUser?.id
    ? `/profile/${currentUser.id}`
    : '/profile';

  // Bảng màu học thuật cho các mục điều hướng chính
  const mainNav: NavItemConfig[] = [
    {
      name: t('nav.globalFeed', 'Global Feed'),
      path: '/',
      icon: Compass,
      end: true,
      color: {
        bg: 'bg-rose-50',
        text: 'text-rose-500',
        darkBg: 'dark:bg-rose-950/40',
        darkText: 'dark:text-rose-400',
      },
    },
    {
      name: t('nav.courseHub', 'Course Hub'),
      path: '/courses',
      icon: BookOpen,
      color: {
        bg: 'bg-indigo-50',
        text: 'text-indigo-500',
        darkBg: 'dark:bg-indigo-950/40',
        darkText: 'dark:text-indigo-400',
      },
    },
    {
      name: t('nav.sharedWorkflows', 'Shared Workflows'),
      path: '/workflows',
      icon: Workflow,
      color: {
        bg: 'bg-emerald-50',
        text: 'text-emerald-500',
        darkBg: 'dark:bg-emerald-950/40',
        darkText: 'dark:text-emerald-400',
      },
    },
    {
      name: t('nav.articles', 'Articles'),
      path: '/articles',
      icon: FileText,
      color: {
        bg: 'bg-amber-50',
        text: 'text-amber-500',
        darkBg: 'dark:bg-amber-950/40',
        darkText: 'dark:text-amber-400',
      },
    },
    {
      name: t('nav.courseEvaluations', 'Course Evaluations'),
      path: '/course-evaluations',
      icon: Sparkles,
      color: {
        bg: 'bg-purple-50',
        text: 'text-purple-500',
        darkBg: 'dark:bg-purple-950/40',
        darkText: 'dark:text-purple-400',
      },
    },
    {
      name: t('nav.studyMaterials', 'Study Materials'),
      path: '/materials',
      icon: Download,
      color: {
        bg: 'bg-teal-50',
        text: 'text-teal-500',
        darkBg: 'dark:bg-teal-950/40',
        darkText: 'dark:text-teal-400',
      },
    },
    {
      name: t('nav.questions', 'Questions'),
      path: '/discussions',
      icon: HelpCircle,
      color: {
        bg: 'bg-orange-50',
        text: 'text-orange-500',
        darkBg: 'dark:bg-orange-950/40',
        darkText: 'dark:text-orange-400',
      },
    },
  ];

  const isSchoolRep =
    currentUser?.role === 'School Representative' || currentUser?.role === 'Admin';
  const isAlumni =
    currentUser?.role === 'Alumni' ||
    (Array.isArray((currentUser as any)?.roles) && (currentUser as any).roles.includes('Alumni'));

  const commNav: NavItemConfig[] = [
    ...(isSchoolRep
      ? [
          {
            name: t('nav.schoolNews', 'School News'),
            path: '/news',
            icon: Newspaper,
            badge: 'Rep',
            color: {
              bg: 'bg-blue-50',
              text: 'text-blue-600',
              darkBg: 'dark:bg-blue-950/40',
              darkText: 'dark:text-blue-400',
            },
          },
        ]
      : []),
    {
      name: t('nav.officialBroadcasts', 'Official Broadcasts'),
      path: '/broadcasts',
      icon: Radio,
      badge: isSchoolRep ? 'Rep' : undefined,
      color: {
        bg: 'bg-cyan-50',
        text: 'text-cyan-600',
        darkBg: 'dark:bg-cyan-950/40',
        darkText: 'dark:text-cyan-400',
      },
    },
    ...(isAlumni
      ? [
          {
            name: t('nav.alumniDesk', 'Alumni Desk'),
            path: '/alumni',
            icon: GraduationCap,
            badge: 'Alumni',
            color: {
              bg: 'bg-amber-50',
              text: 'text-amber-600',
              darkBg: 'dark:bg-amber-950/40',
              darkText: 'dark:text-amber-400',
            },
          },
        ]
      : []),
    {
      name: t('nav.messages', 'Messages'),
      path: '/messages',
      icon: Users,
      color: {
        bg: 'bg-sky-50',
        text: 'text-sky-500',
        darkBg: 'dark:bg-sky-950/40',
        darkText: 'dark:text-sky-400',
      },
    },
    {
      name: t('nav.bookmarks', 'Bookmarks'),
      path: '/bookmarks',
      icon: Bookmark,
      color: {
        bg: 'bg-fuchsia-50',
        text: 'text-fuchsia-500',
        darkBg: 'dark:bg-fuchsia-950/40',
        darkText: 'dark:text-fuchsia-400',
      },
    },
  ];

  const personalNav: NavItemConfig[] = [
    {
      name: t('nav.myProfile', 'My Profile'),
      path: myProfilePath,
      icon: Award,
      color: {
        bg: 'bg-violet-50',
        text: 'text-violet-500',
        darkBg: 'dark:bg-violet-950/40',
        darkText: 'dark:text-violet-400',
      },
    },
    {
      name: t('nav.notifications', 'Notifications'),
      path: '/notifications',
      icon: Megaphone,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
      color: {
        bg: 'bg-rose-50',
        text: 'text-rose-500',
        darkBg: 'dark:bg-rose-950/40',
        darkText: 'dark:text-rose-400',
      },
    },
    {
      name: t('nav.settings', 'Preferences & Privacy'),
      path: '/settings',
      icon: Settings2,
      color: {
        bg: 'bg-slate-100',
        text: 'text-slate-500',
        darkBg: 'dark:bg-slate-800',
        darkText: 'dark:text-slate-400',
      },
    },
    {
      name: t('nav.supportTickets', 'Support Tickets'),
      path: '/tickets',
      icon: LifeBuoy,
      color: {
        bg: 'bg-amber-50',
        text: 'text-amber-600',
        darkBg: 'dark:bg-amber-950/40',
        darkText: 'dark:text-amber-400',
      },
    },
  ];

  const isMac =
    typeof window !== 'undefined' &&
    navigator.platform?.toUpperCase().indexOf('MAC') >= 0;

  // Render một mục điều hướng đơn lẻ
  const renderNavItem = (item: NavItemConfig) => {
    const Icon = item.icon;

    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.end}
        className={({ isActive }) =>
          `group relative flex items-center ${
            isExpanded ? 'justify-between px-2.5 py-1.5' : 'justify-center p-1.5'
          } rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer ${
            isActive
              ? 'bg-[#8B5CF6] text-white shadow-[0_4px_12px_rgba(139,92,246,0.25)]'
              : 'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-[#F3E8FF] dark:hover:bg-violet-950/25 hover:text-[#7C3AED] dark:hover:text-violet-300'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Huy hiệu icon màu pastel */}
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 ${
                  isActive
                    ? 'bg-white/20 text-white shadow-xs'
                    : `${item.color.bg} ${item.color.text} ${item.color.darkBg} ${item.color.darkText} group-hover:bg-[#F3E8FF] group-hover:text-[#7C3AED] dark:group-hover:bg-violet-900/40 dark:group-hover:text-violet-300`
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
              </div>

              {/* Nhãn văn bản: chỉ hiển thị khi sidebar mở rộng */}
              {isExpanded && (
                <span
                  className={`truncate transition-all duration-200 whitespace-nowrap ${
                    isActive
                      ? 'text-white font-bold'
                      : 'text-slate-600 dark:text-slate-300 group-hover:text-[#7C3AED] dark:group-hover:text-violet-300'
                  }`}
                  style={{
                    transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                >
                  {item.name}
                </span>
              )}
            </div>

            {/* Huy hiệu số đếm (chế độ mở rộng) */}
            {isExpanded && item.badge !== undefined && (
              <span
                className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold shrink-0 transition-colors ${
                  isActive
                    ? 'bg-white text-[#8B5CF6]'
                    : 'bg-violet-100 text-[#7C3AED] dark:bg-violet-950/60 dark:text-violet-300 group-hover:bg-[#8B5CF6] group-hover:text-white'
                }`}
              >
                {item.badge}
              </span>
            )}

            {/* Chấm nhấp nháy thông báo (chế độ thu gọn) */}
            {!isExpanded && item.badge !== undefined && (
              <span className="absolute top-1 right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#8B5CF6]"></span>
              </span>
            )}

            {/* Tooltip nổi: chỉ hiển thị khi sidebar đang thu gọn */}
            {!isExpanded && (
              <div className="absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800/95 text-white text-[11px] font-semibold rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-150 whitespace-nowrap z-50 translate-x-1 group-hover:translate-x-0 flex items-center gap-1.5 border border-slate-700/50">
                <span>{item.name}</span>
                {item.badge !== undefined && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-[#8B5CF6] text-white">
                    {item.badge}
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </NavLink>
    );
  };

  return (
    <aside
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="hidden lg:flex fixed left-0 z-40 flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200/90 dark:border-slate-800 transition-[width,box-shadow] duration-300 select-none overflow-x-hidden"
      style={{
        top: 'var(--header-height, 64px)',
        height: 'calc(100dvh - var(--header-height, 64px))',
        width: 'var(--sidebar-width, 64px)',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        boxShadow: isExpanded
          ? '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)'
          : undefined,
      }}
    >
      {/* 1. Phần giữa: Menu điều hướng cuộn được (nằm ngay dưới Header, không có logo) */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pt-2 pb-2 px-1.5 space-y-2.5">
        {/* Nhóm A: Điều hướng chính */}
        <div>
          {isExpanded && (
            <h4 className="px-2 text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1 whitespace-nowrap">
              {t('nav.mainNavigation', 'MAIN NAVIGATION')}
            </h4>
          )}
          <nav className="space-y-0.5">
            {mainNav.map((item) => renderNavItem(item))}
          </nav>
        </div>

        {/* Đường phân cách */}
        <div className="h-px bg-slate-100 dark:bg-slate-800/80 my-1 mx-1.5" />

        {/* Nhóm B: Giao tiếp & Cộng đồng */}
        <div>
          {isExpanded && (
            <h4 className="px-2 text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1 whitespace-nowrap">
              {t('nav.communication', 'COMMUNICATION')}
            </h4>
          )}
          <nav className="space-y-0.5">
            {commNav.map((item) => renderNavItem(item))}
          </nav>
        </div>

        {/* Đường phân cách */}
        <div className="h-px bg-slate-100 dark:bg-slate-800/80 my-1 mx-1.5" />

        {/* Nhóm C: Cá nhân */}
        <div>
          {isExpanded && (
            <h4 className="px-2 text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1 whitespace-nowrap">
              {t('nav.personal', 'PERSONAL')}
            </h4>
          )}
          <nav className="space-y-0.5">
            {personalNav.map((item) => renderNavItem(item))}
          </nav>
        </div>
      </div>

      {/* 2. Phần đáy: Nút mở rộng / thu gọn / ghim sidebar (cố định ở dưới) */}
      <div className="shrink-0 p-2 border-t border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900">
        <button
          type="button"
          onClick={handleTogglePin}
          className={`w-full flex items-center ${
            isExpanded ? 'justify-between px-2.5 py-1.5' : 'justify-center p-1.5'
          } rounded-xl text-slate-500 hover:text-[#7C3AED] dark:hover:text-violet-400 hover:bg-[#F3E8FF] dark:hover:bg-violet-950/20 transition-all duration-200 group cursor-pointer`}
          title={
            isPinned
              ? t('nav.collapseSidebar', 'Thu gọn sidebar (Ctrl + [)')
              : t('nav.expandSidebar', 'Mở rộng sidebar (Ctrl + [)')
          }
        >
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-6 h-6 rounded-md flex items-center justify-center transition-transform duration-250 ${
                isPinned ? 'rotate-180' : ''
              }`}
              style={{
                transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {isExpanded ? (
                <ChevronsLeft className="w-4 h-4 transition-transform group-hover:scale-110" />
              ) : (
                <ChevronsRight className="w-4 h-4 transition-transform group-hover:scale-110" />
              )}
            </div>
            {isExpanded && (
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 group-hover:text-[#7C3AED] dark:group-hover:text-violet-300 whitespace-nowrap transition-colors">
                {isPinned ? t('nav.collapse', 'Thu gọn') : t('nav.pinSidebar', 'Ghim mở rộng')}
              </span>
            )}
          </div>

          {isExpanded && (
            <kbd className="px-1.5 py-0.2 text-[9px] font-mono font-semibold bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 rounded border border-slate-200/80 dark:border-slate-700/60 shrink-0">
              {isMac ? '⌘[' : 'Ctrl['}
            </kbd>
          )}
        </button>
      </div>
    </aside>
  );
};
