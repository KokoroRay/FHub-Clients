import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Modal,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';

// Kiểu dữ liệu đại diện cho từng khối nội dung sau khi phân tích HTML/Markdown
type ContentBlock =
  | { kind: 'h1' | 'h2' | 'h3'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'li'; bullet: string; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'img'; url: string };

// Giải mã các HTML entity cơ bản về ký tự thông thường
function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

// Làm sạch thẻ HTML và cú pháp định dạng Markdown nội tuyến
function cleanInline(s: string): string {
  return decodeEntities(
    s
      .replace(/<[^>]+>/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
  ).trim();
}

// Phân tích chuỗi HTML/Markdown thành danh sách khối nội dung để hiển thị native
function parseRichContent(raw?: string | null): ContentBlock[] {
  if (!raw || !raw.trim()) return [];
  const blocks: ContentBlock[] = [];

  // Chuẩn hóa ranh giới các thẻ block HTML sang ký tự xuống dòng, giữ lại ảnh và khối code
  let text = raw
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi, '\n@@IMG@@$1@@ENDIMG@@\n')
    .replace(/!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, '\n@@IMG@@$1@@ENDIMG@@\n')
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, '\n> $1\n')
    .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, '\n```\n$1\n```\n')
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, '\n```\n$1\n```\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1\n')
    .replace(/<\/(?:p|div|ul|ol|section|article)>/gi, '\n\n')
    .replace(/<(?:p|div|ul|ol|section|article)[^>]*>/gi, '');

  const lines = text.split('\n');
  let inCode = false;
  let codeBuf: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      if (inCode) {
        const codeText = decodeEntities(codeBuf.join('\n').replace(/<[^>]+>/g, '')).trim();
        if (codeText) blocks.push({ kind: 'code', text: codeText });
        codeBuf = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }

    if (inCode) {
      codeBuf.push(rawLine);
      continue;
    }

    if (!trimmed) continue;

    // Nhận diện thẻ đánh dấu hình ảnh
    const imgMatch = trimmed.match(/^@@IMG@@(.+?)@@ENDIMG@@$/);
    if (imgMatch && imgMatch[1]) {
      const normalized = normalizeMediaUrl(imgMatch[1]);
      if (normalized) blocks.push({ kind: 'img', url: normalized });
      continue;
    }

    // Nhận diện các cấp tiêu đề (H1 - H3)
    if (trimmed.startsWith('### ')) {
      const t = cleanInline(trimmed.slice(4));
      if (t) blocks.push({ kind: 'h3', text: t });
      continue;
    }
    if (trimmed.startsWith('## ')) {
      const t = cleanInline(trimmed.slice(3));
      if (t) blocks.push({ kind: 'h2', text: t });
      continue;
    }
    if (trimmed.startsWith('# ')) {
      const t = cleanInline(trimmed.slice(2));
      if (t) blocks.push({ kind: 'h1', text: t });
      continue;
    }

    // Nhận diện khối trích dẫn (blockquote)
    if (trimmed.startsWith('> ')) {
      const t = cleanInline(trimmed.slice(2));
      if (t) blocks.push({ kind: 'quote', text: t });
      continue;
    }

    // Nhận diện danh sách dấu đầu dòng
    if (/^[-*•]\s+/.test(trimmed)) {
      const t = cleanInline(trimmed.replace(/^[-*•]\s+/, ''));
      if (t) blocks.push({ kind: 'li', bullet: '•', text: t });
      continue;
    }

    // Nhận diện danh sách đánh số
    const numMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
    if (numMatch) {
      const t = cleanInline(numMatch[2]);
      if (t) blocks.push({ kind: 'li', bullet: numMatch[1], text: t });
      continue;
    }

    const pText = cleanInline(trimmed);
    if (pText) blocks.push({ kind: 'p', text: pText });
  }

  if (inCode && codeBuf.length > 0) {
    const codeText = decodeEntities(codeBuf.join('\n').replace(/<[^>]+>/g, '')).trim();
    if (codeText) blocks.push({ kind: 'code', text: codeText });
  }

  return blocks;
}

