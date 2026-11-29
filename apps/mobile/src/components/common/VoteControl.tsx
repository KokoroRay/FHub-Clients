import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { BorderRadius, FontSize } from '../../constants/theme';

// Props cho cụm nút bình chọn (upvote/downvote)
interface VoteControlProps {
  score: number;
  userVote?: 1 | -1 | null;
  onUpvote: () => void;
  onDownvote: () => void;
  disabled?: boolean;
}

// Component hiển thị điểm bình chọn kèm nút upvote và downvote
export const VoteControl: React.FC<VoteControlProps> = ({
  score,
  userVote = null,
  onUpvote,
  onDownvote,
  disabled = false,
}) => {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
      ]}
    >
      <TouchableOpacity
        disabled={disabled}
        onPress={onUpvote}
        style={[
          styles.btn,
          userVote === 1 && { backgroundColor: colors.primaryLight },
        ]}
      >
        <Ionicons
          name={userVote === 1 ? 'arrow-up-circle' : 'arrow-up-circle-outline'}
          size={18}
          color={userVote === 1 ? colors.upvote : colors.textSecondary}
        />
      </TouchableOpacity>
      <Text
        style={[
          styles.score,
          {
            color:
              userVote === 1
                ? colors.upvote
                : userVote === -1
                ? colors.downvote
                : colors.text,
          },
        ]}
      >
        {score}
      </Text>
      <TouchableOpacity
        disabled={disabled}
        onPress={onDownvote}
        style={[
          styles.btn,
          userVote === -1 && { backgroundColor: colors.dangerLight },
        ]}
      >
        <Ionicons
          name={userVote === -1 ? 'arrow-down-circle' : 'arrow-down-circle-outline'}
          size={18}
          color={userVote === -1 ? colors.downvote : colors.textSecondary}
        />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 2,
    gap: 2,
  },
  btn: {
    padding: 4,
    borderRadius: BorderRadius.pill,
  },
  score: {
    fontSize: FontSize.bodySm,
    fontWeight: '700',
    minWidth: 20,
    textAlign: 'center',
  },
});
