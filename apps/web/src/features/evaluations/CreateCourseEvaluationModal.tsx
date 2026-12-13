import React, { useState, useEffect } from 'react';
import { Star, AlertCircle } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { Input, Textarea, Select } from '../../components/common/Input';
import { CourseSelect } from '../../components/common/CourseSelect';
import { courseNodesApi } from '../../services/api/adminApi';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { CourseReview } from '../../types';
import { courseReviewApi } from '../../services/api/contentApi';
import { filterCompactCourses } from '../../utils/courseFilter';

// Props cho Modal tạo bài đánh giá môn học mới
export interface CreateCourseEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (evaluation: CourseReview) => void;
  defaultCourseCode?: string;
}

// Modal cho phép sinh viên viết và gửi đánh giá chi tiết về một môn học
export const CreateCourseEvaluationModal: React.FC<CreateCourseEvaluationModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  defaultCourseCode = '',
}) => {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [courseCode, setCourseCode] = useState(defaultCourseCode ? defaultCourseCode.toUpperCase() : "");
  const [semesterTaken, setSemesterTaken] = useState('');
  const [lecturerName, setLecturerName] = useState('');
  const [rating, setRating] = useState(5);
  const [workloadRating, setWorkloadRating] = useState(3);
  const [difficultyRating, setDifficultyRating] = useState(3);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [courses, setCourses] = useState<Array<{ id: number; code: string; title: string; majorCode?: string }>>([]);
  const [reviewedCourseIds, setReviewedCourseIds] = useState<Set<number>>(new Set());

  // Tải danh sách các môn học người dùng hiện tại đã từng đánh giá để chặn đánh giá trùng lặp
  useEffect(() => {
    if (!isOpen || !currentUser?.id) return;
    let isMounted = true;
    courseReviewApi
      .getReviews({ mine: true, pageSize: 200 })
      .then((res) => {
        if (!isMounted) return;
        const ids = new Set<number>(
          (res?.items || [])
            .map((r: any) => Number(r.courseId))
            .filter((cid: number) => !isNaN(cid) && cid > 0)
        );
        setReviewedCourseIds(ids);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [isOpen, currentUser?.id]);

  const selectedCourseObj = courses.find((c) => c.code.toLowerCase() === courseCode.toLowerCase());
  const selectedCourseId = selectedCourseObj ? selectedCourseObj.id : (Number(courseCode.replace(/\D/g, '')) || 0);
  const hasAlreadyReviewedSelectedCourse = selectedCourseId > 0 && reviewedCourseIds.has(selectedCourseId);

  // Đồng bộ mã môn học mặc định khi mở Modal
  useEffect(() => {
    if (defaultCourseCode) {
      setCourseCode(defaultCourseCode.toUpperCase());
    }
  }, [defaultCourseCode, isOpen]);

  // Tải danh sách môn học từ API để ánh xạ mã môn sang courseId khi gửi đánh giá
  useEffect(() => {
    let isMounted = true;
    const loadCourses = async () => {
      try {
        const res = await courseNodesApi.getCourseNodes({ pageSize: 2000 });
        const items = (res as any)?.items || res || [];
        if (isMounted && Array.isArray(items) && items.length > 0) {
          const filtered = filterCompactCourses(items, currentUser);
          let mapped = filtered.map((c: any, index: number) => ({
            id: Number(c.courseId ?? c.courseNodeId ?? c.id ?? index + 1),
            code: (c.code || c.courseCode || '').toUpperCase(),
            title: c.name || c.courseName || c.title || c.code,
            majorCode: c.majorCode,
          }));

          if (defaultCourseCode) {
            const normDef = defaultCourseCode.toUpperCase();
            if (!mapped.some(c => c.code === normDef)) {
              const fullMatch = items.find((c: any) => (c.code || c.courseCode || '').toUpperCase() === normDef);
              mapped = [
                {
                  id: Number(fullMatch?.courseId ?? fullMatch?.courseNodeId ?? fullMatch?.id ?? 0),
                  code: normDef,
                  title: fullMatch?.name || fullMatch?.courseName || fullMatch?.title || normDef,
                  majorCode: fullMatch?.majorCode,
                },
                ...mapped,
              ];
            }
            setCourseCode(normDef);
          } else if (!courseCode && mapped[0]) {
            setCourseCode(mapped[0].code);
          }
          setCourses(mapped);
        }
      } catch (err) {
        console.warn('Failed to load courses in evaluation modal:', err);
      }
    };
    loadCourses();
    return () => { isMounted = false; };
  }, [courseCode, currentUser]);

  // Kiểm tra dữ liệu và gửi bài đánh giá môn học lên API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasAlreadyReviewedSelectedCourse) {
      setErrorMessage(t('evaluationModal.alreadyReviewed', 'Bạn đã đánh giá môn học này rồi. Mỗi môn học chỉ được đánh giá 1 lần.'));
      return;
    }
    if (comment.trim().length < 20) {
      setErrorMessage(t('evaluationModal.errorCommentMin', 'Nội dung nhận xét đánh giá môn học cần tối thiểu 20 ký tự để cung cấp thông tin hữu ích cho các bạn sinh viên khác.'));
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const matched = courses.find((c) => c.code.toLowerCase() === courseCode.toLowerCase());
      const courseNum = matched ? matched.id : (Number(courseCode.replace(/\D/g, '')) || 1);
      const parts = semesterTaken.trim().split(' ');
      const sem = parts[0]?.toUpperCase() || 'FA';
      const year = Number(parts[1]) || 2025;

      const res = await courseReviewApi.createReview({
        courseId: courseNum,
        semesterCode: sem,
        academicYear: year,
        overallRating: rating,
        difficultyRating,
        workloadRating,
        reviewContent: comment.trim(),
        survivalTips: lecturerName.trim() ? t("Giảng viên: {p0}", undefined, { p0: lecturerName.trim() }) : undefined,
      });

      const newReview: CourseReview = {
        id: String(res.courseReviewId),
        courseCode,
        reviewer: {
          id: currentUser?.id || 'u-self',
          fullName: currentUser?.fullName || t("Sinh viên FHub"),
          avatarUrl: currentUser?.avatarUrl,
        },
        rating: res.overallRating,
        workloadRating: res.workloadRating,
        difficultyRating: res.difficultyRating,
        comment: res.reviewContent || comment.trim(),
        semesterTaken: `${res.semesterCode} ${res.academicYear}`,
        lecturerName: lecturerName.trim() || undefined,
        upvotes: 1,
        createdAt: res.createdAt || new Date().toISOString(),
      };

      setReviewedCourseIds((prev) => new Set(prev).add(courseNum));
      onCreated(newReview);
      setComment('');
      setLecturerName('');
      onClose();
    } catch (err: any) {
      const status = err?.response?.status;
      const apiMsg = err?.response?.data?.message || err?.response?.data?.error;
      if (status === 409) {
        const matched = courses.find((c) => c.code.toLowerCase() === courseCode.toLowerCase());
        const cid = matched ? matched.id : (Number(courseCode.replace(/\D/g, '')) || 0);
        if (cid > 0) setReviewedCourseIds((prev) => new Set(prev).add(cid));
        setErrorMessage(t('evaluationModal.alreadyReviewed', 'Bạn đã đánh giá môn học này rồi. Mỗi môn học chỉ được đánh giá 1 lần.'));
      } else {
        setErrorMessage(apiMsg || t('evaluationModal.submitError', 'Không thể gửi đánh giá môn học. Vui lòng thử lại sau.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('evaluationModal.title', 'Viết đánh giá môn học (Course Evaluation)')}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>{t('common.cancel', 'Hủy')}</Button>
          <Button variant="primary" onClick={handleSubmit} isLoading={isSubmitting} disabled={hasAlreadyReviewedSelectedCourse}>
            {t('evaluationModal.submit', 'Gửi đánh giá')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {hasAlreadyReviewedSelectedCourse && (
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{t('evaluationModal.alreadyReviewed', 'Bạn đã đánh giá môn học này rồi. Mỗi môn học chỉ được đánh giá 1 lần.')}</span>
          </div>
        )}
        {errorMessage && !hasAlreadyReviewedSelectedCourse && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{t(errorMessage)}</span>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CourseSelect
            label={t('evaluationModal.courseLabel', 'Môn học đánh giá *')}
            value={courseCode}
            onChange={(code) => setCourseCode(code)}
            required
          />
          <Input
            label={t('evaluationModal.semesterLabel', 'Kỳ học đã học *')}
            value={semesterTaken}
            onChange={(e) => setSemesterTaken(e.target.value)}
            placeholder={t('evaluationModal.semesterPlaceholder', 'Ví dụ: Spring 2025, Fall 2024')}
            required
          />
        </div>

        <Input
          label={t('evaluationModal.lecturerLabel', 'Tên giảng viên đứng lớp (Không bắt buộc)')}
          placeholder={t('evaluationModal.lecturerPlaceholder', 'Ví dụ: Thầy Bùi Đình Bình, Cô Nguyễn Thị Lan...')}
          value={lecturerName}
          onChange={(e) => setLecturerName(e.target.value)}
        />

        {/* Khu vực chấm điểm sao, khối lượng bài tập và độ khó */}
        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1">
              <span>{t('evaluationModal.overallRating', 'Đánh giá chung (Overall Rating):')} {rating}/5</span>
              <div className="flex items-center gap-1 text-amber-500">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-4 h-4 cursor-pointer ${s <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                    onClick={() => setRating(s)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 text-xs">
            <div>
              <span className="font-semibold text-slate-600 block mb-1">
                {t('evaluationModal.workloadRating', 'Khối lượng bài tập (Workload):')} {workloadRating}/5
              </span>
              <input
                type="range"
                min="1"
                max="5"
                value={workloadRating}
                onChange={(e) => setWorkloadRating(Number(e.target.value))}
                className="w-full accent-[#0076D1] cursor-pointer"
              />
              <span className="text-[10px] text-slate-400">{t('evaluationModal.workloadHint', '1: Rất nhẹ • 5: Rất nặng')}</span>
            </div>

            <div>
              <span className="font-semibold text-slate-600 block mb-1">
                {t('evaluationModal.difficultyRating', 'Độ khó thi Practical Exam:')} {difficultyRating}/5
              </span>
              <input
                type="range"
                min="1"
                max="5"
                value={difficultyRating}
                onChange={(e) => setDifficultyRating(Number(e.target.value))}
                className="w-full accent-purple-600 cursor-pointer"
              />
              <span className="text-[10px] text-slate-400">{t('evaluationModal.difficultyHint', '1: Dễ qua môn • 5: Khó & gắt')}</span>
            </div>
          </div>
        </div>

        <Textarea
          label={t('evaluationModal.commentLabel', 'Nội dung đánh giá & Kinh nghiệm học tập thực tế *')}
          placeholder={t('evaluationModal.commentPlaceholder', 'Chia sẻ về cấu trúc môn, độ khó các Assignment, lời khuyên ôn thi Practical/PE, tài liệu nên chuẩn bị...')}
          rows={5}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          required
        />

        <div className="flex items-center gap-2 p-3 bg-blue-50 text-blue-800 rounded-xl text-xs">
          <AlertCircle className="w-4 h-4 text-[#0076D1] shrink-0" />
          <span>
            {t('evaluationModal.helpNotice', 'Đánh giá của bạn sẽ giúp hàng ngàn sinh viên các khóa sau định hướng kế hoạch học tập tốt hơn.')}
          </span>
        </div>
      </form>
    </Modal>
  );
};
