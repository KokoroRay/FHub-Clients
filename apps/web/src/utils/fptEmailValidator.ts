// Tiện ích kiểm tra hợp lệ và trích xuất siêu dữ liệu email sinh viên Đại học FPT:
// - Khóa K18 trở về trước: dùng email giáo dục @fpt.edu.vn (hoặc @fe.edu.vn cho cán bộ/giảng viên).
// - Khóa K19 trở đi: dùng Gmail theo cấu trúc [Tên][HọLótViếtTắt].[MãSinhViên]@gmail.com (vd: TanLT.CE190370@gmail.com).

// Kết quả kiểm tra và phân tích thông tin từ email FPT
export interface FptEmailValidationResult {
  isValid: boolean;
  type?: 'EDU' | 'GMAIL_K19_PLUS';
  isCohort18OrEarlier?: boolean;
  cohort?: number;
  studentCode?: string;
  campusCode?: string;     // Mã chuẩn trong DB: 'CT', 'HN', 'HCM', 'DN', 'QN'
  campusName?: string;     // Tên tiếng Việt hiển thị
  campusLetter?: string;   // Ký tự đầu của MSSV: 'C', 'H', 'S', 'D', 'Q'
  majorLetter?: string;    // Ký tự thứ 2 của MSSV: 'E', 'B', 'S', etc.
  namePart?: string;       // Phần tên và họ lót trước dấu chấm
  email?: string;
  error?: string;
}

// Bảng ánh xạ ký tự đầu của MSSV sang mã và tên phân hiệu FPT
export const CAMPUS_CODE_MAP: Record<string, { code: string; name: string }> = {
  C: { code: 'CT', name: 'Phân hiệu Cần Thơ (CT)' },
  H: { code: 'HN', name: 'Phân hiệu Hà Nội (HN)' },
  S: { code: 'HCM', name: 'Phân hiệu TP. Hồ Chí Minh (HCM)' },
  D: { code: 'DN', name: 'Phân hiệu Đà Nẵng (DN)' },
  Q: { code: 'QN', name: 'Phân hiệu Quy Nhơn (QN)' },
};

// Bảng ánh xạ ký tự thứ hai của MSSV sang tên khối ngành
export const MAJOR_LETTER_MAP: Record<string, string> = {
  E: 'Kỹ thuật phần mềm (Software Engineering)',
  S: 'An toàn thông tin / Khoa học máy tính',
  A: 'Trí tuệ nhân tạo (AI)',
  B: 'Quản trị kinh doanh & Tài chính',
  C: 'Truyền thông đa phương tiện',
  D: 'Thiết kế mỹ thuật số (Graphic Design)',
  L: 'Ngôn ngữ (Anh / Nhật / Hàn)',
  T: 'Công nghệ thông tin ứng dụng',
};

/**
 * Kiểm tra định dạng email tổng quát hợp lệ (cho phép cả email FPT và email ngoài hệ thống)
 */
