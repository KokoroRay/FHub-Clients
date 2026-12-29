import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, useParams } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { AdminSubdomainLayout } from '../layouts/AdminSubdomainLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { AdminProtectedRoute } from './AdminProtectedRoute';
import { isOpsSubdomain } from '../utils/subdomain';
import { LoadingFallback } from '../components/common/LoadingFallback';

// Tiện ích tải lười (lazy load) cho các component export theo tên (named export)
const lazyNamed = <T extends Record<string, any>, K extends keyof T>(
  factory: () => Promise<T>,
  name: K
) => lazy(() => factory().then(m => ({ default: m[name] })));

// Chuyển hướng đường dẫn cũ /questions/:id sang /discussions/:id
const QuestionRedirect: React.FC = () => {
  const { id } = useParams();
  return <Navigate to={id ? `/discussions/${id}` : '/discussions'} replace />;
};

// Các trang Bảng tin & Học thuật
const FeedPage = lazyNamed(() => import('../features/feed/FeedPage'), 'FeedPage');
const SearchResultsPage = lazyNamed(() => import('../features/search/SearchResultsPage'), 'SearchResultsPage');
const CourseListPage = lazyNamed(() => import('../features/courses/CourseListPage'), 'CourseListPage');
const CourseDetailPage = lazyNamed(() => import('../features/courses/CourseDetailPage'), 'CourseDetailPage');
const QuestionListPage = lazyNamed(() => import('../features/discussions/QuestionListPage'), 'QuestionListPage');
const QuestionDetailPage = lazyNamed(() => import('../features/discussions/QuestionDetailPage'), 'QuestionDetailPage');
const ArticleListPage = lazyNamed(() => import('../features/articles/ArticleListPage'), 'ArticleListPage');
const ArticleDetailPage = lazyNamed(() => import('../features/articles/ArticleDetailPage'), 'ArticleDetailPage');
const CreateArticlePage = lazyNamed(() => import('../features/articles/CreateArticlePage'), 'CreateArticlePage');
const SeriesDetailPage = lazyNamed(() => import('../features/articles/SeriesDetailPage'), 'SeriesDetailPage');
const WorkflowListPage = lazyNamed(() => import('../features/workflows/WorkflowListPage'), 'WorkflowListPage');
const WorkflowDetailPage = lazyNamed(() => import('../features/workflows/WorkflowDetailPage'), 'WorkflowDetailPage');
const StudyMaterialListPage = lazyNamed(() => import('../features/materials/StudyMaterialListPage'), 'StudyMaterialListPage');
const StudyMaterialDetailPage = lazyNamed(() => import('../features/materials/StudyMaterialDetailPage'), 'StudyMaterialDetailPage');
const CourseEvaluationListPage = lazyNamed(() => import('../features/evaluations/CourseEvaluationListPage'), 'CourseEvaluationListPage');
const CourseEvaluationDetailPage = lazyNamed(() => import('../features/evaluations/CourseEvaluationDetailPage'), 'CourseEvaluationDetailPage');

// Các trang Hồ sơ, Giao tiếp & Hỗ trợ
const ProfilePage = lazyNamed(() => import('../features/profile/ProfilePage'), 'ProfilePage');
const ProfileSettingsPage = lazyNamed(() => import('../features/profile/ProfileSettingsPage'), 'ProfileSettingsPage');
const StudentReputationRulesPage = lazyNamed(() => import('../features/profile/StudentReputationRulesPage'), 'StudentReputationRulesPage');
const DirectMessagesPage = lazyNamed(() => import('../features/communication/DirectMessagesPage'), 'DirectMessagesPage');
const NotificationsPage = lazyNamed(() => import('../features/communication/NotificationsPage'), 'NotificationsPage');
const SupportTicketsPage = lazyNamed(() => import('../features/governance/SupportTicketsPage'), 'SupportTicketsPage');
const BookmarksPage = lazyNamed(() => import('../features/bookmarks/BookmarksPage'), 'BookmarksPage');
const AIAssistantPage = lazyNamed(() => import('../features/ai/AIAssistantPage'), 'AIAssistantPage');

// Các trang dành cho vai trò đặc biệt (Moderator, Đại diện trường, Cựu sinh viên)
const ModeratorToolsPage = lazyNamed(() => import('../features/moderator/ModeratorToolsPage'), 'ModeratorToolsPage');
const OfficialBroadcastsPage = lazyNamed(() => import('../features/moderator/OfficialBroadcastsPage'), 'OfficialBroadcastsPage');
const AlumniKarmaPage = lazyNamed(() => import('../features/moderator/AlumniKarmaPage'), 'AlumniKarmaPage');
const NewsManagementPage = lazyNamed(() => import('../features/news/NewsManagementPage'), 'NewsManagementPage');

