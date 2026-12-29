import React, { useState, useEffect } from 'react';
import { BadgeCheck, Clock, XCircle, Send, Upload, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { Input, Textarea } from '../../components/common/Input';
import {
  manualVerificationStudentApi,
  ManualVerificationRecord,
} from '../../services/api/studentApi';
import { contentMediaApi } from '../../services/api/contentApi';
import { isUserAlumni, isUserExternal } from '../../utils/fptEmailValidator';

// Thẻ gửi và theo dõi trạng thái yêu cầu xác minh thủ công:
// - Người ngoài hệ thống -> gửi xác thực là Sinh viên trường (STUDENT_ID: nội dung + ảnh thẻ SV + MSSV)
// - Sinh viên trường (bao gồm người ngoài đã duyệt lên SV trường) -> chỉ hiện mục gửi đơn thành Cựu sinh viên (PROFESSIONAL)
// - Cựu sinh viên (Alumni) -> không hiển thị
export const ManualVerificationCard: React.FC = () => {
  const { currentUser } = useAuth();
  const { t } = useLanguage();

  const isExternal = isUserExternal(currentUser);
  const isAlreadyAlumni = isUserAlumni(currentUser);
  const isStudentAccount = currentUser?.role === 'Student';

  const targetVerificationType: 'STUDENT_ID' | 'PROFESSIONAL' = isExternal ? 'STUDENT_ID' : 'PROFESSIONAL';

  const [existingReq, setExistingReq] = useState<ManualVerificationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [studentCode, setStudentCode] = useState(currentUser?.studentId || '');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [requestReason, setRequestReason] = useState('');

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.studentId && !studentCode) {
      setStudentCode(currentUser.studentId);
    }
  }, [currentUser?.studentId]);

  // Tải trạng thái yêu cầu xác minh hiện tại của người dùng
  useEffect(() => {
    const uid = Number(currentUser?.id);
    if (!uid || Number.isNaN(uid) || isAlreadyAlumni || !isStudentAccount) return;
    let mounted = true;
    setLoading(true);
    manualVerificationStudentApi
      .getByUserId(uid)
      .then((rec) => {
        if (mounted) setExistingReq(rec);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [currentUser?.id, isAlreadyAlumni, isStudentAccount]);

  // Đối với Cựu sinh viên (hoặc tài khoản không phải Student) -> không hiển thị mục gửi đơn xác thực
  if (!currentUser || isAlreadyAlumni || !isStudentAccount) {
    return null;
  }

  // Tải ảnh minh chứng lên media service và điền URL vào form
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const uploaded = await contentMediaApi.uploadMedia(file, 'verification', currentUser?.id);
      if (uploaded?.publicUrl) {
        setEvidenceUrl(uploaded.publicUrl);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || t('Không thể tải ảnh minh chứng. Bạn có thể dán URL trực tiếp.'));
    } finally {
      setUploading(false);
    }
  };

  // Kiểm tra dữ liệu và gửi yêu cầu xác minh thủ công lên API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (targetVerificationType === 'STUDENT_ID') {
      if (!studentCode.trim()) {
        setErrorMsg(t('Vui lòng nhập Mã sinh viên (MSSV) khi xác thực sinh viên trường.'));
        return;
      }
      if (!evidenceUrl.trim()) {
        setErrorMsg(t('Vui lòng tải lên ảnh thẻ sinh viên để xác thực.'));
        return;
      }
      if (!requestReason.trim()) {
        setErrorMsg(t('Vui lòng nhập nội dung xác thực gửi Ban quản trị.'));
        return;
      }
    }

    setSubmitting(true);
    try {
      const created = await manualVerificationStudentApi.submitRequest({
        verificationType: targetVerificationType,
        studentCode: studentCode.trim() || undefined,
        evidenceUrl: evidenceUrl.trim() || undefined,
        requestReason: requestReason.trim() || undefined,
      });
      setExistingReq(created);
      setSuccessMsg(
        targetVerificationType === 'STUDENT_ID'
          ? t('Đã gửi đơn xác thực sinh viên trường thành công! Hồ sơ của bạn đang chờ Admin/Moderator duyệt.')
          : t('Đã gửi đơn xác thực cựu sinh viên thành công! Hồ sơ của bạn đang chờ Admin/Moderator duyệt.')
      );
      setIsModalOpen(false);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.response?.data?.title ||
        err?.message ||
        t('Không thể gửi yêu cầu xác minh. Vui lòng thử lại.');
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const existingStatus = (existingReq?.status || '').toUpperCase();
  const existingType = (existingReq?.verificationType || '').toUpperCase();
  // Người ngoài đã được duyệt lên sinh viên trường -> vẫn được phép tiếp tục nộp đơn lên Cựu sinh viên
  const isApprovedStudentCanApplyAlumni =
    !isExternal && existingStatus === 'APPROVED' && existingType === 'STUDENT_ID';

  const canSubmitNew =
    !existingReq ||
    existingStatus === 'REJECTED' ||
    isApprovedStudentCanApplyAlumni;

  // Render huy hiệu trạng thái duyệt yêu cầu xác minh
  const statusBadge = () => {
    if (isApprovedStudentCanApplyAlumni) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          <BadgeCheck className="w-3 h-3" /> {t('Đã xác thực SV trường')}
        </span>
      );
    }
    if (existingStatus === 'APPROVED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          <BadgeCheck className="w-3 h-3" /> {t('Đã duyệt')}
        </span>
      );
    }
    if (existingStatus === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          <Clock className="w-3 h-3" /> {t('Chờ duyệt')}
        </span>
      );
    }
    if (existingStatus === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
          <XCircle className="w-3 h-3" /> {t('Từ chối')}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {t('Chưa gửi')}
      </span>
    );
  };

  const cardTitle = isExternal
    ? t('Xác thực Sinh viên trường')
    : t('Xác thực Cựu sinh viên');

  const cardDescription = isExternal
    ? t('Tài khoản của bạn hiện đang là Sinh viên ngoài hệ thống. Gửi nội dung kèm ảnh thẻ sinh viên FPT để được xác nhận là sinh viên trường.')
    : t('Gửi đơn kèm minh chứng tốt nghiệp để Admin/Moderator xét duyệt nâng cấp tài khoản lên Cựu sinh viên (Alumni).');

  const buttonLabel = isExternal
    ? t('Gửi đơn xác thực Sinh viên trường')
    : t('Gửi đơn xác thực Cựu sinh viên');

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-100 dark:border-slate-800 shadow-xs space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <BadgeCheck className="w-4 h-4 text-[#0076D1]" />
          <span>{cardTitle}</span>
        </h3>
        {statusBadge()}
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
        {cardDescription}
      </p>

      {successMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
          {successMsg}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-slate-400 flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> {t('Đang kiểm tra trạng thái...')}
        </div>
      ) : existingReq ? (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 text-[11px] space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-500">{t('Loại xác minh:')}</span>
            <strong className="text-slate-800 dark:text-slate-200">
              {existingType === 'PROFESSIONAL' || existingType === 'ALUMNI'
                ? t('Cựu sinh viên (Alumni)')
                : existingType === 'ORGANIZATION'
                ? t('Đại diện tổ chức / CLB')
                : t('Sinh viên trường (Thẻ SV)')}
            </strong>
          </div>
          {existingReq.studentCode && (
            <div className="flex justify-between">
              <span className="text-slate-500">{t('MSSV:')}</span>
              <strong className="text-slate-800 dark:text-slate-200">{existingReq.studentCode}</strong>
            </div>
          )}
          {((existingReq as any).reviewNote || existingReq.decisionNote) && (
            <p className="text-slate-600 dark:text-slate-300 pt-1 italic">
              {t('Ghi chú duyệt:')} {(existingReq as any).reviewNote || existingReq.decisionNote}
            </p>
          )}
          {isApprovedStudentCanApplyAlumni && (
            <p className="text-emerald-700 dark:text-emerald-300 pt-1 font-medium">
              {t('Tài khoản đã được xác nhận là Sinh viên trường. Bạn có thể tiếp tục nộp đơn xác thực lên Cựu sinh viên khi đủ điều kiện.')}
            </p>
          )}
        </div>
      ) : null}

      {canSubmitNew && (
        <Button
          variant="primary"
          size="sm"
          className="w-full"
          onClick={() => {
            setErrorMsg(null);
            setEvidenceUrl('');
            setRequestReason('');
            setIsModalOpen(true);
          }}
          leftIcon={<Send className="w-3.5 h-3.5" />}
        >
          {buttonLabel}
        </Button>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          isExternal
            ? t('Gửi đơn xác thực Sinh viên trường FPT')
            : t('Gửi đơn xác thực Cựu sinh viên (Alumni)')
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              {t('Hủy')}
            </Button>
            <Button
              variant="primary"
              onClick={handleSubmit}
              disabled={submitting || uploading}
              leftIcon={<Send className="w-3.5 h-3.5" />}
            >
              {submitting ? t('Đang gửi...') : t('Gửi xét duyệt')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {errorMsg}
            </div>
          )}

          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 text-blue-800 dark:text-blue-200">
            <span className="font-bold block">
              {isExternal
                ? t('Loại đơn: Xác thực Sinh viên trường (STUDENT_ID)')
                : t('Loại đơn: Xác thực Cựu sinh viên (Alumni)')}
            </span>
            <span className="text-[11px] opacity-90">
              {isExternal
                ? t('Sau khi Admin/Moderator duyệt thành công, nhãn Sinh viên ngoài hệ thống sẽ được gỡ và tài khoản trở thành Sinh viên trường.')
                : t('Sau khi duyệt thành công, tài khoản sẽ được nâng cấp lên vai trò Cựu sinh viên (Alumni).')}
            </span>
          </div>

          <Input
            label={
              isExternal
                ? t('Mã sinh viên (MSSV) *')
                : t('Mã sinh viên / Mã định danh (tùy chọn)')
            }
            placeholder={t('Ví dụ: CE181522 hoặc HE140001')}
            value={studentCode}
            onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
            required={isExternal}
          />

          <div className="space-y-2">
            <Input
              label={
                isExternal
                  ? t('Ảnh thẻ sinh viên (URL hoặc tải ảnh lên) *')
                  : t('Link ảnh minh chứng (Bằng tốt nghiệp / Minh chứng Alumni)')
              }
              placeholder="https://..."
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              required={isExternal}
            />
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer font-semibold">
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>
                {uploading
                  ? t('Đang tải ảnh...')
                  : isExternal
                  ? t('Tải ảnh thẻ sinh viên từ máy')
                  : t('Hoặc tải ảnh minh chứng từ máy')}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileUpload}
                disabled={uploading}
              />
            </label>
          </div>

          <Textarea
            label={
              isExternal
                ? t('Nội dung xác thực gửi Admin & Moderator *')
                : t('Nội dung / Lý do gửi Admin & Moderator')
            }
            placeholder={
              isExternal
                ? t('Ví dụ: Em là sinh viên khóa K19 cơ sở Cần Thơ, gửi ảnh thẻ SV để xác nhận là sinh viên trường...')
                : t('Ví dụ: Em đã tốt nghiệp khóa K16 ngành SE, gửi minh chứng để xác thực Cựu sinh viên...')
            }
            rows={3}
            value={requestReason}
            onChange={(e) => setRequestReason(e.target.value)}
            required={isExternal}
          />
        </form>
      </Modal>
    </div>
  );
};
