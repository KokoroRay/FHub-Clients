import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { authApi } from '../../services/api/authApi';
import { Button } from '../../components/common/Button';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

type RouteP = RouteProp<RootStackParamList, 'VerifyOtp'>;
type NavProp = NativeStackNavigationProp<RootStackParamList, 'VerifyOtp'>;

// Màn hình xác thực mã OTP và hoàn tất đăng ký tài khoản (Bước 2/2)
export const VerifyOtpScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteP>();
  const { register } = useAuth();
  const { colors } = useTheme();

  const { fullName, studentCode, email, password, campus } = route.params;

  // State quản lý mã OTP, bộ đếm gửi lại và trạng thái xử lý
  const [otpCode, setOtpCode] = useState('');
  const [countdown, setCountdown] = useState(60);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Đếm ngược thời gian chờ trước khi cho phép gửi lại mã OTP
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  // Gửi lại mã OTP mới tới email đăng ký
  const handleResend = async () => {
    if (countdown > 0 || resending) return;
    setErrorMsg('');
    setResending(true);
    try {
      await authApi.requestRegisterOtp(email);
      setCountdown(60);
      Alert.alert('Đã gửi lại mã OTP', `Vui lòng kiểm tra hộp thư ${email}.`);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Không thể gửi lại mã OTP.'));
    } finally {
      setResending(false);
    }
  };

  // Kiểm tra đủ 6 chữ số OTP và gửi yêu cầu tạo tài khoản
  const handleVerifyAndRegister = async () => {
    setErrorMsg('');
    const cleanOtp = otpCode.trim();
    if (cleanOtp.length < 6) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số mã xác thực OTP.');
      return;
    }

    setLoading(true);
    try {
      await register({
        fullName,
        studentCode,
        email,
        password,
        campus,
        otpCode: cleanOtp,
      });
    } catch (err) {
      setErrorMsg(
        extractApiError(err, 'Mã OTP không chính xác hoặc đã hết hạn. Vui lòng thử lại.')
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
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color={colors.text} />
            <Text style={[styles.backText, { color: colors.text }]}>Chỉnh sửa thông tin</Text>
          </TouchableOpacity>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
              <Feather name="shield" size={26} color={colors.primary} />
            </View>

            <Text style={[styles.title, { color: colors.text }]}>Xác thực mã OTP</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Chúng tôi đã gửi mã xác thực gồm 6 chữ số tới email:
            </Text>
            <Text style={[styles.emailText, { color: colors.primary }]}>{email}</Text>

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

            <TextInput
              style={[
                styles.otpInput,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: errorMsg ? colors.danger : colors.primary,
                  color: colors.text,
                },
              ]}
              placeholder="● ● ● ● ● ●"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              maxLength={6}
              value={otpCode}
              onChangeText={(txt) => setOtpCode(txt.replace(/\D/g, '').slice(0, 6))}
              textAlign="center"
              autoFocus
            />

            <Button
              title="Xác thực & Hoàn tất đăng ký"
              onPress={handleVerifyAndRegister}
              loading={loading}
              size="lg"
              style={{ marginTop: Spacing.sm }}
            />

            <View style={styles.resendRow}>
              <Text style={[styles.resendLabel, { color: colors.textSecondary }]}>
                Chưa nhận được mã?
              </Text>
              <TouchableOpacity
                disabled={countdown > 0 || resending}
                onPress={handleResend}
              >
                <Text
                  style={[
                    styles.resendLink,
                    { color: countdown > 0 ? colors.textMuted : colors.primary },
                  ]}
                >
                  {resending
                    ? ' Đang gửi...'
                    : countdown > 0
                    ? ` Gửi lại sau ${countdown}s`
                    : ' Gửi lại mã OTP'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flexGrow: 1, padding: Spacing.xl },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: Spacing.xl },
  backText: { fontSize: FontSize.body, fontWeight: '600' },
  card: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.xl,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: FontSize.titleLg,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: FontSize.bodySm,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  emailText: {
    fontSize: FontSize.body,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: Spacing.lg,
  },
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
  otpInput: {
    borderWidth: 1.5,
    borderRadius: BorderRadius.sm,
    height: 56,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 10,
    marginBottom: Spacing.md,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.lg,
  },
  resendLabel: { fontSize: FontSize.bodySm },
  resendLink: { fontSize: FontSize.bodySm, fontWeight: '700' },
});