// Props cho component RichContentView
interface RichContentViewProps {
  content?: string | null;
}

// Component hiển thị nội dung HTML/Markdown dạng native kèm lightbox phóng to ảnh
export const RichContentView: React.FC<RichContentViewProps> = ({ content }) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);

  const blocks = useMemo(() => parseRichContent(content), [content]);

  if (blocks.length === 0) return null;

  return (
    <View style={styles.wrap}>
      {blocks.map((block, idx) => {
        if (block.kind === 'h1') {
          return (
            <Text key={idx} style={[styles.h1, { color: colors.text }]}>
              {block.text}
            </Text>
          );
        }
        if (block.kind === 'h2') {
          return (
            <Text key={idx} style={[styles.h2, { color: colors.text }]}>
              {block.text}
            </Text>
          );
        }
        if (block.kind === 'h3') {
          return (
            <Text key={idx} style={[styles.h3, { color: colors.text }]}>
              {block.text}
            </Text>
          );
        }
        if (block.kind === 'li') {
          return (
            <View key={idx} style={styles.liRow}>
              <Text style={[styles.bullet, { color: colors.primary }]}>{block.bullet}</Text>
              <Text style={[styles.paragraph, { color: colors.text, flex: 1 }]}>
                {block.text}
              </Text>
            </View>
          );
        }
        if (block.kind === 'quote') {
          return (
            <View
              key={idx}
              style={[
                styles.quoteBox,
                { backgroundColor: colors.primarySoft, borderLeftColor: colors.primary },
              ]}
            >
              <Text style={[styles.quoteText, { color: colors.textSecondary }]}>
                {block.text}
              </Text>
            </View>
          );
        }
        if (block.kind === 'code') {
          return (
            <View
              key={idx}
              style={[
                styles.codeBox,
                {
                  backgroundColor: isDark ? '#1E1F22' : '#F1F5F9',
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.codeText, { color: colors.text }]}>{block.text}</Text>
            </View>
          );
        }
        if (block.kind === 'img') {
          return (
            <TouchableOpacity
              key={idx}
              activeOpacity={0.9}
              onPress={() => setZoomUrl(block.url)}
              style={styles.imgWrap}
            >
              <Image source={{ uri: block.url }} style={styles.image} resizeMode="cover" />
            </TouchableOpacity>
          );
        }
        return (
          <Text key={idx} style={[styles.paragraph, { color: colors.text }]}>
            {block.text}
          </Text>
        );
      })}

      <Modal
        visible={Boolean(zoomUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomUrl(null)}
      >
        <View style={styles.lightbox}>
          <TouchableOpacity
            onPress={() => setZoomUrl(null)}
            style={[styles.closeBtn, { top: insets.top + 12 }]}
          >
            <Feather name="x" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          {zoomUrl ? (
            <Image source={{ uri: zoomUrl }} style={styles.zoomImg} resizeMode="contain" />
          ) : null}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  h1: { fontSize: FontSize.titleLg, fontWeight: '800', marginTop: 6, lineHeight: 27 },
  h2: { fontSize: FontSize.title, fontWeight: '800', marginTop: 6, lineHeight: 24 },
  h3: { fontSize: FontSize.titleSm, fontWeight: '700', marginTop: 4, lineHeight: 22 },
  paragraph: { fontSize: FontSize.bodyLg, lineHeight: 23 },
  liRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 4 },
  bullet: { fontSize: FontSize.bodyLg, fontWeight: '800', lineHeight: 23, minWidth: 16 },
  quoteBox: {
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  quoteText: { fontSize: FontSize.body, lineHeight: 21, fontStyle: 'italic' },
  codeBox: {
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    padding: 12,
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 12.5,
    lineHeight: 19,
  },
  imgWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    marginVertical: 4,
  },
  image: {
    width: '100%',
    height: 210,
    borderRadius: 12,
  },
  lightbox: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
  },
  closeBtn: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomImg: {
    width: '100%',
    height: '80%',
  },
});
