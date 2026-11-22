/**
 * FHub Mobile Core Domain Types — Aligned 100% with Live Backend & Web FE DTOs
 */

export interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data: T;
}

export interface PagedList<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages?: number;
}

export interface User {
  id: string;
  userId: number;
  email: string;
  fullName: string;
  displayName?: string;
  avatarUrl?: string;
  coverUrl?: string;
  role: string;
  roles: string[];
  campus: string;
  campusId?: number;
  majorCode?: string;
  majorId?: number;
  specializationCode?: string;
  studentId?: string;
  bio?: string;
  karma: number;
  status: string;
  links?: Array<{ platformName: string; url: string; displayOrder?: number }>;
  mutedTags?: Array<{ semanticTagId: number; tagName: string }>;
}

export interface Campus {
  id: number;
  code: string;
  name: string;
  location?: string;
  isActive: boolean;
}

export interface Major {
  id: number;
  code: string;
  name: string;
  description?: string;
  isActive?: boolean;
}

export interface SemanticTag {
  semanticTagId: number;
  name: string;
  slug?: string;
  category?: string;
  description?: string;
}

export interface CourseNode {
  id: number;
  courseId: number;
  code: string;
  name: string;
  description: string;
  credits: number;
  semester?: number | null;
  majorCode?: string;
  isActive: boolean;
  isFollowing: boolean;
  followersCount: number;
  averageRating?: number | null;
  reviewsCount?: number;
  tags: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CommentDto {
  commentId: number;
  questionId?: number;
  answerId?: number;
  authorUserId?: number;
  authorDisplayName?: string;
  parentCommentId?: number;
  body: string;
  isAnonymous: boolean;
  status: string;
  createdAt: string;
  updatedAt: string;
  replies?: CommentDto[];
}

export interface AnswerDto {
  answerId: number;
  questionId: number;
  authorUserId?: number;
  authorDisplayName?: string;
  body: string;
  isAnonymous: boolean;
  isModeratorVerified: boolean;
  status: string;
  isBestAnswer: boolean;
  upvoteCount: number;
  downvoteCount: number;
  createdAt: string;
  updatedAt: string;
  commentsCount: number;
  comments?: CommentDto[];
}

export interface QuestionItem {
  questionId: number;
  authorUserId?: number;
  authorDisplayName?: string;
  courseId?: number;
  title: string;
  body: string;
  isAnonymous: boolean;
  isPinned: boolean;
  areCommentsLocked: boolean;
  status: string;
  viewCount: number;
  answerCount: number;
  commentCount: number;
  upvoteCount: number;
  downvoteCount: number;
  hasBestAnswer: boolean;
  bestAnswerId?: number;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
  semanticTagIds: number[];
  bestAnswer?: AnswerDto;
}

export interface ArticleItem {
  articleId: number;
  authorUserId?: number;
  authorStaffId?: number;
  authorDisplayName?: string;
  title: string;
  summary?: string;
  content?: string;
  coverImageUrl?: string;
  status: string;
  areCommentsLocked?: boolean;
  publishedAt?: string;
  createdAt: string;
  updatedAt?: string;
  version: number;
  semanticTagIds: number[];
  articleType: string;
  viewCount?: number;
  upvoteCount?: number;
}

export interface SeriesItemDto {
  seriesItemId: number;
  seriesId: number;
  contentType: string;
  contentId: number;
  position: number;
  addedAt: string;
  title?: string;
}

export interface SeriesItem {
  seriesId: number;
  authorUserId: number;
  title: string;
  description?: string;
  coverImageUrl?: string;
  status: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  itemCount?: number;
  items?: SeriesItemDto[];
}

export interface WorkflowStepItem {
  stepNumber: number;
  title: string;
  content: string;
  mediaUrl?: string;
}

export interface WorkflowItem {
  workflowId: number;
  authorUserId: number;
  courseId?: number;
  title: string;
  summary?: string;
  isPinned: boolean;
  areCommentsLocked: boolean;
  status: string;
  version?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  stepCount?: number;
  steps?: WorkflowStepItem[];
  semanticTagIds: number[];
}

export interface StudyMaterialFileItem {
  studyMaterialFileId: number;
  fileName: string;
  fileSizeBytes: number;
  mimeType?: string;
  displayOrder: number;
}

export interface StudyMaterialItem {
  studyMaterialId: number;
  uploaderUserId: number;
  courseId?: number | null;
  title: string;
  description?: string;
  materialType: 'FILE' | 'LINK' | string;
  fileName?: string;
  fileSizeBytes?: number;
  mimeType?: string;
  externalUrl?: string;
  isPinned: boolean;
  status: string;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
  semanticTagIds: number[];
  files?: StudyMaterialFileItem[];
}

export interface CourseReviewItem {
  courseReviewId: number;
  authorUserId?: number;
  courseId: number;
  semesterCode: string;
  academicYear: number;
  overallRating: number;
  difficultyRating: number;
  workloadRating: number;
  workloadHoursPerWeek?: number;
  reviewContent?: string;
  survivalTips?: string;
  isAnonymous: boolean;
  isPinned: boolean;
  status: string;
  createdAt: string;
  updatedAt: string;
  semanticTagIds: number[];
}

export interface BookmarkItem {
  id: string;
  bookmarkId: string;
  userId?: number;
  targetType: 'QUESTION' | 'ARTICLE' | 'WORKFLOW' | 'STUDY_MATERIAL' | string;
  targetId: number;
  createdAt: string;
  title?: string;
  summary?: string;
  note?: string;
}

export interface VoteStats {
  targetType: string;
  targetId: number;
  upvotes: number;
  downvotes: number;
  score: number;
  myVoteValue?: number | null;
}

export interface NotificationItem {
  id: string;
  recipientId?: number;
  type: string;
  title: string;
  message: string;
  actionUrl?: string;
  targetType?: string;
  targetId?: number;
  isRead: boolean;
  createdAt: string;
}

export interface ConversationDto {
  conversationId: string;
  participantId: number;
  participantName: string;
  participantAvatar?: string;
  participantCode?: string;
  courseTag?: string;
  role?: string;
  lastMessage?: string;
  lastMessageType?: string;
  lastMessageAt?: string;
  unreadCount: number;
  isBlocked?: boolean;
}

export interface DirectMessageDto {
  messageId: string;
  conversationId: string;
  senderId: number;
  senderName: string;
  content: string;
  messageType?: string;
  attachmentUrl?: string;
  createdAt: string;
  status?: string;
  isRecalled?: boolean;
}

export interface SupportTicketReply {
  replyId: number | string;
  ticketId?: number | string;
  senderType?: 'STUDENT' | 'STAFF' | string;
  senderName?: string;
  authorName?: string;
  body: string;
  createdAt: string;
}

export interface SupportTicketItem {
  ticketId: number;
  ticketCode?: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  description?: string;
  createdAt: string;
  updatedAt?: string;
  replies?: SupportTicketReply[];
  messagesCount?: number;
}

export interface BadgeDto {
  badge_id: number;
  name: string;
  description: string;
  icon_url?: string;
  category?: string;
  tier?: string;
  criteria_type?: string;
  threshold_value?: number;
  is_active?: boolean;
}

export interface UserBadgeDto {
  user_badge_id: number;
  user_id: number;
  badge_id: number;
  badge: BadgeDto;
  awarded_at: string;
  is_pinned?: boolean;
}

export interface ReputationRuleDto {
  rule_id: number;
  rule_name?: string;
  rule_code?: string;
  action_type: string;
  karma_delta: number;
  daily_cap: number;
  description: string;
  is_active: boolean;
}

export interface FollowStats {
  user_id: number;
  followers_count: number;
  following_count: number;
  is_following: boolean;
}

export type SemanticEntityType = 'COURSE' | 'USER' | 'ARTICLE' | 'QUESTION' | 'STUDY_MATERIAL';

export interface SemanticSearchResultItem {
  entity_type: SemanticEntityType | string;
  entity_id: number;
  title?: string;
  content_snippet?: string;
  score: number;
  course_code?: string;
  course_name?: string;
  full_name?: string;
  display_name?: string;
  student_code?: string;
  avatar_url?: string;
  summary?: string;
  course_id?: number;
  author_user_id?: number;
  material_type?: string;
  file_name?: string;
  created_at?: string;
}

export interface SemanticSearchResponse {
  query: string;
  total: number;
  results: SemanticSearchResultItem[];
}
