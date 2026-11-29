import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, User as UserIcon, ArrowRight, ArrowLeft, Eye, EyeOff, ShieldCheck, MapPin, CheckCircle2 } from 'lucide-react';
import { campusesApi, authApi } from '../../services/api/adminApi';
import { setPendingRegistration } from './registrationStore';
import { validateFptEmail, FptEmailValidationResult, MAJOR_LETTER_MAP } from '../../utils/fptEmailValidator';

// Biểu thức kiểm tra định dạng họ tên tiếng Việt và mã số sinh viên FPT
const VIETNAMESE_NAME_REGEX = /^[a-zA-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂưăạảấầẩẫậắằẳẵặẹẻẽềềểỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪễệỉịọỏốồổỗộớờởỡợụủứừỬỮỰỲỴÝỶỸửữựỳỵỷỹ\s]{2,50}$/;
const FPT_STUDENT_CODE_REGEX = /^[A-Za-z]{2}\d{4,8}$/;

// Trang đăng ký tài khoản mới bằng Email FPT và chuyển sang bước xác thực OTP
export const EmailRegPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [studentId, setStudentId] = useState('');
  const [campus, setCampus] = useState(() => localStorage.getItem('fhub_selected_campus') || 'HN');
  const [campuses, setCampuses] = useState<Array<{ code: string; name: string }>>([]);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [emailInfo, setEmailInfo] = useState<FptEmailValidationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Tải danh sách cơ sở đào tạo từ API
  useEffect(() => {
    let isMounted = true;
    campusesApi.getCampuses().then((res: any) => {
      const items = res?.items || res || [];
      if (isMounted && Array.isArray(items) && items.length > 0) {
        setCampuses(items.map((c: any) => ({
          code: c.code || c.campusCode,
          name: c.name || c.campusName || c.code,
        })));
      }
    }).catch(() => {});
    return () => { isMounted = false; };
  }, []);

  // Kiểm tra email FPT theo thời gian thực và tự điền MSSV, cơ sở cho khóa K19+
  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (!val.trim()) {
      setEmailInfo(null);
      return;
    }
    const res = validateFptEmail(val);
    setEmailInfo(res);
    if (res.isValid && res.type === 'GMAIL_K19_PLUS' && res.studentCode) {
      setStudentId(res.studentCode);
      if (res.campusCode) setCampus(res.campusCode);
    }
  };

  // Xác thực thông tin đăng ký, yêu cầu mã OTP và lưu tạm thông tin vào bộ nhớ RAM
  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedFullName = fullName.trim();
    if (!trimmedFullName) {
      setErrorMessage(t("Vui lòng nhập Họ và Tên."));
      return;
    }
    if (!VIETNAMESE_NAME_REGEX.test(trimmedFullName)) {
      setErrorMessage(t("Họ và tên không hợp lệ. Vui lòng chỉ nhập chữ cái (tiếng Việt có dấu hoặc không dấu), không bao gồm số và ký tự đặc biệt."));
      return;
    }

    const trimmedStudentId = (studentId.trim() || emailInfo?.studentCode || '').toUpperCase();
    if (!trimmedStudentId) {
      setErrorMessage(t("Vui lòng nhập Mã số sinh viên (MSSV)."));
      return;
    }
    if (!FPT_STUDENT_CODE_REGEX.test(trimmedStudentId)) {
      setErrorMessage(t("Mã số sinh viên (MSSV) không hợp lệ. Định dạng yêu cầu: 2 chữ cái ngành/cơ sở theo sau bởi các chữ số (ví dụ: SE180000, CE190370)."));
      return;
    }

    const emailCheck = validateFptEmail(email);
    if (!emailCheck.isValid) {
      setErrorMessage(emailCheck.error || t("Email không hợp lệ theo quy chế FPT."));
      return;
    }

    if (password.length < 6) {
      setErrorMessage(t("Mật khẩu phải chứa ít nhất 6 ký tự."));
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage(t("Mật khẩu xác nhận không khớp."));
      return;
    }

    if (!agreeTerms) {
      setErrorMessage(t("Vui lòng đồng ý với điều khoản dịch vụ."));
      return;
    }

    setIsLoading(true);
    try {
      // Gửi yêu cầu mã OTP đăng ký tới máy chủ xác thực
      await authApi.requestRegisterOtp(email.trim());

      const regPayload = {
        fullName: fullName.trim(),
        email: email.trim(),
        password: password.trim(),
        studentCode: (studentId.trim() || emailInfo?.studentCode || '').toUpperCase(),
        campus: campus || emailInfo?.campusCode || 'HN',
      };

      // Chỉ lưu thông tin đăng ký (bao gồm mật khẩu) trong RAM, không lưu vào Web Storage hay history.state
      setPendingRegistration(regPayload);
      sessionStorage.removeItem('fhub_pending_reg');

      // Chỉ truyền email qua router state, không truyền mật khẩu
      navigate('/otp-verify?mode=register', { state: { email: regPayload.email } });
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || t("Không thể gửi mã xác thực OTP. Vui lòng thử lại.");
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200/80 p-8 sm:p-10 space-y-6">
        {/* Thanh tiêu đề kèm nút quay lại */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/landing')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#0076D1] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('auth.back', 'Back')}</span>
          </button>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0076D1]" />
            <span className="font-extrabold text-xs text-slate-800">{t("Email Registration")}</span>
          </div>
        </div>

        <div className="text-center space-y-1">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {t('auth.emailRegTitle', 'Email Registration')}
          </h1>
          <p className="text-xs text-slate-500">
            {t('auth.emailRegSubtitle', 'Tạo tài khoản sinh viên FHub mới qua email chính sách trường')}
          </p>
        </div>

        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
            {t(errorMessage)}
          </div>
        )}

        <form onSubmit={handleSendOTP} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('auth.fullNameLabel', 'Họ và Tên *')}
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("Lê Tấn")}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0076D1]/20 focus:border-[#0076D1] transition-all"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('auth.studentIdLabel', 'Mã Số Sinh Viên (MSSV) *')}
              </label>
              <input
                type="text"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value.toUpperCase())}
                placeholder={t("CE190370")}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 uppercase focus:outline-none focus:ring-2 focus:ring-[#0076D1]/20 focus:border-[#0076D1] transition-all"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700">
                {t('auth.emailLabel', 'Email Sinh Viên *')}
              </label>
              <span className="text-[10px] text-slate-400">{t("K18: @fpt.edu.vn • K19+: @gmail.com")}</span>
            </div>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                placeholder={t("TanLT.CE190370@gmail.com")}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0076D1]/20 focus:border-[#0076D1] transition-all"
                required
              />
            </div>
            {emailInfo && (
              <div className="mt-1 text-[11px]">
                {emailInfo.isValid ? (
                  <span className="text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    {emailInfo.type === 'GMAIL_K19_PLUS'
                      ? t("Sinh viên K{p0} • {p1} • Ngành: {p2}", undefined, { p0: emailInfo.cohort, p1: emailInfo.campusName, p2: MAJOR_LETTER_MAP[emailInfo.majorLetter || ''] || 'Kỹ thuật' })
                      : t("Email trường (@fpt.edu.vn / @fe.edu.vn)")}
                  </span>
                ) : (
                  <span className="text-amber-700 font-medium bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60">
                    ⚠️ {emailInfo.error}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('auth.campusLabel', 'Cơ Sở (Campus) *')}
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0076D1]/20 focus:border-[#0076D1] transition-all cursor-pointer"
                >
                  {campuses.length > 0 ? (
                    campuses.map((c) => (
                      <option key={c.code} value={c.code}>{c.code} - {c.name}</option>
                    ))
                  ) : (
                    <>
                      <option value="CT">{t("CT - Cần Thơ")}</option>
                      <option value="HN">{t("HN - Hà Nội")}</option>
                      <option value="HCM">{t("HCM - TP.HCM")}</option>
                      <option value="DN">{t("DN - Đà Nẵng")}</option>
                      <option value="QN">{t("QN - Quy Nhơn")}</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('auth.passwordLabel', 'Mật Khẩu *')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0076D1]/20 focus:border-[#0076D1] transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('auth.confirmPasswordLabel', 'Xác Nhận Mật Khẩu *')}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0076D1]/20 focus:border-[#0076D1] transition-all"
                required
              />
            </div>
          </div>

          <div className="pt-1">
            <label className="flex items-start gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="w-4 h-4 rounded text-[#0076D1] border-slate-300 focus:ring-[#0076D1] mt-0.5"
              />
              <span className="text-[11px] text-slate-600">{t('auth.agreeTerms', 'Tôi đồng ý với Điều khoản dịch vụ và Quy chế cộng đồng FHub.')}</span>
            </label>
          </div>

          {/* Nút gửi thông tin đăng ký và nhận OTP */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-[#0076D1] hover:bg-[#005DA7] transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span>{isLoading ? t('auth.processing', 'ĐANG XỬ LÝ...') : t('auth.submitRegBtn', 'Submit Registration')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
