import { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  FeedTab: undefined;
  CoursesTab: { initialSearch?: string } | undefined;
  DiscussionsTab: undefined;
  ResourcesTab: { initialTab?: 'articles' | 'workflows' | 'materials' | 'reviews' } | undefined;
  ProfileTab: undefined;
};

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
  SeriesDetail: { seriesId: number | string };
  WorkflowDetail: { workflowId: number | string };
  StudyMaterialDetail: { materialId: number | string };
  CreateReview: { courseId?: number; courseCode?: string } | undefined;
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
};
