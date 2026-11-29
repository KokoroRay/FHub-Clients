import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Alert,
} from 'react-native';
import { useRoute, RouteProp } from '@react-navigation/native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { ErrorState } from '../../components/common/ErrorState';
import { ReportContentModal } from '../../components/common/ReportContentModal';
import { useTheme } from '../../context/ThemeContext';
import { studyMaterialApi } from '../../services/api/contentApi';
import { bookmarkApi } from '../../services/api/studentApi';
import { FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatFileSize, formatShortDate } from '../../utils/formatters';

// Kiểu tham số route cho màn hình chi tiết tài liệu học tập
type RouteP = RouteProp<RootStackParamList, 'StudyMaterialDetail'>;

// Màn hình chi tiết tài liệu học tập (tải tệp đính kèm, mở liên kết, đánh dấu và báo cáo)
export const StudyMaterialDetailScreen: React.FC = () => {
  const route = useRoute<RouteP>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { materialId } = route.params;
  const [reportVisible, setReportVisible] = useState(false);

  // Truy vấn thông tin chi tiết tài liệu học tập
  const materialQuery = useQuery({
    queryKey: ['material-detail', materialId],
    queryFn: () => studyMaterialApi.getMaterialById(materialId),
  });

  // Lưu tài liệu vào danh sách đánh dấu cá nhân
  const bookmarkMutation = useMutation({
    mutationFn: () => bookmarkApi.addBookmark('STUDY_MATERIAL', materialId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
      Alert.alert('Đã lưu', 'Tài liệu đã được lưu vào danh sách Đánh dấu.');
    },
    onError: (err) => Alert.alert('Lỗi', extractApiError(err)),
  });

  // Mở đường dẫn tải tệp hoặc liên kết ngoài bằng trình duyệt/ứng dụng mặc định
  const openUrl = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Không thể mở liên kết', url);
      }
    } catch {
      Alert.alert('Lỗi', 'Không thể mở tệp hoặc đường dẫn này.');
    }
  };

  const material = materialQuery.data;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Chi tiết tài liệu"
        showBack
        showSearch={false}
        showNotifications={false}
        rightAction={
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => bookmarkMutation.mutate()}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Ionicons name="bookmark-outline" size={18} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setReportVisible(true)}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Feather name="flag" size={17} color={colors.danger} />
            </TouchableOpacity>
          </View>
        }
      />

      {/* Nội dung thông tin tài liệu và danh sách tệp hoặc liên kết ngoài */}
      <ScrollView contentContainerStyle={styles.content}>
        {materialQuery.isLoading ? (
          <CardSkeletonList count={2} />
        ) : materialQuery.isError || !material ? (
          <ErrorState
            message={extractApiError(materialQuery.error)}
            onRetry={() => materialQuery.refetch()}
          />
        ) : (
          <Card>
            <View style={styles.metaRow}>
              <Badge
                label={material.materialType === 'LINK' ? 'Liên kết ngoài' : 'Tài liệu tệp'}
                variant="warning"
              />
              <Text style={[styles.dateText, { color: colors.textMuted }]}>
                {formatShortDate(material.createdAt)} • {material.downloadCount} lượt tải
              </Text>
            </View>

            <Text style={[styles.title, { color: colors.text }]}>{material.title}</Text>

            {material.description ? (
              <Text style={[styles.desc, { color: colors.textSecondary }]}>
                {material.description}
              </Text>
            ) : null}

            {material.materialType === 'LINK' && material.externalUrl ? (
              <Button
                title="Mở liên kết tài liệu"
                icon={<Feather name="external-link" size={15} color="#FFFFFF" />}
                onPress={() => openUrl(material.externalUrl!)}
                style={{ marginTop: 16 }}
              />
            ) : (
              <View style={styles.filesWrap}>
                {material.files && material.files.length > 0 ? (
                  material.files.map((f) => (
                    <View
                      key={f.studyMaterialFileId}
                      style={[
                        styles.fileRow,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      ]}
                    >
                      <Feather name="file-text" size={18} color={colors.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
                          {f.fileName}
                        </Text>
                        <Text style={[styles.fileSize, { color: colors.textMuted }]}>
                          {formatFileSize(f.fileSizeBytes)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          openUrl(
                            studyMaterialApi.getDownloadUrl(
                              material.studyMaterialId,
                              f.studyMaterialFileId
                            )
                          )
                        }
                        style={[styles.dlBtn, { backgroundColor: colors.primary }]}
                      >
                        <Feather name="download" size={15} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ))
                ) : (
                  <Button
                    title={`Tải tài liệu${material.fileName ? ` (${material.fileName})` : ''}`}
                    icon={<Feather name="download" size={15} color="#FFFFFF" />}
                    onPress={() =>
                      openUrl(studyMaterialApi.getDownloadUrl(material.studyMaterialId))
                    }
                    style={{ marginTop: 12 }}
                  />
                )}
              </View>
            )}
          </Card>
        )}
      </ScrollView>

      <ReportContentModal
        visible={reportVisible}
        onClose={() => setReportVisible(false)}
        targetType="STUDY_MATERIAL"
        targetId={materialId}
        targetTitle={material?.title}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: Spacing.lg, paddingBottom: 32 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateText: { fontSize: FontSize.caption },
  title: { fontSize: FontSize.titleLg, fontWeight: '800', marginTop: 10 },
  desc: { fontSize: FontSize.body, marginTop: 8, lineHeight: 21 },
  filesWrap: { marginTop: 16, gap: 10 },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  fileName: { fontSize: FontSize.bodySm, fontWeight: '700' },
  fileSize: { fontSize: FontSize.caption, marginTop: 2 },
  dlBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
