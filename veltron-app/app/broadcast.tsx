import { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, FlatList, StyleSheet } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { sendPushNotification } from '../lib/notify';
import { useThemeStore } from '../store/themeStore';
import { COLOURS, FONT_SIZES } from '../constants/theme';

interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  created_at: string;
}

export default function BroadcastScreen() {
  const router = useRouter();
  const { userId, role } = useAuthStore();
  const accentColour = useThemeStore((s) => s.accentColour);
  const [titleInput, setTitleInput] = useState('');
  const [bodyInput, setBodyInput] = useState('');
  const [posting, setPosting] = useState(false);
  const [announcements, setAnnouncements] = useState<AnnouncementRow[]>([]);

  const loadAnnouncements = useCallback(async () => {
    const { data } = await supabase.from('announcements').select('id, title, body, pinned, created_at').order('created_at', { ascending: false });
    setAnnouncements(data ?? []);
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handlePost = useCallback(async () => {
    if (!userId || !titleInput.trim() || !bodyInput.trim() || posting) return;
    setPosting(true);

    await supabase.from('announcements').insert({
      title: titleInput.trim(),
      body: bodyInput.trim(),
      posted_by: userId,
      pinned: true,
    });

    const { data: allStaff } = await supabase.from('staff_profiles').select('user_id');
    const userIds = (allStaff ?? []).map((s) => s.user_id);
    if (userIds.length > 0) {
      await sendPushNotification({ userIds, title: titleInput.trim(), body: bodyInput.trim() });
    }

    setTitleInput('');
    setBodyInput('');
    setPosting(false);
    loadAnnouncements();
  }, [userId, titleInput, bodyInput, posting, loadAnnouncements]);

  const handleArchive = useCallback(
    async (id: string) => {
      await supabase.from('announcements').update({ pinned: false }).eq('id', id);
      loadAnnouncements();
    },
    [loadAnnouncements]
  );

  const renderAnnouncement = useCallback(
    ({ item }: { item: AnnouncementRow }) => (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          {item.pinned && (
            <Pressable onPress={() => handleArchive(item.id)}>
              <Text style={styles.archiveAction}>Archive</Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.cardBody}>{item.body}</Text>
        <Text style={styles.cardTimestamp}>{new Date(item.created_at).toLocaleString()}</Text>
      </View>
    ),
    [handleArchive]
  );

  if (role !== 'director') {
    return <Redirect href="/(tabs)/home" />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.backAction}>‹ Profile</Text>
        </Pressable>
        <Text style={styles.title}>CEO Broadcasts</Text>
        <View style={styles.spacer} />
      </View>

      <FlatList
        data={announcements}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        windowSize={7}
        maxToRenderPerBatch={10}
        initialNumToRender={10}
        removeClippedSubviews
        ListHeaderComponent={
          <View style={styles.composer}>
            <TextInput
              style={styles.input}
              value={titleInput}
              onChangeText={setTitleInput}
              placeholder="Title"
              placeholderTextColor={COLOURS.text3}
            />
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={bodyInput}
              onChangeText={setBodyInput}
              placeholder="Body"
              placeholderTextColor={COLOURS.text3}
              multiline
            />
            <Pressable
              style={[styles.postButton, { backgroundColor: accentColour }, posting && styles.postButtonDisabled]}
              onPress={handlePost}
              disabled={posting}
            >
              <Text style={styles.postButtonText}>{posting ? 'Posting…' : 'Post to all staff'}</Text>
            </Pressable>
            <Text style={styles.sectionTitle}>Previous broadcasts</Text>
          </View>
        }
        renderItem={renderAnnouncement}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>📣</Text>
            <Text style={styles.emptyTitle}>No broadcasts posted yet.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  backAction: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.text1,
  },
  spacer: {
    width: 60,
  },
  listContent: {
    padding: 20,
    paddingBottom: 40,
  },
  composer: {
    gap: 10,
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    backgroundColor: COLOURS.card,
    paddingHorizontal: 14,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text1,
  },
  inputMultiline: {
    height: 100,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  postButton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: COLOURS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postButtonDisabled: {
    opacity: 0.6,
  },
  postButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLOURS.dark,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.text1,
    marginTop: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 40,
  },
  emptyEmoji: {
    fontSize: 40,
  },
  emptyTitle: {
    marginTop: 10,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  card: {
    backgroundColor: COLOURS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 14,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLOURS.text1,
    flex: 1,
  },
  archiveAction: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.red,
    fontWeight: '600',
  },
  cardBody: {
    marginTop: 6,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  cardTimestamp: {
    marginTop: 8,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text3,
  },
});