// Các trang cốt lõi của phân hệ Quản trị (Admin Subdomain)
const AdminDashboardPage = lazyNamed(() => import('../features/admin/pages/AdminDashboardPage'), 'AdminDashboardPage');
const UserManagementPage = lazyNamed(() => import('../features/admin/pages/UserManagementPage'), 'UserManagementPage');
const UserDetailPage = lazyNamed(() => import('../features/admin/pages/UserDetailPage'), 'UserDetailPage');
const SupportTicketsAdminPage = lazyNamed(() => import('../features/admin/pages/SupportTicketsAdminPage'), 'SupportTicketsAdminPage');
const CampusesPage = lazyNamed(() => import('../features/admin/pages/CampusesPage'), 'CampusesPage');
const CampusDetailPage = lazyNamed(() => import('../features/admin/pages/CampusDetailPage'), 'CampusDetailPage');
const MajorsPage = lazyNamed(() => import('../features/admin/pages/MajorsPage'), 'MajorsPage');
const MajorDetailPage = lazyNamed(() => import('../features/admin/pages/MajorDetailPage'), 'MajorDetailPage');
const CourseNodesAdminPage = lazyNamed(() => import('../features/admin/pages/CourseNodesAdminPage'), 'CourseNodesAdminPage');
const CourseNodeDetailPage = lazyNamed(() => import('../features/admin/pages/CourseNodeDetailPage'), 'CourseNodeDetailPage');
const ReputationRulesPage = lazyNamed(() => import('../features/admin/pages/ReputationRulesPage'), 'ReputationRulesPage');
const AchievementBadgesPage = lazyNamed(() => import('../features/admin/pages/AchievementBadgesPage'), 'AchievementBadgesPage');
const AuditLogsPage = lazyNamed(() => import('../features/admin/pages/AuditLogsPage'), 'AuditLogsPage');
const AuditLogDetailPage = lazyNamed(() => import('../features/admin/pages/AuditLogDetailPage'), 'AuditLogDetailPage');
const SystemHealthAdminPage = lazyNamed(() => import('../features/admin/pages/SystemHealthAdminPage'), 'SystemHealthAdminPage');
const AdminLoginPage = lazyNamed(() => import('../features/admin/pages/AdminLoginPage'), 'AdminLoginPage');
const SpecializationsPage = lazyNamed(() => import('../features/admin/pages/SpecializationsPage'), 'SpecializationsPage');
const SpecializationDetailPage = lazyNamed(() => import('../features/admin/pages/SpecializationDetailPage'), 'SpecializationDetailPage');
const SemanticTagsPage = lazyNamed(() => import('../features/admin/pages/SemanticTagsPage'), 'SemanticTagsPage');
const StaffAccountsAdminPage = lazyNamed(() => import('../features/admin/pages/StaffAccountsAdminPage'), 'StaffAccountsAdminPage');

// Trang duyệt xác minh tài khoản của Admin & Staff
const VerificationQueuePage = lazyNamed(() => import('../features/staff/VerificationQueuePage'), 'VerificationQueuePage');

// Các trang xác thực & lỗi 404
const ForgotPasswordPage = lazyNamed(() => import('../features/auth/ForgotPasswordPage'), 'ForgotPasswordPage');
const NotFoundPage = lazyNamed(() => import('../features/common/NotFoundPage'), 'NotFoundPage');

// Trang Landing công khai
const LandingPage = lazyNamed(() => import('../features/landing/LandingPage'), 'LandingPage');

// Các trang luồng xác thực chuẩn (chọn cơ sở, FPT SSO, OTP, đặt lại mật khẩu)
const CampusSelectionPage = lazyNamed(() => import('../features/auth/CampusSelectionPage'), 'CampusSelectionPage');
const AuthOptionsPage = lazyNamed(() => import('../features/auth/AuthOptionsPage'), 'AuthOptionsPage');
const FPTSSOPage = lazyNamed(() => import('../features/auth/FPTSSOPage'), 'FPTSSOPage');
const OTPVerifyPage = lazyNamed(() => import('../features/auth/OTPVerifyPage'), 'OTPVerifyPage');
const ResetPasswordPage = lazyNamed(() => import('../features/auth/ResetPasswordPage'), 'ResetPasswordPage');

