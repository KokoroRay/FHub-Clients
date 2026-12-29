import React, { useState, useEffect, useCallback } from 'react';
import { ShieldAlert, CheckCircle2, XCircle, Eye, RefreshCw, ExternalLink } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Table, Column } from '../../components/common/Table';
import { Modal } from '../../components/common/Modal';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtime } from '../../context/RealtimeContext';
import { userManagementApi } from '../../services/api/adminApi';
import { profileApi } from '../../services/api/studentApi';
import { normalizeMediaUrl } from '../../utils/mediaUtils';

// Thông tin một hồ sơ yêu cầu xác minh thẻ sinh viên / vai trò (KYC)
interface VerificationRequest {
  id: string;
  requesterUserId: number;
  verificationType: string;
  fullName: string;
  email: string;
  studentId: string;
  campus: string;
  studentCardImageUrl: string;
  requestReason: string;
  reviewNote: string;
  submittedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requesterHasAlumniRole?: boolean;
}

const formatVerificationType = (type: string, t: (k: string, d?: string) => string): string => {
  const upper = (type || '').toUpperCase();
  if (upper === 'PROFESSIONAL') return t('Cựu sinh viên (Alumni)');
  if (upper === 'ORGANIZATION') return t('Đại diện tổ chức / CLB');
  return t('Thẻ Sinh viên (Student ID)');
};

