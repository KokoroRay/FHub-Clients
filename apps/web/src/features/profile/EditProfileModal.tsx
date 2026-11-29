import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { X, Upload, CheckCircle2, Shield, Loader2, ChevronDown, Image as ImageIcon } from 'lucide-react';
import { profileApi } from '../../services/api/studentApi';
import { contentMediaApi } from '../../services/api/contentApi';
import { IMAGE_ACCEPT, normalizeMediaUrl, validateImage } from '../../utils/mediaUtils';

// Danh sách cơ sở/phân hiệu FPT University dùng cho dropdown chọn campus
export const CAMPUS_OPTIONS = [
  { id: 1, code: 'HN', name: 'Trường Đại học FPT - Hà Nội (Hòa Lạc)' },
  { id: 2, code: 'HCM', name: 'Trường Đại học FPT - TP. Hồ Chí Minh' },
  { id: 3, code: 'DN', name: 'Trường Đại học FPT - Đà Nẵng' },
  { id: 4, code: 'CT', name: 'Trường Đại học FPT - Cần Thơ' },
  { id: 5, code: 'QN', name: 'Trường Đại học FPT - Quy Nhơn' },
];

// Danh sách ngành học chính tại FPT University
export const MAJOR_OPTIONS = [
  { id: 1, code: 'IT', name: 'Công nghệ thông tin (IT)' },
  { id: 2, code: 'CS', name: 'Khoa học máy tính (CS)' },
  { id: 3, code: 'BA', name: 'Quản trị kinh doanh (BA)' },
  { id: 4, code: 'MC', name: 'Công nghệ truyền thông (MC)' },
  { id: 5, code: 'LAW', name: 'Luật kinh tế (LAW)' },
  { id: 6, code: 'EN', name: 'Ngôn ngữ Anh (EN)' },
  { id: 7, code: 'JP', name: 'Ngôn ngữ Nhật (JP)' },
  { id: 8, code: 'KR', name: 'Ngôn ngữ Hàn Quốc (KR)' },
  { id: 9, code: 'CN', name: 'Ngôn ngữ Trung Quốc (CN)' },
];

// Danh sách chuyên ngành hẹp ánh xạ theo từng mã ngành học
export const SPECIALIZATION_OPTIONS: Record<string, Array<{ id: number; code: string; name: string }>> = {
  IT: [
    { id: 1, code: 'SE', name: 'Kỹ thuật phần mềm' },
    { id: 2, code: 'AI', name: 'Trí tuệ nhân tạo' },
    { id: 3, code: 'IA', name: 'An toàn thông tin' },
    { id: 4, code: 'IS', name: 'Hệ thống thông tin' },
    { id: 5, code: 'IC', name: 'Thiết kế vi mạch bán dẫn' },
    { id: 6, code: 'AS', name: 'Công nghệ ô tô số' },
    { id: 7, code: 'DS', name: 'Khoa học dữ liệu ứng dụng' },
    { id: 8, code: 'GD', name: 'Thiết kế đồ họa & Mỹ thuật số' },
    { id: 9, code: 'RA', name: 'Robot & Trí tuệ nhân tạo' },
    { id: 10, code: 'IT', name: 'Công nghệ thông tin chung' },
  ],
  CS: [
    { id: 11, code: 'CS-AI', name: 'Trí tuệ nhân tạo & Khoa học dữ liệu' },
    { id: 12, code: 'CS-SEC', name: 'An ninh mạng & An toàn số' },
  ],
  BA: [
    { id: 13, code: 'DM', name: 'Digital Marketing' },
    { id: 14, code: 'IB', name: 'Kinh doanh quốc tế' },
    { id: 15, code: 'EC', name: 'Thương mại điện tử' },
    { id: 16, code: 'BBA', name: 'Quản trị kinh doanh' },
    { id: 17, code: 'HM', name: 'Quản trị khách sạn' },
    { id: 18, code: 'TM', name: 'Quản trị dịch vụ du lịch & lữ hành' },
    { id: 19, code: 'SCM', name: 'Logistics & Quản lý chuỗi cung ứng' },
    { id: 20, code: 'BA-DA', name: 'Phân tích kinh doanh' },
    { id: 21, code: 'FIN', name: 'Fintech (Công nghệ tài chính)' },
    { id: 22, code: 'CF', name: 'Tài chính doanh nghiệp' },
    { id: 23, code: 'SF', name: 'Tài chính thông minh' },
    { id: 24, code: 'BF', name: 'Tài chính ngân hàng' },
    { id: 25, code: 'EEM', name: 'Quản trị giải trí & sự kiện' },
    { id: 26, code: 'CXM', name: 'Quản trị trải nghiệm khách hàng' },
    { id: 27, code: 'PM', name: 'Quản trị thu mua' },
  ],
  MC: [
    { id: 28, code: 'MMC', name: 'Truyền thông đa phương tiện' },
    { id: 29, code: 'PR', name: 'Quan hệ công chúng' },
    { id: 30, code: 'IMC', name: 'Truyền thông Marketing tích hợp' },
    { id: 31, code: 'BC', name: 'Truyền thông thương hiệu' },
  ],
  LAW: [
    { id: 32, code: 'EL', name: 'Luật kinh tế' },
    { id: 33, code: 'ITL', name: 'Luật thương mại quốc tế' },
  ],
  EN: [
    { id: 34, code: 'EN-GEN', name: 'Ngôn ngữ Anh' },
    { id: 35, code: 'EN-BUS', name: 'Tiếng Anh thương mại' },
  ],
  JP: [
    { id: 36, code: 'JP-GEN', name: 'Ngôn ngữ Nhật' },
    { id: 37, code: 'JP-BUS', name: 'Tiếng Nhật thương mại' },
  ],
  KR: [
    { id: 38, code: 'KR-GEN', name: 'Ngôn ngữ Hàn Quốc' },
    { id: 39, code: 'KR-BUS', name: 'Tiếng Hàn thương mại' },
  ],
  CN: [
    { id: 40, code: 'CN-GEN', name: 'Ngôn ngữ Trung Quốc' },
    { id: 41, code: 'CN-BUS', name: 'Tiếng Trung thương mại' },
  ],
};