// Định nghĩa danh sách route cho subdomain vận hành (ops.fhub.com.vn / ops.localhost)
const getSubdomainRoutes = () => [
  {
    path: '/login',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <AdminLoginPage />
      </Suspense>
    ),
  },
  {
    path: '/',
    element: (
      <AdminProtectedRoute>
        <AdminSubdomainLayout />
      </AdminProtectedRoute>
    ),
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'users', element: <UserManagementPage /> },
      { path: 'users/:id', element: <UserDetailPage /> },
      { path: 'tickets', element: <SupportTicketsAdminPage /> },
      { path: 'campuses', element: <CampusesPage /> },
      { path: 'campuses/:code', element: <CampusDetailPage /> },
      { path: 'majors', element: <MajorsPage /> },
      { path: 'majors/:code', element: <MajorDetailPage /> },
      { path: 'specializations', element: <SpecializationsPage /> },
      { path: 'specializations/:id', element: <SpecializationDetailPage /> },
      { path: 'courses', element: <CourseNodesAdminPage /> },
      { path: 'courses/:code', element: <CourseNodeDetailPage /> },
      { path: 'course-nodes', element: <Navigate to="/courses" replace /> },
      { path: 'course-nodes/:code', element: <CourseNodeDetailPage /> },
      { path: 'reputation', element: <ReputationRulesPage /> },
      { path: 'badges', element: <AchievementBadgesPage /> },
      { path: 'audit-logs', element: <AuditLogsPage /> },
      { path: 'audit-logs/:id', element: <AuditLogDetailPage /> },
      { path: 'health', element: <SystemHealthAdminPage /> },
      { path: 'moderation', element: <ModeratorToolsPage /> },
      { path: 'verifications', element: <VerificationQueuePage /> },
      { path: 'tags', element: <SemanticTagsPage /> },
      { path: 'staff', element: <StaffAccountsAdminPage /> },
      { path: 'news', element: <NewsManagementPage /> },
      { path: 'settings', element: <ProfileSettingsPage /> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
];

