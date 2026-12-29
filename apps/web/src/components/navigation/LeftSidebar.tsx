import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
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
  ChevronRight,
  FolderKanban,
  UserCircle2,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { extractStudentIdFromEmail } from '../../utils/fptEmailValidator';
import { notificationApi } from '../../services/api/studentApi';

// Cấu hình một mục con bên trong nhóm xổ (accordion) hoặc mục đơn
interface NavLeafItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
  end?: boolean;
  requiresAuth?: boolean;
  color: {
    bg: string;
    text: string;
    darkBg: string;
    darkText: string;
  };
}

// Cấu hình một mục cha dạng nhóm xổ (accordion)
interface NavAccordionGroup {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
  requiresAuth?: boolean;
  color: {
    bg: string;
    text: string;
    darkBg: string;
    darkText: string;
  };
  children: NavLeafItem[];
}

type SidebarEntry =
  | { kind: 'leaf'; item: NavLeafItem }
  | { kind: 'group'; group: NavAccordionGroup };

interface SidebarSection {
  id: string;
  title: string;
  entries: SidebarEntry[];
}

// Props cho thanh điều hướng bên trái LeftSidebar
export interface LeftSidebarProps {
  isPinned?: boolean;
  isExpanded?: boolean;
  onTogglePin?: () => void;
  onHoverChange?: (hovered: boolean) => void;
}

