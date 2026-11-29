import React, { useRef } from 'react';
import {
  View,
  StyleSheet,
  StyleProp,
  ViewStyle,
  Animated,
  PanResponder,
} from 'react-native';
import { Colors } from '../../constants/colors';
import { BorderRadius, CommonStyles, Spacing } from '../../constants/theme';
import { useQuickPeek, QuickPeekItem } from '../../context/QuickPeekContext';

// Props cho component thẻ hỗ trợ nhấn giữ xem nhanh (Quick Peek)
interface PeekableCardProps {
  item: QuickPeekItem;
  onPress: () => void;
  onVote?: (id: string, dir: 'UP' | 'DOWN') => void;
  onOpenDetail?: (item: QuickPeekItem) => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  subtle?: boolean;
}

const HOLD_TRIGGER_MS = 200; // Thời gian nhấn giữ (200ms) để kích hoạt xem nhanh bằng một tay
const DRAG_CANCEL_PX = 8; // Ngưỡng di chuyển (px) hủy nhấn giữ để ưu tiên cuộn danh sách bình thường

// Component thẻ hỗ trợ nhấn nhanh để mở chi tiết hoặc nhấn giữ để xem nhanh (Quick Peek)
export const PeekableCard: React.FC<PeekableCardProps> = ({
  item,
  onPress,
  onVote,
  onOpenDetail,
  children,
  style,
  subtle = false,
}) => {
  const quickPeek = useQuickPeek();
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPeekingRef = useRef<boolean>(false);
  const isMovedRef = useRef<boolean>(false);

  // Lưu Props mới nhất vào ref để tránh stale closure trong PanResponder
  const itemRef = useRef(item);
  itemRef.current = item;
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;
  const onVoteRef = useRef(onVote);
  onVoteRef.current = onVote;
  const onOpenDetailRef = useRef(onOpenDetail);
  onOpenDetailRef.current = onOpenDetail;

  // Bộ xử lý cử chỉ chạm, nhấn giữ và kéo ngón tay khi xem nhanh
  const panResponder = useRef(
    PanResponder.create({
      // Giai đoạn bubble: cho phép các nút con (bookmark/vote) nhận sự kiện chạm trực tiếp
      onStartShouldSetPanResponderCapture: () => false,
      onStartShouldSetPanResponder: () => true,

      onMoveShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Khi đang ở chế độ xem nhanh, tiếp tục theo dõi thao tác kéo
        if (isPeekingRef.current) return true;
        // Không chiếm quyền di chuyển nếu chưa xem nhanh để ScrollView cha cuộn bình thường
        return false;
      },

      onPanResponderGrant: () => {
        isPeekingRef.current = false;
        isMovedRef.current = false;

        // Hiệu ứng thu nhỏ nhẹ tạo phản hồi xúc giác khi nhấn xuống
        Animated.spring(scaleAnim, {
          toValue: 0.98,
          speed: 60,
          bounciness: 4,
          useNativeDriver: true,
        }).start();

        // Bắt đầu đếm thời gian nhấn giữ để mở Quick Peek
        holdTimerRef.current = setTimeout(() => {
          isPeekingRef.current = true;

          // Trả kích thước thẻ về trạng thái ban đầu
          Animated.spring(scaleAnim, {
            toValue: 1,
            friction: 5,
            tension: 50,
            useNativeDriver: true,
          }).start();

          // Kích hoạt lớp phủ Quick Peek
          quickPeek.startPeek({
            item: itemRef.current,
            onVote: onVoteRef.current,
            onOpenDetail: onOpenDetailRef.current || ((it) => onPressRef.current()),
          });
        }, HOLD_TRIGGER_MS);
      },

      onPanResponderMove: (_, gestureState) => {
        if (!isPeekingRef.current) {
          // Nếu ngón tay di chuyển vượt ngưỡng trước khi hết timer thì xem như người dùng đang cuộn feed
          if (
            Math.abs(gestureState.dx) > DRAG_CANCEL_PX ||
            Math.abs(gestureState.dy) > DRAG_CANCEL_PX
          ) {
            isMovedRef.current = true;
            if (holdTimerRef.current) {
              clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
            // Khôi phục kích thước thẻ về mặc định
            Animated.spring(scaleAnim, {
              toValue: 1,
              friction: 5,
              tension: 50,
              useNativeDriver: true,
            }).start();
          }
        } else {
          // Đang ở chế độ xem nhanh: truyền tọa độ dx & dy trực tiếp cho lớp phủ Quick Peek
          quickPeek.updateMove(gestureState.dx, gestureState.dy);
        }
      },

      onPanResponderTerminationRequest: () => {
        // Quan trọng: khi đã bật Quick Peek, không nhường quyền chạm cho ScrollView để tránh cuộn nền
        return !isPeekingRef.current;
      },

      onPanResponderRelease: () => {
        if (holdTimerRef.current) {
          clearTimeout(holdTimerRef.current);
          holdTimerRef.current = null;
        }

        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 5,
          tension: 50,
          useNativeDriver: true,
        }).start();

        if (isPeekingRef.current) {
          // Người dùng thả tay khi đang xem nhanh (buông tay tự đóng hoặc thực thi hành động)
          quickPeek.releasePeek();
          isPeekingRef.current = false;
        } else if (!isMovedRef.current) {
          // Nhấn nhanh (<200ms không di chuyển) -> kích hoạt onPress bình thường
          onPressRef.current();
        }
      },

      onPanResponderTerminate: () => {
        if (holdTimerRef.current) {
          clearTimeout(holdTimerRef.current);
          holdTimerRef.current = null;
        }

        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 5,
          tension: 50,
          useNativeDriver: true,
        }).start();

        if (isPeekingRef.current) {
          quickPeek.cancelPeek();
          isPeekingRef.current = false;
        }
      },
    })
  ).current;

  return (
    <Animated.View
      style={[
        { transform: [{ scale: scaleAnim }] },
      ]}
      {...panResponder.panHandlers}
    >
      <View
        style={[
          styles.card,
          subtle ? CommonStyles.cardShadowSubtle : CommonStyles.cardShadow,
          style,
        ]}
      >
        {children}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.glassCard,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: 'rgba(230, 236, 245, 0.85)',
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
});
