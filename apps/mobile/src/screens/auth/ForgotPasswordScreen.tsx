import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { authApi } from '../../services/api/authApi';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

// Màn hình khôi phục mật khẩu theo quy trình 2 bước (gửi yêu cầu OTP -> đặt lại mật khẩu)
export const ForgotPasswordScreen: React.FC = () => {
  const navigation = useNavigation();
  const { colors } = useTheme();

  // State quản lý bước hiện tại và dữ liệu biểu mẫu khôi phục
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Bước 1: Kiểm tra email và gửi yêu cầu mã khôi phục mật khẩu
  const handleRequest = async () => {
    setErrorMsg('');
    if (!email.trim()) {
      setErrorMsg('Vui lòng nhập email tài khoản FHub.');
      return;
    }
    setLoading(true);
    try {
      await authApi.requestPasswordRecovery(email.trim());
      setStep('reset');
      Alert.alert('Đã gửi yêu cầu', 'Vui lòng kiểm tra email để lấy mã khôi phục mật khẩu.');
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Không thể gửi yêu cầu khôi phục mật khẩu.'));
    } finally {
      setLoading(false);
    }
  };

  // Bước 2: Xác thực mã khôi phục và cập nhật mật khẩu mới
  const handleReset = async () => {
    setErrorMsg('');
    if (!resetToken.trim() || newPassword.length < 6) {
      setErrorMsg('Vui lòng nhập mã khôi phục và mật khẩu mới (tối thiểu 6 ký tự).');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword(email.trim(), resetToken.trim(), newPassword);
      Alert.alert('Thành công', 'Mật khẩu đã được đặt lại. Vui lòng đăng nhập lại.', [
        { text: 'Đăng nhập', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Không thể đặt lại mật khẩu.'));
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
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color={colors.text} />
            <Text style={[styles.backText, { color: colors.text }]}>Quay lại</Text>
          </TouchableOpacity>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.text }]}>Khôi phục mật khẩu</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {step === 'request'
                ? 'Nhập email đã đăng ký để nhận mã đặt lại mật khẩu.'
                : 'Nhập mã khôi phục vừa nhận trong email và mật khẩu mới.'}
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
              editable={step === 'request'}
              value={email}
              onChangeText={setEmail}
              leftIcon={<Feather name="mail" size={17} color={colors.textMuted} />}
            />

            {step === 'reset' && (
              <>
                <Input
                  label="Mã khôi phục (Token / OTP)"
                  placeholder="Nhập mã từ email"
                  value={resetToken}
                  onChangeText={setResetToken}
                  leftIcon={<Feather name="key" size={17} color={colors.textMuted} />}
                />
                <Input
                  label="Mật khẩu mới"
                  placeholder="Tối thiểu 6 ký tự"
                  secureTextEntry
                  value={newPassword}
                  onChangeText={setNewPassword}
                  leftIcon={<Feather name="lock" size={17} color={colors.textMuted} />}
                />
              </>
            )}

            <Button
              title={step === 'request' ? 'Gửi mã khôi phục' : 'Đặt lại mật khẩu'}
              onPress={step === 'request' ? handleRequest : handleReset}
              loading={loading}
              size="lg"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.xl },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: Spacing.lg },
  backText: { fontSize: FontSize.body, fontWeight: '600' },
  card: { borderRadius: BorderRadius.md, borderWidth: 1, padding: Spacing.xl },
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
});
