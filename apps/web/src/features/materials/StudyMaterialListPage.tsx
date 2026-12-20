import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Download,
  Search,
  Plus,
  FileDown,
  FileText,
  Archive,
  Presentation,
  Code2,
  FileSpreadsheet,
  Link2,
  Bookmark,
  ExternalLink,
  ArrowRight,
  Filter,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { courseNodesApi, CourseNodeListItem } from '../../services/api/adminApi';
import { StudyMaterial } from '../../types';
import { UploadStudyMaterialModal } from './UploadStudyMaterialModal';
import { AddExternalLinkModal } from './AddExternalLinkModal';
import { studyMaterialApi } from '../../services/api/contentApi';
import { bookmarkApi } from '../../services/api/studentApi';
import { ContentActionMenu } from '../../components/common/ContentActionMenu';
import { useLanguage } from '../../context/LanguageContext';
import {
  loadAllSemanticTags,
  getSemanticTagMap,
  resolveTagNames,
  FALLBACK_ALL_TAGS,
  SemanticTagItem,
} from '../../utils/tagUtils';

// Trang thư viện tài liệu học tập với tìm kiếm, bộ lọc và tải lên
export const StudyMaterialListPage: React.FC = () => {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const shouldOpenUpload = searchParams.get('action') === 'upload';
  const shouldOpenAddLink = searchParams.get('action') === 'add-link';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string>('ALL');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'downloads' | 'newest'>('downloads');
  const [isUploadOpen, setIsUploadOpen] = useState(shouldOpenUpload);
  const [isAddLinkOpen, setIsAddLinkOpen] = useState(shouldOpenAddLink);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [availableCourses, setAvailableCourses] = useState<CourseNodeListItem[]>([]);
  const [allTags, setAllTags] = useState<SemanticTagItem[]>(FALLBACK_ALL_TAGS);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [bookmarkMap, setBookmarkMap] = useState<Map<string, number | string>>(new Map());
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Tải danh sách tài liệu đã bookmark của người dùng
  React.useEffect(() => {
    let isMounted = true;
    bookmarkApi.getBookmarks('StudyMaterial')
      .then((bList) => {
        if (!isMounted) return;
        const bMap = new Map<string, number | string>();
        bList.forEach((b) => {
          bMap.set(String(b.targetId), (b.id ?? b.bookmarkId ?? 0));
        });
        setBookmarkMap(bMap);
        setBookmarkedIds(new Set(Array.from(bMap.keys())));
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, []);
  // Tải danh sách môn học và thẻ ngữ nghĩa (semantic tags)
  React.useEffect(() => {
    courseNodesApi.getCourseNodes({ pageSize: 2000 })
      .then((res) => setAvailableCourses(res?.items || []))
      .catch(() => setAvailableCourses([]));

    loadAllSemanticTags().then((tags) => {
      if (tags && tags.length > 0) setAllTags(tags);
    });
  }, []);

  // Đặt lại trang về 1 khi thay đổi bộ lọc hoặc sắp xếp
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCourse, selectedTag, selectedType, sortBy]);

  // Tải danh sách tài liệu từ API và ánh xạ mã môn, loại tệp
  React.useEffect(() => {
    const fetchMaterials = async () => {
      try {
        const res = await studyMaterialApi.getMaterials({
          search: searchQuery.trim() || undefined,
          pageSize: 100,
        });
        if (res && res.items) {
          const tagMap = getSemanticTagMap(allTags);
          const courseMap = new Map<number, string>();
          availableCourses.forEach(c => {
            const id = Number(c.courseNodeId ?? c.id);
            const code = c.courseCode || c.code || '';
            if (id && code) courseMap.set(id, code);
          });
          const mapped: StudyMaterial[] = res.items.map((item) => {
            const resolvedCode = item.courseId ? (courseMap.get(Number(item.courseId)) || `COURSE-${item.courseId}`) : 'Other';
            const name = item.fileName || item.title || '';
            const ext = name.split('.').pop()?.toLowerCase();
            let resolvedFileType: 'PDF' | 'DOCX' | 'ZIP' | 'PPTX' | 'CODE' = 'PDF';
            if (item.materialType === 'LINK') resolvedFileType = 'CODE';
            else if (ext === 'pdf') resolvedFileType = 'PDF';
            else if (ext === 'docx' || ext === 'doc') resolvedFileType = 'DOCX';
            else if (ext === 'pptx' || ext === 'ppt') resolvedFileType = 'PPTX';
            else if (['zip', 'rar', '7z'].includes(ext || '')) resolvedFileType = 'ZIP';
            else if (['cs', 'java', 'py', 'sql', 'cpp', 'c', 'json', 'md', 'txt'].includes(ext || '')) resolvedFileType = 'CODE';

            const tags = resolveTagNames(item.semanticTagIds, tagMap);
            const mappedFiles = (item.files || []).map((f) => ({
              id: String(f.studyMaterialFileId),
              fileName: f.fileName,
              fileSizeBytes: f.fileSizeBytes,
              fileSizeMb: Number((f.fileSizeBytes / (1024 * 1024)).toFixed(2)),
              mimeType: f.mimeType,
              displayOrder: f.displayOrder,
            }));

            return {
              id: String(item.studyMaterialId),
              title: item.title,
              description: item.description || t("Tài liệu học tập FHub"),
              courseId: item.courseId ?? null,
              courseCode: resolvedCode,
              fileType: resolvedFileType,
              fileSizeMb: item.fileSizeBytes ? Number((item.fileSizeBytes / (1024 * 1024)).toFixed(2)) : 0,
              downloadUrl: item.externalUrl || `/api/content/study-materials/${item.studyMaterialId}/download`,
              downloadsCount: item.downloadCount || 0,
              author: {
                id: String(item.uploaderUserId),
                fullName: 'Sinh viên FHub',
              },
              semesterUploaded: 'N/A',
              createdAt: item.createdAt || new Date().toISOString(),
              tags,
              files: mappedFiles,
            };
          });
          setMaterials(mapped);
        }
      } catch (err) {
        setMaterials([]);
      }
    };
    fetchMaterials();
  }, [searchQuery, availableCourses]);

  // Bật/tắt bookmark lưu tài liệu
  const toggleBookmark = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const isBookmarked = bookmarkedIds.has(id);
    const existingBookmarkId = bookmarkMap.get(id);
    const numId = Number(id.replace(/\D/g, '')) || Number(id);

    if (isBookmarked && existingBookmarkId) {
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      try {
        await bookmarkApi.removeBookmark(existingBookmarkId);
        setBookmarkMap((prev) => {
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
      } catch (err) {
        console.warn('Failed to remove bookmark:', err);
      }
    } else {
      setBookmarkedIds((prev) => new Set(prev).add(id));
      try {
        const res = await bookmarkApi.addBookmark('StudyMaterial', numId);
        const bId = res?.bookmark_id ?? res?.data?.bookmark_id ?? res?.id ?? Date.now();
        setBookmarkMap((prev) => new Map(prev).set(id, bId));
      } catch (err) {
        console.warn('Failed to add bookmark:', err);
      }
    }
  };

  // Lọc và sắp xếp danh sách tài liệu theo loại tệp, môn học, thẻ và từ khóa
  const filteredMaterials = materials
    .filter((m) => {
      const matchType = selectedType === 'ALL' || m.fileType === selectedType;
      const matchCourse = selectedCourse === 'ALL' || m.courseCode === selectedCourse;
      const matchTag =
        selectedTag === 'ALL' ||
        (m.tags && m.tags.some((t) => t.toLowerCase() === selectedTag.toLowerCase()));
      const matchSearch =
        m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.courseCode.toLowerCase().includes(searchQuery.toLowerCase());
      return matchType && matchCourse && matchTag && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'downloads') return b.downloadsCount - a.downloadsCount;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const totalPages = Math.ceil(filteredMaterials.length / pageSize) || 1;
  const paginatedMaterials = filteredMaterials.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Trả về class màu badge tương ứng với từng định dạng tệp
  const getFileBadgeColor = (type: string) => {
    switch (type) {
      case 'PDF':
        return 'bg-rose-50 text-rose-700 border-rose-100';
      case 'DOCX':
        return 'bg-blue-50 text-blue-700 border-blue-100';
      case 'ZIP':
        return 'bg-amber-50 text-amber-700 border-amber-100';
      case 'CODE':
        return 'bg-purple-50 text-purple-700 border-purple-100';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-100';
    }
  };

  return (
    <div className="space-y-6">
      {/* Phần đầu trang và nút thêm tài liệu */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
              {t('Study Materials')}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-[#0076D1] border border-blue-100">
              {filteredMaterials.length} {t('common.materialsCount', 'tài liệu')}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('materials.subtitle', 'Kho tài liệu học tập, slide bài giảng, đề thi PE/FE, đề cương & tài nguyên mọi chuyên ngành FPT University.')}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setIsAddLinkOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4 text-slate-500" />
            <span>{t('Add External Link')}</span>
          </button>

          <button
            onClick={() => setIsUploadOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0076D1] hover:bg-[#005DA7] transition-all shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('Upload File')}</span>
          </button>
        </div>
      </div>

      {/* Thanh tìm kiếm và các bộ lọc tài liệu */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/90 dark:border-slate-800 shadow-2xs grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* Ô tìm kiếm */}
        <div className="relative md:col-span-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('materials.searchPlaceholder', 'Tìm tài liệu theo tên, mã môn (SWP391, MKT101, GRA201, LAW101...), giảng viên hoặc từ khóa...')}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0076D1]/20 focus:border-[#0076D1]"
          />
        </div>

        {/* Bộ lọc môn học */}
        <div className="md:col-span-3">
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0076D1] cursor-pointer"
          >
            <option value="ALL">{t('common.allCourses', 'Tất cả môn học')}</option>
            <option value="Other">{t('common.otherCourse', 'Khác (Other)')}</option>
            {availableCourses.map((c) => {
              const code = c.courseCode || c.code || '';
              const id = c.courseNodeId ?? c.id ?? code;
              return (
                <option key={id} value={code}>
                  {code} - {c.courseName || c.name || ''}
                </option>
              );
            })}
          </select>
        </div>

        {/* Bộ lọc thẻ / chủ đề */}
        <div className="md:col-span-2">
          <select
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0076D1] cursor-pointer"
          >
            <option value="ALL">{t('materials.allTags', 'Tất cả thẻ & chủ đề')}</option>
            {allTags.map((tItem) => (
              <option key={tItem.id} value={tItem.name}>
                {t(tItem.name)}
              </option>
            ))}
          </select>
        </div>

        {/* Bộ lọc định dạng tệp */}
        <div className="md:col-span-1">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0076D1] cursor-pointer"
          >
            <option value="ALL">{t('common.type', 'Loại')}</option>
            <option value="PDF">{t("PDF")}</option>
            <option value="DOCX">{t("DOCX")}</option>
            <option value="ZIP">{t("ZIP")}</option>
            <option value="CODE">{t("CODE")}</option>
          </select>
        </div>

        {/* Sắp xếp */}
        <div className="md:col-span-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0076D1] cursor-pointer"
          >
            <option value="downloads">{t('materials.sortDownloads', 'Lượt tải nhiều nhất')}</option>
            <option value="newest">{t('materials.sortNewest', 'Mới nhất')}</option>
          </select>
        </div>
      </div>

      {/* Lưới 2 cột hiển thị danh sách tài liệu */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {paginatedMaterials.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            {t('Không tìm thấy tài liệu học tập nào.')}
          </div>
        ) : (
          paginatedMaterials.map((mat) => (
          <div
            key={mat.id}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs p-5 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors group"
          >
            <div className="space-y-3">
              {/* Phần đầu thẻ tài liệu */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${getFileBadgeColor(
                      mat.fileType
                    )}`}
                  >
                    {mat.fileType}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                      mat.courseCode === 'Other'
                        ? 'bg-slate-100 text-slate-600 border-slate-200'
                        : 'bg-blue-50 text-[#0076D1] border-blue-100'
                    }`}
                  >
                    [{mat.courseCode}]
                  </span>
                  {mat.files && mat.files.length > 1 && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {mat.files.length} files
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => toggleBookmark(mat.id, e)}
                    className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                      bookmarkedIds.has(mat.id)
                        ? 'bg-blue-50 border-blue-200 text-[#0076D1] dark:bg-blue-950/60 dark:border-blue-800'
                        : 'border-transparent text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600'
                    }`}
                    title={bookmarkedIds.has(mat.id) ? t("common.saved", "Đã lưu") : t("common.bookmark", "Lưu")}
                  >
                    <Bookmark className={`w-4 h-4 ${bookmarkedIds.has(mat.id) ? 'fill-current' : ''}`} />
                  </button>
                  <ContentActionMenu
                    targetType="STUDY_MATERIAL"
                    targetId={mat.id}
                    targetTitle={mat.title}
                    shareUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/materials/${mat.id}`}
                  />
                </div>
              </div>

              {/* Tiêu đề và mô tả tài liệu */}
              <div>
                <Link
                  to={`/materials/${mat.id}`}
                  className="font-bold text-sm text-slate-900 dark:text-slate-100 group-hover:text-[#0076D1] transition-colors leading-snug line-clamp-1 block"
                >
                  {mat.title}
                </Link>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                  {mat.description}
                </p>
              </div>
            </div>

            {/* Chân thẻ: tác giả, dung lượng và liên kết chi tiết */}
            <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <div className="text-[11px] text-slate-400">
                <span>{t('common.by', 'Đăng bởi')} <strong className="text-slate-700 dark:text-slate-300">{t(mat.author.fullName)}</strong></span>
                <span className="mx-1">•</span>
                <span>{mat.fileSizeMb}  {t("MB")}</span>
              </div>

              <Link
                to={`/materials/${mat.id}`}
                className="text-xs font-bold text-[#0076D1] hover:underline flex items-center gap-1"
              >
                <span>{t('common.viewDetails', 'Xem chi tiết')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ))
        )}
      </div>

      {/* Điều khiển phân trang (Pagination) */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-4 px-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs">
          <p className="text-xs text-slate-500">
            {t('common.showing', 'Hiển thị')} <span className="font-semibold text-slate-700">{(currentPage - 1) * pageSize + 1}</span> -{' '}
            <span className="font-semibold text-slate-700">{Math.min(currentPage * pageSize, filteredMaterials.length)}</span> {t('common.of', 'trên tổng số')}{' '}
            <span className="font-semibold text-slate-700">{filteredMaterials.length}</span> {t('common.materialsCount', 'tài liệu')}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title={t('common.previousPage', 'Trang trước')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => setCurrentPage(pageNum)}
                className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  currentPage === pageNum
                    ? 'bg-[#0076D1] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {pageNum}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title={t('common.nextPage', 'Trang kế tiếp')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modal tải lên tài liệu */}
      <UploadStudyMaterialModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploaded={(newMat) => setMaterials([newMat, ...materials])}
      />

      {/* Modal thêm liên kết tài liệu ngoài */}
      <AddExternalLinkModal
        isOpen={isAddLinkOpen}
        onClose={() => setIsAddLinkOpen(false)}
        onAdded={(newMat) => setMaterials([newMat, ...materials])}
      />
    </div>
  );
};
