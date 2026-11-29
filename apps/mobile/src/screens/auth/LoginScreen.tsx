import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { RootStackParamList } from '../../navigation/types';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ||
  '286107558257-opd8v8nqnogitdmkvidvei0h691rpr15.apps.googleusercontent.com';

type GoogleSignInModule = typeof import('@react-native-google-signin/google-signin');

// Tải động module Google Sign-In native để không gây crash khi chạy trên Expo Go
function getGoogleSignInModule(): GoogleSignInModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin') as GoogleSignInModule;
  } catch {
    return null;
  }
}

type NavProp = NativeStackNavigationProp<RootStackParamList, 'Login'>;

// Màn hình đăng nhập tài khoản FHub (Email/Mật khẩu và Google Native Sign-In)
export const LoginScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { login, googleLogin } = useAuth();
  const { colors } = useTheme();

  // State quản lý thông tin đăng nhập và trạng thái xử lý
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Khởi tạo cấu hình Google Sign-In khi màn hình được gắn vào cây giao diện
  useEffect(() => {
    const mod = getGoogleSignInModule();
    if (mod?.GoogleSignin) {
      try {
        mod.GoogleSignin.configure({
          webClientId: GOOGLE_WEB_CLIENT_ID,
          offlineAccess: false,
        });
      } catch {
        // Bỏ qua nếu đang chạy trong Expo Go không có native module
      }
    }
  }, []);

  // Kiểm tra dữ liệu và gửi yêu cầu đăng nhập bằng email/mật khẩu
  const handleLogin = async () => {
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Email hoặc mật khẩu không chính xác.'));
    } finally {
      setLoading(false);
    }
  };

  // Xử lý đăng nhập bằng tài khoản Google native và xác thực ID Token với máy chủ
  const handleGooglePress = async () => {
    setErrorMsg('');
    const mod = getGoogleSignInModule();
    if (!mod?.GoogleSignin) {
      setErrorMsg(
        'Đăng nhập Google Native cần chạy trên bản Android Dev Build / APK (không hỗ trợ Expo Go).'
      );
      return;
    }

    setGoogleLoading(true);
    try {
      await mod.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // Xóa phiên Google cũ để Android luôn hiển thị hộp thoại chọn tài khoản
      try {
        await mod.GoogleSignin.signOut();
      } catch {
        // Chưa từng đăng nhập Google trước đó
      }

      const response = await mod.GoogleSignin.signIn();
      if (!mod.isSuccessResponse(response)) {
        // Người dùng đã hủy chọn tài khoản Google
        return;
      }

      const idToken = response.data?.idToken;
      if (!idToken) {
        setErrorMsg(
          'Không lấy được Google ID Token. Vui lòng kiểm tra cấu hình Android OAuth Client ID (SHA-1) trên Google Cloud Console.'
        );
        return;
      }

      await googleLogin(idToken);
    } catch (err: any) {
      if (mod.isErrorWithCode(err)) {
        if (err.code === mod.statusCodes.SIGN_IN_CANCELLED) {
          return;
        }
        if (err.code === mod.statusCodes.IN_PROGRESS) {
          return;
        }
        if (err.code === mod.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          setErrorMsg('Google Play Services không khả dụng trên thiết bị này.');
          return;
        }
      }
      setErrorMsg(extractApiError(err, 'Đăng nhập Google không thành công. Vui lòng thử lại.'));
    } finally {
      setGoogleLoading(false);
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
          {/* Phần đầu trang thương hiệu */}
          <View style={styles.brandHeader}>
            <View style={[styles.logoBox, { backgroundColor: colors.primaryLight }]}>
              <Image
                source={require('../../../assets/fhub-remove-background.png')}
                style={styles.logoImg}
                resizeMode="contain"
              />
            </View>
            <Text style={[styles.brandTitle, { color: colors.text }]}>FHub Community</Text>
            <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>
              Cộng đồng học thuật & chia sẻ tri thức sinh viên Đại học FPT
            </Text>
          </View>

          {/* Thẻ biểu mẫu đăng nhập */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>Đăng nhập</Text>
            <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
              Sử dụng tài khoản FHub của bạn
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
              label="Email"
              placeholder="Nhập email của bạn"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
              leftIcon={<Feather name="mail" size={17} color={colors.textMuted} />}
            />

            <Input
              label="Mật khẩu"
              placeholder="Nhập mật khẩu của bạn"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              leftIcon={<Feather name="lock" size={17} color={colors.textMuted} />}
              rightIcon={
                <TouchableOpacity onPress={() => setShowPassword((prev) => !prev)}>
                  <Feather
                    name={showPassword ? 'eye-off' : 'eye'}
                    size={17}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              }
            />

            <TouchableOpacity
              style={styles.forgotLink}
              onPress={() => navigation.navigate('ForgotPassword')}
            >
              <Text style={[styles.forgotText, { color: colors.primary }]}>
                Quên mật khẩu?
              </Text>
            </TouchableOpacity>

            <Button
              title="Đăng nhập"
              onPress={handleLogin}
              loading={loading}
              size="lg"
              style={{ marginTop: 4 }}
            />

            {/* Đường phân cách */}
            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>hoặc</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            {/* Nút đăng nhập Google Native */}
            <TouchableOpacity
              activeOpacity={0.82}
              disabled={googleLoading || loading}
              onPress={handleGooglePress}
              style={[
                styles.googleBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: googleLoading || loading ? 0.6 : 1,
                },
              ]}
            >
              {googleLoading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={18} color="#EA4335" />
                  <Text style={[styles.googleText, { color: colors.text }]}>
                    Đăng nhập với Google
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Liên kết chuyển sang đăng ký */}
          <View style={styles.footerRow}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Chưa có tài khoản FHub?
            </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={[styles.footerLink, { color: colors.primary }]}> Đăng ký ngay</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  logoImg: { width: 44, height: 44 },
  brandTitle: {
    fontSize: FontSize.header,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: FontSize.bodySm,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
    maxWidth: 300,
  },
  card: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.xl,
  },
  cardTitle: { fontSize: FontSize.titleLg, fontWeight: '700' },
  cardSub: {
    fontSize: FontSize.bodySm,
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
  forgotLink: {
    alignSelf: 'flex-end',
    marginBottom: Spacing.md,
    marginTop: -4,
  },
  forgotText: { fontSize: FontSize.bodySm, fontWeight: '600' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: Spacing.md,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: FontSize.caption, fontWeight: '600' },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  googleText: { fontSize: FontSize.body, fontWeight: '700' },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.xl,
  },
  footerText: { fontSize: FontSize.body },
  footerLink: { fontSize: FontSize.body, fontWeight: '700' },
});
