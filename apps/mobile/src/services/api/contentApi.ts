import { apiClient } from './client';
import { resolveApiUrl } from '../../constants/config';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import {
  AnswerDto,
  ApiResponse,
  ArticleItem,
  CommentDto,
  CourseReviewItem,
  PagedList,
  QuestionItem,
  SeriesItem,
  StudyMaterialItem,
  WorkflowItem,
} from '../../types';

// Chuẩn hóa phản hồi phân trang từ nhiều định dạng API về PagedList thống nhất
function unwrapPaged<T>(resData: any, pageNumber = 1, pageSize = 20): PagedList<T> {
  const raw = resData?.data ?? resData;
  if (raw && Array.isArray(raw.items)) {
    return {
      items: raw.items,
      totalCount: Number(raw.totalCount ?? raw.items.length),
      pageNumber: Number(raw.pageNumber ?? pageNumber),
      pageSize: Number(raw.pageSize ?? pageSize),
      totalPages: raw.totalPages,
    };
  }
  const items = Array.isArray(raw) ? raw : [];
  return {
    items,
    totalCount: items.length,
    pageNumber,
    pageSize,
  };
}

// ─── 1. API Hỏi đáp (Questions & Answers) ─────────────────────────────────────
export const questionApi = {
  // Lấy danh sách câu hỏi có lọc và phân trang
  getQuestions: async (params?: {
    courseId?: number;
    status?: string;
    semanticTagId?: number;
    mine?: boolean;
    search?: string;
    sortBy?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<QuestionItem>> => {
    const res = await apiClient.get<any>('/api/content/questions', { params });
    const paged = unwrapPaged<any>(res.data, params?.pageNumber, params?.pageSize);
    return {
      ...paged,
      items: paged.items.map((q: any) => ({
        ...q,
        questionId: Number(q.questionId ?? q.id),
        upvoteCount: Number(q.upvoteCount ?? 0),
        downvoteCount: Number(q.downvoteCount ?? 0),
        viewCount: Number(q.viewCount ?? 0),
        answerCount: Number(q.answerCount ?? 0),
        commentCount: Number(q.commentCount ?? 0),
        semanticTagIds: Array.isArray(q.semanticTagIds) ? q.semanticTagIds : [],
      })),
    };
  },

  // Lấy chi tiết một câu hỏi theo ID
  getQuestionById: async (id: number | string): Promise<QuestionItem> => {
    const res = await apiClient.get<ApiResponse<QuestionItem>>(`/api/content/questions/${id}`);
    const q: any = res.data?.data ?? res.data;
    return {
      ...q,
      questionId: Number(q.questionId ?? q.id),
      upvoteCount: Number(q.upvoteCount ?? 0),
      downvoteCount: Number(q.downvoteCount ?? 0),
      viewCount: Number(q.viewCount ?? 0),
      answerCount: Number(q.answerCount ?? 0),
      commentCount: Number(q.commentCount ?? 0),
      semanticTagIds: Array.isArray(q.semanticTagIds) ? q.semanticTagIds : [],
    };
  },

  // Tạo câu hỏi mới
  createQuestion: async (payload: {
    title: string;
    body: string;
    courseId?: number;
    isAnonymous?: boolean;
    semanticTagIds?: number[];
  }): Promise<QuestionItem> => {
    const res = await apiClient.post<ApiResponse<QuestionItem>>('/api/content/questions', payload);
    return res.data?.data ?? (res.data as unknown as QuestionItem);
  },

  // Xóa câu hỏi theo ID
  deleteQuestion: async (id: number | string): Promise<void> => {
    await apiClient.delete(`/api/content/questions/${id}`);
  },

  // Lấy danh sách câu trả lời của một câu hỏi
  getAnswers: async (questionId: number | string): Promise<AnswerDto[]> => {
    const res = await apiClient.get<any>(`/api/content/questions/${questionId}/answers`);
    const raw = res.data?.data ?? res.data;
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
    return list.map((a: any) => ({
      ...a,
      answerId: Number(a.answerId ?? a.id),
      upvoteCount: Number(a.upvoteCount ?? 0),
      downvoteCount: Number(a.downvoteCount ?? 0),
      commentsCount: Number(a.commentsCount ?? a.comments?.length ?? 0),
    }));
  },

  // Gửi câu trả lời mới cho câu hỏi
  createAnswer: async (
    questionId: number | string,
    payload: { body: string; isAnonymous?: boolean }
  ): Promise<AnswerDto> => {
    const res = await apiClient.post<ApiResponse<AnswerDto>>(
      `/api/content/questions/${questionId}/answers`,
      payload
    );
    return res.data?.data ?? (res.data as unknown as AnswerDto);
  },

  // Đánh dấu câu trả lời tốt nhất (Best Answer)
  markBestAnswer: async (questionId: number | string, answerId: number | string): Promise<QuestionItem> => {
    const res = await apiClient.put<ApiResponse<QuestionItem>>(
      `/api/content/questions/${questionId}/best-answer/${answerId}`
    );
    return res.data?.data ?? (res.data as unknown as QuestionItem);
  },

  // Lấy danh sách bình luận của câu hỏi
  getQuestionComments: async (questionId: number | string): Promise<CommentDto[]> => {
    const res = await apiClient.get<any>(`/api/content/questions/${questionId}/comments`);
    const raw = res.data?.data ?? res.data;
    return Array.isArray(raw) ? raw : [];
  },

  // Thêm bình luận cho câu hỏi
  createQuestionComment: async (
    questionId: number | string,
    payload: { body: string; isAnonymous?: boolean }
  ): Promise<CommentDto> => {
    const res = await apiClient.post<ApiResponse<CommentDto>>(
      `/api/content/questions/${questionId}/comments`,
      payload
    );
    return res.data?.data ?? (res.data as unknown as CommentDto);
  },

  // Thêm bình luận cho một câu trả lời
  createAnswerComment: async (
    answerId: number | string,
    payload: { body: string; isAnonymous?: boolean }
  ): Promise<CommentDto> => {
    const res = await apiClient.post<ApiResponse<CommentDto>>(
      `/api/content/answers/${answerId}/comments`,
      payload
    );
    return res.data?.data ?? (res.data as unknown as CommentDto);
  },
};

// ─── 2. API Bài viết & Chuỗi bài viết (Articles & Series) ─────────────────────
export const articleApi = {
  // Lấy danh sách bài viết có phân trang
  getArticles: async (params?: {
    search?: string;
    authorUserId?: number;
    semanticTagId?: number;
    mine?: boolean;
    status?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<ArticleItem>> => {
    const res = await apiClient.get<any>('/api/content/articles', { params });
    const paged = unwrapPaged<any>(res.data, params?.pageNumber, params?.pageSize);
    return {
      ...paged,
      items: paged.items.map((a: any) => ({
        ...a,
        articleId: Number(a.articleId ?? a.id),
        coverImageUrl: a.coverImageUrl ? normalizeMediaUrl(a.coverImageUrl) : undefined,
        semanticTagIds: Array.isArray(a.semanticTagIds) ? a.semanticTagIds : [],
      })),
    };
  },

  // Lấy chi tiết bài viết theo ID
  getArticleById: async (id: number | string): Promise<ArticleItem> => {
    const res = await apiClient.get<ApiResponse<ArticleItem>>(`/api/content/articles/${id}`);
    const a: any = res.data?.data ?? res.data;
    return {
      ...a,
      articleId: Number(a.articleId ?? a.id),
      coverImageUrl: a.coverImageUrl ? normalizeMediaUrl(a.coverImageUrl) : undefined,
      semanticTagIds: Array.isArray(a.semanticTagIds) ? a.semanticTagIds : [],
    };
  },

  // Tạo bài viết mới
  createArticle: async (payload: {
    title: string;
    content: string;
    summary?: string;
    coverImageUrl?: string;
    status?: 'DRAFT' | 'PUBLISHED';
    semanticTagIds?: number[];
  }): Promise<ArticleItem> => {
    const res = await apiClient.post<ApiResponse<ArticleItem>>('/api/content/articles', {
      ...payload,
      status: payload.status || 'PUBLISHED',
    });
    return res.data?.data ?? (res.data as unknown as ArticleItem);
  },

  // Xóa bài viết (hỗ trợ kiểm tra phiên bản If-Match)
  deleteArticle: async (id: number | string, version?: number): Promise<void> => {
    const headers: Record<string, string> = {};
    if (version !== undefined) headers['If-Match'] = `"${version}"`;
    await apiClient.delete(`/api/content/articles/${id}`, { headers });
  },
};

// API quản lý chuỗi bài viết (Series)
export const seriesApi = {
  // Lấy danh sách series có phân trang
  getSeriesList: async (params?: {
    mine?: boolean;
    search?: string;
    sortBy?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<SeriesItem>> => {
    const res = await apiClient.get<any>('/api/content/series', { params });
    const paged = unwrapPaged<any>(res.data, params?.pageNumber, params?.pageSize);
    return {
      ...paged,
      items: paged.items.map((s: any) => ({
        ...s,
        seriesId: Number(s.seriesId ?? s.id),
        coverImageUrl: s.coverImageUrl ? normalizeMediaUrl(s.coverImageUrl) : undefined,
      })),
    };
  },

  // Lấy chi tiết một series theo ID
  getSeriesById: async (id: number | string): Promise<SeriesItem> => {
    const res = await apiClient.get<ApiResponse<SeriesItem>>(`/api/content/series/${id}`);
    const s: any = res.data?.data ?? res.data;
    return {
      ...s,
      seriesId: Number(s.seriesId ?? s.id),
      coverImageUrl: s.coverImageUrl ? normalizeMediaUrl(s.coverImageUrl) : undefined,
      items: Array.isArray(s.items) ? s.items : [],
    };
  },
};

// ─── 3. API Quy trình hướng dẫn (Workflows) ───────────────────────────────────
export const workflowApi = {
  // Lấy danh sách workflow có lọc và phân trang
  getWorkflows: async (params?: {
    courseId?: number;
    tagId?: number;
    authorId?: number;
    status?: string;
    search?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<WorkflowItem>> => {
    const res = await apiClient.get<any>('/api/content/workflows', { params });
    const paged = unwrapPaged<any>(res.data, params?.pageNumber, params?.pageSize);
    return {
      ...paged,
      items: paged.items.map((w: any) => ({
        ...w,
        workflowId: Number(w.workflowId ?? w.id),
        semanticTagIds: Array.isArray(w.semanticTagIds) ? w.semanticTagIds : [],
      })),
    };
  },

  // Lấy chi tiết workflow cùng danh sách các bước thực hiện
  getWorkflowById: async (id: number | string): Promise<WorkflowItem> => {
    const res = await apiClient.get<ApiResponse<WorkflowItem>>(`/api/content/workflows/${id}`);
    const w: any = res.data?.data ?? res.data;
    return {
      ...w,
      workflowId: Number(w.workflowId ?? w.id),
      steps: Array.isArray(w.steps)
        ? w.steps.map((st: any) => ({
            ...st,
            mediaUrl: st.mediaUrl ? normalizeMediaUrl(st.mediaUrl) : undefined,
          }))
        : [],
      semanticTagIds: Array.isArray(w.semanticTagIds) ? w.semanticTagIds : [],
    };
  },

  // Tạo mới một workflow hướng dẫn
  createWorkflow: async (payload: {
    title: string;
    summary?: string;
    courseId?: number | null;
    status?: 'DRAFT' | 'PUBLISHED';
    steps: Array<{ stepNumber: number; title: string; content: string; mediaUrl?: string }>;
    semanticTagIds?: number[];
  }): Promise<WorkflowItem> => {
    const res = await apiClient.post<ApiResponse<WorkflowItem>>('/api/content/workflows', {
      ...payload,
      status: payload.status || 'PUBLISHED',
    });
    return res.data?.data ?? (res.data as unknown as WorkflowItem);
  },
};

// ─── 4. API Tài liệu học tập (Study Materials) ────────────────────────────────
export const studyMaterialApi = {
  // Lấy danh sách tài liệu học tập theo môn học hoặc từ khóa
  getMaterials: async (params?: {
    courseId?: number;
    search?: string;
    materialType?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<StudyMaterialItem>> => {
    const res = await apiClient.get<any>('/api/content/study-materials', { params });
    const paged = unwrapPaged<any>(res.data, params?.pageNumber, params?.pageSize);
    return {
      ...paged,
      items: paged.items.map((m: any) => ({
        ...m,
        studyMaterialId: Number(m.studyMaterialId ?? m.id),
        downloadCount: Number(m.downloadCount ?? 0),
        semanticTagIds: Array.isArray(m.semanticTagIds) ? m.semanticTagIds : [],
      })),
    };
  },

  // Lấy chi tiết tài liệu theo ID
  getMaterialById: async (id: number | string): Promise<StudyMaterialItem> => {
    const res = await apiClient.get<ApiResponse<StudyMaterialItem>>(`/api/content/study-materials/${id}`);
    const m: any = res.data?.data ?? res.data;
    return {
      ...m,
      studyMaterialId: Number(m.studyMaterialId ?? m.id),
      downloadCount: Number(m.downloadCount ?? 0),
      semanticTagIds: Array.isArray(m.semanticTagIds) ? m.semanticTagIds : [],
    };
  },

  // Tạo URL tải xuống cho tài liệu hoặc tệp đính kèm cụ thể
  getDownloadUrl: (id: number | string, fileId?: number | string): string => {
    if (fileId && Number(fileId) > 0) {
      return resolveApiUrl(`/api/content/study-materials/${id}/files/${fileId}/download`);
    }
    return resolveApiUrl(`/api/content/study-materials/${id}/download`);
  },

  // Chia sẻ tài liệu dạng liên kết ngoài
  addExternalLink: async (payload: {
    courseId?: number | null;
    title: string;
    externalUrl: string;
    description?: string;
    semanticTagIds?: number[];
  }): Promise<StudyMaterialItem> => {
    const res = await apiClient.post<ApiResponse<StudyMaterialItem>>(
      '/api/content/study-materials/link',
      payload
    );
    return res.data?.data ?? (res.data as unknown as StudyMaterialItem);
  },

  // Tải tệp tài liệu học tập lên máy chủ
  uploadFile: async (formData: FormData): Promise<StudyMaterialItem> => {
    const res = await apiClient.post<ApiResponse<StudyMaterialItem>>(
      '/api/content/study-materials/upload',
      formData,
      {
        timeout: 120000,
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );
    return res.data?.data ?? (res.data as unknown as StudyMaterialItem);
  },
};

// ─── 6. API Tải lên tệp đa phương tiện (Content Media) ────────────────────────
export const contentMediaApi = {
  // Tải ảnh hoặc tệp đính kèm lên Content Service và trả về publicUrl
  uploadMedia: async (
    file: { uri: string; name: string; type: string },
    resourceType: string = 'chat',
    scopeId?: string
  ): Promise<{ storageKey: string; publicUrl: string; fileName: string; contentType: string }> => {
    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as any);
    formData.append('resourceType', resourceType);
    if (scopeId) formData.append('scopeId', scopeId);

    const res = await apiClient.post<any>('/api/content/media/upload', formData, {
      timeout: 120000,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    const d = res.data?.data ?? res.data;
    if (!d?.storageKey) {
      throw new Error(res.data?.message || 'Máy chủ không trả về tệp đã tải lên.');
    }
    // Mã hóa từng đoạn đường dẫn của storageKey để tạo URL truy cập hợp lệ
    const encodedKey = String(d.storageKey)
      .replace(/^\/+/, '')
      .split('/')
      .map(encodeURIComponent)
      .join('/');
    return {
      storageKey: d.storageKey,
      publicUrl: normalizeMediaUrl(`/api/content/media/${encodedKey}`),
      fileName: d.fileName || file.name,
      contentType: d.contentType || file.type,
    };
  },
};

// ─── 5. API Đánh giá môn học (Course Reviews) ─────────────────────────────────
export const courseReviewApi = {
  // Lấy danh sách đánh giá môn học theo bộ lọc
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
  }): Promise<PagedList<CourseReviewItem>> => {
    const res = await apiClient.get<any>('/api/content/course-reviews', { params });
    const paged = unwrapPaged<any>(res.data, params?.pageNumber, params?.pageSize);
    return {
      ...paged,
      items: paged.items.map((r: any) => ({
        ...r,
        courseReviewId: Number(r.courseReviewId ?? r.id),
        overallRating: Number(r.overallRating ?? 0),
        difficultyRating: Number(r.difficultyRating ?? 0),
        workloadRating: Number(r.workloadRating ?? 0),
        semanticTagIds: Array.isArray(r.semanticTagIds) ? r.semanticTagIds : [],
      })),
    };
  },

  // Gửi bài đánh giá mới cho một môn học
  createReview: async (payload: {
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
  }): Promise<CourseReviewItem> => {
    const res = await apiClient.post<ApiResponse<CourseReviewItem>>(
      '/api/content/course-reviews',
      payload
    );
    return res.data?.data ?? (res.data as unknown as CourseReviewItem);
  },
};
