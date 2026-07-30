import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, FlatList, StyleSheet, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import { listMyDirectConversations, DirectConversation } from '../../lib/chat';
import StaffAvatar from '../../components/StaffAvatar';
import SkeletonCard from '../../components/SkeletonCard';
import { useThemeStore } from '../../store/themeStore';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

type Segment = 'emails' | 'chats';

// Row content is pinned to a single line each (avatar 48px is the tallest
// element) — 10px padding × 2 + 48px avatar + 10px marginBottom.
const ROW_HEIGHT = 78;
const SCREEN_WIDTH_MINUS_PADDING = Dimensions.get('window').width - 40;

export default function InboxScreen() {
  const router = useRouter();
  const { userId } = useAuthStore();
  const accentColour = useThemeStore((s) => s.accentColour);
  const [segment, setSegment] = useState<Segment>('chats');
  const [conversations, setConversations] = useState<DirectConversation[]>([]);
  const [loading, setLoading] = useState(true);

  const loadConversations = useCallback(async () => {
    if (!userId) return;
    const convos = await listMyDirectConversations(userId);
    setConversations(convos);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel('inbox-messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, () => {
        loadConversations();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, loadConversations]);

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const emailUnread = 0;

  const renderConversation = useCallback(
    ({ item }: { item: DirectConversation }) => (
      <Pressable style={styles.row} onPress={() => router.push(`/chat/${item.partner.id}`)}>
        <StaffAvatar
          userId={item.partner.id}
          size={48}
          showOnlineDot
          avatarUrl={item.partner.avatarUrl}
          avatarBg={item.partner.avatarBg}
          avatarFg={item.partner.avatarFg}
          name={item.partner.shortName ?? item.partner.fullName}
        />
        <View style={styles.rowTextBlock}>
          <Text style={styles.rowName} numberOfLines={1}>
            {item.partner.shortName ?? item.partner.fullName}
          </Text>
          <Text style={styles.rowPreview} numberOfLines={1}>
            {item.lastMessage?.body ?? 'Say hello'}
          </Text>
        </View>
        {item.unreadCount > 0 && (
          <View style={[styles.unreadBadge, { backgroundColor: accentColour }]}>
            <Text style={styles.unreadBadgeText}>{item.unreadCount}</Text>
          </View>
        )}
      </Pressable>
    ),
    [router, accentColour]
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Inbox</Text>

      <View style={styles.segmentControl}>
        <Pressable style={[styles.segment, segment === 'emails' && styles.segmentActive]} onPress={() => setSegment('emails')}>
          <Text style={[styles.segmentText, segment === 'emails' && styles.segmentTextActive]}>
            Emails{emailUnread > 0 ? ` (${emailUnread})` : ''}
          </Text>
        </Pressable>
        <Pressable style={[styles.segment, segment === 'chats' && styles.segmentActive]} onPress={() => setSegment('chats')}>
          <Text style={[styles.segmentText, segment === 'chats' && styles.segmentTextActive]}>
            Chats{totalUnread > 0 ? ` (${totalUnread})` : ''}
          </Text>
        </Pressable>
      </View>

      {segment === 'emails' ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📭</Text>
          <Text style={styles.emptyTitle}>No emails yet</Text>
          <Text style={styles.emptySubtitle}>Email sync is coming in a future update.</Text>
          {/* Go54 IMAP requires a server-side edge function — deferred, not built in this app. */}
        </View>
      ) : loading ? (
        <View style={styles.listContent}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={{ marginBottom: 10 }}>
              <SkeletonCard width={SCREEN_WIDTH_MINUS_PADDING} height={68} borderRadius={12} />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.channelId}
          contentContainerStyle={styles.listContent}
          windowSize={7}
          maxToRenderPerBatch={12}
          initialNumToRender={12}
          removeClippedSubviews
          getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>💬</Text>
              <Text style={styles.emptyTitle}>No conversations yet</Text>
              <Text style={styles.emptySubtitle}>Start one from the Team directory.</Text>
              <Pressable style={styles.emptyActionButton} onPress={() => router.push('/(tabs)/team')}>
                <Text style={styles.emptyActionText}>Go to Team</Text>
              </Pressable>
            </View>
          }
          renderItem={renderConversation}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLOURS.text1,
  },
  segmentControl: {
    flexDirection: 'row',
    marginTop: 16,
    backgroundColor: COLOURS.bg2,
    borderRadius: 12,
    padding: 4,
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  segmentActive: {
    backgroundColor: COLOURS.card,
  },
  segmentText: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  segmentTextActive: {
    color: COLOURS.text1,
    fontWeight: '700',
  },
  listContent: {
    paddingTop: 16,
    paddingBottom: 32,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 24,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.text1,
  },
  emptySubtitle: {
    marginTop: 4,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
    textAlign: 'center',
  },
  emptyActionButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: COLOURS.dark,
  },
  emptyActionText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLOURS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 10,
    marginBottom: 10,
  },
  rowTextBlock: {
    flex: 1,
  },
  rowName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  rowPreview: {
    marginTop: 2,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
  },
  unreadBadge: {
    backgroundColor: COLOURS.gold,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  unreadBadgeText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLOURS.dark,
  },
});
