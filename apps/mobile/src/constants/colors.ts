/**
 * FHub Mobile Design Tokens — Synced 100% with Finalized Web FE
 * Light Mode: #F8FAFC canvas, #FFFFFF surface, #0076D1 primary, #E2E8F0 borders
 * Dark Mode:  #272727 true dark grey canvas/surface, #38393D borders, #4599FF primary
 */

export const LightColors = {
  primary: '#0076D1',
  primaryDark: '#005A9E',
  primaryLight: '#EBF5FF',
  primarySoft: '#F0F7FF',

  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceSubtle: '#F1F5F9',
  card: '#FFFFFF',
  border: '#E2E8F0',
  borderLight: '#F1F5F9',

  glassBg: 'rgba(255, 255, 255, 0.96)',
  glassCard: 'rgba(255, 255, 255, 0.98)',
  glassBorder: 'rgba(226, 232, 240, 0.95)',
  glassBlur: 'rgba(248, 250, 252, 0.9)',
  overlayTranslucent: 'rgba(15, 23, 42, 0.45)',

  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  textLight: '#FFFFFF',

  // 8 Core Academic Modules Palette (matches Web FE)
  moduleWorkflows: '#4F46E5',
  moduleWorkflowsBg: '#EEF2FF',
  moduleArticles: '#059669',
  moduleArticlesBg: '#ECFDF5',
  moduleMaterials: '#D97706',
  moduleMaterialsBg: '#FFFBEB',
  moduleRatings: '#E11D48',
  moduleRatingsBg: '#FFF1F2',
  moduleCourses: '#0076D1',
  moduleCoursesBg: '#EBF5FF',
  moduleDiscussions: '#7C3AED',
  moduleDiscussionsBg: '#F5F3FF',
  moduleHelpdesk: '#0D9488',
  moduleHelpdeskBg: '#F0FDFA',
  moduleReputation: '#EA580C',
  moduleReputationBg: '#FFF7ED',

  success: '#10B981',
  successLight: '#ECFDF5',
  warning: '#F59E0B',
  warningLight: '#FFFBEB',
  danger: '#EF4444',
  dangerLight: '#FEF2F2',
  info: '#3B82F6',
  infoLight: '#EFF6FF',
  purple: '#8B5CF6',
  purpleLight: '#F5F3FF',

  upvote: '#0076D1',
  downvote: '#EF4444',
  verified: '#0076D1',
  tabBarActive: '#0076D1',
  tabBarInactive: '#64748B',
  inputBg: '#FFFFFF',
};

export const DarkColors: typeof LightColors = {
  primary: '#4599FF',
  primaryDark: '#2563EB',
  primaryLight: 'rgba(69, 153, 255, 0.14)',
  primarySoft: 'rgba(69, 153, 255, 0.08)',

  background: '#272727',
  surface: '#2F3033',
  surfaceSubtle: '#333438',
  card: '#2F3033',
  border: '#38393D',
  borderLight: '#333438',

  glassBg: 'rgba(39, 39, 39, 0.96)',
  glassCard: 'rgba(47, 48, 51, 0.98)',
  glassBorder: 'rgba(56, 57, 61, 0.95)',
  glassBlur: 'rgba(39, 39, 39, 0.9)',
  overlayTranslucent: 'rgba(0, 0, 0, 0.65)',

  text: '#E4E6EB',
  textSecondary: '#B0B3B8',
  textMuted: '#8A8D91',
  textLight: '#FFFFFF',

  moduleWorkflows: '#818CF8',
  moduleWorkflowsBg: 'rgba(99, 102, 241, 0.16)',
  moduleArticles: '#34D399',
  moduleArticlesBg: 'rgba(16, 185, 129, 0.16)',
  moduleMaterials: '#FBBF24',
  moduleMaterialsBg: 'rgba(245, 158, 11, 0.16)',
  moduleRatings: '#FB7185',
  moduleRatingsBg: 'rgba(244, 63, 94, 0.16)',
  moduleCourses: '#4599FF',
  moduleCoursesBg: 'rgba(69, 153, 255, 0.16)',
  moduleDiscussions: '#A78BFA',
  moduleDiscussionsBg: 'rgba(139, 92, 246, 0.16)',
  moduleHelpdesk: '#2DD4BF',
  moduleHelpdeskBg: 'rgba(20, 184, 166, 0.16)',
  moduleReputation: '#FB923C',
  moduleReputationBg: 'rgba(249, 115, 22, 0.16)',

  success: '#2ECC71',
  successLight: 'rgba(46, 204, 113, 0.15)',
  warning: '#F1C40F',
  warningLight: 'rgba(241, 196, 15, 0.15)',
  danger: '#E74C3C',
  dangerLight: 'rgba(231, 76, 60, 0.15)',
  info: '#4599FF',
  infoLight: 'rgba(69, 153, 255, 0.15)',
  purple: '#A78BFA',
  purpleLight: 'rgba(167, 139, 250, 0.15)',

  upvote: '#4599FF',
  downvote: '#E74C3C',
  verified: '#4599FF',
  tabBarActive: '#4599FF',
  tabBarInactive: '#8A8D91',
  inputBg: '#3A3B3C',
};

export type ThemeColors = typeof LightColors;
export const Colors = LightColors;
