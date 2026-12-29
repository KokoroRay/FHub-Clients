// Các vai trò người dùng trong hệ thống FHub
export type UserRole =
  | 'Admin'
  | 'Staff'
  | 'Student'
  | 'Community Moderator'
  | 'School Representative'
  | 'Alumni'
  | 'Guest';

// Mã phân hiệu / cơ sở đào tạo FPT
export type CampusCode = 'HL' | 'HCM' | 'DN' | 'CT' | 'QN' | 'HN' | 'ALL' | 'GLOBAL';

// Thông tin cơ sở đào tạo
export interface Campus {
  id: string;
  code: CampusCode;
  name: string;
  location: string;
  isActive: boolean;
  studentCount: number;
}

// Thông tin ngành học
export interface Major {
  id: string;
  code: string;
  name: string;
  description: string;
  campusId?: string;
  totalCourses: number;
}

// Thông tin hồ sơ người dùng cốt lõi
export interface User {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  role: UserRole;
  campus: CampusCode;
  major?: string;
  studentId?: string;
  bio?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  karma: number;
  status: 'ACTIVE' | 'MUTED' | 'SUSPENDED' | 'LOCKED' | 'UNVERIFIED' | 'PENDING_VERIFICATION' | 'DELETED';
  academicStatus?: string;
  isExternal?: boolean;
  verifiedAt?: string;
  badges: BadgeItem[];
}

// Thông tin huy hiệu thành tích người dùng
export interface BadgeItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  category: 'CONTRIBUTOR' | 'EXPERT' | 'MODERATOR' | 'ALUMNI' | 'COMMUNITY';
  earnedAt?: string;
  karmaReward?: number;
}

// Thông tin nút môn học (Course Node) trong cây học thuật
export interface CourseNode {
  id: string;
  code: string;
  title: string;
  description: string;
  majorCode: string;
  semester: number;
  credits: number;
  followerCount: number;
  isFollowed?: boolean;
  discussionCount: number;
  materialCount: number;
  workflowCount: number;
  reviewCount: number;
  averageRating: number;
  prerequisites?: string[];
}

// Bài viết hỏi đáp (Q&A) của cộng đồng
export interface QuestionPost {
  id: string;
  title: string;
  content: string;
  courseCode?: string;
  author: {
    id: string;
    fullName: string;
    avatarUrl?: string;
    role: UserRole;
    karma: number;
    campus?: string;
    isAnonymous?: boolean;
  };
  tags: string[];
  upvotes: number;
  downvotes: number;
  userVote?: 'UP' | 'DOWN' | null;
  answersCount: number;
  viewsCount: number;
  isSolved: boolean;
  isModVerified?: boolean;
  isLocked?: boolean;
  isPinned?: boolean;
  createdAt: string;
  updatedAt?: string;
}

// Câu trả lời cho một bài hỏi đáp
export interface Answer {
  id: string;
  questionId: string;
  author: {
    id: string;
    fullName: string;
    avatarUrl?: string;
    role: UserRole;
    karma: number;
    campus?: string;
    isAnonymous?: boolean;
  };
  content: string;
  upvotes: number;
  downvotes: number;
  userVote?: 'UP' | 'DOWN' | null;
  isBestAnswer: boolean;
  isModVerified: boolean;
  comments: CommentItem[];
  createdAt: string;
}

// Bình luận con gắn với câu hỏi hoặc câu trả lời
export interface CommentItem {
  id: string;
  parentId: string;
  author: {
    id: string;
    fullName: string;
    avatarUrl?: string;
  };
  content: string;
  createdAt: string;
}

// Bài viết chia sẻ kiến thức / công nghệ
export interface TechArticle {
  id: string;
  title: string;
  summary: string;
  content: string;
  coverImage?: string;
  category: string;
  tags: string[];
  authorUserId?: number;
  authorStaffId?: number;
  author: {
    id: string;
    fullName: string;
    avatarUrl?: string;
    role: UserRole;
    campus?: string;
    isAnonymous?: boolean;
  };
  readTimeMinutes: number;
  viewsCount: number;
  likesCount: number;
  bookmarksCount: number;
  isBookmarked?: boolean;
  isLiked?: boolean;
  isSeries?: boolean;
  seriesName?: string;
  createdAt: string;
}

export type Article = TechArticle;

