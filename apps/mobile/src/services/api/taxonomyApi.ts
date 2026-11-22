import { apiClient } from './client';
import { Campus, CourseNode, Major, PagedList, SemanticTag } from '../../types';

function mapCourse(c: any): CourseNode {
  const id = Number(c.courseId ?? c.courseNodeId ?? c.id ?? 0);
  return {
    id,
    courseId: id,
    code: c.courseCode ?? c.code ?? '',
    name: c.courseName ?? c.name ?? c.title ?? '',
    description: c.description ?? '',
    credits: Number(c.creditCount ?? c.credits ?? 3),
    semester: c.semester ?? c.recommendedSemester ?? null,
    majorCode: c.majorCode ?? undefined,
    isActive: c.isActive ?? true,
    isFollowing: Boolean(c.isFollowing ?? c.isFollowed ?? false),
    followersCount: Number(c.followersCount ?? c.followerCount ?? 0),
    averageRating: c.averageRating != null ? Number(c.averageRating) : null,
    reviewsCount: c.reviewsCount != null ? Number(c.reviewsCount) : undefined,
    tags: Array.isArray(c.tags) ? c.tags : [],
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export const taxonomyApi = {
  getCourses: async (params?: {
    search?: string;
    isActive?: boolean;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PagedList<CourseNode>> => {
    const res = await apiClient.get<any>('/api/courses', {
      params: {
        search: params?.search || undefined,
        isActive: params?.isActive ?? true,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? 24,
      },
    });
    const raw = res.data?.data ?? res.data;
    const rawItems = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
    return {
      items: rawItems.map(mapCourse),
      totalCount: Number(raw?.totalCount ?? rawItems.length),
      pageNumber: Number(raw?.pageNumber ?? params?.pageNumber ?? 1),
      pageSize: Number(raw?.pageSize ?? params?.pageSize ?? 24),
      totalPages: raw?.totalPages,
    };
  },

  getCourseByIdOrCode: async (idOrCode: number | string): Promise<CourseNode> => {
    const res = await apiClient.get<any>(`/api/courses/${encodeURIComponent(String(idOrCode))}`);
    const data = res.data?.data ?? res.data;
    return mapCourse(data);
  },

  followCourse: async (courseId: number | string): Promise<any> => {
    const res = await apiClient.post<any>(`/api/courses/${courseId}/follow`);
    return res.data?.data ?? res.data;
  },

  unfollowCourse: async (courseId: number | string): Promise<any> => {
    const res = await apiClient.delete<any>(`/api/courses/${courseId}/follow`);
    return res.data?.data ?? res.data;
  },

  getCampuses: async (): Promise<Campus[]> => {
    const res = await apiClient.get<any>('/api/campuses', { params: { pageSize: 50 } });
    const raw = res.data?.data?.items ?? res.data?.items ?? res.data?.data ?? res.data ?? [];
    const list = Array.isArray(raw) ? raw : [];
    return list.map((c: any) => ({
      id: Number(c.campusId ?? c.id ?? 0),
      code: c.campusCode ?? c.code ?? '',
      name: c.campusName ?? c.name ?? '',
      location: c.location ?? c.address ?? '',
      isActive: c.isActive ?? true,
    }));
  },

  getMajors: async (): Promise<Major[]> => {
    const res = await apiClient.get<any>('/api/majors', { params: { pageSize: 100 } });
    const raw = res.data?.data?.items ?? res.data?.items ?? res.data?.data ?? res.data ?? [];
    const list = Array.isArray(raw) ? raw : [];
    return list.map((m: any) => ({
      id: Number(m.majorId ?? m.id ?? 0),
      code: m.majorCode ?? m.code ?? '',
      name: m.majorName ?? m.name ?? '',
      description: m.description ?? '',
      isActive: m.isActive ?? true,
    }));
  },

  getSemanticTags: async (search?: string): Promise<SemanticTag[]> => {
    const res = await apiClient.get<any>('/api/semantic-tags', {
      params: { search: search || undefined, pageSize: 100 },
    });
    const raw = res.data?.data?.items ?? res.data?.items ?? res.data?.data ?? res.data ?? [];
    const list = Array.isArray(raw) ? raw : [];
    return list.map((t: any) => ({
      semanticTagId: Number(t.semanticTagId ?? t.id ?? 0),
      name: t.name ?? t.tagName ?? '',
      slug: t.slug,
      category: t.category,
      description: t.description,
    }));
  },
};
