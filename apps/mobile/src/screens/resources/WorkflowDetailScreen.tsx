import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
} from 'react-native';
import { useRoute, RouteProp } from '@react-navigation/native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { ReportContentModal } from '../../components/common/ReportContentModal';
import { RichContentView } from '../../components/common/RichContentView';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { workflowApi } from '../../services/api/contentApi';
import { bookmarkApi } from '../../services/api/studentApi';
import { FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatShortDate, stripHtmlAndMarkdown } from '../../utils/formatters';

// Kiểu tham số route cho màn hình chi tiết Workflow
type RouteP = RouteProp<RootStackParamList, 'WorkflowDetail'>;

// Màn hình chi tiết quy trình Workflow gồm mô tả tổng quan và từng bước triển khai
export const WorkflowDetailScreen: React.FC = () => {
  const route = useRoute<RouteP>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const toast = useToast();
  const { workflowId } = route.params;
  const [reportVisible, setReportVisible] = useState(false);

  // Truy vấn thông tin chi tiết Workflow và danh sách các bước
  const workflowQuery = useQuery({
    queryKey: ['workflow-detail', workflowId],
    queryFn: () => workflowApi.getWorkflowById(workflowId),
  });

  // Lưu Workflow vào danh sách đánh dấu cá nhân
  const bookmarkMutation = useMutation({
    mutationFn: () => bookmarkApi.addBookmark('WORKFLOW', workflowId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
      toast.success('Đã lưu Workflow', 'Workflow đã được lưu vào mục Đánh dấu.');
    },
    onError: (err) => toast.error('Lỗi', extractApiError(err)),
  });

  const workflow = workflowQuery.data;
  const steps = workflow?.steps || [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Chi tiết Workflow"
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

      <ScrollView contentContainerStyle={styles.content}>
        {workflowQuery.isLoading ? (
          <CardSkeletonList count={3} />
        ) : workflowQuery.isError || !workflow ? (
          <ErrorState
            message={extractApiError(workflowQuery.error)}
            onRetry={() => workflowQuery.refetch()}
          />
        ) : (
          <>
            {/* Thẻ thông tin tổng quan của Workflow */}
            <Card style={{ marginBottom: 14 }}>
              <View style={styles.metaRow}>
                <Badge label={`${steps.length} bước thực hiện`} variant="info" />
                <Text style={[styles.dateText, { color: colors.textMuted }]}>
                  {formatShortDate(workflow.publishedAt || workflow.createdAt)}
                </Text>
              </View>
              <Text style={[styles.title, { color: colors.text }]}>{workflow.title}</Text>
              {workflow.summary ? (
                <Text style={[styles.summary, { color: colors.textSecondary }]}>
                  {stripHtmlAndMarkdown(workflow.summary)}
                </Text>
              ) : null}
            </Card>

            {/* Danh sách các bước triển khai theo thứ tự */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Các bước triển khai</Text>

            {steps.length === 0 ? (
              <EmptyState icon="list" title="Chưa có bước hướng dẫn chi tiết" />
            ) : (
              steps
                .slice()
                .sort((a, b) => a.stepNumber - b.stepNumber)
                .map((st) => (
                  <Card key={st.stepNumber} style={styles.stepCard}>
                    <View style={styles.stepHeader}>
                      <View style={[styles.stepBadge, { backgroundColor: colors.primary }]}>
                        <Text style={styles.stepBadgeText}>{st.stepNumber}</Text>
                      </View>
                      <Text style={[styles.stepTitle, { color: colors.text }]}>{st.title}</Text>
                    </View>
                    <RichContentView content={st.content} />
                    {st.mediaUrl ? (
                      <Image
                        source={{ uri: st.mediaUrl }}
                        style={styles.stepImage}
                        resizeMode="cover"
                      />
                    ) : null}
                  </Card>
                ))
            )}
          </>
        )}
      </ScrollView>

      <ReportContentModal
        visible={reportVisible}
        onClose={() => setReportVisible(false)}
        targetType="WORKFLOW"
        targetId={workflowId}
        targetTitle={workflow?.title}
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
  summary: { fontSize: FontSize.body, marginTop: 6, lineHeight: 21 },
  sectionTitle: { fontSize: FontSize.titleSm, fontWeight: '800', marginBottom: 10 },
  stepCard: { marginBottom: 12 },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: FontSize.bodySm },
  stepTitle: { fontSize: FontSize.titleSm, fontWeight: '700', flex: 1 },
  stepBody: { fontSize: FontSize.body, lineHeight: 21 },
  stepImage: { width: '100%', height: 170, borderRadius: 10, marginTop: 10 },
});
