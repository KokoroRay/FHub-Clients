import React, { useState, Suspense } from 'react';
import { LoadingFallback } from '../components/common/LoadingFallback';
import {
  NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  LifeBuoy,
  Building2,
  GraduationCap,
  Network,
  BookOpen,
  Award,
  Zap,
  FileSpreadsheet,
  Activity,
  ShieldCheck,
  Search,
  Bell,
  MapPin,
  ChevronDown,
  ArrowUpRight,
  LogOut,
  Settings,
  HelpCircle,
  CheckCircle2,
  Tag,
  Newspaper,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GlobalSearchDropdown } from '../components/common/GlobalSearchDropdown';
import { useLanguage } from '../context/LanguageContext';
import { useRealtime } from '../context/RealtimeContext';
import { Dropdown } from '../components/common/Dropdown';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { LanguageSwitcher } from '../components/common/LanguageSwitcher';
import { setSubdomainMode } from '../utils/subdomain';
import {
  useGovernanceAccounts,
  useSupportTickets,
  useCampuses,
  useMajors,
  useSpecializations,
  useCourseNodes,
} from '../services/api';

// Layout dành cho subdomain quản trị/vận hành (Admin, Community Moderator, School Representative)
export const AdminSubdomainLayout: React.FC = () => {
  const { currentUser, currentCampus, setCurrentCampus, logout } = useAuth();
  const { t } = useLanguage();
  const { status: realtimeStatus } = useRealtime();
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const adminSearchContainerRef = React.useRef<HTMLFormElement>(null);
  const adminSearchInputRef = React.useRef<HTMLInputElement>(null);
  const [selectedPartition, setSelectedPartition] = useState<string>('ALL');
  const navigate = useNavigate();

  // Truy vấn dữ liệu thật từ backend để hiển thị số liệu đếm trên thanh điều hướng
  const { data: accountsData } = useGovernanceAccounts({ pageSize: 1 });
  const { data: ticketsData } = useSupportTickets({ pageSize: 1 });
  const { data: campusesData } = useCampuses();
  const { data: majorsData } = useMajors({ pageSize: 1 });
  const { data: specializationsData } = useSpecializations({ pageSize: 1 });
  const { data: courseNodesData } = useCourseNodes({ pageSize: 1 });

  const usersCount = accountsData?.totalCount !== undefined
    ? accountsData.totalCount >= 1000
      ? `${(accountsData.totalCount / 1000).toFixed(1)}k`
      : `${accountsData.totalCount}`
    : '...';

  const ticketsCount = ticketsData?.totalCount !== undefined
    ? `${ticketsData.totalCount}`
    : '...';

  const rawCampusesList = campusesData?.items
    ? campusesData.items
    : Array.isArray(campusesData)
    ? campusesData
    : [];
  const campusesCount = campusesData?.totalCount !== undefined
    ? `${campusesData.totalCount}`
    : (rawCampusesList.length > 0 ? `${rawCampusesList.length}` : (campusesData ? '0' : '...'));

  const majorsCount = majorsData?.totalCount !== undefined
    ? `${majorsData.totalCount}`
    : (majorsData?.items ? `${majorsData.items.length}` : (majorsData ? '0' : '...'));

  const specializationsCount = specializationsData?.totalCount !== undefined
    ? `${specializationsData.totalCount}`
    : (specializationsData?.items ? `${specializationsData.items.length}` : (specializationsData ? '0' : '...'));

  const coursesCount = courseNodesData?.totalCount !== undefined
    ? `${courseNodesData.totalCount}`
    : (courseNodesData?.items ? `${courseNodesData.items.length}` : (courseNodesData ? '0' : '...'));

  const campusOptions = rawCampusesList.length > 0
    ? rawCampusesList.map((c: any) => ({
        code: c.campusCode || c.code,
        name: c.campusName || c.name || c.campusCode,
      }))
    : [];

  const isMod = currentUser?.role === 'Community Moderator';
  const isSchoolRep = currentUser?.role === 'School Representative';

  const navGroups = isSchoolRep
    ? [
        {
          title: t('nav.schoolRepPortal', 'SCHOOL REPRESENTATIVE'),
          items: [
            { name: t('nav.schoolNews', 'School News'), path: '/news', icon: Newspaper, badge: 'School Rep', badgeColor: 'bg-blue-100 text-blue-700' },
            { name: t('nav.supportTickets', 'Support Tickets'), path: '/tickets', icon: LifeBuoy, badge: ticketsCount, badgeColor: 'bg-amber-100 text-amber-700' },
          ],
        },
        {
          title: t('nav.academicTaxonomy', 'ACADEMIC REPOSITORY (READ ONLY)'),
          items: [
            { name: t('nav.campuses', 'Campuses'), path: '/campuses', icon: Building2, badge: campusesCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.majors', 'Majors'), path: '/majors', icon: GraduationCap, badge: majorsCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.specializations', 'Specializations'), path: '/specializations', icon: Network, badge: specializationsCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.courses', 'Courses'), path: '/courses', icon: BookOpen, badge: coursesCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
          ],
        },
      ]
    : isMod
    ? [
        {
          title: t('nav.moderationDesk', 'MODERATION DESK'),
          items: [
            { name: t('nav.contentModeration', 'Content Moderation'), path: '/moderation', icon: ShieldCheck, badge: 'Reports', badgeColor: 'bg-rose-100 text-rose-700' },
            { name: t('nav.supportTickets', 'Support Tickets'), path: '/tickets', icon: LifeBuoy, badge: ticketsCount, badgeColor: 'bg-amber-100 text-amber-700' },
            { name: t('nav.verificationQueue', 'Verification Queue'), path: '/verifications', icon: CheckCircle2, badge: 'KYC', badgeColor: 'bg-blue-100 text-blue-700' },
            { name: t('nav.semanticTags', 'Semantic Tags'), path: '/tags', icon: Tag },
          ],
        },
        {
          title: t('nav.academicTaxonomy', 'ACADEMIC REPOSITORY (READ ONLY)'),
          items: [
            { name: t('nav.campuses', 'Campuses'), path: '/campuses', icon: Building2, badge: campusesCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.majors', 'Majors'), path: '/majors', icon: GraduationCap, badge: majorsCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.specializations', 'Specializations'), path: '/specializations', icon: Network, badge: specializationsCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.courses', 'Courses'), path: '/courses', icon: BookOpen, badge: coursesCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
          ],
        },
        {
          title: t('nav.directory', 'DIRECTORY'),
          items: [
            { name: t('nav.userDirectory', 'User Directory'), path: '/users', icon: Users, badge: usersCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
          ],
        },
      ]
    : [
        {
          title: t('nav.mainNavigation', 'MAIN NAVIGATION'),
          items: [
            { name: t('nav.dashboard', 'Dashboard'), path: '/', icon: LayoutDashboard },
            { name: t('nav.users', 'Users'), path: '/users', icon: Users, badge: usersCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.supportTickets', 'Support Tickets'), path: '/tickets', icon: LifeBuoy, badge: ticketsCount, badgeColor: 'bg-amber-100 text-amber-700' },
            { name: t('nav.reputationRules', 'Reputation Rules'), path: '/reputation', icon: Zap },
            { name: t('nav.achievementBadges', 'Achievement Badges'), path: '/badges', icon: Award },
          ],
        },
        {
          title: t('nav.moderationDesk', 'MODERATION & GOVERNANCE'),
          items: [
            { name: t('nav.contentModeration', 'Content Moderation'), path: '/moderation', icon: ShieldCheck, badge: 'Reports', badgeColor: 'bg-rose-100 text-rose-700' },
            { name: t('nav.verificationQueue', 'Verification Queue'), path: '/verifications', icon: CheckCircle2, badge: 'KYC', badgeColor: 'bg-blue-100 text-blue-700' },
            { name: t('nav.semanticTags', 'Semantic Tags'), path: '/tags', icon: Tag },
          ],
        },
        {
          title: t('nav.academicTaxonomy', 'ACADEMIC TAXONOMY'),
          items: [
            { name: t('nav.campuses', 'Campuses'), path: '/campuses', icon: Building2, badge: campusesCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.majors', 'Majors'), path: '/majors', icon: GraduationCap, badge: majorsCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.specializations', 'Specializations'), path: '/specializations', icon: Network, badge: specializationsCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
            { name: t('nav.courses', 'Courses'), path: '/courses', icon: BookOpen, badge: coursesCount, badgeColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
          ],
        },
        {
          title: t('nav.systemPersonnel', 'SYSTEM & PERSONNEL'),
          items: [
            { name: t('nav.staffManagement', 'Staff Management'), path: '/staff', icon: Users, badge: 'Admin', badgeColor: 'bg-amber-100 text-amber-800' },
            { name: t('nav.auditLogs', 'Audit Logs'), path: '/audit-logs', icon: FileSpreadsheet, badge: 'Live', badgeColor: 'bg-emerald-100 text-emerald-700' },
            { name: t('nav.systemHealth', 'System Health'), path: '/health', icon: Activity },
          ],
        },
      ];

  const bottomNavItems = [
    { name: t('nav.settings', 'Settings'), path: '/settings', icon: Settings },
    { name: t('nav.helpDocs', 'Help & Docs'), path: '/help', icon: HelpCircle },
  ];

  // Lắng nghe phím tắt Ctrl+K / Cmd+K để mở tìm kiếm và click ra ngoài để đóng dropdown
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        adminSearchInputRef.current?.focus();
        setIsSearchDropdownOpen(true);
      } else if (e.key === 'Escape') {
        setIsSearchDropdownOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (adminSearchContainerRef.current && !adminSearchContainerRef.current.contains(e.target as Node)) {
        setIsSearchDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchDropdownOpen(false);
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      setIsSearchDropdownOpen(true);
    }
  };

  const handleSwitchToMainPortal = () => {
    setSubdomainMode('main');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all group ${
      isActive
        ? 'bg-blue-600 text-white font-semibold shadow-xs'
        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
    }`;

  return (
    <div className="h-screen bg-[#f8fafc] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-blue-100 selection:text-blue-700 overflow-hidden">
      {/* Thanh điều hướng đầu trang */}
      <header className="sticky top-0 z-50 w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo thương hiệu và nhãn vai trò */}
          <div className="flex items-center gap-3 shrink-0">
            <Link to={isMod ? '/moderation' : '/'} className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-lg overflow-hidden flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                <img
                  src="/fhub-remove-background.png"
                  alt={t("FHub Logo")}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                  {t("FHub Operations")}<span
                    className={`text-[10px] px-1.5 py-0.2 rounded font-semibold border ${
                      isMod
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                        : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                    }`}
                  >
                    {isMod ? t('role.Community Moderator', 'Moderator Desk') : t('nav.adminConsole', 'Admin Console')}
                  </span>
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                  {isMod ? t("Content & Governance Desk") : t("Academic Platform Control")}
                </span>
              </div>
            </Link>
          </div>

          {/* Thanh tìm kiếm kèm dropdown kết quả AI */}
          <form
            ref={adminSearchContainerRef}
            onSubmit={handleGlobalSearch}
            className="flex-1 max-w-lg hidden md:block relative"
          >
            <div className="relative group">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors pointer-events-none" />
              <input
                ref={adminSearchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchDropdownOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!isSearchDropdownOpen) setIsSearchDropdownOpen(true);
                }}
                placeholder={t('header.searchPlaceholder', 'Search users, tickets, courses, logs...')}
                className="w-full bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-12 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
              <span
                onClick={() => {
                  adminSearchInputRef.current?.focus();
                  setIsSearchDropdownOpen(true);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400 bg-white dark:bg-slate-700 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-600 shadow-2xs cursor-pointer hover:bg-slate-100 transition-colors"
              >
                {t('header.ctrlK', 'Ctrl K')}
              </span>
            </div>

            {/* Dropdown kết quả tìm kiếm ngay bên dưới ô nhập */}
            <GlobalSearchDropdown
              isOpen={isSearchDropdownOpen}
              onClose={() => setIsSearchDropdownOpen(false)}
              query={searchQuery}
              onSelectQuery={(q) => {
                setSearchQuery(q);
                adminSearchInputRef.current?.focus();
              }}
            />
          </form>

          {/* Các nút thao tác bên phải Header */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Nút chuyển đổi giao diện Sáng / Tối */}
            <ThemeToggle size="sm" />

            {/* Bộ chọn ngôn ngữ */}
            <LanguageSwitcher variant="compact" />

            {/* Bộ chọn cơ sở (Campus) */}
            <Dropdown
              trigger={
                <button className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>{selectedPartition === 'ALL' ? `${t('header.allCampuses', 'All Campuses')} (${campusOptions.length})` : t("Campus: {p0}", undefined, { p0: selectedPartition })}</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
              }
              items={[
                { id: 'ALL', label: t("{p0} ({p1} Phân hiệu)", undefined, { p0: t('header.allCampuses', 'All Campuses'), p1: campusOptions.length }), onClick: () => {
                  setSelectedPartition('ALL');
                  setCurrentCampus('ALL');
                } },
                ...campusOptions.map((c: any) => ({
                  id: c.code,
                  label: `${c.code} - ${c.name}`,
                  onClick: () => {
                    setSelectedPartition(c.code);
                    setCurrentCampus(c.code);
                  },
                })),
              ]}
            />

            {/* Nút quay về Cổng sinh viên chính */}
            <button
              onClick={handleSwitchToMainPortal}
              className="hidden sm:flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer border border-blue-200/60 dark:border-blue-800"
              title={t('header.switchToMain', 'Quay về Cổng sinh viên')}
            >
              <span>{t('header.studentPortal', 'Student Portal')}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>

                        {/* Chỉ báo trạng thái kết nối Realtime */}
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800" title="Real-time Engine Active">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="hidden md:inline">Live</span>
            </div>
            {/* Chuông thông báo */}
            <Link
              to="/tickets"
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors relative"
              title={t('nav.supportTickets', 'Support Tickets')}
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-amber-500 rounded-full ring-2 ring-white dark:ring-slate-900" />
            </Link>

            {/* Hồ sơ quản trị viên */}
            <Dropdown
              trigger={
                <div className="flex items-center gap-2 pl-1 cursor-pointer">
                  <img
                    src={currentUser?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                    alt={t("Admin User")}
                    className="w-7 h-7 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                  />
                  <div className="hidden xl:flex flex-col text-left">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {currentUser?.fullName || currentUser?.email?.split('@')[0] || 'Administrator'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {t(`role.${currentUser?.role || 'Admin'}`, currentUser?.role || 'System Admin')}
                    </span>
                  </div>
                  <ChevronDown className="w-3 h-3 text-slate-400 hidden xl:block" />
                </div>
              }
              items={[
                { id: 'dash', label: t('nav.dashboard', 'Dashboard Control'), icon: <LayoutDashboard className="w-4 h-4" />, onClick: () => navigate('/') },
                { id: 'settings', label: t('nav.settings', 'Preferences & Privacy'), icon: <Settings className="w-4 h-4" />, onClick: () => navigate('/settings') },
                { id: 'main-portal', label: t('header.switchToMain', 'Quay về Student Portal'), icon: <ArrowUpRight className="w-4 h-4 text-blue-600" />, onClick: handleSwitchToMainPortal },
                { id: 'logout', label: t('header.signOut', 'Đăng xuất'), icon: <LogOut className="w-4 h-4 text-rose-500" />, danger: true, divider: true, onClick: logout },
              ]}
            />
          </div>
        </div>
      </header>

      {/* Phần thân layout chính (Sidebar + Vùng nội dung) */}
      <div className="w-full flex-1 flex overflow-hidden">
        {/* Thanh điều hướng bên trái */}
        <aside className="w-60 shrink-0 hidden lg:flex flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-4 space-y-6">
          <div className="space-y-6">
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <h4 className="px-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
                  {group.title}
                </h4>
                <nav className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink key={item.path} to={item.path} end={item.path === '/'} className={linkClass}>
                        {({ isActive }) => (
                          <>
                            <div className="flex items-center gap-2.5">
                              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500 group-hover:text-slate-800 dark:group-hover:text-slate-200'}`} />
                              <span>{item.name}</span>
                            </div>
                            {item.badge && (
                              <span
                                className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-semibold ${
                                  isActive
                                    ? 'bg-white/20 text-white'
                                    : item.badgeColor || 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </nav>
              </div>
            ))}
          </div>

          {/* Điều hướng phía dưới sidebar */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1">
            {bottomNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.path} to={item.path} className={linkClass}>
                  {({ isActive }) => (
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                      <span>{item.name}</span>
                    </div>
                  )}
                </NavLink>
              );
            })}

            <button
              onClick={handleSwitchToMainPortal}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <LogOut className="w-4 h-4 text-slate-500" />
                <span>{t('header.switchToMain', 'Exit to Community')}</span>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        </aside>

        {/* Vùng nội dung chính */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8">
          <ErrorBoundary>
            <Suspense fallback={<LoadingFallback />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>


    </div>
  );
};
