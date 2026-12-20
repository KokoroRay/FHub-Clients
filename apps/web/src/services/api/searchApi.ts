import { apiClient } from './client';

// Loại thực thể hỗ trợ tìm kiếm ngữ nghĩa AI
export type SemanticEntityType = 'COURSE' | 'USER' | 'ARTICLE' | 'QUESTION' | 'STUDY_MATERIAL' | 'WORKFLOW';

// Payload yêu cầu tìm kiếm ngữ nghĩa toàn cục
export interface SemanticSearchRequest {
  query: string;
  entity_types?: SemanticEntityType[];
  campus_id?: number;
  major_id?: number;
  course_id?: number;
  limit?: number;
  score_threshold?: number;
}

export interface UserSearchRequest {
  query: string;
  campus_id?: number;
  major_id?: number;
  limit?: number;
  score_threshold?: number;
}

export interface CourseSearchRequest {
  query: string;
  campus_id?: number;
  major_id?: number;
  limit?: number;
  score_threshold?: number;
}

// Kết quả từng mục trả về từ tìm kiếm ngữ nghĩa AI
export interface SemanticSearchResultItem {
  entity_type: SemanticEntityType | string;
  entity_id: number;
  title?: string;
  content_snippet?: string;
  score: number;
  point_id?: string;
  // Thuộc tính riêng theo từng loại thực thể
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
  file_url?: string;
  campus_id?: number;
  major_id?: number;
  status?: string;
  created_at?: string;
}

export interface RecommendationRequest {
  user_id?: number;
  campus_id?: number;
  major_id?: number;
  major_name?: string;
  course_codes?: string[];
  interest_keywords?: string[];
  entity_types?: SemanticEntityType[];
  limit?: number;
  score_threshold?: number;
}

export interface SemanticSearchResponse {
  query: string;
  total: number;
  results: SemanticSearchResultItem[];
}

// API tìm kiếm ngữ nghĩa AI và gợi ý học thuật cá nhân hóa
export const searchApi = {
  // Tìm kiếm ngữ nghĩa AI toàn cục trên Môn học, Sinh viên, Bài viết, Câu hỏi và Tài liệu
  search: async (req: SemanticSearchRequest): Promise<SemanticSearchResponse> => {
    const res = await apiClient.post<SemanticSearchResponse>('/api/ai/search', {
      query: req.query,
      entity_types: req.entity_types && req.entity_types.length > 0 ? req.entity_types : undefined,
      campus_id: req.campus_id,
      major_id: req.major_id,
      course_id: req.course_id,
      limit: req.limit ?? 15,
      score_threshold: req.score_threshold ?? 0.2,
    });
    return res.data;
  },

  // Tìm kiếm ngữ nghĩa và từ khóa chuyên biệt cho Sinh viên / Người dùng
  searchUsers: async (req: UserSearchRequest): Promise<SemanticSearchResponse> => {
    const res = await apiClient.post<SemanticSearchResponse>('/api/ai/search/users', {
      query: req.query,
      campus_id: req.campus_id,
      major_id: req.major_id,
      limit: req.limit ?? 10,
      score_threshold: req.score_threshold ?? 0.2,
    });
    return res.data;
  },

  // Tìm kiếm ngữ nghĩa chuyên biệt cho Môn học
  searchCourses: async (req: CourseSearchRequest): Promise<SemanticSearchResponse> => {
    const res = await apiClient.post<SemanticSearchResponse>('/api/ai/search/courses', {
      query: req.query,
      campus_id: req.campus_id,
      major_id: req.major_id,
      limit: req.limit ?? 10,
      score_threshold: req.score_threshold ?? 0.2,
    });
    return res.data;
  },

  // Gợi ý nội dung học thuật cá nhân hóa (UC20.2) sử dụng AI Service & Qdrant
  getRecommendations: async (req: RecommendationRequest): Promise<SemanticSearchResponse> => {
    const res = await apiClient.post<SemanticSearchResponse>('/api/ai/recommendations', {
      user_id: req.user_id,
      campus_id: req.campus_id,
      major_id: req.major_id,
      major_name: req.major_name,
      course_codes: req.course_codes,
      interest_keywords: req.interest_keywords,
      entity_types: req.entity_types,
      limit: req.limit ?? 10,
      score_threshold: req.score_threshold ?? 0.15,
    });
    return res.data;
  },

  // Kiểm tra trạng thái hoạt động của dịch vụ AI Semantic
  checkHealth: async (): Promise<any> => {
    const res = await apiClient.get('/api/ai/health');
    return res.data;
  },
};