export function isValidGeneralEmail(rawEmail: string): boolean {
  const email = (rawEmail || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Kiểm tra người dùng có phải là sinh viên / tài khoản ngoài hệ thống FPT hay không
 */
export function isUserExternal(user: any): boolean {
  if (!user) return false;
  if (user.isExternal === true) return true;
  if (String(user.academicStatus || '').toUpperCase() === 'EXTERNAL') return true;
  return false;
}

/**
 * Validate email và trích xuất thông tin sinh viên FPT
 */
export function validateFptEmail(rawEmail: string): FptEmailValidationResult {
  const email = (rawEmail || '').trim();
  if (!email) {
    return {
      isValid: false,
      error: 'Vui lòng nhập địa chỉ email hợp lệ.',
    };
  }

  // 1. Kiểm tra Email Edu (K18 trở về trước hoặc Cán bộ/Giảng viên/Alumni)
  if (email.endsWith('@fpt.edu.vn') || email.endsWith('@fe.edu.vn')) {
    return {
      isValid: true,
      type: 'EDU',
      isCohort18OrEarlier: true,
      email,
    };
  }

  // 2. Kiểm tra Email Gmail K19+ theo cấu trúc:
  // [TênHoLot].[CampusChar][MajorChar][Cohort>=19][Order4digits]@gmail.com
  // Ví dụ: TanLT.CE190370@gmail.com
  const k19Regex = /^([A-Za-z0-9_-]+)\.([CHSDQchsdq])([A-Za-z])(\d{2})(\d{4})@gmail\.com$/i;
  const match = email.match(k19Regex);

  if (match) {
    const [, namePart, campusCharRaw, majorCharRaw, cohortStr, orderStr] = match;
    const cohort = parseInt(cohortStr, 10);
    const campusChar = campusCharRaw.toUpperCase();
    const majorChar = majorCharRaw.toUpperCase();
    const studentCode = `${campusChar}${majorChar}${cohortStr}${orderStr}`;

    // Kiểm tra khóa: từ K19 trở đi mới được dùng Gmail này
    if (cohort < 19) {
      return {
        isValid: false,
        error: `Khóa K${cohort} (trước K19) bắt buộc phải sử dụng email trường định dạng @fpt.edu.vn theo quy định.`,
      };
    }

    const campusInfo = CAMPUS_CODE_MAP[campusChar] || { code: 'HN', name: 'Phân hiệu Hà Nội (HN)' };

    return {
      isValid: true,
      type: 'GMAIL_K19_PLUS',
      cohort,
      studentCode,
      campusCode: campusInfo.code,
      campusName: campusInfo.name,
      campusLetter: campusChar,
      majorLetter: majorChar,
      namePart,
      email,
    };
  }

  // Nếu là tài khoản Gmail nhưng sai cấu trúc sinh viên K19
  if (email.endsWith('@gmail.com')) {
    return {
      isValid: false,
      error: 'Sinh viên từ K19 trở đi dùng Gmail theo định dạng chuẩn của trường: [Tên][HọLót].[MãSV]@gmail.com (Ví dụ: TanLT.CE190370@gmail.com).',
    };
  }

  return {
    isValid: false,
    error: 'Email không thuộc hệ thống FPT. Vui lòng dùng email @fpt.edu.vn (K18 trở về trước) hoặc mẫu [Ten][HoLot].[MSSV]@gmail.com (K19 trở đi).',
  };
}

/**
 * Trích xuất MSSV từ email trường (@fpt.edu.vn, @fe.edu.vn) hoặc Gmail K19+
 * Ví dụ:
 *  - TamNMCE181522@fpt.edu.vn -> CE181522
 *  - TanLT.CE190370@gmail.com -> CE190370
 *  - thangdqse170123@fe.edu.vn -> SE170123
 */
export function extractStudentIdFromEmail(email: string = ''): string | null {
  if (!email) return null;
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx === -1) return null;
  const username = trimmed.slice(0, atIdx);

  // 1. Dạng chấm: TanLT.CE190370@gmail.com
  const dotMatch = username.match(/\.([A-Za-z]{2}\d{5,8})$/i);
  if (dotMatch) return dotMatch[1].toUpperCase();

  // 2. Dạng liền đuôi: TamNMCE181522@fpt.edu.vn hoặc SE170123
  const endMatch = username.match(/([A-Za-z]{2}\d{5,8})$/i);
  if (endMatch) return endMatch[1].toUpperCase();

  // 3. Quét mọi vị trí trong username
  const anyMatch = username.match(/([A-Za-z]{2}\d{5,8})/i);
  if (anyMatch) return anyMatch[1].toUpperCase();

  return null;
}

/**
 * Trích xuất số khóa (Cohort) từ MSSV hoặc Email
 * Ví dụ: CE181522 -> 18, SE170123 -> 17, TanLT.CE190370@gmail.com -> 19
 */
export function extractCohortFromStudent(studentIdOrEmail: string = ''): number | null {
  if (!studentIdOrEmail) return null;
  const raw = extractStudentIdFromEmail(studentIdOrEmail) || studentIdOrEmail.trim();
  const match = raw.match(/[A-Za-z]{2}(\d{2})/);
  if (!match) return null;
  const cohort = parseInt(match[1], 10);
  return isNaN(cohort) ? null : cohort;
}

/**
 * Tự động xác định người dùng đã tốt nghiệp (Alumni - Cựu sinh viên)
 * dựa trên Khóa học (Cohort) và Năm hiện tại.
 * 
 * Quy tắc:
 * - Khóa K: Năm nhập học = 2004 + K (Ví dụ: K18 nhập học 2022, K17 nhập học 2021).
 * - Chương trình học chuẩn FPT: 4 năm (8-9 học kỳ).
 * - Năm 2026: K18 (2022 + 4 = 2026) đang là sinh viên năm 4, qua năm 2027 mới ra trường.
 * - K17 trở về trước (K17, K16, K15...): tốt nghiệp năm 2025 trở về trước -> Cựu sinh viên (Alumni).
 * - Sau 1 năm (từ 2027 trở đi), K18 tự động trở thành Alumni.
 */
export function isUserAlumni(user: any): boolean {
  if (!user) return false;
  if (isUserExternal(user)) return false;
  if (user.role === 'Alumni') return true;

  const raw = user.studentId || user.email || (typeof user === 'string' ? user : '');
  const cohort = extractCohortFromStudent(raw);
  if (!cohort) return false;

  const currentYear = new Date().getFullYear(); // Ví dụ: 2026
  const enrollmentYear = 2004 + cohort; // K18 -> 2022, K17 -> 2021
  const graduationYear = enrollmentYear + 4; // K18 -> 2026, K17 -> 2025

  return currentYear > graduationYear;
}

// Định dạng ngày hiển thị chuẩn dd/MM/yyyy
export function formatDisplayDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '';
  const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  if (isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

// Ước tính thời gian đọc bài viết dựa trên số từ (tốc độ trung bình 200 từ/phút)
export function calculateReadingTime(content?: string, summary?: string, title?: string): number {
  const fullText = (content && content.trim().length > 0) ? content : `${title || ''} ${summary || ''}`;
  const cleanText = fullText.replace(/<[^>]*>?/gm, '').replace(/[#*`_~[\]()]/g, ' ');
  const words = cleanText.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}
