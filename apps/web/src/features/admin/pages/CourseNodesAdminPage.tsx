import { useConfirmDialog } from '../../../components/common/useConfirmDialog';
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Network,
  Plus,
  Search,
  Filter,
  BookOpen,
  Sparkles,
  CheckCircle2,
  Trash2,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Users,
  FileText,
  MessageSquare,
  Loader2,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import { DetailedCourseNode } from '../../../types';
import { useLanguage } from '../../../context/LanguageContext';
import { useCourseNodes, useCreateCourseNode, useUpdateCourseNode, useDeleteCourseNode } from '../../../services/api';

// Trang quản trị danh sách môn học (Course Nodes) dành cho Admin
export const CourseNodesAdminPage: React.FC = () => {
  const { confirm, confirmationDialog } = useConfirmDialog();
  const { t } = useLanguage();
  // State bộ lọc tìm kiếm và phân trang (Pagination)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMajor, setSelectedMajor] = useState('ALL');
  const [selectedSemester, setSelectedSemester] = useState('ALL');
  const [pageNumber, setPageNumber] = useState(1);
  const pageSize = 15;

  // Cập nhật từ khóa tìm kiếm và đưa về trang 1
  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setPageNumber(1);
  };

  // Cập nhật bộ lọc chuyên ngành và đưa về trang 1
  const handleMajorChange = (val: string) => {
    setSelectedMajor(val);
    setPageNumber(1);
  };

  // Cập nhật bộ lọc học kỳ và đưa về trang 1
  const handleSemesterChange = (val: string) => {
    setSelectedSemester(val);
    setPageNumber(1);
  };

  // Hook gọi API lấy danh sách môn học và các mutation thêm/sửa/xóa
  const { data: courseNodesData, isLoading, isRefetching, refetch } = useCourseNodes({
    search: searchQuery.trim() || undefined,
    pageNumber,
    pageSize,
  });
  const createCourseMutation = useCreateCourseNode();
  const updateCourseMutation = useUpdateCourseNode();
  const deleteCourseMutation = useDeleteCourseNode();

  const [courses, setCourses] = useState<DetailedCourseNode[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<DetailedCourseNode | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // State cho Form tạo mới môn học
  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newVnTitle, setNewVnTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newMajor, setNewMajor] = useState('SE');
  const [newCredits, setNewCredits] = useState(3);
  const [newPrereqs, setNewPrereqs] = useState('');

  // State cho Form chỉnh sửa môn học
  const [editCode, setEditCode] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editVnTitle, setEditVnTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editMajor, setEditMajor] = useState('SE');
  const [editCredits, setEditCredits] = useState(3);
  const [editPrereqs, setEditPrereqs] = useState('');

  // Đồng bộ và chuyển đổi dữ liệu môn học từ API sang định dạng hiển thị
  useEffect(() => {
    if (courseNodesData?.items) {
      const mapped: DetailedCourseNode[] = courseNodesData.items.map((c: any) => ({
        id: String(c.courseId ?? c.courseNodeId ?? ''),
        code: c.courseCode || '',
        title: c.courseName || '',
        vietnameseTitle: c.vietnameseTitle || c.courseName || '',
        description: c.description || '',
        majorCode: c.majorCode || '',
        department: c.department || '',
        syllabusVersion: c.syllabusVersion || '',
        semester: c.semester || 0,
        credits: c.creditCount || 0,
        followerCount: c.followerCount || 0,
        discussionCount: c.discussionCount || 0,
        materialCount: c.materialCount || 0,
        workflowCount: c.workflowCount || 0,
        reviewCount: c.reviewCount || 0,
        averageRating: c.averageRating || 0,
        prerequisites: c.prerequisites || [],
        learningObjectives: c.learningObjectives || [],
        campusOfferings: c.campusOfferings || [],
        topics: c.topics || [],
      }));
      setCourses(mapped);
    }
  }, [courseNodesData]);

  // Lọc danh sách môn học theo từ khóa, chuyên ngành và học kỳ
  const filteredCourses = courses.filter((c) => {
    const q = (searchQuery || '').toLowerCase();
    const codeMatch = (c?.code || '').toLowerCase().includes(q);
    const titleMatch = (c?.title || '').toLowerCase().includes(q);
    const vnTitleMatch = (c?.vietnameseTitle || '').toLowerCase().includes(q);
    const matchesSearch = codeMatch || titleMatch || vnTitleMatch;
    const matchesMajor = selectedMajor === 'ALL' || c.majorCode === selectedMajor;
    const matchesSem = selectedSemester === 'ALL' || String(c.semester) === selectedSemester;

    return matchesSearch && matchesMajor && matchesSem;
  });

  // Xử lý tạo mới môn học (gọi API, fallback lưu state local nếu lỗi)
  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newTitle.trim()) return;

    const prereqList = newPrereqs
      .split(',')
      .map((p) => p.trim().toUpperCase())
      .filter(Boolean);

    const desc = newDescription.trim() || t("Môn học {p0} thuộc chuyên ngành {p1} tại FPT University.", undefined, { p0: newTitle.trim(), p1: newMajor });

    try {
      await createCourseMutation.mutateAsync({
        courseCode: newCode.trim().toUpperCase(),
        courseName: newTitle.trim(),
        creditCount: Number(newCredits) || 3,
        description: desc,
        isActive: true,
      });

      setShowCreateModal(false);
      setSuccessNotice(t("Created Course in DB: {p0} - {p1}", undefined, { p0: newCode.toUpperCase(), p1: newTitle }));
      setTimeout(() => setSuccessNotice(null), 3500);
      refetch();
    } catch (err: any) {
      const created: DetailedCourseNode = {
        id: `cn-${Date.now()}`,
        code: newCode.trim().toUpperCase(),
        title: newTitle.trim(),
        vietnameseTitle: newVnTitle.trim() || newTitle.trim(),
        description: desc,
        majorCode: newMajor,
        department: 'Kỹ thuật phần mềm',
        syllabusVersion: 'v2026.1',
        semester: 0,
        credits: Number(newCredits) || 0,
        followerCount: 0,
        discussionCount: 0,
        materialCount: 0,
        workflowCount: 0,
        reviewCount: 0,
        averageRating: 0,
        prerequisites: prereqList,
        learningObjectives: [],
        campusOfferings: [],
        topics: [],
      };

      setCourses((prev) => [...prev, created]);
      setShowCreateModal(false);
      setSuccessNotice(t("Created Course locally: {p0} - {p1}", undefined, { p0: created.code, p1: created.title }));
      setTimeout(() => setSuccessNotice(null), 3500);
    }
  };

  // Mở Modal chỉnh sửa và điền sẵn thông tin môn học
  const handleOpenEditModal = (c: DetailedCourseNode) => {
    setEditingCourse(c);
    setEditCode(c.code);
    setEditTitle(c.title);
    setEditVnTitle(c.vietnameseTitle || c.title);
    setEditDescription(c.description || '');
    setEditMajor(c.majorCode || 'SE');
    setEditCredits(c.credits || 3);
    setEditPrereqs((c.prerequisites || []).join(', '));
  };

  // Xử lý cập nhật thông tin môn học
  const handleUpdateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse || !editCode.trim() || !editTitle.trim()) return;

    const prereqList = editPrereqs
      .split(',')
      .map((p) => p.trim().toUpperCase())
      .filter(Boolean);

    const desc = editDescription.trim() || t("Môn học {p0} thuộc chuyên ngành {p1} tại FPT University.", undefined, { p0: editTitle.trim(), p1: editMajor });
    const numericId = editingCourse.id.replace(/\D/g, '');

    try {
      if (numericId) {
        await updateCourseMutation.mutateAsync({
          id: numericId,
          payload: {
            courseCode: editCode.trim().toUpperCase(),
            courseName: editTitle.trim(),
            creditCount: Number(editCredits) || 3,
            description: desc,
            isActive: true,
          }
        });
      }

      setCourses((prev) =>
        prev.map((item) =>
          item.id === editingCourse.id
            ? {
                ...item,
                code: editCode.trim().toUpperCase(),
                title: editTitle.trim(),
                vietnameseTitle: editVnTitle.trim() || editTitle.trim(),
                description: desc,
                majorCode: editMajor,
                credits: Number(editCredits) || 3,
                prerequisites: prereqList,
              }
            : item
        )
      );

      setEditingCourse(null);
      setSuccessNotice(t("Updated Course: {p0} - {p1}", undefined, { p0: editCode.toUpperCase(), p1: editTitle }));
      setTimeout(() => setSuccessNotice(null), 3500);
      refetch();
    } catch (err: any) {
      // Cập nhật dự phòng vào state local khi API lỗi
      setCourses((prev) =>
        prev.map((item) =>
          item.id === editingCourse.id
            ? {
                ...item,
                code: editCode.trim().toUpperCase(),
                title: editTitle.trim(),
                vietnameseTitle: editVnTitle.trim() || editTitle.trim(),
                description: desc,
                majorCode: editMajor,
                credits: Number(editCredits) || 3,
                prerequisites: prereqList,
              }
            : item
        )
      );
      setEditingCourse(null);
      setSuccessNotice(t("Updated Course locally: {p0} - {p1}", undefined, { p0: editCode.toUpperCase(), p1: editTitle }));
      setTimeout(() => setSuccessNotice(null), 3500);
    }
  };

  // Xác nhận và xóa môn học
  const handleDeleteCourse = async (courseId: string, code: string) => {
    if (await confirm(t("Delete Course {p0}?", undefined, { p0: code }))) {
      try {
        const numericId = courseId.replace(/\D/g, '');
        if (numericId) {
          await deleteCourseMutation.mutateAsync(numericId);
        }
      } catch (e) {
        console.warn('Delete course fallback to local:', e);
      }
      setCourses((prev) => prev.filter((c) => c.id !== courseId));
      setSuccessNotice(t("Deleted Course {p0}", undefined, { p0: code }));
      setTimeout(() => setSuccessNotice(null), 3000);
    }
  };

  const totalCoursesCount = courseNodesData?.totalCount ?? courses.length;
  const totalPages = Math.ceil(totalCoursesCount / pageSize) || 1;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {confirmationDialog}
      {/* Phần tiêu đề trang và nút thao tác */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            <span>{t("ACADEMIC TAXONOMY")}</span>
            <span>{t("&gt;")}</span>
            <span className="text-blue-600">{t("COURSES REGISTRY (")}{totalCoursesCount}  {t("COURSES)")}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {t("Courses Registry")}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("Manage course syllabus, prerequisites, credit mappings, and campus offerings across all degrees.")}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => refetch()}
            disabled={isRefetching}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs transition-colors cursor-pointer"
            title={t("Refresh courses")}
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isRefetching ? 'animate-spin' : ''}`} />
            <span>{t('Refresh')}</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('Add New')}</span>
          </button>
        </div>
      </div>

      {successNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{t(successNotice)}</span>
        </div>
      )}

      {/* Thanh tìm kiếm và Filter */}
      <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={t("Search by course code (PRN211, SWP391), English title, or Vietnamese name...")}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <select
          value={selectedMajor}
          onChange={(e) => handleMajorChange(e.target.value)}
          className="w-full md:w-44 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none cursor-pointer"
        >
          <option value="ALL">{t('common.allMajors') || 'All Majors'}</option>
          <option value="SE">{t("Software Engineering (SE)")}</option>
          <option value="IA">{t("Information Assurance (IA)")}</option>
          <option value="AI">{t("Artificial Intelligence (AI)")}</option>
          <option value="GD">{t("Graphic Design (GD)")}</option>
        </select>

        <select
          value={selectedSemester}
          onChange={(e) => handleSemesterChange(e.target.value)}
          className="w-full md:w-40 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none cursor-pointer"
        >
          <option value="ALL">{t('common.allSemesters') || 'All Semesters'}</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => (
            <option key={s} value={s.toString()}>
              {t("Semester")} {s}
            </option>
          ))}
        </select>
      </div>

      {/* Bảng dữ liệu danh sách môn học */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            <p className="text-xs font-medium text-slate-500">{t("Loading courses registry...")}</p>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-700">{t("No courses found")}</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {t("No matching course records found in database. Adjust your search keywords or add a new course.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">{t("COURSE CODE & TITLE")}</th>
                  <th className="py-3 px-3 font-bold">{t("MAJOR & SEM")}</th>
                  <th className="py-3 px-3 font-bold">{t("CREDITS")}</th>
                  <th className="py-3 px-3 font-bold">{t("CAMPUSES ACTIVE")}</th>
                  <th className="py-3 px-3 font-bold">{t("MATERIALS / Q&A")}</th>
                  <th className="py-3 px-4 font-bold text-right">{t("ACTIONS")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCourses.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                          {c.code.substring(0, 3)}
                        </div>
                        <div>
                          <Link
                            to={`/courses/${c.code}`}
                            className="font-bold text-slate-900 hover:text-blue-600 flex items-center gap-1.5"
                          >
                            <span className="font-mono text-blue-600">{c.code}</span>
                            <span>- {c.title}</span>
                          </Link>
                          <div className="text-[11px] text-slate-400">{c.vietnameseTitle}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <span className="px-1.5 py-0.5 rounded font-bold font-mono text-[10px] bg-slate-100 text-slate-700">
                        {c.majorCode || 'N/A'}
                      </span>
                      <span className="text-slate-500 text-[11px] ml-1.5">{c.semester ? t("Sem {p0}", undefined, { p0: c.semester }) : 'N/A'}</span>
                    </td>

                    <td className="py-3 px-3 font-bold text-slate-800">
                      {c.credits}  {t("Credits")}</td>

                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1">
                        {c.campusOfferings && c.campusOfferings.length > 0 ? (
                          c.campusOfferings.map((co) => (
                            <span
                              key={co.campusCode}
                              className="w-5 h-5 rounded bg-slate-100 text-slate-600 font-mono font-bold text-[9px] flex items-center justify-center"
                              title={`${co.campusCode}: ${co.enrolledStudents || 0} students`}
                            >
                              {co.campusCode}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">0</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-slate-500">
                      <div className="flex items-center gap-3 text-[11px]">
                        <span className="flex items-center gap-1">
                          <FileText className="w-3 h-3 text-blue-500" /> {c.materialCount}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3 h-3 text-amber-500" /> {c.discussionCount}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right space-x-1.5">
                      <Link
                        to={`/courses/${c.code}`}
                        className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
                      >
                        {t("Syllabus")}</Link>

                      <button
                        onClick={() => handleOpenEditModal(c)}
                        className="p-1 rounded text-slate-400 hover:text-blue-600 cursor-pointer"
                        title={t("Edit course")}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeleteCourse(c.id, c.code)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                        title={t("Delete course")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Thanh phân trang (Pagination) */}
        {totalCoursesCount > 0 && (
          <div className="p-3.5 bg-slate-50/60 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              {t("Showing")}{' '}
              <span className="font-semibold text-slate-800">
                {(pageNumber - 1) * pageSize + 1}
              </span>{' '}
              {t("to")}{' '}
              <span className="font-semibold text-slate-800">
                {Math.min(pageNumber * pageSize, totalCoursesCount)}
              </span>{' '}
              {t("of")} <span className="font-semibold text-slate-800">{totalCoursesCount}</span>  {t("courses")}</div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                disabled={pageNumber === 1}
                className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-xs font-semibold text-slate-700 shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{t("Prev")}</span>
              </button>

              <div className="flex items-center gap-1 px-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - pageNumber) <= 1)
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const hasGap = prev && p - prev > 1;
                    return (
                      <React.Fragment key={p}>
                        {hasGap && <span className="px-1 text-slate-400">...</span>}
                        <button
                          onClick={() => setPageNumber(p)}
                          className={`w-7 h-7 rounded text-xs font-semibold transition-colors cursor-pointer ${
                            pageNumber === p
                              ? 'bg-blue-600 text-white shadow-2xs'
                              : 'bg-white hover:bg-slate-100 border border-slate-200 text-slate-700'
                          }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    );
                  })}
              </div>

              <button
                onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
                disabled={pageNumber >= totalPages}
                className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-xs font-semibold text-slate-700 shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
              >
                <span>{t("Next")}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Tạo mới môn học */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">{t("Add Course")}</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCourse} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t("Code:")}</label>
                  <input
                    type="text"
                    required
                    placeholder={t("PRM392")}
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono font-bold uppercase"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t("English Title:")}</label>
                  <input
                    type="text"
                    required
                    placeholder={t("Mobile Programming")}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">{t("Vietnamese Title:")}</label>
                <input
                  type="text"
                  placeholder={t("Lập trình thiết bị di động")}
                  value={newVnTitle}
                  onChange={(e) => setNewVnTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t("Major:")}</label>
                  <select
                    value={newMajor}
                    onChange={(e) => setNewMajor(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-2 text-xs"
                  >
                    <option value="SE">{t("Software Engineering (SE)")}</option>
                    <option value="IA">{t("Information Assurance (IA)")}</option>
                    <option value="AI">{t("Artificial Intelligence (AI)")}</option>
                    <option value="GD">{t("Graphic Design (GD)")}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t("Credits:")}</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={newCredits}
                    onChange={(e) => setNewCredits(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">{t("Description:")}</label>
                <textarea
                  rows={3}
                  placeholder={t("Mô tả tóm tắt nội dung môn học, chuẩn đầu ra...")}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">{t("Prerequisites (comma-separated):")}</label>
                <input
                  type="text"
                  placeholder={t("PRO192, CSD201")}
                  value={newPrereqs}
                  onChange={(e) => setNewPrereqs(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-200"
                >
                  {t("Cancel")}</button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer hover:bg-blue-700"
                >
                  {t("Add Course")}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Chỉnh sửa môn học */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">{t("Edit Course")}</h2>
                <p className="text-xs text-slate-500">{t("Update course details and credit information")}</p>
              </div>
              <button
                onClick={() => setEditingCourse(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateCourse} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t("Code:")}</label>
                  <input
                    type="text"
                    required
                    placeholder={t("PRN231")}
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono font-bold uppercase"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t("English Title:")}</label>
                  <input
                    type="text"
                    required
                    placeholder={t("Course title...")}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">{t("Vietnamese Title:")}</label>
                <input
                  type="text"
                  placeholder={t("Tên môn học tiếng Việt...")}
                  value={editVnTitle}
                  onChange={(e) => setEditVnTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t("Major:")}</label>
                  <select
                    value={editMajor}
                    onChange={(e) => setEditMajor(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-2 text-xs"
                  >
                    <option value="SE">{t("Software Engineering (SE)")}</option>
                    <option value="IA">{t("Information Assurance (IA)")}</option>
                    <option value="AI">{t("Artificial Intelligence (AI)")}</option>
                    <option value="GD">{t("Graphic Design (GD)")}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t("Credits:")}</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={editCredits}
                    onChange={(e) => setEditCredits(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">{t("Description:")}</label>
                <textarea
                  rows={3}
                  placeholder={t("Mô tả tóm tắt nội dung môn học, chuẩn đầu ra...")}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">{t("Prerequisites (comma-separated):")}</label>
                <input
                  type="text"
                  placeholder={t("PRO192, CSD201")}
                  value={editPrereqs}
                  onChange={(e) => setEditPrereqs(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-200"
                >
                  {t("Cancel")}</button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer hover:bg-blue-700"
                >
                  {t("Save Changes")}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
