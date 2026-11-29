import { NavigatorScreenParams } from '@react-navigation/native';

// Định nghĩa tham số route cho các tab trong Bottom Tab Navigator
export type MainTabParamList = {
  FeedTab: undefined;
  CoursesTab: { initialSearch?: string } | undefined;
  MessagesTab: undefined;
  ResourcesTab: { initialTab?: 'questions' | 'articles' | 'workflows' | 'materials' | 'reviews' } | undefined;
  ProfileTab: undefined;
};

// Định nghĩa tham số route cho toàn bộ màn hình trong Root Stack Navigator
export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  VerifyOtp: {
    fullName: string;
    studentCode?: string;
    email: string;
    password: string;
    campus: string;
  };
  ForgotPassword: undefined;
  Main: NavigatorScreenParams<MainTabParamList>;
  Search: { initialQuery?: string } | undefined;
  CourseDetail: { courseId?: number; courseCode: string };
  QuestionDetail: { questionId: number | string };
  AskQuestion: { courseId?: number; courseCode?: string } | undefined;
  ArticleDetail: { articleId: number | string };
  CreateArticle: undefined;
  SeriesDetail: { seriesId: number | string };
  WorkflowDetail: { workflowId: number | string };
  CreateWorkflow: undefined;
  StudyMaterialDetail: { materialId: number | string };
  AddMaterial: undefined;
  CreateReview: { courseId?: number; courseCode?: string } | undefined;
  ReputationRules: undefined;
  DirectMessages: undefined;
  ChatDetail: {
    conversationId: string;
    participantId?: number;
    participantName: string;
    participantAvatar?: string;
    participantCode?: string;
  };
  SupportTickets: undefined;
  SupportTicketDetail: { ticketId: number | string };
  CreateTicket: undefined;
  Bookmarks: undefined;
  Notifications: undefined;
  Settings: undefined;
  EditProfile: undefined;
  UserWall: { userId?: number } | undefined;
};