// Props của modal chỉnh sửa thông tin cá nhân và học thuật
interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess: (updatedData: any) => void;
  initialData: {
    fullName: string;
    email: string;
    campus: string;
    campusId?: number;
    campusCode?: string;
    major: string;
    majorId?: number;
    majorCode?: string;
    specialization?: string;
    specializationId?: number;
    specializationCode?: string;
    bio: string;
    interests: string[];
    avatarUrl?: string;
    coverUrl?: string;
  };
}

// Modal chỉnh sửa hồ sơ cá nhân: ảnh bìa, avatar, họ tên, cơ sở, ngành/chuyên ngành, bio và sở thích
export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  onClose,
  onSaveSuccess,
  initialData,
}) => {
  const { t } = useLanguage();
  const { updateUser } = useAuth();
  if (!isOpen) return null;

  const [fullName, setFullName] = useState(initialData.fullName);

  // 1. Xác định mã cơ sở (campus) ban đầu từ id, code hoặc tên hiển thị
  const initialCampusCode = (() => {
    if (initialData.campusId) {
      const found = CAMPUS_OPTIONS.find((c) => c.id === Number(initialData.campusId));
      if (found) return found.code;
    }
    if (initialData.campusCode) {
      const target = initialData.campusCode.toUpperCase();
      const found = CAMPUS_OPTIONS.find((c) => c.code.toUpperCase() === target);
      if (found) return found.code;
    }
    if (initialData.campus) {
      const target = initialData.campus.toLowerCase();
      const found = CAMPUS_OPTIONS.find((c) => c.code.toLowerCase() === target || c.name.toLowerCase().includes(target) || target.includes(c.name.toLowerCase()));
      if (found) return found.code;
    }
    return 'HN';
  })();
  const [campus, setCampus] = useState(initialCampusCode);

  // 2. Xác định mã ngành học (major) ban đầu, bao gồm fallback suy ngược từ chuyên ngành hẹp
  const initialMajorCode = (() => {
    if (initialData.majorId) {
      const found = MAJOR_OPTIONS.find((m) => m.id === Number(initialData.majorId));
      if (found) return found.code;
    }
    if (initialData.majorCode) {
      const target = initialData.majorCode.toUpperCase();
      const found = MAJOR_OPTIONS.find((m) => m.code.toUpperCase() === target);
      if (found) return found.code;
    }
    if (initialData.major) {
      const target = initialData.major.toLowerCase();
      const found = MAJOR_OPTIONS.find((m) => m.code.toLowerCase() === target || m.name.toLowerCase().includes(target) || target.includes(m.name.toLowerCase()));
      if (found) return found.code;
      for (const [mCode, specs] of Object.entries(SPECIALIZATION_OPTIONS)) {
        if (specs.some((s) => s.code.toLowerCase() === target || s.name.toLowerCase().includes(target) || target.includes(s.name.toLowerCase()))) {
          return mCode;
        }
      }
    }
    return 'IT';
  })();
  const [major, setMajor] = useState(initialMajorCode);

  // 3. Xác định mã chuyên ngành hẹp (specialization) ban đầu tương ứng với ngành đã chọn
  const currentSpecializations = SPECIALIZATION_OPTIONS[major] || SPECIALIZATION_OPTIONS.IT;
  const initialSpecCode = (() => {
    if (initialData.specializationId) {
      const targetId = Number(initialData.specializationId);
      const found = currentSpecializations.find((s) => s.id === targetId);
      if (found) return found.code;
    }
    if (initialData.specializationCode) {
      const target = initialData.specializationCode.toUpperCase();
      const found = currentSpecializations.find((s) => s.code.toUpperCase() === target);
      if (found) return found.code;
    }
    if (initialData.specialization) {
      const target = initialData.specialization.toLowerCase();
      const found = currentSpecializations.find((s) => s.code.toLowerCase() === target || s.name.toLowerCase().includes(target) || target.includes(s.name.toLowerCase()));
      if (found) return found.code;
    }
    if (initialData.major) {
      const target = initialData.major.toLowerCase();
      const found = currentSpecializations.find((s) => s.code.toLowerCase() === target || target.includes(s.code.toLowerCase()) || s.name.toLowerCase().includes(target) || target.includes(s.name.toLowerCase()));
      if (found) return found.code;
    }
    return currentSpecializations[0]?.code || 'SE';
  })();
  const [specialization, setSpecialization] = useState(initialSpecCode);

  const [bio, setBio] = useState(initialData.bio);
  const [interests, setInterests] = useState<string[]>(initialData.interests || ['Programming', 'Web Development', 'Software Engineering']);
  const [newInterest, setNewInterest] = useState('');

  // State ảnh đại diện (Avatar)
  const [photoPreview, setPhotoPreview] = useState(normalizeMediaUrl(initialData.avatarUrl) || '');
  const [uploadedAvatarUrl, setUploadedAvatarUrl] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // State ảnh bìa (Cover image)
  const [coverPreview, setCoverPreview] = useState(normalizeMediaUrl(initialData.coverUrl) || '');
  const [uploadedCoverUrl, setUploadedCoverUrl] = useState<string | null>(null);
  const [isUploadingCover, setIsUploadingCover] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Thêm chủ đề/kỹ năng quan tâm mới sau khi kiểm tra trùng lặp
  const handleAddInterest = () => {
    const clean = newInterest.trim();
    if (!clean) return;
    if (interests.some((it) => it.toLowerCase() === clean.toLowerCase())) {
      setErrorMessage(t('profile.interestDuplicate', 'Chủ đề hoặc kỹ năng này đã tồn tại trong danh sách.'));
      return;
    }
    setInterests((prev) => [...prev, clean]);
    setNewInterest('');
    setErrorMessage(null);
  };

  // Xóa một chủ đề quan tâm khỏi danh sách
  const handleRemoveInterest = (tag: string) => {
    setInterests((prev) => prev.filter((t) => t !== tag));
  };

  // Validate và tải ảnh đại diện (tối đa 5MB) lên media service
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      validateImage(file, 5);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Ảnh không hợp lệ');
      return;
    }

    setIsUploadingPhoto(true);
    setErrorMessage(null);
    const localUrl = URL.createObjectURL(file);
    setPhotoPreview(localUrl);

    try {
      const uploadedMedia = await contentMediaApi.uploadMedia(file, 'AVATAR');
      const finalUrl = uploadedMedia.publicUrl;
      if (!finalUrl) throw new Error('Không nhận được URL ảnh từ server');
      setUploadedAvatarUrl(finalUrl);
      setPhotoPreview(normalizeMediaUrl(finalUrl));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('Không tải được ảnh lên. Vui lòng thử lại.'));
      setPhotoPreview(normalizeMediaUrl(initialData.avatarUrl) || '');
    } finally {
      URL.revokeObjectURL(localUrl);
      setIsUploadingPhoto(false);
    }
  };

  // Gỡ ảnh đại diện hiện tại
  const handleRemovePhoto = () => {
    setPhotoPreview('');
    setUploadedAvatarUrl('');
  };

  // Validate và tải ảnh bìa (tối đa 10MB) lên media service
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      validateImage(file, 10);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Ảnh không hợp lệ');
      return;
    }

    setIsUploadingCover(true);
    setErrorMessage(null);
    const localUrl = URL.createObjectURL(file);
    setCoverPreview(localUrl);

    try {
      const uploadedMedia = await contentMediaApi.uploadMedia(file, 'GENERAL');
      const finalUrl = uploadedMedia.publicUrl;
      if (!finalUrl) throw new Error('Không nhận được URL ảnh bìa từ server');
      setUploadedCoverUrl(finalUrl);
      setCoverPreview(normalizeMediaUrl(finalUrl));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('Không tải được ảnh bìa. Vui lòng thử lại.'));
      setCoverPreview(normalizeMediaUrl(initialData.coverUrl) || '');
    } finally {
      URL.revokeObjectURL(localUrl);
      setIsUploadingCover(false);
    }
  };

  // Gỡ ảnh bìa hiện tại
  const handleRemoveCover = () => {
    setCoverPreview('');
    setUploadedCoverUrl('');
  };

  // Cập nhật ngành học và tự chọn chuyên ngành hẹp đầu tiên tương ứng
  const handleMajorChange = (newMajor: string) => {
    setMajor(newMajor);
    const specs = SPECIALIZATION_OPTIONS[newMajor] || [];
    if (specs.length > 0) {
      setSpecialization(specs[0].code);
    }
  };

  // Lưu song song thông tin cá nhân và học thuật, sau đó đồng bộ AuthContext
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingPhoto || isUploadingCover || isSaving || showSuccessToast) return;
    if (!fullName.trim()) {
      setErrorMessage(t('profileEditModal.errorFullNameEmpty', 'Họ và tên không được để trống.'));
      return;
    }
    setErrorMessage(null);

    const campusObj = CAMPUS_OPTIONS.find((c) => c.code === campus);
    const majorObj = MAJOR_OPTIONS.find((m) => m.code === major);
    const specObj = currentSpecializations.find((s) => s.code === specialization);

    setIsSaving(true);
    const savedPhoto = uploadedAvatarUrl ?? (photoPreview.startsWith('blob:') ? '' : photoPreview);
    const avatarUrl = savedPhoto ? new URL(savedPhoto, window.location.origin).href : '';

    const savedCover = uploadedCoverUrl ?? (coverPreview.startsWith('blob:') ? '' : coverPreview);

    try {
      const results = await Promise.allSettled([
        profileApi.updatePersonalInfo({
          fullName: fullName.trim(),
          bio: bio.trim(),
          avatarUrl,
          coverUrl: savedCover,
        }),
        profileApi.updateAcademicInfo({
          campusId: campusObj?.id ?? 1,
          majorId: majorObj?.id ?? 1,
          specializationId: specObj?.id ?? 1,
        }),
      ]);
      const failed = results.find((result) => result.status === 'rejected');
      if (failed?.status === 'rejected') throw failed.reason;
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('Không lưu được hồ sơ. Vui lòng thử lại.'));
      return;
    } finally {
      setIsSaving(false);
    }

    const displayMajor = specObj?.name ? `${specObj.name} (${specObj.code})` : (majorObj?.name || major);
    setShowSuccessToast(true);
    updateUser({
      fullName: fullName.trim(),
      campus: (campusObj?.code || campus) as any,
      major: displayMajor,
      ...(avatarUrl ? { avatarUrl } : {}),
    });
    setTimeout(() => {
      onSaveSuccess({
        fullName: fullName.trim(),
        campus: campusObj?.name || campus,
        campusId: campusObj?.id,
        campusCode: campusObj?.code,
        major: displayMajor,
        majorId: majorObj?.id,
        majorCode: majorObj?.code,
        specialization: specObj?.name || specialization,
        specializationId: specObj?.id,
        specializationCode: specObj?.code,
        bio: bio.trim(),
        interests,
        avatarUrl,
        coverUrl: savedCover,
      });
      setShowSuccessToast(false);
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
      <div 
        className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-2xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Tiêu đề Modal */}
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between z-10">
          <div>
            <h2 className="text-lg font-bold text-[#181C22]">{t('profileEditModal.title', 'Chỉnh sửa hồ sơ cá nhân')}</h2>
            <p className="text-xs text-slate-500">
              {t('profileEditModal.subtitle', 'Cập nhật thông tin cá nhân và học thuật hiển thị trên toàn hệ thống FHub.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thông báo lưu thành công */}
        {showSuccessToast && (
          <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-emerald-800 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{t('profileEditModal.successToast', 'Hồ sơ đã được cập nhật thành công và đồng bộ với hệ thống!')}</span>
          </div>
        )}

        {/* Thông báo lỗi */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-rose-800 text-xs font-semibold">
            <X className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{t(errorMessage)}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Khu vực ảnh bìa (Cover Image) */}
          <div className="pb-4 border-b border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#0076D1]" />
                  <span>{t('profileEditModal.coverTitle', 'Ảnh bìa (Cover Image)')}</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  {t('profileEditModal.coverDesc', 'Tỷ lệ khuyến nghị 16:9 hoặc ảnh ngang, tối đa 10MB.')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-[#0076D1] hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploadingCover ? t('profileEditModal.uploadingCover', 'Đang tải...') : t('profileEditModal.uploadCover', 'Tải ảnh bìa')}</span>
                  <input type="file" accept={IMAGE_ACCEPT} className="hidden" disabled={isUploadingCover || isSaving} onChange={handleCoverUpload} />
                </label>
                {coverPreview && (
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    disabled={isUploadingCover || isSaving}
                    className="px-2.5 py-1.5 text-red-600 hover:bg-red-50 rounded-lg text-xs font-semibold transition-colors"
                  >{t('Gỡ')}</button>
                )}
              </div>
            </div>

            {/* Khung xem trước ảnh bìa */}
            <div className="relative w-full h-28 sm:h-36 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
              {coverPreview ? (
                <img src={normalizeMediaUrl(coverPreview)} alt="Cover preview" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-r from-blue-600 via-sky-600 to-indigo-700 flex items-center justify-center text-white/50 text-xs font-medium">
                  {t('Chưa có ảnh bìa tùy chỉnh (Sử dụng ảnh nền mặc định FHub)')}
                </div>
              )}
              {isUploadingCover && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-white animate-spin" />
                </div>
              )}
            </div>
          </div>

          {/* Khu vực ảnh đại diện (Avatar) */}
          <div className="flex items-start gap-4 pb-4 border-b border-slate-100">
            <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#0076D1] to-sky-400 flex items-center justify-center text-white font-bold text-xl overflow-hidden shadow-xs shrink-0">
              {photoPreview ? (
                <img src={normalizeMediaUrl(photoPreview)} alt={t("Avatar")} className="w-full h-full object-cover" />
              ) : (
                fullName.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase() || 'FU'
              )}
              {isUploadingPhoto && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-white animate-spin" />
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold text-slate-800">{t('profileEditModal.avatarTitle', 'Ảnh đại diện (Avatar)')}</h3>
              <p className="text-[11px] text-slate-500">
                {t('profileEditModal.avatarDesc', 'PNG, JPG hoặc WebP tối đa 5MB. Ảnh đại diện rõ nét giúp bạn bè và giảng viên dễ nhận biết bạn trong thảo luận.')}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-[#0076D1] hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploadingPhoto ? t('profileEditModal.uploadingPhoto', 'Đang tải lên...') : t('profileEditModal.uploadNewPhoto', 'Tải ảnh mới')}</span>
                  <input type="file" accept={IMAGE_ACCEPT} className="hidden" disabled={isUploadingPhoto || isSaving} onChange={handlePhotoUpload} />
                </label>
                {photoPreview && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    disabled={isUploadingPhoto || isSaving}
                    className="px-3 py-1.5 text-red-600 hover:bg-red-50 border border-transparent rounded-lg text-xs font-semibold transition-colors"
                  >{t('profileEditModal.removePhoto', 'Gỡ ảnh')}</button>
                )}
              </div>
            </div>
          </div>

          {/* Họ và tên */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('profileEditModal.fullNameLabel', 'HỌ VÀ TÊN')} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0076D1]"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              {t('profileEditModal.fullNameHelp', 'Họ tên hiển thị công khai trên các câu hỏi Q&A, bài viết và đánh giá môn học.')}
            </p>
          </div>

          {/* Email học thuật (khóa theo tài khoản FPT SSO) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                {t('profileEditModal.emailLabel', 'EMAIL HỌC THUẬT FPT')}
              </label>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                <Shield className="w-3 h-3 text-emerald-600" />
                {t('profileEditModal.ssoVerified', 'Xác thực FPT SSO')}
              </span>
            </div>
            <input
              type="email"
              disabled
              value={initialData.email}
              className="w-full px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              {t('profileEditModal.emailHelp', 'Email trường cấp được liên kết trực tiếp với tài khoản SSO và không thể chỉnh sửa.')}
            </p>
          </div>

          {/* Thông tin học thuật: Cơ sở, Ngành học và Chuyên ngành hẹp */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Chọn cơ sở / phân hiệu */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('profileEditModal.campusLabel', 'CƠ SỞ / PHÂN HIỆU')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="w-full appearance-none px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0076D1] cursor-pointer"
                >
                  {CAMPUS_OPTIONS.map((c) => (
                    <option key={c.id} value={c.code}>
                      {t(c.name)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* Chọn ngành học */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('profileEditModal.majorLabel', 'NGÀNH HỌC')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={major}
                  onChange={(e) => handleMajorChange(e.target.value)}
                  className="w-full appearance-none px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0076D1] cursor-pointer"
                >
                  {MAJOR_OPTIONS.map((m) => (
                    <option key={m.id} value={m.code}>
                      {t(m.name)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* Chọn chuyên ngành hẹp */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('profileEditModal.specializationLabel', 'CHUYÊN NGÀNH HẸP')}
              </label>
              <div className="relative">
                <select
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="w-full appearance-none px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0076D1] cursor-pointer"
                >
                  {currentSpecializations.map((s) => (
                    <option key={s.id} value={s.code}>
                      {t(s.name)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Tiểu sử bản thân (giới hạn 300 ký tự) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                {t('profileEditModal.bioLabel', 'TIỂU SỬ BẢN THÂN (BIO)')}
              </label>
              <span className={`text-[11px] font-mono ${bio.length > 300 ? 'text-red-600 font-bold' : 'text-slate-400'}`}>
                {bio.length} / 300
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={t('profileEditModal.bioPlaceholder', 'Sinh viên FPT đam mê lập trình, kiến trúc hệ thống và công nghệ mới...')}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0076D1] resize-none"
            />
            <p className="text-[11px] text-slate-400 mt-0.5">
              {t('profileEditModal.bioHelp', 'Đoạn giới thiệu ngắn xuất hiện trên thẻ tác giả của bạn trong các câu hỏi và bài viết.')}
            </p>
          </div>

          {/* Danh sách chủ đề & kỹ năng quan tâm */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('profileEditModal.interestsLabel', 'CHỦ ĐỀ & KỸ NĂNG QUAN TÂM')}
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {interests.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-[#0076D1] border border-blue-200"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveInterest(tag)}
                    className="p-0.5 text-blue-400 hover:text-red-600 rounded-full hover:bg-blue-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newInterest}
                onChange={(e) => setNewInterest(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddInterest())}
                placeholder={t('profileEditModal.interestPlaceholder', '+ Thêm chủ đề (nhấn Enter)...')}
                className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0076D1]"
              />
              <button
                type="button"
                onClick={handleAddInterest}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >{t('profileEditModal.addInterestBtn', 'Thêm')}</button>
            </div>
          </div>

          {/* Nút hành động Hủy / Lưu */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
            >{t('profileEditModal.cancelBtn', 'Hủy bỏ')}</button>
            <button
              type="submit"
              disabled={isUploadingPhoto || isUploadingCover || isSaving || showSuccessToast}
              className="px-5 py-2 text-xs font-bold text-white bg-[#0076D1] hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >{t('profileEditModal.saveBtn', 'Lưu thay đổi')}</button>
          </div>
        </form>
      </div>
    </div>
  );
};
