import { useLanguage } from '../../../context/LanguageContext';
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Download,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Lock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { DetailedAuditLog } from '../../../types';
import { useQuery } from '@tanstack/react-query';
import { useAuditLogs, useGovernanceAccounts } from '../../../services/api';
import { auditLogsApi, staffApi } from '../../../services/api/adminApi';

// Trang quản lý nhật ký kiểm toán hệ thống (dữ liệu thực từ Governance AuditLogs)
export const AuditLogsPage: React.FC = () => {
  const { t } = useLanguage();
  const { data: logsData, isLoading, isFetching, refetch } = useAuditLogs({ pageSize: 100 });
  const { data: accountsData } = useGovernanceAccounts({ pageSize: 200 });
  const { data: staffData } = useQuery({
    queryKey: ['admin', 'staff-lookup'],
    queryFn: () => staffApi.getStaffList({ pageSize: 100 }),
    staleTime: 60000,
  });

  const [logs, setLogs] = useState<DetailedAuditLog[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEntity, setSelectedEntity] = useState('ALL');
  const [exportNotice, setExportNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Ánh xạ dữ liệu thật từ API AuditLogs + bảng tra cứu nhân sự / tài khoản
  useEffect(() => {
    const items = logsData?.items || [];
    const staffMap = new Map<number, { email: string; name?: string; role?: string }>();
    const userMap = new Map<number, { email: string; name?: string; role?: string }>();

    (staffData?.items || []).forEach((s: any) => {
      const sid = Number(s.staffId || s.id);
      if (sid > 0) {
        staffMap.set(sid, { email: s.email || '', name: s.fullName || '', role: s.role || 'Staff' });
      }
    });

    (accountsData?.items || []).forEach((u: any) => {
      const uid = Number(u.userId || u.id);
      if (uid > 0) {
        userMap.set(uid, { email: u.email || '', name: u.fullName || '', role: u.role || 'Student' });
      }
    });

    const mapped: DetailedAuditLog[] = items.map((l: any) => {
      const action = l.actionType || 'ACTION';
      const entity = l.entityType || 'GOVERNANCE';
      const isFail = action.toUpperCase().includes('FAIL') || action.toUpperCase().includes('ERROR');

      const actorUserId = Number(l.actorUserId || 0);
      const actorAccountId = Number(l.actorAccountId || 0);
      const matchedUser = actorUserId > 0 ? userMap.get(actorUserId) : undefined;
      const matchedStaff = actorAccountId > 0 ? staffMap.get(actorAccountId) : undefined;

      const actorLabel =
        matchedUser?.email ||
        matchedStaff?.email ||
        (actorUserId > 0
          ? `User #${actorUserId}`
          : actorAccountId > 0
          ? `Governance Account #${actorAccountId}`
          : 'System');

      const role = l.actorRole || matchedStaff?.role || matchedUser?.role || 'Admin';

      const detailsText = l.entityId
        ? `${action} — ${entity} #${l.entityId}`
        : `${action} — ${entity}`;

      return {
        id: String(l.auditLogId),
        eventId: `EVT-${String(l.auditLogId).padStart(6, '0')}`,
        timestamp: l.createdAt ? String(l.createdAt).replace('T', ' ').substring(0, 19) : '',
        service: entity,
        action,
        actorId: String(actorUserId || actorAccountId || '0'),
        actorEmail: actorLabel,
        actorRole: role as any,
        ipAddress: l.ipAddress || '—',
        status: isFail ? 'FAILED' : 'SUCCESS',
        details: detailsText,
        immutableHash: '',
        previousHash: '',
        merkleRoot: '',
        isoStandardStamp: 'ISO/IEC 27001:2022 §A.12.4.1',
        userAgent: l.userAgent || '',
        location: '',
        signatureVerified: !isFail,
        beforeStatePayload: {},
        afterStatePayload: {},
      };
    });

    setLogs(mapped);
  }, [logsData, accountsData, staffData]);

  // Danh sách loại thực thể thực tế từ DB để lọc chính xác
  const entityOptions = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.service) set.add(l.service);
    });
    return Array.from(set).sort();
  }, [logs]);

  const filteredLogs = logs.filter((log) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (log.eventId || '').toLowerCase().includes(q) ||
      (log.actorEmail || '').toLowerCase().includes(q) ||
      (log.action || '').toLowerCase().includes(q) ||
      (log.service || '').toLowerCase().includes(q) ||
      (log.details || '').toLowerCase().includes(q) ||
      (log.ipAddress || '').toLowerCase().includes(q);
    const matchesEntity = selectedEntity === 'ALL' || log.service === selectedEntity;
    return matchesSearch && matchesEntity;
  });

  // Xuất báo cáo nhật ký kiểm toán thật và tải file xuống trình duyệt
  const handleExport = async (format: 'CSV' | 'JSON') => {
    setExportNotice(null);
    try {
      await auditLogsApi.exportLogs(format.toLowerCase() as 'csv' | 'json', {
        entityType: selectedEntity !== 'ALL' ? selectedEntity : undefined,
      });
      setExportNotice({ type: 'success', text: t(`Đã xuất file nhật ký kiểm toán (${format}) thành công.`) });
    } catch (e: any) {
      setExportNotice({
        type: 'error',
        text: e?.response?.data?.message || e?.message || t('Không thể xuất file nhật ký kiểm toán.'),
      });
    }
    setTimeout(() => setExportNotice(null), 4000);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Tiêu đề trang và các nút xuất báo cáo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              {t('SECURITY & COMPLIANCE')}
            </span>
            <span className="text-slate-400">&gt;</span>
            <span className="text-blue-600 text-[11px] font-bold">{t('AUDIT LEDGER')}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
            {t('System Audit Logs', 'Nhật ký kiểm toán hệ thống')}
            <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Lock className="w-3 h-3" /> {logsData?.totalCount ?? logs.length} {t('bản ghi')}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('Theo dõi lịch sử thao tác quản trị, kiểm duyệt và hệ thống trực tiếp từ Governance Service.')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refetch()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isFetching ? 'animate-spin' : ''}`} />
            <span>{t('Làm mới')}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('CSV')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>{t('Export CSV')}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('JSON')}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('Export JSON')}</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
            exportNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {exportNotice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{exportNotice.text}</span>
        </div>
      )}

      {/* Thanh tìm kiếm và lọc theo đối tượng thực tế */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Tìm theo mã sự kiện, email/tài khoản, hành động, đối tượng hoặc IP...')}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <select
          value={selectedEntity}
          onChange={(e) => setSelectedEntity(e.target.value)}
          className="w-full md:w-60 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
        >
          <option value="ALL">{t('Tất cả đối tượng')} ({logs.length})</option>
          {entityOptions.map((ent) => (
            <option key={ent} value={ent}>
              {ent}
            </option>
          ))}
        </select>
      </div>

      {/* Bảng danh sách nhật ký kiểm toán */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 dark:bg-slate-800/60 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-bold">{t('MÃ SỰ KIỆN & THỜI GIAN')}</th>
                <th className="py-3 px-3 font-bold">{t('ĐỐI TƯỢNG')}</th>
                <th className="py-3 px-3 font-bold">{t('HÀNH ĐỘNG')}</th>
                <th className="py-3 px-3 font-bold">{t('NGƯỜI THỰC HIỆN')}</th>
                <th className="py-3 px-3 font-bold">{t('CHI TIẾT')}</th>
                <th className="py-3 px-4 font-bold text-right">{t('XEM CHI TIẾT')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                    <span>{t('Đang tải nhật ký kiểm toán từ Governance Service...')}</span>
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    <span>{t('Không tìm thấy bản ghi nhật ký kiểm toán nào phù hợp.')}</span>
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-3 px-4">
                      <Link
                        to={`/audit-logs/${log.id}`}
                        className="font-mono font-bold text-blue-600 hover:underline block"
                      >
                        {log.eventId}
                      </Link>
                      <span className="text-[10px] text-slate-400 font-mono">{log.timestamp}</span>
                    </td>

                    <td className="py-3 px-3">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{log.service}</span>
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] border ${
                          log.status === 'FAILED'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{log.actorEmail}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {log.actorRole} • IP: {log.ipAddress}
                      </div>
                    </td>

                    <td className="py-3 px-3 max-w-sm text-slate-600 dark:text-slate-300">
                      <div className="truncate">{log.details}</div>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/audit-logs/${log.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 transition-colors"
                      >
                        <span>{t('Chi tiết')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