// Trang hàng đợi duyệt xác minh thẻ sinh viên & vai trò (KYC) dành cho Admin / Moderator
export const VerificationQueuePage: React.FC = () => {
  const { t } = useLanguage();
  const { on } = useRealtime();
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [selectedReq, setSelectedReq] = useState<VerificationRequest | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const loadVerifications = useCallback(async () => {
    setLoading(true);
    try {
      const [list, accountsRes] = await Promise.all([
        userManagementApi.getVerificationsList(statusFilter === 'ALL' ? undefined : statusFilter),
        userManagementApi.getAccounts({ pageSize: 200 }).catch(() => ({ items: [] })),
      ]);

      const userMap = new Map<number, { fullName?: string; email?: string; campus?: string; studentCode?: string; hasAlumniRole?: boolean }>();
      (accountsRes?.items || []).forEach((u: any) => {
        const uid = Number(u.userId || u.id);
        if (uid > 0) {
          const rList: string[] = Array.isArray(u.roles) ? u.roles : u.role ? [u.role] : [];
          userMap.set(uid, {
            fullName: u.fullName || u.displayName || '',
            email: u.email || '',
            campus: u.campus || u.campusCode || '',
            studentCode: u.studentId || u.studentCode || '',
            hasAlumniRole: rList.some((r) => String(r).toLowerCase() === 'alumni'),
          });
        }
      });

      const rawList = Array.isArray(list) ? list : [];
      const mapped: VerificationRequest[] = rawList.map((it: any) => {
        const reqId = String(it.manualVerificationRequestId ?? it.verificationId ?? it.id ?? '');
        const uid = Number(it.requesterUserId ?? it.requesterAccountId ?? it.userId ?? 0);
        const uInfo = uid > 0 ? userMap.get(uid) : undefined;
        const rawImg = it.evidenceUrl || it.cardFrontUrl || it.studentCardImageUrl || '';
        return {
          id: reqId,
          requesterUserId: uid,
          verificationType: it.verificationType || 'STUDENT_ID',
          fullName: it.fullName || it.userFullName || uInfo?.fullName || (uid > 0 ? `Sinh viên FHub (#${uid})` : 'Sinh viên yêu cầu xác thực'),
          email: it.email || uInfo?.email || '',
          studentId: it.studentCode || it.studentId || uInfo?.studentCode || '',
          campus: it.campus || uInfo?.campus || 'FPTU',
          studentCardImageUrl: rawImg ? normalizeMediaUrl(rawImg) : '',
          requestReason: it.requestReason || '',
          reviewNote: it.reviewNote || it.decisionNote || '',
          submittedAt: it.submittedAt ? String(it.submittedAt).slice(0, 16).replace('T', ' ') : 'Gần đây',
          status: ((it.status || 'PENDING').toUpperCase() as 'PENDING' | 'APPROVED' | 'REJECTED'),
          requesterHasAlumniRole: uInfo?.hasAlumniRole,
        };
      });

      setRequests(mapped);

      // Bổ sung tên thật từ Profile Service cho những tài khoản chưa có trong danh sách users trang 1
      const missingUids = Array.from(
        new Set(
          mapped
            .filter((m) => m.requesterUserId > 0 && (!m.email || m.fullName.startsWith('Sinh viên FHub')))
            .map((m) => m.requesterUserId)
        )
      );
      if (missingUids.length > 0) {
        Promise.allSettled(missingUids.map((uid) => profileApi.getProfile(uid)))
          .then((results) => {
            const pMap = new Map<number, { fullName?: string; email?: string; campus?: string }>();
            results.forEach((r, idx) => {
              if (r.status === 'fulfilled' && r.value) {
                pMap.set(missingUids[idx], {
                  fullName: r.value.displayName || r.value.fullName || '',
                  email: r.value.email || '',
                  campus: r.value.campusCode || r.value.campus || '',
                });
              }
            });
            if (pMap.size > 0) {
              setRequests((prev) =>
                prev.map((item) => {
                  const p = pMap.get(item.requesterUserId);
                  if (!p) return item;
                  return {
                    ...item,
                    fullName: p.fullName || item.fullName,
                    email: item.email || p.email || '',
                    campus: item.campus === 'FPTU' && p.campus ? p.campus : item.campus,
                  };
                })
              );
            }
          })
          .catch(() => {});
      }
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadVerifications();
  }, [loadVerifications]);

  // Đăng ký lắng nghe sự kiện WebSocket để tự động tải lại khi có hồ sơ mới nộp
  useEffect(() => {
    const unsub = on('VERIFICATION_NEW_REQUEST', () => {
      void loadVerifications();
    });
    return () => {
      unsub();
    };
  }, [on, loadVerifications]);

  // Phê duyệt yêu cầu xác minh KYC và đồng bộ nâng cấp vai trò (ví dụ Alumni) sang Identity Service
  const handleApprove = async (req: VerificationRequest) => {
    setProcessingId(req.id);
    setActionNotice(null);
    try {
      const numId = req.id.replace(/\D/g, '') || req.id;
      const note = reviewNote.trim() || 'Approved by Administrator';
      await userManagementApi.processVerification(numId, { status: 'APPROVED', reviewNote: note });

      // Tự động đồng bộ vai trò / trạng thái sinh viên trường sang Identity Service
      let roleNotice = '';
      let grantedAlumni = req.requesterHasAlumniRole;
      if (req.requesterUserId > 0) {
        const vType = (req.verificationType || '').toUpperCase();
        if (vType === 'PROFESSIONAL' || vType === 'ALUMNI') {
          try {
            await userManagementApi.assignRole(req.requesterUserId, 'Alumni');
            grantedAlumni = true;
            roleNotice = ' Đã tự động cấp vai trò Cựu sinh viên (Alumni).';
          } catch (roleErr: any) {
            const roleErrMsg = roleErr?.response?.data?.message || roleErr?.message || 'Lỗi không xác định';
            roleNotice = ` (Lưu ý: Chưa thể tự động gán vai trò Alumni: ${roleErrMsg})`;
          }
        } else if (vType === 'STUDENT_ID') {
          try {
            await userManagementApi.assignRole(
              req.requesterUserId,
              'Student',
              req.studentId && req.studentId !== 'N/A' ? req.studentId : undefined
            );
            roleNotice = ' Đã tự động xác nhận tài khoản là Sinh viên trường.';
          } catch (roleErr: any) {
            const roleErrMsg = roleErr?.response?.data?.message || roleErr?.message || 'Lỗi không xác định';
            roleNotice = ` (Lưu ý: Chưa thể tự động cập nhật trạng thái Sinh viên trường: ${roleErrMsg})`;
          }
        }
      }

      setRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, status: 'APPROVED', reviewNote: note, requesterHasAlumniRole: grantedAlumni } : r))
      );
      setSelectedReq(null);
      setReviewNote('');
      setActionNotice({
        type: 'success',
        text: `Đã phê duyệt hồ sơ xác minh #${req.id} thành công.${roleNotice}`,
      });
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể phê duyệt hồ sơ xác minh.';
      setActionNotice({ type: 'error', text: msg });
    } finally {
      setProcessingId(null);
    }
  };

  // Cấp bổ sung vai trò Cựu sinh viên (Alumni) cho hồ sơ đã duyệt trước đó
  const handleGrantAlumniRole = async (req: VerificationRequest) => {
    if (!req.requesterUserId) return;
    setProcessingId(req.id);
    setActionNotice(null);
    try {
      await userManagementApi.assignRole(req.requesterUserId, 'Alumni');
      setRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, requesterHasAlumniRole: true } : r))
      );
      setSelectedReq((prev) => (prev ? { ...prev, requesterHasAlumniRole: true } : prev));
      setActionNotice({
        type: 'success',
        text: `Đã cấp vai trò Cựu sinh viên (Alumni) cho ${req.fullName}. Người dùng chỉ cần tải lại trang để kích hoạt Alumni Desk.`,
      });
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể cấp vai trò Alumni.';
      setActionNotice({ type: 'error', text: msg });
    } finally {
      setProcessingId(null);
    }
  };

  // Từ chối yêu cầu xác minh KYC
  const handleReject = async (req: VerificationRequest) => {
    setProcessingId(req.id);
    setActionNotice(null);
    try {
      const numId = req.id.replace(/\D/g, '') || req.id;
      const note = reviewNote.trim() || 'Rejected by Administrator';
      await userManagementApi.processVerification(numId, { status: 'REJECTED', reviewNote: note });

      setRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, status: 'REJECTED', reviewNote: note } : r))
      );
      setSelectedReq(null);
      setReviewNote('');
      setActionNotice({ type: 'success', text: `Đã từ chối hồ sơ xác minh #${req.id}.` });
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể từ chối hồ sơ xác minh.';
      setActionNotice({ type: 'error', text: msg });
    } finally {
      setProcessingId(null);
    }
  };

  const columns: Column<VerificationRequest>[] = [
    {
      header: t('Sinh viên nộp hồ sơ'),
      cell: (item) => (
        <div>
          <span className="font-bold text-slate-900 dark:text-slate-100 block">{item.fullName}</span>
          <span className="text-[11px] text-slate-400 block font-mono">
            {item.email || `User #${item.requesterUserId}`}
          </span>
        </div>
      ),
    },
    {
      header: t('Loại xác minh'),
      cell: (item) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
          {formatVerificationType(item.verificationType, t)}
        </span>
      ),
    },
    {
      header: t('MSSV & Campus'),
      cell: (item) => (
        <div>
          <span className="font-mono font-bold text-xs">{item.studentId || '—'}</span>
          <span className="text-[10px] text-slate-400 block">{item.campus}</span>
        </div>
      ),
      className: 'w-36',
    },
    {
      header: t('Thời gian nộp'),
      accessorKey: 'submittedAt',
      cell: (item) => <span className="text-xs text-slate-500">{item.submittedAt}</span>,
      className: 'w-36',
    },
    {
      header: t('Trạng thái duyệt'),
      accessorKey: 'status',
      cell: (item) => (
        <Badge
          variant={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'danger' : 'warning'}
          size="sm"
        >
          {item.status === 'APPROVED'
            ? t('Đã duyệt')
            : item.status === 'REJECTED'
            ? t('Từ chối')
            : t('Chờ duyệt')}
        </Badge>
      ),
      className: 'w-32',
    },
    {
      header: t('Duyệt hồ sơ'),
      cell: (item) => (
        <Button
          variant={item.status === 'PENDING' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => {
            setSelectedReq(item);
            setReviewNote(item.reviewNote || '');
          }}
          leftIcon={<Eye className="w-4 h-4" />}
        >
          {item.status === 'PENDING' ? t('Xem thẻ & Duyệt') : t('Xem chi tiết')}
        </Button>
      ),
      className: 'w-40 text-right',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-[#2563eb]" />
            <span>{t('Duyệt xác minh KYC')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t('Xử lý duyệt thẻ sinh viên & vai trò thủ công để cấp quyền thành viên chính thức FHub (Governance Service).')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-xs">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#2563eb] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {st === 'ALL'
                  ? t('Tất cả')
                  : st === 'PENDING'
                  ? t('Chờ duyệt')
                  : st === 'APPROVED'
                  ? t('Đã duyệt')
                  : t('Từ chối')}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadVerifications()} leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}>
            {t('Làm mới')}
          </Button>
        </div>
      </div>

      {actionNotice && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold border ${
            actionNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {actionNotice.text}
        </div>
      )}

      <Table columns={columns} data={requests} keyExtractor={(r) => r.id} />

      {/* Modal xem ảnh thẻ sinh viên và phê duyệt / từ chối */}
      <Modal
        isOpen={!!selectedReq}
        onClose={() => setSelectedReq(null)}
        title={t('Duyệt hồ sơ xác minh vai trò & thẻ sinh viên FPT')}
        size="lg"
        footer={
          selectedReq?.status === 'PENDING' ? (
            <>
              <Button
                variant="danger"
                disabled={processingId === selectedReq.id}
                onClick={() => handleReject(selectedReq)}
                leftIcon={<XCircle className="w-4 h-4" />}
              >
                {t('Từ chối hồ sơ')}
              </Button>
              <Button
                variant="success"
                disabled={processingId === selectedReq.id}
                onClick={() => handleApprove(selectedReq)}
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
              >
                {t('Phê duyệt KYC')}
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {selectedReq?.status === 'APPROVED' &&
                selectedReq.requesterUserId > 0 &&
                !selectedReq.requesterHasAlumniRole && (
                  <Button
                    variant="primary"
                    disabled={processingId === selectedReq.id}
                    onClick={() => handleGrantAlumniRole(selectedReq)}
                    leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  >
                    {t('Cấp vai trò Cựu sinh viên (Alumni)')}
                  </Button>
                )}
              <Button variant="outline" onClick={() => setSelectedReq(null)}>
                {t('Đóng')}
              </Button>
            </div>
          )
        }
      >
        {selectedReq && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-1.5">
              <div><strong>{t('Họ tên:')}</strong> {selectedReq.fullName}</div>
              <div><strong>{t('Email trường:')}</strong> {selectedReq.email || `User #${selectedReq.requesterUserId}`}</div>
              <div><strong>{t('Loại xác minh:')}</strong> {formatVerificationType(selectedReq.verificationType, t)}</div>
              <div><strong>{t('Mã sinh viên:')}</strong> {selectedReq.studentId || '—'} ({selectedReq.campus})</div>
              {selectedReq.requestReason && (
                <div><strong>{t('Lý do / Minh chứng:')}</strong> {selectedReq.requestReason}</div>
              )}
              {selectedReq.reviewNote && selectedReq.status !== 'PENDING' && (
                <div><strong>{t('Ghi chú duyệt:')}</strong> {selectedReq.reviewNote}</div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  {t('Ảnh chụp thẻ sinh viên / Thư mời nhập học / Minh chứng:')}
                </span>
                {selectedReq.studentCardImageUrl && (
                  <a
                    href={selectedReq.studentCardImageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                  >
                    <span>{t('Mở ảnh gốc')}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              {selectedReq.studentCardImageUrl ? (
                <div className="max-h-72 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                  <img
                    src={selectedReq.studentCardImageUrl}
                    alt={t('Ảnh minh chứng xác minh')}
                    className="w-full max-h-72 object-contain"
                  />
                </div>
              ) : (
                <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-center text-slate-400">
                  {t('Người dùng không đính kèm ảnh minh chứng.')}
                </div>
              )}
            </div>

            {selectedReq.status === 'PENDING' && (
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('Ghi chú xét duyệt (tùy chọn):')}
                </label>
                <textarea
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder={t('Nhập ghi chú cho sinh viên (ví dụ: Đã đối chiếu thẻ SV hợp lệ)...')}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
