import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import { MainTabNavigator } from './MainTabNavigator';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { VerifyOtpScreen } from '../screens/auth/VerifyOtpScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { SearchScreen } from '../screens/search/SearchScreen';
import { CourseDetailScreen } from '../screens/courses/CourseDetailScreen';
import { QuestionDetailScreen } from '../screens/discussions/QuestionDetailScreen';
import { AskQuestionScreen } from '../screens/discussions/AskQuestionScreen';
import { ArticleDetailScreen } from '../screens/resources/ArticleDetailScreen';
import { CreateArticleScreen } from '../screens/resources/CreateArticleScreen';
import { SeriesDetailScreen } from '../screens/resources/SeriesDetailScreen';
import { WorkflowDetailScreen } from '../screens/resources/WorkflowDetailScreen';
import { CreateWorkflowScreen } from '../screens/resources/CreateWorkflowScreen';
import { StudyMaterialDetailScreen } from '../screens/resources/StudyMaterialDetailScreen';
import { AddMaterialScreen } from '../screens/resources/AddMaterialScreen';
import { CreateReviewScreen } from '../screens/resources/CreateReviewScreen';
import { ReputationRulesScreen } from '../screens/profile/ReputationRulesScreen';
import { DirectMessagesScreen } from '../screens/messages/DirectMessagesScreen';
import { ChatDetailScreen } from '../screens/messages/ChatDetailScreen';
import { SupportTicketListScreen } from '../screens/tickets/SupportTicketListScreen';
import { SupportTicketDetailScreen } from '../screens/tickets/SupportTicketDetailScreen';
import { CreateTicketScreen } from '../screens/tickets/CreateTicketScreen';
import { BookmarksScreen } from '../screens/profile/BookmarksScreen';
import { SettingsScreen } from '../screens/profile/SettingsScreen';
import { EditProfileScreen } from '../screens/profile/EditProfileScreen';
import { UserWallScreen } from '../screens/profile/UserWallScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';

// Khởi tạo Native Stack Navigator gốc của ứng dụng
const Stack = createNativeStackNavigator<RootStackParamList>();

// Bộ điều hướng gốc: hiển thị màn hình splash khi kiểm tra phiên, sau đó rẽ nhánh Auth hoặc Main
export const AppNavigator: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { colors } = useTheme();

  // Màn hình chờ khi đang khôi phục trạng thái đăng nhập từ AsyncStorage
  if (isLoading) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.background }]}>
        <Image
          source={require('../../assets/fhub-remove-background.png')}
          style={styles.splashLogo}
          resizeMode="contain"
        />
        <Text style={[styles.splashTitle, { color: colors.text }]}>FHub Community</Text>
        <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 16 }} />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      {isAuthenticated ? (
        <>
          {/* Nhóm màn hình chính sau khi đã đăng nhập */}
          <Stack.Screen name="Main" component={MainTabNavigator} />
          <Stack.Screen name="Search" component={SearchScreen} />
          <Stack.Screen name="CourseDetail" component={CourseDetailScreen} />
          <Stack.Screen name="QuestionDetail" component={QuestionDetailScreen} />
          <Stack.Screen
            name="AskQuestion"
            component={AskQuestionScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen name="ArticleDetail" component={ArticleDetailScreen} />
          <Stack.Screen
            name="CreateArticle"
            component={CreateArticleScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen name="SeriesDetail" component={SeriesDetailScreen} />
          <Stack.Screen name="WorkflowDetail" component={WorkflowDetailScreen} />
          <Stack.Screen
            name="CreateWorkflow"
            component={CreateWorkflowScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen name="StudyMaterialDetail" component={StudyMaterialDetailScreen} />
          <Stack.Screen
            name="AddMaterial"
            component={AddMaterialScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            name="CreateReview"
            component={CreateReviewScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen name="ReputationRules" component={ReputationRulesScreen} />
          <Stack.Screen name="DirectMessages" component={DirectMessagesScreen} />
          <Stack.Screen name="ChatDetail" component={ChatDetailScreen} />
          <Stack.Screen name="SupportTickets" component={SupportTicketListScreen} />
          <Stack.Screen name="SupportTicketDetail" component={SupportTicketDetailScreen} />
          <Stack.Screen
            name="CreateTicket"
            component={CreateTicketScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen name="Bookmarks" component={BookmarksScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="UserWall" component={UserWallScreen} />
          <Stack.Screen
            name="EditProfile"
            component={EditProfileScreen}
            options={{ presentation: 'modal' }}
          />
        </>
      ) : (
        <>
          {/* Nhóm màn hình xác thực khi chưa đăng nhập */}
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="VerifyOtp" component={VerifyOtpScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </>
      )}
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogo: {
    width: 64,
    height: 64,
    borderRadius: 14,
    marginBottom: 12,
  },
  splashTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
});
