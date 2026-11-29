import { apiClient } from './client';
import { SemanticEntityType, SemanticSearchResponse } from '../../types';

// API tìm kiếm ngữ nghĩa (Semantic Search) bằng AI
export const searchApi = {
  // Tìm kiếm nội dung đa thực thể theo từ khóa và bộ lọc ngữ cảnh
  search: async (req: {
    query: string;
    entity_types?: SemanticEntityType[];
    campus_id?: number;
    major_id?: number;
    course_id?: number;
    limit?: number;
    score_threshold?: number;
  }): Promise<SemanticSearchResponse> => {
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

  // Tìm kiếm người dùng theo tên, MSSV hoặc thông tin hồ sơ
  searchUsers: async (query: string, limit = 15): Promise<SemanticSearchResponse> => {
    const res = await apiClient.post<SemanticSearchResponse>('/api/ai/search/users', {
      query,
      limit,
      score_threshold: 0.15,
    });
    return res.data;
  },
};
