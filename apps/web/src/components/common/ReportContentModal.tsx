import React, { useState } from 'react';
import { Flag, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Textarea } from './Input';
import { governanceModerationApi } from '../../services/api/adminApi';
import { useLanguage } from '../../context/LanguageContext';

export type ReportTargetType =
  | 'ARTICLE'
  | 'QUESTION'
  | 'ANSWER'
  | 'STUDY_MATERIAL'
  | 'WORKFLOW'
  | 'REVIEW'
  | 'OTHER';

export interface ReportContentModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string | number;
  targetTitle: string;
}

/*
 * LUỒNG DỮ LIỆU REPORT CONTENT MODAL (TỪ TRÊN XUỐNG DƯỚI - PHÍA WEB CLIENT):
 * 1. Nhận `targetType`, `targetId`, `targetTitle` từ trang chi tiết bài viết/câu hỏi/tài liệu và lý do báo cáo từ form.
 * 2. Khi bấm gửi: gọi `governanceModerationApi.createReport(...)` (`adminApi.ts` -> `POST /api/governance/reports` tại `governance-service`).
 * 3. Nhận kết quả từ `governance-service` -> hiển thị trạng thái đã gửi thành công (hoặc thông báo lỗi) và đóng modal.
 */
export const ReportContentModal: React.FC<ReportContentModalProps> = ({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetTitle,
}) => {
  const { t } = useLanguage();
  const [selectedReason, setSelectedReason] = useState<string>('SPAM');
  const [details, setDetails] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdReportId, setCreatedReportId] = useState<string | null>(null);

  const TARGET_TYPE_LABELS: Record<ReportTargetType, string> = {
    ARTICLE: t('nav.articles', 'Bài viết học thuật'),
    QUESTION: t('nav.questions', 'Câu hỏi thảo luận'),
    ANSWER: t('common.answers', 'Câu trả lời'),
    STUDY_MATERIAL: t('nav.studyMaterials', 'Tài liệu học tập'),
    WORKFLOW: t('nav.sharedWorkflows', 'Workflow học tập'),
    REVIEW: t('nav.courseEvaluations', 'Đánh giá môn học'),
    OTHER: t('common.actions', 'Nội dung chia sẻ'),
  };

  const REPORT_REASONS = [
    { id: 'SPAM', label: t('Spam, quảng cáo rác, dịch vụ học hộ / thi hộ', 'Spam, quảng cáo rác, dịch vụ học hộ / thi hộ') },
    { id: 'INAPPROPRIATE', label: t('Nội dung phản cảm, thù ghét, ngôn từ xúc phạm', 'Nội dung phản cảm, thù ghét, ngôn từ xúc phạm') },
    { id: 'COPYRIGHT', label: t('Vi phạm bản quyền, lộ đề thi / đáp án mật FPT', 'Vi phạm bản quyền, lộ đề thi / đáp án mật FPT') },
    { id: 'MISINFORMATION', label: t('Thông tin học vụ sai lệch, gây hiểu lầm', 'Thông tin học vụ sai lệch, gây hiểu lầm') },
    { id: 'OTHER', label: t('Hành vi vi phạm quy chuẩn cộng đồng khác', 'Hành vi vi phạm quy chuẩn cộng đồng khác') },
  ];

  const resetState = () => {
    setSelectedReason('SPAM');
    setDetails('');
    setIsSubmitting(false);
    setErrorMessage(null);
    setCreatedReportId(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) {
      setErrorMessage(t('Vui lòng nhập mô tả chi tiết lý do bạn báo cáo vi phạm.', 'Vui lòng nhập mô tả chi tiết lý do bạn báo cáo vi phạm.'));
      return;
    }

    const numericTargetId = Number(String(targetId).replace(/\D/g, ''));
    if (!numericTargetId || numericTargetId <= 0) {
      setErrorMessage(t('Không xác định được ID nội dung cần báo cáo.', 'Không xác định được ID nội dung cần báo cáo.'));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res: any = await governanceModerationApi.createReport({
        targetType,
        targetId: numericTargetId,
        reasonCode: selectedReason,
        description: `[${targetTitle.slice(0, 120)}] ${details.trim()}`,
      });

      const reportId = res?.contentReportId || res?.id || `${Date.now().toString().slice(-6)}`;
      setCreatedReportId(String(reportId));
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        t('Không thể gửi báo cáo vi phạm đến hệ thống kiểm duyệt. Vui lòng thử lại.', 'Không thể gửi báo cáo vi phạm đến hệ thống kiểm duyệt. Vui lòng thử lại.');
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={createdReportId ? t('Đã gửi báo cáo kiểm duyệt thành công', 'Đã gửi báo cáo kiểm duyệt thành công') : t('Report Content', 'Báo cáo vi phạm nội dung')}
      size="md"
    >
      {createdReportId ? (
        <div className="py-4 space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h4 className="font-bold text-base text-slate-800 dark:text-slate-100">
              {t('Cảm ơn bạn đã hỗ trợ bảo vệ cộng đồng FHub!', 'Cảm ơn bạn đã hỗ trợ bảo vệ cộng đồng FHub!')}
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              {t('Báo cáo vi phạm', 'Báo cáo vi phạm')}{' '}
              <strong className="text-slate-700 dark:text-slate-200">#{createdReportId}</strong>{' '}
              {t('đã được chuyển trực tiếp vào hàng đợi Kiểm duyệt Nội dung (Content Moderation) để Moderator xử lý.', 'đã được chuyển trực tiếp vào hàng đợi Kiểm duyệt Nội dung (Content Moderation) để Moderator xử lý.')}
            </p>
          </div>

          <div className="pt-2 flex items-center justify-center gap-3">
            <Button variant="primary" size="sm" onClick={handleClose}>
              {t('common.close', 'Đóng')}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Target preview */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-500">
              <Flag className="w-3.5 h-3.5 text-rose-500" />
              <span className="font-semibold">{TARGET_TYPE_LABELS[targetType]}:</span>
            </div>
            <p className="font-bold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">
              {targetTitle}
            </p>
          </div>

          {/* Reason selection */}
          <div className="space-y-2">
            <label className="font-bold text-slate-700 dark:text-slate-300 block">
              {t('Lý do bạn báo cáo nội dung này (*):', 'Lý do bạn báo cáo nội dung này (*):')}
            </label>
            <div className="space-y-1.5">
              {REPORT_REASONS.map((r) => (
                <label
                  key={r.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                    selectedReason === r.id
                      ? 'border-[#0076D1] bg-blue-50/50 dark:bg-blue-950/30 text-[#0076D1] dark:text-blue-400 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="reportReason"
                    value={r.id}
                    checked={selectedReason === r.id}
                    onChange={() => setSelectedReason(r.id)}
                    className="mt-0.5 text-[#0076D1] focus:ring-0"
                  />
                  <span className="font-medium text-xs leading-tight">{r.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Details */}
          <div className="space-y-1">
            <Textarea
              label={t('Mô tả cụ thể vi phạm (*)', 'Mô tả cụ thể vi phạm (*)')}
              placeholder={t('Vui lòng cung cấp chi tiết...', 'Vui lòng cung cấp chi tiết...')}
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              required
            />
          </div>

          {errorMessage && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t(errorMessage)}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={handleClose}>
              {t('common.cancel', 'Hủy')}
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              disabled={isSubmitting || !details.trim()}
              leftIcon={
                isSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Flag className="w-3.5 h-3.5" />
                )
              }
            >
              {isSubmitting ? t('common.loading', 'Đang gửi...') : t('common.submit', 'Gửi báo cáo vi phạm')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
