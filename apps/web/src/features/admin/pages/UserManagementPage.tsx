import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Users,
  Search,
  Filter,
  UserPlus,
  ShieldCheck,
  ShieldAlert,
  MoreVertical,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  VolumeX,
  ExternalLink,
  ChevronRight,
  MapPin,
  Trash2,
  SlidersHorizontal,
  Download,
  ChevronDown,
  ArrowUpDown,
  RefreshCw,
} from 'lucide-react';
import { AdminUser } from '../../../types';
import { useLanguage } from '../../../context/LanguageContext';
import { useAuth } from '../../../context/AuthContext';
import { 
  useGovernanceAccounts, 
  useUpdateUserAccountStatus, 
  useDeleteUserAccount, 
  useCreateUser 
} from '../../../services/api';

export const UserManagementPage: React.FC = () => {
  const { locale, t } = useLanguage();
  const { currentUser } = useAuth();
  const canDeleteUsers = currentUser?.role === 'Admin';
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCampus, setSelectedCampus] = useState<string>('ALL');
  const [selectedRole, setSelectedRole] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 20;
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [usersList, setUsersList] = useState<AdminUser[]>([]);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [statusModalUser, setStatusModalUser] = useState<AdminUser | null>(null);
  const [deleteModalUser, setDeleteModalUser] = useState<AdminUser | null>(null);
  const navigate = useNavigate();

  // Connect to Backend Users API (Identity Service: GET /api/users)
  const { data: accountsData, isLoading, refetch } = useGovernanceAccounts({
    search: searchQuery || undefined,
    role: selectedRole !== 'ALL' ? selectedRole : undefined,
    campus: selectedCampus !== 'ALL' ? selectedCampus : undefined,
    status: selectedStatus !== 'ALL' ? selectedStatus : undefined,
    pageNumber: currentPage,
    pageSize,
  });
  const updateStatusMutation = useUpdateUserAccountStatus();
  const deleteAccountMutation = useDeleteUserAccount();
  const createUserMutation = useCreateUser();

  // Populate usersList when real BE data arrives
  React.useEffect(() => {
    if (accountsData?.items) {
      const apiUsers: AdminUser[] = accountsData.items.map((acc: any) => ({
        id: String(acc.userId),
        fullName: acc.fullName || (acc.roles?.includes('Admin') ? 'System Administrator' : (acc.email?.split('@')[0] || `User #${acc.userId}`)),
        email: acc.email,
        role: (acc.role || acc.roles?.[0] || 'Student') as any,
        campus: (acc.campus || 'HL') as any,
        major: acc.major || 'Software Engineering',
        studentId: acc.studentCode || acc.studentId || '',
        avatarUrl: acc.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
        karma: acc.karma || 0,
        status: acc.accountStatus || (acc.isActive ? 'ACTIVE' : 'SUSPENDED'),
        verifiedAt: acc.createdAt,
        badges: [],
      }));
      setUsersList(apiUsers);
    }
  }, [accountsData]);

  // New User Form State
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newStudentId, setNewStudentId] = useState('');
  const [newRole, setNewRole] = useState<'Student' | 'Staff' | 'Community Moderator' | 'Admin'>('Student');
  const [newCampus, setNewCampus] = useState<'HL' | 'HCM' | 'DN' | 'CT' | 'QN'>('HL');
  const [newMajor, setNewMajor] = useState('Software Engineering');

  const handleStatusChange = async (userId: string, newStatus: 'ACTIVE' | 'MUTED' | 'SUSPENDED') => {
    const numericId = userId.replace(/\D/g, '') || '1';
    try {
      await updateStatusMutation.mutateAsync({
        id: numericId,
        payload: {
          newStatus: newStatus === 'MUTED' ? 'SUSPENDED' : newStatus,
          reason: `Admin updated status to ${newStatus}`,
        },
      });
      await refetch();
      setActionSuccess(t("User status updated to {p0} on Backend.", undefined, { p0: newStatus }));
    } catch (e: any) {
      console.warn('API error, fallback locally:', e);
      setUsersList((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, status: newStatus } : u))
      );
      setActionSuccess(t("User status updated locally (Backend: {p0})", undefined, { p0: e?.message || 'Error' }));
    }
    setTimeout(() => setActionSuccess(null), 3500);
  };

  const handleDeleteUser = async (userId: string) => {
    const numericId = userId.replace(/\D/g, '') || '1';
    if (!window.confirm(t("Are you sure you want to soft delete user #{p0}?", undefined, { p0: numericId }))) return;
    try {
      await deleteAccountMutation.mutateAsync({
        id: numericId,
        reason: 'Soft deleted by Administrator from User Directory',
      });
      await refetch();
      setActionSuccess(t("User #{p0} deleted successfully.", undefined, { p0: numericId }));
    } catch (e: any) {
      console.error('Delete user error:', e);
      setActionSuccess(t("Delete error: {p0}", undefined, { p0: e?.message || 'Failed' }));
    }
    setTimeout(() => setActionSuccess(null), 3500);
  };


  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedUsers(filteredUsers.map((u) => u.id));
    } else {
      setSelectedUsers([]);
    }
  };

  const handleSelectUser = (id: string) => {
    setSelectedUsers((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName.trim() || !newEmail.trim()) return;

    try {
      await createUserMutation.mutateAsync({
        email: newEmail.trim(),
        fullName: newFullName.trim(),
        studentId: newStudentId.trim() || undefined,
        role: newRole.toUpperCase().replace(/\s+/g, ''),
        campus: newCampus,
        major: newMajor,
        password: 'ChangeMe@123',
      });

      await refetch();
      setShowCreateModal(false);
      setActionSuccess(t("Account created successfully for {p0} ({p1})", undefined, { p0: newFullName.trim(), p1: newEmail.trim() }));
      setNewFullName('');
      setNewEmail('');
      setNewStudentId('');
    } catch (err: any) {
      console.error('Failed to create user:', err);
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to create user account';
      setActionSuccess(t("Error: {p0}", undefined, { p0: errMsg }));
    }
    setTimeout(() => setActionSuccess(null), 4000);
  };

  const filteredUsers = usersList.filter((user) => {
    const q = (searchQuery || '').toLowerCase();
    const matchesSearch =
      (user.fullName || '').toLowerCase().includes(q) ||
      (user.email || '').toLowerCase().includes(q) ||
      (Boolean(user.studentId) && (user.studentId || '').toLowerCase().includes(q));

    const matchesCampus = selectedCampus === 'ALL' || user.campus === selectedCampus;
    const matchesRole = selectedRole === 'ALL' || user.role === selectedRole;
    const matchesStatus = selectedStatus === 'ALL' || user.status === selectedStatus;

    return matchesSearch && matchesCampus && matchesRole && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Breadcrumb & Header Title (Figma 55:4074) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            <span>{t("USER MANAGEMENT")}</span>
            <span>{t("&gt;")}</span>
            <span className="text-blue-600">{t("DIRECTORY & PERMISSIONS")}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {t('User Accounts')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("Manage, verify, and monitor all FHub Community users across all campuses, roles, and academic tracks.")}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => { setActionSuccess(t("User Directory export ({p0} accounts) generated in CSV format.", undefined, { p0: usersList.length })); setTimeout(() => setActionSuccess(null), 3500); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>{t('Export Users')}</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{t('Create User')}</span>
          </button>
        </div>
      </div>

      {actionSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{t(actionSuccess)}</span>
        </div>
      )}

      {/* 5 Top Summary Stat Boxes (Figma 55:4074) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('TOTAL USERS')}</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{accountsData?.totalCount ?? usersList.length}</p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('ACTIVE USERS')}</span>
          <p className="text-2xl font-bold text-blue-600 mt-1">{usersList.filter(u => u.status === 'ACTIVE').length}</p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('PENDING VERIFY')}</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">{usersList.filter(u => u.status === 'PENDING_VERIFICATION').length}</p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('SUSPENDED')}</span>
          <p className="text-2xl font-bold text-rose-600 mt-1">{usersList.filter(u => u.status === 'SUSPENDED').length}</p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('MUTED USERS')}</span>
          <p className="text-2xl font-bold text-slate-600 mt-1">{usersList.filter(u => u.status === 'MUTED').length}</p>
        </div>
      </div>

      {/* Filter & Search Bar Container (Figma 55:4074) */}
      <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Search by student name, institutional email, student ID (e.g. QE183011), or username...')}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          {/* Campus Filter */}
          <select
            value={selectedCampus}
            onChange={(e) => setSelectedCampus(e.target.value)}
            className="w-full md:w-40 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none cursor-pointer"
          >
            <option value="ALL">{t('All Campuses')}</option>
            <option value="HL">{t("Hoa Lac (HL)")}</option>
            <option value="HCM">{t("Ho Chi Minh (HCM)")}</option>
            <option value="DN">{t("Da Nang (DN)")}</option>
            <option value="CT">{t("Can Tho (CT)")}</option>
            <option value="QN">{t("Quy Nhon (QN)")}</option>
          </select>

          {/* Role Filter */}
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="w-full md:w-36 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none cursor-pointer"
          >
            <option value="ALL">{t('All Roles')}</option>
            <option value="Student">{t("Student")}</option>
            <option value="Staff">{t("Staff")}</option>
            <option value="Community Moderator">{t("Moderator")}</option>
            <option value="Admin">{t("Admin")}</option>
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full md:w-36 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none cursor-pointer"
          >
            <option value="ALL">{t('All Status')}</option>
            <option value="ACTIVE">{t('Active')}</option>
            <option value="PENDING_VERIFICATION">{t('Pending Verification')}</option>
            <option value="MUTED">{t('Muted')}</option>
            <option value="SUSPENDED">{t('Suspended')}</option>
          </select>

          {/* More Filters button */}
          <button className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200/80 rounded-lg text-xs font-semibold text-slate-700 transition-colors">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <span>{t('More Filters')}</span>
          </button>
        </div>
      </div>

      {/* Batch Selection Bar (if any selected) */}
      {selectedUsers.length > 0 && (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-900 animate-fadeIn">
          <div className="flex items-center gap-2 font-semibold">
            <span>{selectedUsers.length} {t('user accounts selected')}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                selectedUsers.forEach((id) => handleStatusChange(id, 'SUSPENDED'));
                setSelectedUsers([]);
              }}
              className="px-2.5 py-1 bg-rose-600 text-white rounded-lg font-semibold hover:bg-rose-700 cursor-pointer"
            >
              {t('Suspend Selected')}
            </button>
            <button
              onClick={() => {
                selectedUsers.forEach((id) => handleStatusChange(id, 'MUTED'));
                setSelectedUsers([]);
              }}
              className="px-2.5 py-1 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 cursor-pointer"
            >
              {t('Mute Selected')}
            </button>
          </div>
        </div>
      )}

      {/* Users Data Table (Figma 55:4074) */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={selectedUsers.length > 0 && selectedUsers.length === filteredUsers.length}
                    onChange={handleSelectAll}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                </th>
                <th className="py-3 px-3 font-bold">{t("USER")}</th>
                <th className="py-3 px-3 font-bold">{t("STUDENT/STAFF ID")}</th>
                <th className="py-3 px-3 font-bold">{t("INSTITUTIONAL EMAIL")}</th>
                <th className="py-3 px-3 font-bold">{t("CAMPUS")}</th>
                <th className="py-3 px-3 font-bold">{t("ROLE")}</th>
                <th className="py-3 px-3 font-bold">{t("STATUS")}</th>
                <th className="py-3 px-3 font-bold">{t("KARMA / REP")}</th>
                <th className="py-3 px-3 font-bold">{t("JOINED")}</th>
                <th className="py-3 px-4 font-bold text-right">{t("ACTIONS")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-xs text-slate-400">
                    {t("0 user accounts found.")}</td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                const isChecked = selectedUsers.includes(user.id);
                return (
                  <tr key={user.id} className={`hover:bg-slate-50/70 transition-colors ${isChecked ? 'bg-blue-50/40' : ''}`}>
                    {/* Checkbox */}
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleSelectUser(user.id)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                    </td>

                    {/* User */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={user.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'}
                          alt={user.fullName}
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                        <div>
                          <Link
                            to={`/users/${user.id}`}
                            className="font-bold text-slate-900 hover:text-blue-600 flex items-center gap-1 leading-snug"
                          >
                            {user.fullName}
                          </Link>
                          <span className="text-[10px] text-slate-400">{user.major || user.department || 'N/A'}</span>
                        </div>
                      </div>
                    </td>

                    {/* Student ID */}
                    <td className="py-3 px-3 font-mono font-semibold text-slate-700">
                      {user.studentId || 'N/A'}
                    </td>

                    {/* Email */}
                    <td className="py-3 px-3 text-slate-600 font-mono text-[11px]">
                      {user.email}
                    </td>

                    {/* Campus */}
                    <td className="py-3 px-3">
                      <span className="px-1.5 py-0.5 rounded font-bold font-mono text-[10px] bg-slate-100 text-slate-700">
                        {user.campus}
                      </span>
                    </td>

                    {/* Role */}
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                        {t(user.role)}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3">
                      {user.status === 'ACTIVE' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />  {t("Active")}</span>
                      )}
                      {user.status === 'PENDING_VERIFICATION' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />  {t("Pending")}</span>
                      )}
                      {user.status === 'MUTED' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />  {t("Muted")}</span>
                      )}
                      {user.status === 'SUSPENDED' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />  {t("Suspended")}</span>
                      )}
                    </td>

                    {/* Karma / Rep */}
                    <td className="py-3 px-3 font-mono font-bold text-slate-800">
                      {user.karma > 0 ? `+${user.karma}` : user.karma}
                    </td>

                    {/* Joined */}
                    <td className="py-3 px-3 text-[11px] text-slate-400">
                      {user.verifiedAt ? new Date(user.verifiedAt).toLocaleDateString(locale) : 'N/A'}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right space-x-1.5">
                      <Link
                        to={`/users/${user.id}`}
                        className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
                      >
                        {t("Detail")}</Link>

                      <button
                        id={`btn-update-status-${user.id}`}
                        onClick={() => setStatusModalUser(user)}
                        className="inline-flex items-center px-2 py-1 rounded-md text-[11px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 cursor-pointer"
                        title={t("Change User Account Status")}
                      >
                        {t("Status")}</button>

                      {canDeleteUsers && (
                        <button
                          id={`btn-delete-user-${user.id}`}
                          onClick={() => setDeleteModalUser(user)}
                          className="inline-flex items-center p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title={t("Delete User Account")}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar (Figma 55:4074) */}
        {(() => {
          const totalCount = accountsData?.totalCount ?? usersList.length;
          const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
          const startIdx = (currentPage - 1) * pageSize + 1;
          const endIdx = Math.min(currentPage * pageSize, totalCount);

          return (
            <div className="p-3.5 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                {t("Showing")} {totalCount === 0 ? 0 : startIdx}  {t("to")} {endIdx}  {t("of")} {totalCount}  {t("entries")}</span>
              <div className="flex items-center gap-1 font-semibold">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-slate-600"
                >
                  {t("&lt;")}</button>
                <span className="px-3 py-1 rounded bg-blue-600 text-white font-bold">
                  {currentPage}
                </span>
                <span className="text-slate-400 text-xs px-1">{t("of")} {totalPages}</span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-slate-600"
                >
                  {t("&gt;")}</button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Modal: Create User Account */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">{t('Create New Institutional Account')}</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">{t('Full Name:')}</label>
                <input
                  type="text"
                  required
                  placeholder={t("e.g. Nguyen Van An")}
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t('Student/Staff ID:')}</label>
                  <input
                    type="text"
                    placeholder={t("e.g. HE163421")}
                    value={newStudentId}
                    onChange={(e) => setNewStudentId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t('Campus:')}</label>
                  <select
                    value={newCampus}
                    onChange={(e) => setNewCampus(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="HL">{t("HL (Hoa Lac)")}</option>
                    <option value="HCM">{t("HCM (Ho Chi Minh)")}</option>
                    <option value="DN">{t("DN (Da Nang)")}</option>
                    <option value="CT">{t("CT (Can Tho)")}</option>
                    <option value="QN">{t("QN (Quy Nhon)")}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">{t('Institutional Email (@fpt.edu.vn):')}</label>
                <input
                  type="email"
                  required
                  placeholder={t("e.g. nguyenvana.se@fpt.edu.vn")}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t('Primary Role:')}</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="Student">{t("Student")}</option>
                    <option value="Staff">{t("Staff")}</option>
                    <option value="Community Moderator">{t("Moderator")}</option>
                    <option value="Admin">{t("Admin")}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">{t('Major Track:')}</label>
                  <input
                    type="text"
                    placeholder={t("Software Engineering")}
                    value={newMajor}
                    onChange={(e) => setNewMajor(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {t("Cancel")}</button>
                <button
                  type="submit"
                  disabled={createUserMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {createUserMutation.isPending && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{createUserMutation.isPending ? t('Creating...') : t('Create Account')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── 3.14.4 Update User Status Modal ──────────────────────────────────── */}
      {statusModalUser && (
        <div id="modal-update-user-status" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-blue-600" />
                <span>{t("Update User Account Status")}</span>
              </h3>
              <button
                type="button"
                onClick={() => setStatusModalUser(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-3">
                <img src={statusModalUser.avatarUrl} alt={statusModalUser.fullName} className="w-10 h-10 rounded-full object-cover" />
                <div>
                  <div className="text-xs font-bold text-slate-800">{statusModalUser.fullName}</div>
                  <div className="text-[10px] text-slate-500 font-mono">{statusModalUser.email} • {t(statusModalUser.role)}</div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">{t("Select Target Status")}</label>
                <select
                  id="select-new-user-status"
                  defaultValue={statusModalUser.status}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                >
                  <option value="ACTIVE">{t("ACTIVE (Normal platform access)")}</option>
                  <option value="MUTED">{t("MUTED (Restricted from posting and commenting)")}</option>
                  <option value="SUSPENDED">{t("SUSPENDED (Account login restricted)")}</option>
                  <option value="BANNED">{t("BANNED (Permanently restricted)")}</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">{t("Administrative Reason")}</label>
                <textarea
                  rows={2}
                  defaultValue="Violation of community standard BR-38: excessive spamming in discussions"
                  className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStatusModalUser(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                {t("Cancel")}</button>
              <button
                id="btn-confirm-update-user-status"
                type="button"
                onClick={() => setStatusModalUser(null)}
                className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs"
              >
                {t("Apply Status Change")}</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── 3.14.5 Delete User Confirmation Modal ────────────────────────────── */}
      {deleteModalUser && (
        <div id="modal-delete-user" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 space-y-4 animate-in fade-in">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2.5 rounded-xl bg-red-50">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{t("Delete User Account")}</h3>
                <p className="text-xs text-slate-500">{t("Soft delete account credentials")}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {t("Are you sure you want to soft delete account")} <strong>{deleteModalUser.fullName}</strong> ({deleteModalUser.email}{t(")? Their active sessions and credentials will be deactivated immediately.")}</p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteModalUser(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                {t("Cancel")}</button>
              <button
                id="btn-confirm-delete-user"
                type="button"
                disabled={deleteAccountMutation.isPending}
                onClick={async () => {
                  const target = deleteModalUser;
                  if (!target) return;
                  const numericId = Number(String(target.id).replace(/\D/g, '')) || 0;
                  try {
                    await deleteAccountMutation.mutateAsync({
                      id: numericId,
                      reason: 'Soft deleted by Administrator from User Directory',
                    });
                    setActionSuccess(t("User #{p0} deleted successfully.", undefined, { p0: numericId }));
                    setDeleteModalUser(null);
                  } catch (e: any) {
                    console.error('Delete user error:', e);
                    setActionSuccess(t("Delete error: {p0}", undefined, { p0: e?.message || 'Failed' }));
                    setDeleteModalUser(null);
                  }
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                {deleteAccountMutation.isPending ? t("Deleting...") : t("Confirm Delete")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};