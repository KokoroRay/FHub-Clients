import { apiClient } from './client';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import type { ApiResponse } from './adminApi';


export interface PagedList<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages?: number;
}

// ─── 1. Articles API ──────────────────────────────────────────────────────────
export interface ArticleRequest {
  title: string;
  content: string;
  summary?: string;
  coverImageUrl?: string;
  status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  semanticTagIds?: number[];
}

export interface ArticleListItem {
  articleId: number;
  authorUserId?: number;
  authorStaffId?: number;
  title: string;
  summary?: string;
  coverImageUrl?: string;
  status: string;
  publishedAt?: string;
  createdAt: string;
  version: number;
  semanticTagIds: number[];
  articleType: string;
}

export interface ArticleDetailDto {
  articleId: number;
  authorUserId?: number;
  authorStaffId?: number;
  title: string;
  summary?: string;
  content: string;
  coverImageUrl?: string;
  status: string;
  areCommentsLocked: boolean;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  semanticTagIds: number[];
  articleType: string;
}

export const articleApi = {
  getArticles: async (params?: {
    search?: string;
    authorUserId?: number;
    semanticTagId?: number;
    mine?: boolean;
    status?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<ArticleListItem>> => {
    const res = await apiClient.get<ApiResponse<PagedList<ArticleListItem>>>('/api/content/articles', { params });
    return res.data.data;
  },

  getArticleById: async (id: number | string): Promise<ArticleDetailDto> => {
    const res = await apiClient.get<ApiResponse<ArticleDetailDto>>(`/api/content/articles/${id}`);
    return res.data.data;
  },

  createArticle: async (payload: ArticleRequest): Promise<ArticleDetailDto> => {
    const res = await apiClient.post<ApiResponse<ArticleDetailDto>>('/api/content/articles', payload);
    return res.data.data;
  },

  updateArticle: async (id: number | string, payload: ArticleRequest, version?: number): Promise<ArticleDetailDto> => {
    let resolvedVersion = version;
    if (resolvedVersion === undefined) {
      const current = await articleApi.getArticleById(id);
      resolvedVersion = current?.version;
    }
    const headers: Record<string, string> = {};
    if (resolvedVersion !== undefined) {
      headers['If-Match'] = `"${resolvedVersion}"`;
    }
    const res = await apiClient.put<ApiResponse<ArticleDetailDto>>(`/api/content/articles/${id}`, payload, { headers });
    return res.data.data;
  },

  deleteArticle: async (id: number | string, version?: number): Promise<void> => {
    let resolvedVersion = version;
    if (resolvedVersion === undefined) {
      const current = await articleApi.getArticleById(id);
      resolvedVersion = current?.version;
    }
    const headers: Record<string, string> = {};
    if (resolvedVersion !== undefined) {
      headers['If-Match'] = `"${resolvedVersion}"`;
    }
    await apiClient.delete(`/api/content/articles/${id}`, { headers });
  },
};

// ─── 2. Workflows API ─────────────────────────────────────────────────────────
export interface WorkflowStepItem {
  stepNumber: number;
  title: string;
  content: string;
  mediaUrl?: string;
}

export interface CreateWorkflowPayload {
  title: string;
  summary?: string;
  courseId?: number | null;
  status?: 'DRAFT' | 'PUBLISHED';
  steps: WorkflowStepItem[];
  semanticTagIds?: number[];
}

export interface UpdateWorkflowPayload {
  title: string;
  summary?: string;
  courseId?: number | null;
  status: string;
  steps: WorkflowStepItem[];
  semanticTagIds?: number[];
}

export interface WorkflowListItem {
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
  stepCount: number;
  semanticTagIds: number[];
}

export interface WorkflowDetail {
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
  steps: Array<{
    stepNumber: number;
    title: string;
    content: string;
    mediaUrl?: string;
  }>;
  semanticTagIds: number[];
}

export const workflowApi = {
  getWorkflows: async (params?: {
    courseId?: number;
    tagId?: number;
    authorId?: number;
    status?: string;
    search?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<WorkflowListItem>> => {
    const res = await apiClient.get<ApiResponse<PagedList<WorkflowListItem>>>('/api/content/workflows', { params });
    return res.data.data;
  },

  getWorkflowById: async (id: number | string): Promise<WorkflowDetail> => {
    const res = await apiClient.get<ApiResponse<WorkflowDetail>>(`/api/content/workflows/${id}`);
    return res.data.data;
  },

  createWorkflow: async (payload: CreateWorkflowPayload): Promise<WorkflowDetail> => {
    const res = await apiClient.post<ApiResponse<WorkflowDetail>>('/api/content/workflows', payload);
    return res.data.data;
  },

  updateWorkflow: async (id: number | string, payload: UpdateWorkflowPayload): Promise<WorkflowDetail> => {
    const res = await apiClient.put<ApiResponse<WorkflowDetail>>(`/api/content/workflows/${id}`, payload);
    return res.data.data;
  },

  deleteWorkflow: async (id: number | string): Promise<void> => {
    await apiClient.delete(`/api/content/workflows/${id}`);
  },
};

// ─── 3. Study Materials API ───────────────────────────────────────────────────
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
  materialType: 'FILE' | 'LINK';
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

export type StudyMaterialListItem = StudyMaterialItem;

export const studyMaterialApi = {
  getMaterials: async (params?: {
    courseId?: number;
    search?: string;
    materialType?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<StudyMaterialItem>> => {
    const res = await apiClient.get<ApiResponse<PagedList<StudyMaterialItem>>>('/api/content/study-materials', { params });
    return res.data.data;
  },

  getMaterialById: async (id: number | string): Promise<StudyMaterialItem> => {
    const res = await apiClient.get<ApiResponse<StudyMaterialItem>>(`/api/content/study-materials/${id}`);
    return res.data.data;
  },

  uploadFile: async (formData: FormData): Promise<StudyMaterialItem> => {
    const res = await apiClient.post<ApiResponse<StudyMaterialItem>>('/api/content/study-materials/upload', formData, {
      timeout: 120000,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data.data;
  },

  addExternalLink: async (payload: {
    courseId?: number | null;
    title: string;
    externalUrl: string;
    description?: string;
    semanticTagIds?: number[];
  }): Promise<StudyMaterialItem> => {
    const res = await apiClient.post<ApiResponse<StudyMaterialItem>>('/api/content/study-materials/link', payload);
    return res.data.data;
  },

  updateMetadata: async (id: number | string, payload: {
    title: string;
    description?: string;
    externalUrl?: string;
    semanticTagIds?: number[];
    courseId?: number | null;
    updateCourseId?: boolean;
  }): Promise<StudyMaterialItem> => {
    const res = await apiClient.put<ApiResponse<StudyMaterialItem>>(`/api/content/study-materials/${id}`, payload);
    return res.data.data;
  },

  deleteMaterial: async (id: number | string): Promise<void> => {
    await apiClient.delete(`/api/content/study-materials/${id}`);
  },

  getDownloadUrl: (id: number | string): string => {
    return `/api/content/study-materials/${id}/download`;
  },

  downloadFile: async (id: number | string, fallbackFileName?: string): Promise<void> => {
    const res = await apiClient.get<Blob>(`/api/content/study-materials/${id}/download`, {
      responseType: 'blob',
    });

    let resolvedName = fallbackFileName || `material-${id}`;
    const disposition = res.headers['content-disposition'];
    if (typeof disposition === 'string') {
      const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
      const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
      if (utf8Match && utf8Match[1]) {
        resolvedName = decodeURIComponent(utf8Match[1].trim());
      } else if (plainMatch && plainMatch[1]) {
        resolvedName = plainMatch[1].trim();
      }
    }

    const rawContentType = res.headers['content-type'];
    const mimeType = typeof rawContentType === 'string' ? rawContentType : 'application/octet-stream';
    const blob = new Blob([res.data], { type: mimeType });
    const blobUrl = window.URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', resolvedName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 5000);
  },

  downloadSpecificFile: async (id: number | string, fileId: number | string, fallbackFileName?: string): Promise<void> => {
    const endpoint = Number(fileId) > 0
      ? `/api/content/study-materials/${id}/files/${fileId}/download`
      : `/api/content/study-materials/${id}/download`;

    const res = await apiClient.get<Blob>(endpoint, {
      responseType: 'blob',
    });

    let resolvedName = fallbackFileName || `material-${id}-${fileId}`;
    const disposition = res.headers['content-disposition'];
    if (typeof disposition === 'string') {
      const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
      const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
      if (utf8Match && utf8Match[1]) {
        resolvedName = decodeURIComponent(utf8Match[1].trim());
      } else if (plainMatch && plainMatch[1]) {
        resolvedName = plainMatch[1].trim();
      }
    }

    const rawContentType = res.headers['content-type'];
    const mimeType = typeof rawContentType === 'string' ? rawContentType : 'application/octet-stream';
    const blob = new Blob([res.data], { type: mimeType });
    const blobUrl = window.URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', resolvedName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 5000);
  },
};

// ─── 4. News Management API (School Representative) ──────────────────────────
export const newsApi = {
  getNews: async (params?: {
    search?: string;
    semanticTagId?: number;
    mine?: boolean;
    status?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<ArticleListItem>> => {
    const res = await apiClient.get<ApiResponse<PagedList<ArticleListItem>>>('/api/content/news', { params });
    return res.data.data;
  },

  getNewsById: async (id: number | string): Promise<ArticleDetailDto> => {
    const res = await apiClient.get<ApiResponse<ArticleDetailDto>>(`/api/content/news/${id}`);
    return res.data.data;
  },

  createNews: async (payload: ArticleRequest): Promise<ArticleDetailDto> => {
    const res = await apiClient.post<ApiResponse<ArticleDetailDto>>('/api/content/news', payload);
    return res.data.data;
  },

  updateNews: async (id: number | string, payload: ArticleRequest, version?: number): Promise<ArticleDetailDto> => {
    const headers: Record<string, string> = {};
    if (version !== undefined) {
      headers['If-Match'] = `"${version}"`;
    }
    const res = await apiClient.put<ApiResponse<ArticleDetailDto>>(`/api/content/news/${id}`, payload, { headers });
    return res.data.data;
  },

  deleteNews: async (id: number | string, version?: number): Promise<void> => {
    const headers: Record<string, string> = {};
    if (version !== undefined) {
      headers['If-Match'] = `"${version}"`;
    }
    await apiClient.delete(`/api/content/news/${id}`, { headers });
  },
};

// ─── 5. Question Post & Answers API (Student, Alumni, Moderator) ──────────────
export interface CreateQuestionRequest {
  title: string;
  body: string;
  courseId?: number;
  isAnonymous?: boolean;
  semanticTagIds?: number[];
}

export interface UpdateQuestionRequest {
  title?: string;
  body?: string;
  courseId?: number;
  isAnonymous?: boolean;
  semanticTagIds?: number[];
}

export interface QuestionListItem {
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
  upvoteCount?: number;
  downvoteCount?: number;
  hasBestAnswer: boolean;
  bestAnswerId?: number;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
  semanticTagIds: number[];
}

export interface AnswerDto {
  answerId: number;
  questionId: number;
  authorUserId?: number;
  authorDisplayName?: string;
  body: string;
  isAnonymous: boolean;
  isModeratorVerified: boolean;
  verifiedByStaffId?: number;
  verifiedAt?: string;
  status: string;
  isBestAnswer: boolean;
  upvoteCount?: number;
  downvoteCount?: number;
  createdAt: string;
  updatedAt: string;
  commentsCount: number;
  comments?: CommentDto[];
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

export interface QuestionDetailDto extends QuestionListItem {
  bestAnswer?: AnswerDto;
}

export const questionApi = {
  getQuestions: async (params?: {
    courseId?: number;
    status?: string;
    semanticTagId?: number;
    mine?: boolean;
    search?: string;
    sortBy?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<QuestionListItem>> => {
    const res = await apiClient.get<ApiResponse<PagedList<QuestionListItem>>>('/api/content/questions', { params });
    return res.data.data;
  },

  getQuestionById: async (id: number | string): Promise<QuestionDetailDto> => {
    const res = await apiClient.get<ApiResponse<QuestionDetailDto>>(`/api/content/questions/${id}`);
    return res.data.data;
  },

  createQuestion: async (payload: CreateQuestionRequest): Promise<QuestionDetailDto> => {
    const res = await apiClient.post<ApiResponse<QuestionDetailDto>>('/api/content/questions', payload);
    return res.data.data;
  },

  updateQuestion: async (id: number | string, payload: UpdateQuestionRequest): Promise<QuestionDetailDto> => {
    const res = await apiClient.put<ApiResponse<QuestionDetailDto>>(`/api/content/questions/${id}`, payload);
    return res.data.data;
  },

  deleteQuestion: async (id: number | string): Promise<void> => {
    await apiClient.delete(`/api/content/questions/${id}`);
  },

  // Answers
  getAnswers: async (questionId: number | string): Promise<AnswerDto[]> => {
    const res = await apiClient.get<ApiResponse<AnswerDto[]>>(`/api/content/questions/${questionId}/answers`);
    return res.data.data;
  },

  createAnswer: async (questionId: number | string, payload: { body: string; isAnonymous?: boolean }): Promise<AnswerDto> => {
    const res = await apiClient.post<ApiResponse<AnswerDto>>(`/api/content/questions/${questionId}/answers`, payload);
    return res.data.data;
  },

  updateAnswer: async (questionId: number | string, answerId: number | string, payload: { body: string; isAnonymous?: boolean }): Promise<AnswerDto> => {
    const res = await apiClient.put<ApiResponse<AnswerDto>>(`/api/content/questions/${questionId}/answers/${answerId}`, payload);
    return res.data.data;
  },

  deleteAnswer: async (questionId: number | string, answerId: number | string): Promise<void> => {
    await apiClient.delete(`/api/content/questions/${questionId}/answers/${answerId}`);
  },

  markBestAnswer: async (questionId: number | string, answerId: number | string): Promise<QuestionDetailDto> => {
    const res = await apiClient.put<ApiResponse<QuestionDetailDto>>(`/api/content/questions/${questionId}/best-answer/${answerId}`);
    return res.data.data;
  },

  unmarkBestAnswer: async (questionId: number | string): Promise<QuestionDetailDto> => {
    const res = await apiClient.delete<ApiResponse<QuestionDetailDto>>(`/api/content/questions/${questionId}/best-answer`);
    return res.data.data;
  },

  // Comments
  getQuestionComments: async (questionId: number | string): Promise<CommentDto[]> => {
    const res = await apiClient.get<ApiResponse<CommentDto[]>>(`/api/content/questions/${questionId}/comments`);
    return res.data.data;
  },

  createQuestionComment: async (questionId: number | string, payload: { body: string; isAnonymous?: boolean }): Promise<CommentDto> => {
    const res = await apiClient.post<ApiResponse<CommentDto>>(`/api/content/questions/${questionId}/comments`, payload);
    return res.data.data;
  },

  getAnswerComments: async (answerId: number | string): Promise<CommentDto[]> => {
    const res = await apiClient.get<ApiResponse<CommentDto[]>>(`/api/content/answers/${answerId}/comments`);
    return res.data.data;
  },

  createAnswerComment: async (answerId: number | string, payload: { body: string; isAnonymous?: boolean }): Promise<CommentDto> => {
    const res = await apiClient.post<ApiResponse<CommentDto>>(`/api/content/answers/${answerId}/comments`, payload);
    return res.data.data;
  },

  updateComment: async (commentId: number | string, payload: { body: string; isAnonymous?: boolean }): Promise<CommentDto> => {
    const res = await apiClient.put<ApiResponse<CommentDto>>(`/api/content/comments/${commentId}`, payload);
    return res.data.data;
  },

  deleteComment: async (commentId: number | string): Promise<void> => {
    await apiClient.delete(`/api/content/comments/${commentId}`);
  },
};

// ─── 6. Course Evaluations API (Student) ──────────────────────────────────────
export interface CreateCourseReviewRequest {
  courseId: number;
  semesterCode: string;
  academicYear: number;
  overallRating: number;
  difficultyRating: number;
  workloadRating: number;
  workloadHoursPerWeek?: number;
  reviewContent?: string;
  survivalTips?: string;
  isAnonymous?: boolean;
  semanticTagIds?: number[];
}

export interface UpdateCourseReviewRequest {
  overallRating: number;
  difficultyRating: number;
  workloadRating: number;
  workloadHoursPerWeek?: number;
  reviewContent?: string;
  survivalTips?: string;
  isAnonymous?: boolean;
  semanticTagIds?: number[];
}

export interface CourseReviewListItem {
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

export const courseReviewApi = {
  getReviews: async (params?: {
    courseId?: number;
    semesterCode?: string;
    academicYear?: number;
    minRating?: number;
    maxRating?: number;
    semanticTagId?: number;
    mine?: boolean;
    search?: string;
    sortBy?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<CourseReviewListItem>> => {
    const res = await apiClient.get<ApiResponse<PagedList<CourseReviewListItem>>>('/api/content/course-reviews', { params });
    return res.data.data;
  },

  getReviewById: async (id: number | string): Promise<CourseReviewListItem> => {
    const res = await apiClient.get<ApiResponse<CourseReviewListItem>>(`/api/content/course-reviews/${id}`);
    return res.data.data;
  },

  createReview: async (payload: CreateCourseReviewRequest): Promise<CourseReviewListItem> => {
    const res = await apiClient.post<ApiResponse<CourseReviewListItem>>('/api/content/course-reviews', payload);
    return res.data.data;
  },

  updateReview: async (id: number | string, payload: UpdateCourseReviewRequest): Promise<CourseReviewListItem> => {
    const res = await apiClient.put<ApiResponse<CourseReviewListItem>>(`/api/content/course-reviews/${id}`, payload);
    return res.data.data;
  },

  deleteReview: async (id: number | string): Promise<void> => {
    await apiClient.delete(`/api/content/course-reviews/${id}`);
  },
};

// ─── 7. Series Management API (Student) ───────────────────────────────────────
export interface CreateSeriesRequest {
  title: string;
  description?: string;
  coverImageUrl?: string;
}

export interface UpdateSeriesRequest {
  title: string;
  description?: string;
  coverImageUrl?: string;
  status: string;
}

export interface AddSeriesItemRequest {
  contentType: 'ARTICLE' | 'WORKFLOW' | 'QUESTION';
  contentId: number;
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

export interface SeriesDetailDto {
  seriesId: number;
  authorUserId: number;
  title: string;
  description?: string;
  coverImageUrl?: string;
  status: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  items: SeriesItemDto[];
}

export interface SeriesListItem {
  seriesId: number;
  authorUserId: number;
  title: string;
  description?: string;
  coverImageUrl?: string;
  status: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
}

export const seriesApi = {
  getSeriesList: async (params?: {
    mine?: boolean;
    search?: string;
    sortBy?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<SeriesListItem>> => {
    const res = await apiClient.get<ApiResponse<PagedList<SeriesListItem>>>('/api/content/series', { params });
    return res.data.data;
  },

  getSeriesById: async (id: number | string): Promise<SeriesDetailDto> => {
    const res = await apiClient.get<ApiResponse<SeriesDetailDto>>(`/api/content/series/${id}`);
    return res.data.data;
  },

  createSeries: async (payload: CreateSeriesRequest): Promise<SeriesDetailDto> => {
    const res = await apiClient.post<ApiResponse<SeriesDetailDto>>('/api/content/series', payload);
    return res.data.data;
  },

  updateSeries: async (id: number | string, payload: UpdateSeriesRequest): Promise<SeriesDetailDto> => {
    const res = await apiClient.put<ApiResponse<SeriesDetailDto>>(`/api/content/series/${id}`, payload);
    return res.data.data;
  },

  addItem: async (seriesId: number | string, payload: AddSeriesItemRequest): Promise<SeriesDetailDto> => {
    const res = await apiClient.post<ApiResponse<SeriesDetailDto>>(`/api/content/series/${seriesId}/items`, payload);
    return res.data.data;
  },

  removeItem: async (seriesId: number | string, itemId: number | string): Promise<void> => {
    await apiClient.delete(`/api/content/series/${seriesId}/items/${itemId}`);
  },

  reorderItems: async (seriesId: number | string, items: Array<{ seriesItemId: number; newPosition: number }>): Promise<SeriesDetailDto> => {
    const res = await apiClient.put<ApiResponse<SeriesDetailDto>>(`/api/content/series/${seriesId}/items/reorder`, { items });
    return res.data.data;
  },

  deleteSeries: async (id: number | string): Promise<void> => {
    await apiClient.delete(`/api/content/series/${id}`);
  },
};

// ─── 8. Alumni Knowledge API (Alumni Role) ────────────────────────────────────
export const alumniApi = {
  createIndustryWorkflow: async (payload: any) => {
    const res = await apiClient.post<ApiResponse<any>>('/api/content/alumni/workflows', payload);
    return res.data.data;
  },

  listIndustryWorkflows: async (params?: any) => {
    const res = await apiClient.get<ApiResponse<any>>('/api/content/alumni/workflows', { params });
    return res.data.data;
  },

  createCareerArticle: async (payload: ArticleRequest) => {
    const res = await apiClient.post<ApiResponse<ArticleDetailDto>>('/api/content/alumni/articles', payload);
    return res.data.data;
  },

  listCareerArticles: async (params?: any) => {
    const res = await apiClient.get<ApiResponse<PagedList<ArticleListItem>>>('/api/content/alumni/articles', { params });
    return res.data.data;
  },

  createExpertAnswer: async (questionId: number | string, payload: { body: string; industryContext?: string }) => {
    const res = await apiClient.post<ApiResponse<any>>(`/api/content/alumni/questions/${questionId}/answers`, payload);
    return res.data.data;
  },
};

// ─── 9. Content Media API ─────────────────────────────────────────────────────
export interface StorageUploadResult {
  storageKey: string;
  publicUrl: string;
  fileSizeBytes: number;
  contentType: string;
  fileName: string;
}

export const contentMediaApi = {
  uploadMedia: async (file: File, resourceType: string = 'avatar', scopeId?: string): Promise<StorageUploadResult> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('resourceType', resourceType);
    if (scopeId) formData.append('scopeId', scopeId);

    const res = await apiClient.post<ApiResponse<StorageUploadResult>>('/api/content/media/upload', formData, {
      timeout: 120000,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    const d = res.data.data;
    if (!res.data.success || !d?.storageKey) {
      throw new Error(res.data.message || 'Máy chủ không trả về ảnh đã tải lên.');
    }
    const cleanPublicUrl = normalizeMediaUrl(`/api/content/media/${d.storageKey.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')}`);
    return {
      ...d,
      // Profile validation requires an absolute URL even when Vite proxies the API.
      publicUrl: new URL(cleanPublicUrl, window.location.origin).href,
    };
  },

  deleteMedia: async (urlOrKey: string): Promise<boolean> => {
    if (!urlOrKey) return false;
    try {
      const res = await apiClient.delete<ApiResponse<boolean>>('/api/content/media', {
        params: { mediaUrl: urlOrKey }
      });
      return Boolean(res.data?.data);
    } catch (err) {
      console.warn('Failed to delete media from storage:', err);
      return false;
    }
  },
};



export interface QuarantinedItemDto {
  contentModerationId: number;
  targetType: string;
  targetId: number;
  authorUserId: number;
  targetTitle: string;
  targetContentExcerpt?: string;
  status: string;
  severity: string;
  violationReason?: string;
  rejectCount: number;
  quarantinedAt?: string;
  canAppealUntil?: string;
  remainingHours: number;
  appealReason?: string;
  appealedAt?: string;
  createdAt: string;
}

export interface ModerationQueueItemDto {
  contentModerationId: number;
  targetType: string;
  targetId: number;
  authorUserId: number;
  targetTitle: string;
  targetContentExcerpt?: string;
  status: string;
  severity: string;
  confidence: number;
  violationReason?: string;
  categories?: string;
  rejectCount: number;
  appealReason?: string;
  appealedAt?: string;
  canAppealUntil?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedByStaffId?: number;
  reviewerDecision?: string;
  reviewerNote?: string;
}

export const contentModerationApi = {
  getMyQuarantinedItems: async (): Promise<QuarantinedItemDto[]> => {
    const res = await apiClient.get<ApiResponse<QuarantinedItemDto[]>>('/api/content/moderation/my-quarantine');
    return res.data.data;
  },

  submitAppeal: async (targetType: string, targetId: number, appealReason: string): Promise<boolean> => {
    const res = await apiClient.post<ApiResponse<boolean>>('/api/content/moderation/appeal', {
      targetType,
      targetId,
      appealReason,
    });
    return res.data.data;
  },

  getModerationQueue: async (status?: string): Promise<ModerationQueueItemDto[]> => {
    const res = await apiClient.get<ApiResponse<ModerationQueueItemDto[]>>('/api/content/moderation/queue', {
      params: { status },
    });
    return res.data.data;
  },

  processDecision: async (contentModerationId: number, decision: 'APPROVE' | 'REJECT', reviewerNote?: string): Promise<boolean> => {
    const res = await apiClient.post<ApiResponse<boolean>>('/api/content/moderation/decision', {
      contentModerationId,
      decision,
      reviewerNote,
    });
    return res.data.data;
  },
};

export interface SocialFeedPostDto {
  type: 'QUESTION' | 'ARTICLE' | 'WORKFLOW';
  numericId: number;
  id: string;
  title: string;
  summary: string;
  createdAt: string;
  authorUserId?: number;
  courseId?: number;
  status: string;
  isAnonymous: boolean;
  isPinned: boolean;
  answerCount: number;
  commentCount: number;
  viewCount: number;
  coverImageUrl?: string;
  hotScore: number;
}

export interface TimelineActivityDto {
  activityType: 'ASKED_QUESTION' | 'ANSWERED_QUESTION' | 'PUBLISHED_ARTICLE' | 'PUBLISHED_WORKFLOW';
  targetType: 'QUESTION' | 'ARTICLE' | 'WORKFLOW';
  targetId: number;
  parentQuestionId?: number;
  title: string;
  preview: string;
  createdAt: string;
  courseId?: number;
  status: string;
}

export const socialFeedApi = {
  getTrending: async (limit = 20, courseId?: number): Promise<SocialFeedPostDto[]> => {
    const res = await apiClient.get<ApiResponse<{ items: SocialFeedPostDto[] }>>('/api/content/feed/trending', {
      params: { limit, courseId },
    });
    return res.data.data?.items || [];
  },

  getFollowing: async (req: {
    authorUserIds: number[];
    courseIds: number[];
    page?: number;
    pageSize?: number;
  }): Promise<{ items: SocialFeedPostDto[]; total: number }> => {
    const res = await apiClient.post<ApiResponse<{ items: SocialFeedPostDto[]; total: number }>>(
      '/api/content/feed/following',
      req,
    );
    return res.data.data || { items: [], total: 0 };
  },

  getUserTimeline: async (userId: number, page = 1, pageSize = 20): Promise<{ items: TimelineActivityDto[]; total: number }> => {
    const res = await apiClient.get<ApiResponse<{ items: TimelineActivityDto[]; total: number }>>(
      `/api/content/feed/timeline/${userId}`,
      { params: { page, pageSize } },
    );
    return res.data.data || { items: [], total: 0 };
  },
};