// Quy trình / hướng dẫn thực hành theo từng bước được chia sẻ
export interface SharedWorkflow {
  id: string;
  title: string;
  description: string;
  courseCode: string;
  technology: string;
  category?: string;
  steps: {
    stepNumber: number;
    title: string;
    instruction: string;
    description?: string;
    codeSnippet?: string;
    language?: string;
  }[];
  author: {
    id: string;
    fullName: string;
    avatarUrl?: string;
    role: UserRole;
    campus?: string;
    isAnonymous?: boolean;
  };
  viewsCount: number;
  usageCount: number;
  tags: string[];
  createdAt: string;
}

// Thông tin một tệp đính kèm trong tài liệu học tập
export interface StudyMaterialFile {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  fileSizeMb: number;
  mimeType?: string;
  displayOrder: number;
}

// Tài liệu học tập chia sẻ theo môn học
export interface StudyMaterial {
  id: string;
  title: string;
  description: string;
  courseId?: number | null;
  courseCode: string;
  fileType: 'PDF' | 'DOCX' | 'ZIP' | 'PPTX' | 'CODE';
  fileSizeMb: number;
  downloadUrl: string;
  downloadsCount: number;
  author: {
    id: string;
    fullName: string;
    avatarUrl?: string;
  };
  semesterUploaded: string;
  tags?: string[];
  files?: StudyMaterialFile[];
  createdAt: string;
}


// Đánh giá môn học từ sinh viên
export interface CourseReview {
  id: string;
  courseCode: string;
  reviewer: {
    id: string;
    fullName: string;
    avatarUrl?: string;
  };
  rating: number; // Điểm từ 1 đến 5
  workloadRating: number; // Điểm từ 1 đến 5
  difficultyRating: number; // Điểm từ 1 đến 5
  comment: string;
  semesterTaken: string;
  lecturerName?: string;
  upvotes: number;
  createdAt: string;
}

// Tin nhắn trực tiếp giữa hai người dùng
export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  recipientId: string;
  content: string;
  createdAt: string;
  isRead: boolean;
}

// Cuộc trò chuyện trong danh sách tin nhắn
export interface Conversation {
  id: string;
  participant: {
    id: string;
    fullName: string;
    avatarUrl?: string;
    role: UserRole;
    isOnline: boolean;
  };
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

// Thông báo hệ thống gửi tới người dùng
export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT' | 'MENTION';
  linkUrl?: string;
  isRead: boolean;
  createdAt: string;
}

// Phiếu yêu cầu hỗ trợ (Support Ticket)
export interface SupportTicket {
  id: string;
  ticketCode: string;
  title: string;
  category: 'ACCOUNT' | 'ACADEMIC' | 'TECHNICAL' | 'HARASSMENT' | 'FEEDBACK';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  author: {
    id: string;
    fullName: string;
    email: string;
  };
  assignedTo?: string;
  repliesCount: number;
  createdAt: string;
  updatedAt: string;
}

// Bản ghi nhật ký kiểm toán hệ thống
export interface SystemAuditLog {
  id: string;
  timestamp: string;
  service: string;
  action: string;
  actorId: string;
  actorEmail: string;
  actorRole: UserRole;
  ipAddress: string;
  status: 'SUCCESS' | 'FAILED' | 'WARNING';
  details: string;
}

// Trạng thái sức khỏe của một microservice
export interface ServiceHealthStatus {
  serviceName: string;
  status: 'HEALTHY' | 'DEGRADED' | 'DOWN';
  uptimePercentage: number;
  latencyMs: number;
  lastChecked: string;
}

// Chuỗi bài viết / nội dung liên kết theo thứ tự (Series)
export interface Series {
  id: string;
  title: string;
  description: string;
  author: {
    id: string;
    fullName: string;
    avatarUrl?: string;
  };
  itemCount: number;
  items: {
    id: string;
    contentId?: number;
    type: 'ARTICLE' | 'WORKFLOW' | 'QUESTION';
    title: string;
    orderIndex: number;
    url: string;
  }[];
  createdAt: string;
  updatedAt?: string;
}

// Thống kê lượt bình chọn (upvote/downvote) và danh sách người đã bình chọn
export interface VotingStats {
  targetId: string;
  upvotesCount: number;
  downvotesCount: number;
  score: number;
  voters: {
    userId: string;
    fullName: string;
    avatarUrl?: string;
    role: string;
    karma: number;
    voteType: 'UP' | 'DOWN';
    votedAt: string;
  }[];
}


export * from './admin';
