import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  FlatList,
  Image,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { taxonomyApi } from '../../services/api/taxonomyApi';
import { directMessageApi, notificationApi } from '../../services/api/studentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { RootStackParamList } from '../../navigation/types';

// Props cấu hình thanh tiêu đề dùng chung trên các màn hình
interface HeaderBarProps {
  title?: string;
  showLogo?: boolean;
  showBack?: boolean;
  showCampusSelector?: boolean;
  showNotifications?: boolean;
  showMessages?: boolean;
  showQuickCreate?: boolean;
  showSearch?: boolean;
  onSearchPress?: () => void;
  rightAction?: React.ReactNode;
}

// Component thanh tiêu đề tích hợp chọn cơ sở, tìm kiếm, tạo nhanh, tin nhắn và thông báo
export const HeaderBar: React.FC<HeaderBarProps> = ({
  title,
  showLogo = false,
  showBack = false,
  showCampusSelector = false,
  showNotifications = true,
  showMessages = false,
  showQuickCreate = false,
  showSearch = true,
  onSearchPress,
  rightAction,
}) => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { currentCampus, setCampus, isAuthenticated } = useAuth();
  const [campusModalVisible, setCampusModalVisible] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);

  // Tải danh sách cơ sở FPTU khi cần hiển thị bộ chọn cơ sở
  const { data: campuses = [] } = useQuery({
    queryKey: ['campuses'],
    queryFn: taxonomyApi.getCampuses,
    enabled: showCampusSelector,
    staleTime: 10 * 60 * 1000,
  });

  // Tải danh sách thông báo để đếm số lượng chưa đọc
  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationApi.getNotifications({ pageSize: 30 }),
    enabled: isAuthenticated && showNotifications,
    staleTime: 30_000,
  });

  // Tải danh sách hội thoại để đếm tổng số tin nhắn chưa đọc
  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: directMessageApi.getConversations,
    enabled: isAuthenticated && showMessages,
    staleTime: 30_000,
  });

  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;
  const unreadMsgCount = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  // Nhãn hiển thị cơ sở hiện tại và danh sách tùy chọn kèm mục toàn hệ thống
  const selectedCampusLabel =
    currentCampus === 'ALL'
      ? 'Toàn hệ thống'
      : campuses.find((c) => c.code === currentCampus)?.name || currentCampus;

  const campusOptions = [
    { id: 0, code: 'ALL', name: 'Toàn hệ thống FPTU', location: 'Tất cả cơ sở' },
    ...campuses,
  ];

  // Xử lý nhấn nút tìm kiếm: ưu tiên callback tùy chỉnh, mặc định điều hướng sang màn hình Search
  const handleSearch = () => {
    if (onSearchPress) {
      onSearchPress();
    } else {
      navigation.navigate('Search');
    }
  };

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingTop: insets.top + (Platform.OS === 'android' ? 6 : 2),
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        {/* Khu vực bên trái: nút quay lại, logo/tiêu đề và bộ chọn cơ sở */}
        <View style={styles.leftSection}>
          {showBack ? (
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name="arrow-left" size={20} color={colors.text} />
            </TouchableOpacity>
          ) : null}

          {showLogo ? (
            <View style={styles.brandWrap}>
              <Image
                source={require('../../../assets/fhub-remove-background.png')}
                style={styles.logo}
                resizeMode="contain"
              />
              <Text style={[styles.brandText, { color: colors.text }]} numberOfLines={1}>
                FHub
              </Text>
            </View>
          ) : title ? (
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {title}
            </Text>
          ) : null}

          {showCampusSelector && (
            <TouchableOpacity
              onPress={() => setCampusModalVisible(true)}
              style={[
                styles.campusPill,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Feather name="map-pin" size={12} color={colors.primary} />
              <Text style={[styles.campusText, { color: colors.textSecondary }]} numberOfLines={1}>
                {selectedCampusLabel}
              </Text>
              <Feather name="chevron-down" size={12} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Khu vực các nút hành động bên phải */}
        <View style={styles.rightSection}>
          {rightAction}

          {showSearch && (
            <TouchableOpacity
              onPress={handleSearch}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Feather name="search" size={18} color={colors.text} />
            </TouchableOpacity>
          )}

          {showQuickCreate && (
            <TouchableOpacity
              onPress={() => setCreateModalVisible(true)}
              style={[styles.createBtn, { backgroundColor: colors.primary }]}
            >
              <Feather name="plus" size={17} color="#FFFFFF" />
            </TouchableOpacity>
          )}

          {showMessages && (
            <TouchableOpacity
              onPress={() => navigation.navigate('DirectMessages')}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.text} />
              {unreadMsgCount > 0 && (
                <View style={[styles.badgeDot, { backgroundColor: colors.danger }]}>
                  <Text style={styles.badgeText}>
                    {unreadMsgCount > 9 ? '9+' : unreadMsgCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          {showNotifications && (
            <TouchableOpacity
              onPress={() => navigation.navigate('Notifications')}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Feather name="bell" size={18} color={colors.text} />
              {unreadNotifCount > 0 && (
                <View style={[styles.badgeDot, { backgroundColor: colors.danger }]}>
                  <Text style={styles.badgeText}>
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Modal chọn cơ sở FPTU */}
      <Modal
        visible={campusModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCampusModalVisible(false)}
      >
        <TouchableOpacity
          style={[styles.modalBackdrop, { backgroundColor: colors.overlayTranslucent }]}
          activeOpacity={1}
          onPress={() => setCampusModalVisible(false)}
        >
          <View
            style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>Chọn Cơ sở FPTU</Text>
            <FlatList
              data={campusOptions}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => {
                const active = currentCampus === item.code;
                return (
                  <TouchableOpacity
                    style={[
                      styles.modalItem,
                      {
                        backgroundColor: active ? colors.primaryLight : 'transparent',
                        borderColor: active ? colors.primary : 'transparent',
                      },
                    ]}
                    onPress={() => {
                      setCampus(item.code);
                      setCampusModalVisible(false);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.modalItemTitle,
                          { color: active ? colors.primary : colors.text },
                        ]}
                      >
                        {item.name}
                      </Text>
                      {item.location ? (
                        <Text style={[styles.modalItemSub, { color: colors.textMuted }]}>
                          {item.location}
                        </Text>
                      ) : null}
                    </View>
                    {active && <Feather name="check" size={18} color={colors.primary} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal tạo nhanh nội dung (tương ứng nút "+ Create" trên Web FE) */}
      <Modal
        visible={createModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateModalVisible(false)}
      >
        <TouchableOpacity
          style={[styles.modalBackdrop, { backgroundColor: colors.overlayTranslucent }]}
          activeOpacity={1}
          onPress={() => setCreateModalVisible(false)}
        >
          <View
            style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>Tạo mới trên FHub</Text>

            <TouchableOpacity
              style={styles.createOption}
              onPress={() => {
                setCreateModalVisible(false);
                navigation.navigate('AskQuestion');
              }}
            >
              <View style={[styles.createIcon, { backgroundColor: colors.moduleDiscussionsBg }]}>
                <Feather name="help-circle" size={18} color={colors.moduleDiscussions} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalItemTitle, { color: colors.text }]}>Đặt câu hỏi Q&A</Text>
                <Text style={[styles.modalItemSub, { color: colors.textMuted }]}>
                  Hỏi đáp học thuật, bài tập, đồ án theo môn học
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.createOption}
              onPress={() => {
                setCreateModalVisible(false);
                navigation.navigate('CreateArticle');
              }}
            >
              <View style={[styles.createIcon, { backgroundColor: colors.moduleArticlesBg }]}>
                <Feather name="file-text" size={18} color={colors.moduleArticles} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalItemTitle, { color: colors.text }]}>Viết bài viết mới</Text>
                <Text style={[styles.modalItemSub, { color: colors.textMuted }]}>
                  Chia sẻ kinh nghiệm học tập, OJT, đồ án
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.createOption}
              onPress={() => {
                setCreateModalVisible(false);
                navigation.navigate('CreateWorkflow');
              }}
            >
              <View style={[styles.createIcon, { backgroundColor: colors.moduleWorkflowsBg }]}>
                <Feather name="git-branch" size={18} color={colors.moduleWorkflows} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalItemTitle, { color: colors.text }]}>Chia sẻ Workflow</Text>
                <Text style={[styles.modalItemSub, { color: colors.textMuted }]}>
                  Hướng dẫn từng bước làm bài lab & dự án
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.createOption}
              onPress={() => {
                setCreateModalVisible(false);
                navigation.navigate('AddMaterial');
              }}
            >
              <View style={[styles.createIcon, { backgroundColor: colors.moduleMaterialsBg }]}>
                <Feather name="upload" size={18} color={colors.moduleMaterials} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalItemTitle, { color: colors.text }]}>Đăng tài liệu học tập</Text>
                <Text style={[styles.modalItemSub, { color: colors.textMuted }]}>
                  Tải tệp PDF/DOCX hoặc gắn liên kết Drive/GitHub
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.createOption}
              onPress={() => {
                setCreateModalVisible(false);
                navigation.navigate('CreateReview');
              }}
            >
              <View style={[styles.createIcon, { backgroundColor: colors.moduleRatingsBg }]}>
                <Feather name="star" size={18} color={colors.moduleRatings} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalItemTitle, { color: colors.text }]}>Đánh giá môn học</Text>
                <Text style={[styles.modalItemSub, { color: colors.textMuted }]}>
                  Chia sẻ độ khó, workload và kinh nghiệm qua môn
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.createOption}
              onPress={() => {
                setCreateModalVisible(false);
                navigation.navigate('CreateTicket');
              }}
            >
              <View style={[styles.createIcon, { backgroundColor: colors.moduleHelpdeskBg }]}>
                <Feather name="life-buoy" size={18} color={colors.moduleHelpdesk} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalItemTitle, { color: colors.text }]}>Gửi phiếu hỗ trợ</Text>
                <Text style={[styles.modalItemSub, { color: colors.textMuted }]}>
                  Liên hệ đội ngũ quản trị & hỗ trợ sinh viên
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderBottomWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
    gap: Spacing.sm,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: Spacing.sm,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logo: {
    width: 28,
    height: 28,
    borderRadius: 6,
  },
  brandText: {
    fontSize: FontSize.title,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  title: {
    fontSize: FontSize.title,
    fontWeight: '700',
    flexShrink: 1,
  },
  campusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
    maxWidth: 145,
  },
  campusText: {
    fontSize: FontSize.caption,
    fontWeight: '600',
    flexShrink: 1,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  createBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.lg,
    maxHeight: '70%',
  },
  modalTitle: {
    fontSize: FontSize.titleSm,
    fontWeight: '700',
    marginBottom: Spacing.md,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginBottom: 6,
  },
  modalItemTitle: {
    fontSize: FontSize.body,
    fontWeight: '600',
  },
  modalItemSub: {
    fontSize: FontSize.caption,
    marginTop: 2,
  },
  createOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 12,
  },
  createIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