// Component thanh điều hướng bên trái dạng rút gọn có nhóm xổ (accordion) giống FAP, hỗ trợ ghim và phím tắt Ctrl+[
export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  isPinned: externalPinned,
  isExpanded: externalExpanded,
  onTogglePin: externalTogglePin,
  onHoverChange,
}) => {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  // State nội bộ dự phòng khi không được điều khiển từ layout cha
  const [internalPinned, setInternalPinned] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('fhub_sidebar_pinned') === 'true';
  });
  const [internalHovered, setInternalHovered] = useState<boolean>(false);

  const isPinned = externalPinned !== undefined ? externalPinned : internalPinned;
  const isExpanded = externalExpanded !== undefined ? externalExpanded : (isPinned || internalHovered);

  // Huy hiệu số lượng thông báo chưa đọc
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  // Trạng thái mở/đóng của từng nhóm accordion
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'courses-materials': true,
    'knowledge-community': false,
    'news-roles': false,
    'my-account': false,
  });

  useEffect(() => {
    if (!currentUser) {
      setUnreadNotifications(0);
      return;
    }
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
  }, [currentUser]);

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

  const isSchoolRep =
    currentUser?.role === 'School Representative' || currentUser?.role === 'Admin';
  const isAlumni =
    currentUser?.role === 'Alumni' ||
    (Array.isArray((currentUser as any)?.roles) && (currentUser as any).roles.includes('Alumni'));

  const sections: SidebarSection[] = useMemo(() => {
    const newsRoleChildren: NavLeafItem[] = [
      {
        name: t('nav.officialBroadcasts', 'Official Broadcasts'),
        path: '/broadcasts',
        icon: Radio,
        badge: isSchoolRep ? 'Rep' : undefined,
        requiresAuth: true,
        color: {
          bg: 'bg-cyan-50',
          text: 'text-cyan-600',
          darkBg: 'dark:bg-cyan-950/40',
          darkText: 'dark:text-cyan-400',
        },
      },
      ...(isSchoolRep
        ? [
            {
              name: t('nav.schoolNews', 'School News'),
              path: '/news',
              icon: Newspaper,
              badge: 'Rep',
              requiresAuth: true,
              color: {
                bg: 'bg-blue-50',
                text: 'text-blue-600',
                darkBg: 'dark:bg-blue-950/40',
                darkText: 'dark:text-blue-400',
              },
            },
          ]
        : []),
      ...(isAlumni
        ? [
            {
              name: t('nav.alumniDesk', 'Alumni Desk'),
              path: '/alumni',
              icon: GraduationCap,
              badge: 'Alumni',
              requiresAuth: true,
              color: {
                bg: 'bg-amber-50',
                text: 'text-amber-600',
                darkBg: 'dark:bg-amber-950/40',
                darkText: 'dark:text-amber-400',
              },
            },
          ]
        : []),
    ];

    return [
      {
        id: 'explore',
        title: t('nav.explore', 'KHÁM PHÁ'),
        entries: [
          {
            kind: 'leaf',
            item: {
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
          },
        ],
      },
      {
        id: 'academics',
        title: t('nav.studyAndKnowledge', 'HỌC TẬP & TRI THỨC'),
        entries: [
          {
            kind: 'group',
            group: {
              id: 'courses-materials',
              name: t('nav.coursesAndMaterials', 'Môn học & Học liệu'),
              icon: BookOpen,
              color: {
                bg: 'bg-indigo-50',
                text: 'text-indigo-500',
                darkBg: 'dark:bg-indigo-950/40',
                darkText: 'dark:text-indigo-400',
              },
              children: [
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
              ],
            },
          },
          {
            kind: 'group',
            group: {
              id: 'knowledge-community',
              name: t('nav.knowledgeCommunity', 'Cộng đồng tri thức'),
              icon: FolderKanban,
              color: {
                bg: 'bg-amber-50',
                text: 'text-amber-600',
                darkBg: 'dark:bg-amber-950/40',
                darkText: 'dark:text-amber-400',
              },
              children: [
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
              ],
            },
          },
        ],
      },
      {
        id: 'communication',
        title: t('nav.communicationAndSchool', 'GIAO TIẾP & NHÀ TRƯỜNG'),
        entries: [
          newsRoleChildren.length > 1
            ? {
                kind: 'group' as const,
                group: {
                  id: 'news-roles',
                  name: t('nav.newsAndRoles', 'Tin tức & Vai trò'),
                  icon: Radio,
                  requiresAuth: true,
                  color: {
                    bg: 'bg-cyan-50',
                    text: 'text-cyan-600',
                    darkBg: 'dark:bg-cyan-950/40',
                    darkText: 'dark:text-cyan-400',
                  },
                  children: newsRoleChildren,
                },
              }
            : {
                kind: 'leaf' as const,
                item: newsRoleChildren[0],
              },
          {
            kind: 'leaf',
            item: {
              name: t('nav.messages', 'Messages'),
              path: '/messages',
              icon: Users,
              requiresAuth: true,
              color: {
                bg: 'bg-sky-50',
                text: 'text-sky-500',
                darkBg: 'dark:bg-sky-950/40',
                darkText: 'dark:text-sky-400',
              },
            },
          },
        ],
      },
      ...(currentUser
        ? [
            {
              id: 'ai-assistant',
              title: t('nav.aiAssistantSection', 'TRỢ LÝ AI'),
              entries: [
                {
                  kind: 'leaf' as const,
                  item: {
                    name: t('nav.aiAssistant', 'FHub AI Assistant'),
                    path: '/ai-assistant',
                    icon: Sparkles,
                    color: {
                      bg: 'bg-blue-50',
                      text: 'text-[#0076D1]',
                      darkBg: 'dark:bg-blue-950/40',
                      darkText: 'dark:text-sky-400',
                    },
                  },
                },
              ],
            },
          ]
        : []),
      {
        id: 'personal',
        title: t('nav.personal', 'CÁ NHÂN'),
        entries: [
          {
            kind: 'group',
            group: {
              id: 'my-account',
              name: t('nav.myAccount', 'Tài khoản của tôi'),
              icon: UserCircle2,
              badge: unreadNotifications > 0 ? unreadNotifications : undefined,
              requiresAuth: true,
              color: {
                bg: 'bg-violet-50',
                text: 'text-violet-500',
                darkBg: 'dark:bg-violet-950/40',
                darkText: 'dark:text-violet-400',
              },
              children: [
                {
                  name: t('nav.myProfile', 'My Profile'),
                  path: myProfilePath,
                  icon: Award,
                  requiresAuth: true,
                  color: {
                    bg: 'bg-violet-50',
                    text: 'text-violet-500',
                    darkBg: 'dark:bg-violet-950/40',
                    darkText: 'dark:text-violet-400',
                  },
                },
                {
                  name: t('nav.bookmarks', 'Bookmarks'),
                  path: '/bookmarks',
                  icon: Bookmark,
                  requiresAuth: true,
                  color: {
                    bg: 'bg-fuchsia-50',
                    text: 'text-fuchsia-500',
                    darkBg: 'dark:bg-fuchsia-950/40',
                    darkText: 'dark:text-fuchsia-400',
                  },
                },
                {
                  name: t('nav.notifications', 'Notifications'),
                  path: '/notifications',
                  icon: Megaphone,
                  badge: unreadNotifications > 0 ? unreadNotifications : undefined,
                  requiresAuth: true,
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
                  requiresAuth: true,
                  color: {
                    bg: 'bg-slate-100',
                    text: 'text-slate-500',
                    darkBg: 'dark:bg-slate-800',
                    darkText: 'dark:text-slate-400',
                  },
                },
              ],
            },
          },
          {
            kind: 'leaf',
            item: {
              name: t('nav.supportTickets', 'Support Tickets'),
              path: '/tickets',
              icon: LifeBuoy,
              requiresAuth: true,
              color: {
                bg: 'bg-amber-50',
                text: 'text-amber-600',
                darkBg: 'dark:bg-amber-950/40',
                darkText: 'dark:text-amber-400',
              },
            },
          },
        ],
      },
    ];
  }, [t, currentUser, isSchoolRep, isAlumni, unreadNotifications, myProfilePath]);

  // Kiểm tra đường dẫn hiện tại có khớp một mục con hay không
  const isPathMatch = useCallback(
    (path: string, end?: boolean) => {
      if (end || path === '/') {
        return location.pathname === path;
      }
      if (path.startsWith('/profile')) {
        return location.pathname === '/profile' || location.pathname.startsWith('/profile/');
      }
      return location.pathname === path || location.pathname.startsWith(`${path}/`);
    },
    [location.pathname]
  );

  // Tự động mở nhóm accordion chứa route hiện tại đang truy cập
  useEffect(() => {
    const activeGroupIds: string[] = [];
    sections.forEach((sec) => {
      sec.entries.forEach((entry) => {
        if (entry.kind === 'group') {
          const hasActiveChild = entry.group.children.some((c) => isPathMatch(c.path, c.end));
          if (hasActiveChild) {
            activeGroupIds.push(entry.group.id);
          }
        }
      });
    });

    if (activeGroupIds.length > 0) {
      setOpenGroups((prev) => {
        let changed = false;
        const next = { ...prev };
        activeGroupIds.forEach((gid) => {
          if (!next[gid]) {
            next[gid] = true;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }
  }, [location.pathname, sections, isPathMatch]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const isMac =
    typeof window !== 'undefined' &&
    navigator.platform?.toUpperCase().indexOf('MAC') >= 0;

  // Render một mục điều hướng đơn lẻ (không có menu con)
  const renderLeafItem = (item: NavLeafItem) => {
    const Icon = item.icon;
    const isLockedForGuest = !currentUser && item.requiresAuth;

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
              ? 'bg-[#0076D1] text-white shadow-[0_4px_12px_rgba(0,118,209,0.22)]'
              : 'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/70 hover:text-[#0076D1] dark:hover:text-sky-300'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 ${
                  isActive
                    ? 'bg-white/20 text-white shadow-xs'
                    : `${item.color.bg} ${item.color.text} ${item.color.darkBg} ${item.color.darkText}`
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105" />
              </div>

              {isExpanded && (
                <span
                  className={`truncate whitespace-nowrap ${
                    isActive
                      ? 'text-white font-bold'
                      : 'text-slate-700 dark:text-slate-200 group-hover:text-[#0076D1] dark:group-hover:text-sky-300'
                  }`}
                >
                  {item.name}
                </span>
              )}
            </div>

            {isExpanded && isLockedForGuest && (
              <Lock className="w-3 h-3 text-slate-400 shrink-0 ml-1" />
            )}

            {isExpanded && !isLockedForGuest && item.badge !== undefined && (
              <span
                className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold shrink-0 ${
                  isActive
                    ? 'bg-white text-[#0076D1]'
                    : 'bg-blue-100 text-[#0076D1] dark:bg-blue-950/60 dark:text-blue-300'
                }`}
              >
                {item.badge}
              </span>
            )}

            {!isExpanded && item.badge !== undefined && !isLockedForGuest && (
              <span className="absolute top-1 right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0076D1]"></span>
              </span>
            )}

            {!isExpanded && (
              <div className="absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800/95 text-white text-[11px] font-semibold rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-150 whitespace-nowrap z-50 translate-x-1 group-hover:translate-x-0 flex items-center gap-1.5 border border-slate-700/50">
                <span>{item.name}</span>
                {isLockedForGuest && <Lock className="w-3 h-3 text-slate-400" />}
              </div>
            )}
          </>
        )}
      </NavLink>
    );
  };

  // Render một nhóm xổ (accordion) kiểu FAP với đường kẻ dọc và dấu chấm tròn cho các mục con
  const renderAccordionGroup = (group: NavAccordionGroup) => {
    const Icon = group.icon;
    const isOpen = !!openGroups[group.id];
    const hasActiveChild = group.children.some((c) => isPathMatch(c.path, c.end));
    const isLockedForGuest = !currentUser && group.requiresAuth;

    return (
      <div key={group.id} className="space-y-0.5">
        <button
          type="button"
          onClick={() => toggleGroup(group.id)}
          className={`w-full group relative flex items-center ${
            isExpanded ? 'justify-between px-2.5 py-1.5' : 'justify-center p-1.5'
          } rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer ${
            hasActiveChild
              ? 'bg-blue-50/80 dark:bg-blue-950/35 text-[#0076D1] dark:text-sky-300'
              : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-100/90 dark:hover:bg-slate-800/70'
          }`}
          aria-expanded={isOpen}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 ${
                hasActiveChild
                  ? 'bg-[#0076D1] text-white shadow-xs'
                  : `${group.color.bg} ${group.color.text} ${group.color.darkBg} ${group.color.darkText}`
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
            </div>

            {isExpanded && (
              <span
                className={`truncate whitespace-nowrap ${
                  hasActiveChild
                    ? 'font-bold text-[#0076D1] dark:text-sky-300'
                    : 'font-semibold text-slate-700 dark:text-slate-200'
                }`}
              >
                {group.name}
              </span>
            )}
          </div>

          {isExpanded && (
            <div className="flex items-center gap-1.5 shrink-0 ml-1">
              {isLockedForGuest && <Lock className="w-3 h-3 text-slate-400" />}
              {!isLockedForGuest && group.badge !== undefined && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                  {group.badge}
                </span>
              )}
              <ChevronRight
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  isOpen ? 'rotate-90 text-[#0076D1] dark:text-sky-400' : ''
                }`}
              />
            </div>
          )}

          {!isExpanded && group.badge !== undefined && !isLockedForGuest && (
            <span className="absolute top-1 right-1 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
            </span>
          )}

          {!isExpanded && (
            <div className="absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800/95 text-white text-[11px] font-semibold rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-150 whitespace-nowrap z-50 translate-x-1 group-hover:translate-x-0 border border-slate-700/50">
              {group.name}
            </div>
          )}
        </button>

        {/* Danh sách mục con xổ xuống kèm icon gốc của từng tính năng */}
        {isExpanded && isOpen && (
          <div className="ml-[22px] pl-3 border-l border-slate-200 dark:border-slate-700/80 space-y-0.5 py-0.5">
            {group.children.map((child) => {
              const ChildIcon = child.icon;
              const childLocked = !currentUser && child.requiresAuth;
              return (
                <NavLink
                  key={child.path}
                  to={child.path}
                  end={child.end}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-[12px] transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[#0076D1] dark:text-sky-300 font-bold bg-blue-50/70 dark:bg-blue-950/30'
                        : 'text-slate-600 dark:text-slate-400 font-medium hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'bg-[#0076D1]/15 text-[#0076D1] dark:bg-sky-500/20 dark:text-sky-300'
                              : `${child.color.bg} ${child.color.text} ${child.color.darkBg} ${child.color.darkText}`
                          }`}
                        >
                          <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                        </span>
                        <span className="truncate whitespace-nowrap">{child.name}</span>
                      </div>

                      {childLocked ? (
                        <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                      ) : child.badge !== undefined ? (
                        <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-blue-100 text-[#0076D1] dark:bg-blue-950/60 dark:text-blue-300 shrink-0">
                          {child.badge}
                        </span>
                      ) : null}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        )}
      </div>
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
      {/* 1. Menu điều hướng dạng nhóm xổ cuộn được */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pt-2.5 pb-2 px-1.5 space-y-3">
        {sections.map((section, idx) => (
          <div key={section.id}>
            {idx > 0 && (
              <div className="h-px bg-slate-100 dark:bg-slate-800/80 mb-2.5 mx-1.5" />
            )}
            {isExpanded && (
              <h4 className="px-2.5 text-[10px] font-extrabold text-[#0076D1] dark:text-sky-400 uppercase tracking-wider mb-1.5 whitespace-nowrap">
                {section.title}
              </h4>
            )}
            <nav className="space-y-1">
              {section.entries.map((entry) =>
                entry.kind === 'leaf'
                  ? renderLeafItem(entry.item)
                  : renderAccordionGroup(entry.group)
              )}
            </nav>
          </div>
        ))}
      </div>

      {/* 2. Phần đáy: Nút mở rộng / thu gọn / ghim sidebar */}
      <div className="shrink-0 p-2 border-t border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900">
        <button
          type="button"
          onClick={handleTogglePin}
          className={`w-full flex items-center ${
            isExpanded ? 'justify-between px-2.5 py-1.5' : 'justify-center p-1.5'
          } rounded-xl text-slate-500 hover:text-[#0076D1] dark:hover:text-sky-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/25 transition-all duration-200 group cursor-pointer`}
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
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 group-hover:text-[#0076D1] dark:group-hover:text-sky-300 whitespace-nowrap transition-colors">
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
