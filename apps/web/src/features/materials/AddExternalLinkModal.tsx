import React, { useState } from 'react';
import { Link2, Globe, AlertCircle } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { Input, Textarea } from '../../components/common/Input';
import { CourseSelect } from '../../components/common/CourseSelect';
import { CourseNodeListItem } from '../../services/api/adminApi';
import { studyMaterialApi } from '../../services/api/contentApi';
import { StudyMaterial } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

// Props của Modal thêm liên kết tài liệu ngoài
export interface AddExternalLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdded: (material: StudyMaterial) => void;
}

// Modal cho phép người dùng thêm liên kết tài liệu ngoài (Drive, GitHub, Notion...)
export const AddExternalLinkModal: React.FC<AddExternalLinkModalProps> = ({
  isOpen,
  onClose,
  onAdded,
}) => {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<CourseNodeListItem | undefined>(undefined);
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Kiểm tra dữ liệu nhập và gọi API lưu liên kết tài liệu ngoài
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMessage(t("Vui lòng nhập tiêu đề tài liệu."));
      return;
    }
    const cleanUrl = linkUrl.trim();
    if (!cleanUrl) {
      setErrorMessage(t("Vui lòng nhập liên kết URL tài liệu."));
      return;
    }
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      setErrorMessage(t('materialExternalModal.errorInvalidUrl', 'Đường dẫn URL không hợp lệ. Vui lòng nhập URL bắt đầu bằng https:// hoặc http://'));
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const courseIdNum = Number(selectedCourse?.courseNodeId ?? selectedCourse?.id);
      const effectiveCourseId = courseCode && courseIdNum && courseIdNum > 0 ? courseIdNum : null;

      const created = await studyMaterialApi.addExternalLink({
        courseId: effectiveCourseId,
        title: title.trim(),
        externalUrl: cleanUrl,
        description: description.trim() || undefined,
      });

      const resolvedCourseCode = created.courseId
        ? (courseCode || selectedCourse?.courseCode || selectedCourse?.code || `COURSE-${created.courseId}`)
        : 'Other';

      const newMat: StudyMaterial = {
        id: String(created.studyMaterialId),
        title: created.title,
        description: created.description || cleanUrl,
        courseId: created.courseId ?? null,
        courseCode: resolvedCourseCode,
        fileType: 'CODE',
        fileSizeMb: 0,
        downloadUrl: cleanUrl,
        downloadsCount: 0,
        author: {
          id: currentUser?.id || String(created.uploaderUserId),
          fullName: currentUser?.fullName || t("Sinh viên FHub"),
          avatarUrl: currentUser?.avatarUrl,
        },
        semesterUploaded: '',
        createdAt: created.createdAt || new Date().toISOString(),
      };

      onAdded(newMat);
      setTitle('');
      setLinkUrl('');
      setCourseCode('');
      setSelectedCourse(undefined);
      setDescription('');
      setErrorMessage(null);
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || t("Có lỗi xảy ra khi thêm liên kết tài liệu.");
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('materialExternalModal.title', 'Add External Material Link (Thêm liên kết tài liệu ngoài)')}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>{t('common.cancel', 'Hủy')}</Button>
          <Button variant="primary" onClick={handleSubmit} isLoading={isSubmitting}>{t('materialExternalModal.addBtn', 'Thêm liên kết')}</Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{t(errorMessage)}</span>
          </div>
        )}
        <Input
          label={t('materialExternalModal.titleLabel', 'Tiêu đề tài liệu *')}
          placeholder={t('materialExternalModal.titlePlaceholder', 'Ví dụ: DBI202 SQL Server Sample Database Script')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />

        <Input
          label={t('materialExternalModal.urlLabel', 'Đường dẫn URL ngoài (Google Drive, GitHub, Notion, OneDrive...) *')}
          placeholder={t("https://github.com/example/sample-db")}
          value={linkUrl}
          onChange={(e) => setLinkUrl(e.target.value)}
          leftIcon={<Globe className="w-4 h-4 text-slate-400" />}
          required
        />

        <CourseSelect
          label={t('materialExternalModal.courseLabelOptional', 'Môn học liên quan (Không bắt buộc)')}
          value={courseCode}
          onChange={(code, course) => {
            setCourseCode(code);
            setSelectedCourse(course);
          }}
          allowEmpty={true}
          emptyLabel="-- Khác (Other) --"
          required={false}
          helperText={t('materialUploadModal.courseOptionalHint', 'Để trống nếu tài liệu không thuộc môn học cụ thể (sẽ hiển thị dạng Other).')}
        />

        <Textarea
          label={t('materialExternalModal.descLabel', 'Mô tả & Hướng dẫn truy cập')}
          placeholder={t('materialExternalModal.descPlaceholder', 'Mô tả chi tiết tài liệu, lưu ý khi truy cập...')}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </form>
    </Modal>
  );
};
