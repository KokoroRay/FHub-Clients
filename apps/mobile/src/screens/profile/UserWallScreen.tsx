import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather, Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import {
  badgeApi,
  followApi,
  profileApi,
  studentReputationApi,
} from '../../services/api/studentApi';
import {
  articleApi,
  contentMediaApi,
  questionApi,
  studyMaterialApi,
} from '../../services/api/contentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import {
  extractApiError,
  formatRelativeTime,
  getInitials,
  stripHtmlAndMarkdown,
} from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;
type RouteP = RouteProp<RootStackParamList, 'UserWall'>;
type WallTab = 'articles' | 'questions' | 'materials' | 'badges';

// Màn hình tường cá nhân (UserWall) hiển thị thông tin, Karma, huy hiệu và các nội dung đã đóng góp
export const UserWallScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteP>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const toast = useToast();
  const { currentUser, refreshProfile } = useAuth();

  const targetUserId = route.params?.userId ?? currentUser?.userId;
  const isMe = !route.params?.userId || Number(route.params.userId) === Number(currentUser?.userId);

  const [activeTab, setActiveTab] = useState<WallTab>('articles');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['wall-profile', targetUserId],
    queryFn: () => profileApi.getProfile(targetUserId!),
    enabled: Boolean(targetUserId),
  });

  const repQuery = useQuery({
    queryKey: ['wall-reputation', targetUserId],
    queryFn: () => studentReputationApi.getAccount(targetUserId!),
    enabled: Boolean(targetUserId),
  });

  const followQuery = useQuery({
    queryKey: ['wall-follow', targetUserId],
    queryFn: () => followApi.getFollowStats(targetUserId!),
    enabled: Boolean(targetUserId),
  });

  const badgesQuery = useQuery({
    queryKey: ['wall-badges', targetUserId],
    queryFn: () => (isMe ? badgeApi.getMyBadges() : badgeApi.getUserBadges(targetUserId!)),
    enabled: Boolean(targetUserId),
  });

  const articlesQuery = useQuery({
    queryKey: ['wall-articles', targetUserId],
    queryFn: () =>
      articleApi.getArticles({
        authorUserId: targetUserId,
        mine: isMe ? true : undefined,
        pageSize: 20,
      }),
    enabled: Boolean(targetUserId),
  });

  const questionsQuery = useQuery({
    queryKey: ['wall-questions', targetUserId],
    queryFn: () =>
      questionApi.getQuestions({
        mine: isMe ? true : undefined,
        pageSize: 20,
      }),
    enabled: Boolean(targetUserId),
  });

  const materialsQuery = useQuery({
    queryKey: ['wall-materials', targetUserId],
    queryFn: () => studyMaterialApi.getMaterials({ pageSize: 20 }),
    enabled: Boolean(targetUserId) && activeTab === 'materials',
  });

  const profile = profileQuery.data;
  const displayName =
    profile?.displayName || profile?.fullName || (isMe ? currentUser?.fullName : 'Thành viên FHub') || 'Thành viên FHub';
  const avatarUrl = profile?.avatarUrl || (isMe ? currentUser?.avatarUrl : undefined);
  const coverUrl = profile?.coverUrl || (isMe ? currentUser?.coverUrl : undefined);
  const bio = profile?.bio || (isMe ? currentUser?.bio : undefined);
  const studentCode = profile?.studentCode || (isMe ? currentUser?.studentId : undefined);
  const campus = profile?.campusCode || (isMe ? currentUser?.campus : undefined);
  const major = profile?.majorCode || (isMe ? currentUser?.majorCode : undefined);
  const karma =
    repQuery.data?.karma_points ??
    repQuery.data?.karma ??
    repQuery.data?.totalKarma ??
    profile?.karma ??
    (isMe ? currentUser?.karma : 0) ??
    0;

  const myArticles = articlesQuery.data?.items || [];
  const myQuestions = (questionsQuery.data?.items || []).filter(
    (q) => !targetUserId || Number(q.authorUserId) === Number(targetUserId)
  );
  const myMaterials = (materialsQuery.data?.items || []).filter(
    (m) => !targetUserId || Number(m.uploaderUserId) === Number(targetUserId)
  );
  const badges = badgesQuery.data || [];

  // Chọn ảnh đại diện hoặc ảnh bìa, tải lên server và cập nhật trực tiếp vào hồ sơ
  const handleUploadImage = async (kind: 'avatar' | 'cover') => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        toast.warning('Cần quyền thư viện ảnh', 'Vui lòng cấp quyền truy cập ảnh để tiếp tục.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: kind === 'avatar' ? [1, 1] : [16, 9],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];

      if (kind === 'avatar') setUploadingAvatar(true);
      else setUploadingCover(true);

      const uploaded = await contentMediaApi.uploadMedia(
        {
          uri: asset.uri,
          name: asset.fileName || `${kind}-${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        },
        kind === 'avatar' ? 'avatar' : 'cover',
        String(targetUserId || '')
      );

      await profileApi.updatePersonalInfo({
        displayName,
        bio: bio || '',
        avatarUrl: kind === 'avatar' ? uploaded.publicUrl : avatarUrl,
        coverUrl: kind === 'cover' ? uploaded.publicUrl : coverUrl,
        links: profile?.links || [],
      });

      await refreshProfile();
      queryClient.invalidateQueries({ queryKey: ['wall-profile', targetUserId] });
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      toast.success(
        kind === 'avatar' ? 'Đã cập nhật ảnh đại diện' : 'Đã cập nhật ảnh bìa',
        'Thay đổi đã được đồng bộ lên máy chủ FHub.'
      );
    } catch (err) {
      toast.error('Không thể cập nhật ảnh', extractApiError(err));
    } finally {
      setUploadingAvatar(false);
      setUploadingCover(false);
    }
  };

  // Làm mới toàn bộ dữ liệu hồ sơ, điểm uy tín, huy hiệu và bài đăng trên tường
  const onRefresh = () => {
    profileQuery.refetch();
    repQuery.refetch();
    followQuery.refetch();
    badgesQuery.refetch();
    articlesQuery.refetch();
    questionsQuery.refetch();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title={isMe ? 'Trang cá nhân' : displayName}
        showBack
        showSearch={false}
        showNotifications={false}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={profileQuery.isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Khu vực ảnh bìa trang cá nhân */}
        <View style={[styles.coverWrap, { backgroundColor: colors.primary }]}>
          {coverUrl ? (
            <Image source={{ uri: coverUrl }} style={styles.coverImg} resizeMode="cover" />
          ) : (
            <View style={[styles.coverPlaceholder, { backgroundColor: colors.primaryDark }]}>
              <Text style={styles.coverBrand}>FHub Community</Text>
            </View>
          )}

          {isMe && (
            <TouchableOpacity
              onPress={() => handleUploadImage('cover')}
              disabled={uploadingCover}
              style={styles.coverCameraBtn}
            >
              {uploadingCover ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Feather name="camera" size={14} color="#FFFFFF" />
                  <Text style={styles.coverCameraText}>Đổi ảnh bìa</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Ảnh đại diện đè lên ảnh bìa và thông tin hồ sơ */}
        <View style={[styles.headerCard, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <View style={styles.avatarRow}>
            <View style={[styles.avatarRing, { borderColor: colors.surface, backgroundColor: colors.primary }]}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
              ) : (
                <Text style={styles.avatarInitials}>{getInitials(displayName)}</Text>
              )}
              {isMe && (
                <TouchableOpacity
                  onPress={() => handleUploadImage('avatar')}
                  disabled={uploadingAvatar}
                  style={[styles.avatarCamBadge, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  {uploadingAvatar ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Feather name="camera" size={14} color={colors.text} />
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={[styles.displayName, { color: colors.text }]}>{displayName}</Text>

          <View style={styles.badgesRow}>
            {studentCode && <Badge label={studentCode} variant="primary" size="md" />}
            {campus && <Badge label={campus} variant="neutral" size="md" />}
            {major && <Badge label={major} variant="info" size="md" />}
          </View>

          {bio ? (
            <Text style={[styles.bio, { color: colors.textSecondary }]}>{bio}</Text>
          ) : null}

          <View style={styles.statsBar}>
            <View style={styles.statItem}>
              <Text style={[styles.statVal, { color: colors.primary }]}>{karma}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Karma</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statVal, { color: colors.text }]}>
                {followQuery.data?.followers_count ?? 0}
              </Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Người theo dõi</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statVal, { color: colors.text }]}>
                {followQuery.data?.following_count ?? 0}
              </Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Đang theo dõi</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statVal, { color: colors.text }]}>{badges.length}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Huy hiệu</Text>
            </View>
          </View>

          {isMe && (
            <View style={styles.wallActions}>
              <Button
                title="Chỉnh sửa trang cá nhân"
                size="sm"
                icon={<Feather name="edit-2" size={14} color="#FFFFFF" />}
                onPress={() => navigation.navigate('EditProfile')}
                style={{ flex: 1 }}
              />
              <Button
                title="Đổi ảnh bìa"
                variant="outline"
                size="sm"
                icon={<Feather name="image" size={14} color={colors.text} />}
                onPress={() => handleUploadImage('cover')}
              />
            </View>
          )}

          {/* Các tab nội dung trên tường cá nhân */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.wallTabs}>
            {(
              [
                { id: 'articles', label: `Bài viết (${myArticles.length})` },
                { id: 'questions', label: `Câu hỏi (${myQuestions.length})` },
                { id: 'materials', label: 'Tài liệu' },
                { id: 'badges', label: `Huy hiệu (${badges.length})` },
              ] as const
            ).map((t) => {
              const active = activeTab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setActiveTab(t.id)}
                  style={[
                    styles.tabBtn,
                    { borderBottomColor: active ? colors.primary : 'transparent' },
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      { color: active ? colors.primary : colors.textSecondary },
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Nội dung danh sách theo tab đang chọn */}
        <View style={styles.wallBody}>
          {activeTab === 'articles' &&
            (myArticles.length === 0 ? (
              <EmptyState
                icon="file-text"
                title="Chưa có bài viết nào"
                description="Các bài viết bạn đã đăng sẽ hiển thị trên tường cá nhân."
                actionLabel={isMe ? 'Viết bài ngay' : undefined}
                onAction={isMe ? () => navigation.navigate('CreateArticle') : undefined}
              />
            ) : (
              myArticles.map((a) => (
                <Card
                  key={a.articleId}
                  style={styles.postCard}
                  onPress={() => navigation.navigate('ArticleDetail', { articleId: a.articleId })}
                >
                  {a.coverImageUrl ? (
                    <Image source={{ uri: a.coverImageUrl }} style={styles.postImg} resizeMode="cover" />
                  ) : null}
                  <Text style={[styles.postTitle, { color: colors.text }]}>{a.title}</Text>
                  {a.summary ? (
                    <Text style={[styles.postSub, { color: colors.textSecondary }]} numberOfLines={2}>
                      {stripHtmlAndMarkdown(a.summary)}
                    </Text>
                  ) : null}
                  <Text style={[styles.postTime, { color: colors.textMuted }]}>
                    {formatRelativeTime(a.publishedAt || a.createdAt)}
                  </Text>
                </Card>
              ))
            ))}

          {activeTab === 'questions' &&
            (myQuestions.length === 0 ? (
              <EmptyState
                icon="help-circle"
                title="Chưa có câu hỏi nào"
                description="Các câu hỏi bạn đã đặt sẽ hiển thị tại đây."
                actionLabel={isMe ? 'Đặt câu hỏi' : undefined}
                onAction={isMe ? () => navigation.navigate('AskQuestion') : undefined}
              />
            ) : (
              myQuestions.map((q) => (
                <Card
                  key={q.questionId}
                  style={styles.postCard}
                  onPress={() => navigation.navigate('QuestionDetail', { questionId: q.questionId })}
                >
                  <Text style={[styles.postTitle, { color: colors.text }]}>{q.title}</Text>
                  <Text style={[styles.postSub, { color: colors.textSecondary }]} numberOfLines={2}>
                    {stripHtmlAndMarkdown(q.body)}
                  </Text>
                  <Text style={[styles.postTime, { color: colors.textMuted }]}>
                    {formatRelativeTime(q.createdAt)} • {q.answerCount} câu trả lời
                  </Text>
                </Card>
              ))
            ))}

          {activeTab === 'materials' &&
            (myMaterials.length === 0 ? (
              <EmptyState
                icon="folder"
                title="Chưa có tài liệu nào"
                description="Tài liệu học tập bạn đã chia sẻ sẽ hiển thị tại đây."
              />
            ) : (
              myMaterials.map((m) => (
                <Card
                  key={m.studyMaterialId}
                  style={styles.postCard}
                  onPress={() =>
                    navigation.navigate('StudyMaterialDetail', { materialId: m.studyMaterialId })
                  }
                >
                  <Text style={[styles.postTitle, { color: colors.text }]}>{m.title}</Text>
                  <Text style={[styles.postTime, { color: colors.textMuted }]}>
                    {m.downloadCount} lượt tải • {formatRelativeTime(m.createdAt)}
                  </Text>
                </Card>
              ))
            ))}

          {activeTab === 'badges' &&
            (badges.length === 0 ? (
              <EmptyState
                icon="award"
                title="Chưa có huy hiệu nào"
                description="Tích cực đặt câu hỏi, trả lời và chia sẻ kiến thức để nhận huy hiệu FHub."
              />
            ) : (
              <View style={styles.badgesGrid}>
                {badges.map((ub) => (
                  <Card key={ub.user_badge_id} style={styles.badgeTile}>
                    <Ionicons name="ribbon" size={26} color={colors.warning} />
                    <Text style={[styles.badgeName, { color: colors.text }]}>
                      {ub.badge?.name || 'Huy hiệu'}
                    </Text>
                    <Text style={[styles.badgeDesc, { color: colors.textMuted }]} numberOfLines={2}>
                      {ub.badge?.description || ub.badge?.tier || 'FHub'}
                    </Text>
                  </Card>
                ))}
              </View>
            ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  coverWrap: { width: '100%', height: 170, position: 'relative' },
  coverImg: { width: '100%', height: '100%' },
  coverPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  coverBrand: { color: 'rgba(255,255,255,0.45)', fontSize: 22, fontWeight: '800', letterSpacing: 1 },
  coverCameraBtn: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15,23,42,0.72)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.pill,
  },
  coverCameraText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  headerCard: { paddingHorizontal: Spacing.lg, borderBottomWidth: 1 },
  avatarRow: { marginTop: -46, marginBottom: 10 },
  avatarRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarImg: { width: 84, height: 84, borderRadius: 42 },
  avatarInitials: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  avatarCamBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  displayName: { fontSize: FontSize.header, fontWeight: '800' },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  bio: { fontSize: FontSize.body, lineHeight: 20, marginTop: 10 },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 14,
    paddingVertical: 12,
  },
  statItem: { alignItems: 'center' },
  statVal: { fontSize: FontSize.titleSm, fontWeight: '800' },
  statLbl: { fontSize: 11, marginTop: 2 },
  wallActions: { flexDirection: 'row', gap: 10, marginTop: 4, marginBottom: 10 },
  wallTabs: { gap: 18, paddingTop: 6 },
  tabBtn: { paddingVertical: 10, borderBottomWidth: 2 },
  tabText: { fontSize: FontSize.bodySm, fontWeight: '700' },
  wallBody: { padding: Spacing.lg, paddingBottom: 36 },
  postCard: { marginBottom: 12 },
  postImg: { width: '100%', height: 150, borderRadius: 10, marginBottom: 10 },
  postTitle: { fontSize: FontSize.titleSm, fontWeight: '700', lineHeight: 21 },
  postSub: { fontSize: FontSize.bodySm, marginTop: 4, lineHeight: 19 },
  postTime: { fontSize: FontSize.caption, marginTop: 8 },
  badgesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badgeTile: { width: '48%', alignItems: 'center', padding: 14 },
  badgeName: { fontSize: FontSize.bodySm, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  badgeDesc: { fontSize: FontSize.caption, marginTop: 2, textAlign: 'center' },
});
