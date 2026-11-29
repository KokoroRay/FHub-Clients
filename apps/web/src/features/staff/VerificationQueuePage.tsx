import React, { useState } from 'react';
import { ShieldAlert, CheckCircle2, XCircle, Eye, FileText, User } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Table, Column } from '../../components/common/Table';
import { Modal } from '../../components/common/Modal';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtime } from '../../context/RealtimeContext';

import { userManagementApi } from '../../services/api/adminApi';

// Thông tin một hồ sơ yêu cầu xác minh thẻ sinh viên (KYC)
interface VerificationRequest {
  id: string;
  fullName: string;
  email: string;
  studentId: string;
  campus: string;
  studentCardImageUrl: string;
  submittedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

// Trang hàng đợi duyệt xác minh thẻ sinh viên (KYC) dành cho nhân viên/quản trị viên
export const VerificationQueuePage: React.FC = () => {
  const { t } = useLanguage();
  const { on } = useRealtime();
  const [requests, setRequests] = useState<VerificationRequest[]>([]);

  // Tải danh sách yêu cầu xác minh đang chờ duyệt khi mở trang
  React.useEffect(() => {
    userManagementApi.getVerificationsList('PENDING').then((list: any[]) => {
      if (Array.isArray(list) && list.length > 0) {
        setRequests(list.map((it: any) => ({
          id: String(it.verificationId || it.id),
          fullName: it.fullName || it.userFullName || 'Sinh viên yêu cầu xác thực',
          email: it.email || '',
          studentId: it.studentCode || it.studentId || '',
          campus: it.campus || 'FPTU',
          studentCardImageUrl: it.cardFrontUrl || it.studentCardImageUrl || '',
          submittedAt: it.submittedAt ? it.submittedAt.slice(0, 16).replace('T', ' ') : 'Gần đây',
          status: it.status || 'PENDING',
        })));
      } else {
        setRequests([]);
      }
    }).catch(() => {
      setRequests([]);
    });
  }, []);

  const [selectedReq, setSelectedReq] = useState<VerificationRequest | null>(null);

  // Đăng ký lắng nghe sự kiện WebSocket để tự động cập nhật hồ sơ mới nộp
  React.useEffect(() => {
    const unsub = on('VERIFICATION_NEW_REQUEST', (evt) => {
      const payload = evt.payload;
      if (payload) {
        const newReq: VerificationRequest = {
          id: String(payload.id || Date.now()),
          fullName: payload.fullName || 'Sinh viên mới',
          email: payload.email || '',
          studentId: payload.studentId || 'SE-NEW',
          campus: payload.campus || 'HL',
          studentCardImageUrl: payload.studentCardImageUrl || 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=600&auto=format&fit=crop&q=80',
          submittedAt: 'Vừa xong',
          status: 'PENDING',
        };
        setRequests((prev) => [newReq, ...prev]);
      }
    });

    return () => {
      unsub();
    };
  }, [on]);


  // Phê duyệt yêu cầu xác minh KYC và cập nhật trạng thái trong bảng
  const handleApprove = async (id: string) => {
    try {
      const numId = id.replace(/\D/g, '') || id;
      await userManagementApi.processVerification(numId, { status: 'APPROVED', reviewNote: 'Approved by Administrator' });
    } catch (err) {
      console.warn('API error during verification approve:', err);
    }
    setRequests(requests.map((r) => (r.id === id ? { ...r, status: 'APPROVED' } : r)));
    setSelectedReq(null);
  };

  // Từ chối yêu cầu xác minh KYC và cập nhật trạng thái trong bảng
  const handleReject = async (id: string) => {
    try {
      const numId = id.replace(/\D/g, '') || id;
      await userManagementApi.processVerification(numId, { status: 'REJECTED', reviewNote: 'Rejected by Administrator' });
    } catch (err) {
      console.warn('API error during verification reject:', err);
    }
    setRequests(requests.map((r) => (r.id === id ? { ...r, status: 'REJECTED' } : r)));
    setSelectedReq(null);
  };

  // Cấu hình các cột hiển thị cho bảng hồ sơ xác minh
  const columns: Column<VerificationRequest>[] = [
    {
      header: t("Sinh viên nộp hồ sơ"),
      cell: (item) => (
        <div>
          <span className="font-bold text-slate-900 dark:text-slate-100">{item.fullName}</span>
          <span className="text-[11px] text-slate-400 block font-mono">{item.email}</span>
        </div>
      ),
    },
    {
      header: t("MSSV & Campus"),
      cell: (item) => (
        <div>
          <span className="font-mono font-bold text-xs">{item.studentId}</span>
          <span className="text-[10px] text-slate-400 block">{item.campus}  {t("Campus")}</span>
        </div>
      ),
      className: 'w-36',
    },
    {
      header: t("Thời gian nộp"),
      accessorKey: 'submittedAt',
      cell: (item) => <span className="text-xs text-slate-500">{t(item.submittedAt)}</span>,
      className: 'w-32',
    },
    {
      header: t("Trạng thái duyệt"),
      accessorKey: 'status',
      cell: (item) => (
        <Badge
          variant={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'danger' : 'warning'}
          size="sm"
        >
          {t(item.status)}
        </Badge>
      ),
      className: 'w-32',
    },
    {
      header: t("Duyệt hồ sơ"),
      cell: (item) => (
        <Button variant="primary" size="sm" onClick={() => setSelectedReq(item)} leftIcon={<Eye className="w-4 h-4" />}>
          {t("Xem thẻ & Duyệt")}</Button>
      ),
      className: 'w-36 text-right',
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
            {t("Xử lý duyệt thẻ sinh viên thủ công để cấp quyền thành viên chính thức FHub (Governance Service).")}</p>
        </div>
      </div>

      <Table columns={columns} data={requests} keyExtractor={(r) => r.id} />

      {/* Modal xem ảnh thẻ sinh viên và phê duyệt / từ chối */}
      <Modal
        isOpen={!!selectedReq}
        onClose={() => setSelectedReq(null)}
        title={t("Duyệt hồ sơ thẻ sinh viên FPT")}
        size="lg"
        footer={
          selectedReq?.status === 'PENDING' ? (
            <>
              <Button variant="danger" onClick={() => handleReject(selectedReq.id)} leftIcon={<XCircle className="w-4 h-4" />}>
                {t("Từ chối hồ sơ")}</Button>
              <Button variant="success" onClick={() => handleApprove(selectedReq.id)} leftIcon={<CheckCircle2 className="w-4 h-4" />}>
                {t("Phê duyệt KYC")}</Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setSelectedReq(null)}>{t("Đóng")}</Button>
          )
        }
      >
        {selectedReq && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-1">
              <div><strong>{t("Họ tên:")}</strong> {selectedReq.fullName}</div>
              <div><strong>{t("Email trường:")}</strong> {selectedReq.email}</div>
              <div><strong>{t("Mã sinh viên:")}</strong> {selectedReq.studentId} ({selectedReq.campus}  {t("Campus)")}</div>
            </div>

            <div>
              <span className="font-bold text-slate-700 dark:text-slate-300 block mb-2">{t("Ảnh chụp thẻ sinh viên / Thư mời nhập học:")}</span>
              <div className="h-64 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100">
                <img src={selectedReq.studentCardImageUrl} alt={t("Student Card")} className="w-full h-full object-cover" />
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