// Định nghĩa danh sách route cho cổng chính (fhub.com.vn / localhost)
const getMainPortalRoutes = () => [
  // Cổng học thuật & sinh viên chính: mở chế độ xem (view-only) cho Guest; các tính năng cá nhân/tương tác yêu cầu đăng nhập
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <FeedPage /> },
      { path: 'courses', element: <CourseListPage /> },
      { path: 'courses/:code', element: <CourseDetailPage /> },
      { path: 'discussions', element: <QuestionListPage /> },
      { path: 'discussions/:id', element: <QuestionDetailPage /> },
      { path: 'articles', element: <ArticleListPage /> },
      { path: 'articles/create', element: <ProtectedRoute><CreateArticlePage /></ProtectedRoute> },
      { path: 'articles/:id/edit', element: <ProtectedRoute><CreateArticlePage /></ProtectedRoute> },
      { path: 'articles/:id', element: <ArticleDetailPage /> },
      { path: 'series/:id', element: <SeriesDetailPage /> },
      { path: 'workflows', element: <WorkflowListPage /> },
      { path: 'workflows/:id', element: <WorkflowDetailPage /> },
      { path: 'materials', element: <StudyMaterialListPage /> },
      { path: 'materials/:id', element: <StudyMaterialDetailPage /> },
      { path: 'course-evaluations', element: <CourseEvaluationListPage /> },
      { path: 'course-evaluations/:id', element: <CourseEvaluationDetailPage /> },
      { path: 'evaluations', element: <CourseEvaluationListPage /> },
      { path: 'evaluations/:id', element: <CourseEvaluationDetailPage /> },
      { path: 'profile', element: <ProtectedRoute><ProfilePage /></ProtectedRoute> },
      { path: 'profile/:id', element: <ProfilePage /> },
      { path: 'settings', element: <ProtectedRoute><ProfileSettingsPage /></ProtectedRoute> },
      { path: 'messages', element: <ProtectedRoute><DirectMessagesPage /></ProtectedRoute> },
      { path: 'messages/:id', element: <ProtectedRoute><DirectMessagesPage /></ProtectedRoute> },
      { path: 'notifications', element: <ProtectedRoute><NotificationsPage /></ProtectedRoute> },
      { path: 'tickets', element: <ProtectedRoute><SupportTicketsPage /></ProtectedRoute> },
      { path: 'tickets/:id', element: <ProtectedRoute><SupportTicketsPage /></ProtectedRoute> },
      { path: 'bookmarks', element: <ProtectedRoute><BookmarksPage /></ProtectedRoute> },
      { path: 'moderator', element: <ProtectedRoute><ModeratorToolsPage /></ProtectedRoute> },
      { path: 'broadcasts', element: <ProtectedRoute><OfficialBroadcastsPage /></ProtectedRoute> },
      { path: 'news', element: <ProtectedRoute><NewsManagementPage /></ProtectedRoute> },
      { path: 'alumni', element: <ProtectedRoute><AlumniKarmaPage /></ProtectedRoute> },
      { path: 'reputation-rules', element: <StudentReputationRulesPage /> },
      { path: 'search', element: <SearchResultsPage /> },
      { path: 'ai-assistant', element: <ProtectedRoute><AIAssistantPage /></ProtectedRoute> },
      { path: 'course-ratings', element: <Navigate to="/course-evaluations" replace /> },
      { path: 'tech-blog', element: <Navigate to="/articles" replace /> },
      { path: 'my-appeals', element: <Navigate to="/profile?tab=quarantine" replace /> },
      { path: 'questions', element: <Navigate to="/discussions" replace /> },
      { path: 'questions/:id', element: <QuestionRedirect /> },
      { path: 'support', element: <Navigate to="/tickets" replace /> },
      { path: 'reputation', element: <Navigate to="/reputation-rules" replace /> },
    ],
  },

  // Truy cập trực tiếp bảng điều khiển quản trị từ tên miền chính (/admin-console/*)
  {
    path: '/admin-console',
    element: (
      <AdminProtectedRoute>
        <AdminSubdomainLayout />
      </AdminProtectedRoute>
    ),
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'users', element: <UserManagementPage /> },
      { path: 'users/:id', element: <UserDetailPage /> },
      { path: 'tickets', element: <SupportTicketsAdminPage /> },
      { path: 'campuses', element: <CampusesPage /> },
      { path: 'campuses/:code', element: <CampusDetailPage /> },
      { path: 'majors', element: <MajorsPage /> },
      { path: 'majors/:code', element: <MajorDetailPage /> },
      { path: 'specializations', element: <SpecializationsPage /> },
      { path: 'specializations/:id', element: <SpecializationDetailPage /> },
      { path: 'courses', element: <CourseNodesAdminPage /> },
      { path: 'courses/:code', element: <CourseNodeDetailPage /> },
      { path: 'course-nodes', element: <Navigate to="/admin-console/courses" replace /> },
      { path: 'course-nodes/:code', element: <CourseNodeDetailPage /> },
      { path: 'reputation', element: <ReputationRulesPage /> },
      { path: 'badges', element: <AchievementBadgesPage /> },
      { path: 'audit-logs', element: <AuditLogsPage /> },
      { path: 'audit-logs/:id', element: <AuditLogDetailPage /> },
      { path: 'health', element: <SystemHealthAdminPage /> },
      { path: 'moderation', element: <ModeratorToolsPage /> },
      { path: 'verifications', element: <VerificationQueuePage /> },
      { path: 'tags', element: <SemanticTagsPage /> },
      { path: 'staff', element: <StaffAccountsAdminPage /> },
      { path: 'settings', element: <ProfileSettingsPage /> },
    ],
  },

  // Chuyển hướng các đường dẫn quản trị cũ (legacy) sang đường dẫn mới
  {
    path: '/',
    element: <AdminLayout />,
    children: [
      { path: 'admin/campus', element: <Navigate to="/campuses" replace /> },
      { path: 'admin/majors', element: <Navigate to="/majors" replace /> },
      { path: 'admin/courses', element: <Navigate to="/courses" replace /> },
      { path: 'admin/course-nodes', element: <Navigate to="/courses" replace /> },
      { path: 'admin/topics', element: <Navigate to="/tags" replace /> },
      { path: 'admin/staff-accounts', element: <Navigate to="/staff" replace /> },
      { path: 'admin/badges', element: <Navigate to="/badges" replace /> },
      { path: 'admin/audit-logs', element: <Navigate to="/audit-logs" replace /> },
      { path: 'staff/accounts', element: <Navigate to="/users" replace /> },
      { path: 'staff/verification', element: <Navigate to="/verifications" replace /> },
      { path: 'staff/health', element: <Navigate to="/health" replace /> },
    ],
  },

  // Các trang công khai đầu vào (Landing, Đăng ký, Đăng nhập)
  {
    path: '/landing',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <LandingPage />
      </Suspense>
    ),
  },
  {
    path: '/register',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <LandingPage />
      </Suspense>
    ),
  },
  {
    path: '/login',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <LandingPage />
      </Suspense>
    ),
  },

  // Các route thuộc luồng xác thực (AuthLayout)
  {
    path: '/',
    element: <AuthLayout />,
    children: [
      { path: 'campus-selection', element: <CampusSelectionPage /> },
      { path: 'auth-options', element: <AuthOptionsPage /> },
      { path: 'fpt-sso', element: <FPTSSOPage /> },
      { path: 'email-auth', element: <Navigate to="/landing" replace /> },
      { path: 'login', element: <Navigate to="/landing" replace /> },
      { path: 'email-reg', element: <Navigate to="/register" replace /> },
      { path: 'register', element: <Navigate to="/register" replace /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'otp-verify', element: <OTPVerifyPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
    ],
  },

  // Trang dự phòng 404 khi không khớp route nào
  {
    path: '*',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <NotFoundPage />
      </Suspense>
    ),
  },
];

// Khởi tạo Router chính theo chế độ subdomain hiện tại (ops hay cổng chính)
export const router = createBrowserRouter(
  isOpsSubdomain() ? getSubdomainRoutes() : getMainPortalRoutes()
);
