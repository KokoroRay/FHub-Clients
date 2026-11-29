import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../context/ThemeContext';
import { authApi } from '../../services/api/authApi';
import { taxonomyApi } from '../../services/api/taxonomyApi';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList, 'Register'>;

// Màn hình đăng ký tài khoản sinh viên mới (Bước 1/2: nhập thông tin và gửi OTP)
export const RegisterScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { colors } = useTheme();

  // State quản lý dữ liệu biểu mẫu đăng ký
  const [fullName, setFullName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedCampus, setSelectedCampus] = useState('HL');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Tải danh sách cơ sở đào tạo (campus) từ API
  const { data: campuses = [] } = useQuery({
    queryKey: ['campuses'],
    queryFn: taxonomyApi.getCampuses,
    staleTime: 10 * 60 * 1000,
    retry: 0,
  });

  // Dùng danh sách campus mặc định nếu API chưa trả về dữ liệu
  const campusOptions =
    campuses.length > 0
      ? campuses
      : [
          { id: 1, code: 'HL', name: 'FPTU Hà Nội', isActive: true },
          { id: 2, code: 'HCM', name: 'FPTU TP.HCM', isActive: true },
          { id: 3, code: 'DN', name: 'FPTU Đà Nẵng', isActive: true },
          { id: 4, code: 'CT', name: 'FPTU Cần Thơ', isActive: true },
          { id: 5, code: 'QN', name: 'FPTU Quy Nhơn', isActive: true },
        ];

  // Kiểm tra hợp lệ biểu mẫu, gửi mã OTP và chuyển sang màn hình xác thực OTP
  const handleContinueToOtp = async () => {
    setErrorMsg('');
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();

    if (!cleanName || !cleanEmail || !password) {
      setErrorMsg('Vui lòng điền đầy đủ họ tên, email và mật khẩu.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp.');
      return;
    }

    setLoading(true);
    try {
      await authApi.requestRegisterOtp(cleanEmail);
      navigation.navigate('VerifyOtp', {
        fullName: cleanName,
        studentCode: studentCode.trim() || undefined,
        email: cleanEmail,
        password,
        campus: selectedCampus,
      });
    } catch (err) {
      setErrorMsg(
        extractApiError(err, 'Không thể gửi mã xác thực OTP. Vui lòng kiểm tra lại email.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color={colors.text} />
            <Text style={[styles.backText, { color: colors.text }]}>Quay lại đăng nhập</Text>
          </TouchableOpacity>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.stepBadge, { color: colors.primary }]}>BƯỚC 1 / 2</Text>
            <Text style={[styles.title, { color: colors.text }]}>Tạo tài khoản FHub</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Điền thông tin để nhận mã xác thực OTP qua email.
            </Text>

            {errorMsg ? (
              <View
                style={[
                  styles.errorBox,
                  { backgroundColor: colors.dangerLight, borderColor: colors.danger },
                ]}
              >
                <Feather name="alert-circle" size={16} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>{errorMsg}</Text>
              </View>
            ) : null}

            <Input
              label="Họ và tên *"
              placeholder="Nguyễn Minh Tâm"
              value={fullName}
              onChangeText={setFullName}
              leftIcon={<Feather name="user" size={17} color={colors.textMuted} />}
            />

            <Input
              label="Mã số sinh viên (MSSV)"
              placeholder="Ví dụ: CE181522 / SE172481"
              autoCapitalize="characters"
              value={studentCode}
              onChangeText={setStudentCode}
              leftIcon={<Feather name="credit-card" size={17} color={colors.textMuted} />}
            />

            <Input
              label="Email *"
              placeholder="Nhập email của bạn"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
              leftIcon={<Feather name="mail" size={17} color={colors.textMuted} />}
            />

            {/* Bộ chọn cơ sở đào tạo (Campus) */}
            <View style={styles.campusSection}>
              <Text style={[styles.label, { color: colors.text }]}>Cơ sở đào tạo</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.campusRow}
              >
                {campusOptions.map((c) => {
                  const active = selectedCampus === c.code;
                  return (
                    <TouchableOpacity
                      key={c.code}
                      onPress={() => setSelectedCampus(c.code)}
                      style={[
                        styles.campusChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.campusChipText,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        {c.code}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            <Input
              label="Mật khẩu *"
              placeholder="Tối thiểu 6 ký tự"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              leftIcon={<Feather name="lock" size={17} color={colors.textMuted} />}
            />

            <Input
              label="Xác nhận mật khẩu *"
              placeholder="Nhập lại mật khẩu"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              leftIcon={<Feather name="check-circle" size={17} color={colors.textMuted} />}
            />

            <Button
              title="Tiếp tục & Nhận mã OTP"
              onPress={handleContinueToOtp}
              loading={loading}
              size="lg"
              icon={<Feather name="arrow-right" size={16} color="#FFFFFF" />}
              style={{ marginTop: Spacing.sm }}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: { padding: Spacing.xl },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: Spacing.lg },
  backText: { fontSize: FontSize.body, fontWeight: '600' },
  card: { borderRadius: BorderRadius.md, borderWidth: 1, padding: Spacing.xl },
  stepBadge: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginBottom: 4 },
  title: { fontSize: FontSize.titleLg, fontWeight: '700' },
  subtitle: { fontSize: FontSize.bodySm, marginTop: 4, marginBottom: Spacing.lg, lineHeight: 19 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  errorText: { fontSize: FontSize.bodySm, fontWeight: '500', flex: 1 },
  campusSection: { marginBottom: Spacing.md },
  label: { fontSize: FontSize.bodySm, fontWeight: '600', marginBottom: 6 },
  campusRow: { flexDirection: 'row' },
  campusChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
    marginRight: 8,
  },
  campusChipText: { fontSize: FontSize.bodySm, fontWeight: '700' },
});
