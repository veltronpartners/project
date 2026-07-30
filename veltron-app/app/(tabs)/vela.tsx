import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, FlatList, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import { fetchStaffMembers } from '../../lib/staff';
import { askVela, getQuickPrompts, VelaMessage, VelaContext } from '../../lib/vela';
import { roleLabel } from '../../lib/roles';
import { useThemeStore } from '../../store/themeStore';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

export default function VelaScreen() {
  return (
    <ErrorBoundary boundaryName="vela" fallbackMessage="Vela ran into a problem. Your conversation history for this session was not saved anyway.">
      <VelaScreenContent />
    </ErrorBoundary>
  );
}

function VelaScreenContent() {
  const { userId, role, staffId } = useAuthStore();
  const isConnected = useNetworkStatus();
  const accentColour = useThemeStore((s) => s.accentColour);
  const [messages, setMessages] = useState<VelaMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [contextReady, setContextReady] = useState(false);

  useEffect(() => {
    setContextReady(!!userId);
  }, [userId]);

  async function buildContext(): Promise<VelaContext | null> {
    if (!userId || !role) return null;

    const [{ data: userRow }, { data: profileRow }, staffDirectory, { data: taskRows }] = await Promise.all([
      supabase.from('users').select('full_name').eq('id', userId).single(),
      supabase.from('staff_profiles').select('venture_id').eq('user_id', userId).single(),
      fetchStaffMembers(),
      supabase
        .from('project_tasks')
        .select('title, due_date')
        .eq('assignee_id', userId)
        .neq('status', 'complete')
        .order('due_date', { ascending: true, nullsFirst: false })
        .limit(5),
    ]);

    let ventureName: string | undefined;
    if (profileRow?.venture_id) {
      const { data: venture } = await supabase.from('ventures').select('name').eq('id', profileRow.venture_id).single();
      ventureName = venture?.name;
    }

    return {
      userName: userRow?.full_name ?? 'there',
      role: roleLabel(role),
      staffId,
      ...(ventureName ? { ventureName } : {}),
      staffDirectory: staffDirectory.map((s) => ({
        name: s.fullName,
        email: s.email,
        phone: s.phone ?? '',
        staffId: s.staffId ?? '',
      })),
      pendingTasks: (taskRows ?? []).map((t) => ({ title: t.title, due: t.due_date })),
    };
  }

  async function send(text: string) {
    const body = text.trim();
    if (!body || sending) return;

    const nextMessages: VelaMessage[] = [...messages, { role: 'user', content: body }];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const context = await buildContext();
      if (!context) return;
      const reply = await askVela(nextMessages, context);
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch {
      setMessages((prev) => [...prev, { role: 'assistant', content: "Sorry, I couldn't reach Vela right now." }]);
    } finally {
      setSending(false);
    }
  }

  const quickPrompts = role ? getQuickPrompts(role) : [];

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <View style={[styles.velaAvatar, { backgroundColor: accentColour }]}>
          <Text style={styles.velaAvatarIcon}>🤖</Text>
        </View>
        <View style={styles.headerTextBlock}>
          <Text style={styles.headerTitle}>Vela</Text>
          <View style={styles.headerSubtitleRow}>
            <View style={styles.liveDot} />
            <Text style={styles.headerSubtitle}>Veltron's AI · context loaded</Text>
          </View>
        </View>
      </View>

      {messages.length === 0 && (
        <FlatList
          data={quickPrompts}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.chipRow}
          renderItem={({ item }) => (
            <Pressable style={styles.chip} onPress={() => send(item)}>
              <Text style={styles.chipText}>{item}</Text>
            </Pressable>
          )}
        />
      )}

      <FlatList
        data={messages}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.listContent}
        windowSize={7}
        maxToRenderPerBatch={15}
        initialNumToRender={15}
        removeClippedSubviews
        renderItem={({ item }) => (
          <View style={[styles.bubbleRow, item.role === 'user' ? styles.bubbleRowOutgoing : styles.bubbleRowIncoming]}>
            <View style={[styles.bubble, item.role === 'user' ? styles.bubbleOutgoing : styles.bubbleIncoming]}>
              <Text style={item.role === 'user' ? styles.bubbleTextOutgoing : styles.bubbleTextIncoming}>{item.content}</Text>
            </View>
          </View>
        )}
        ListFooterComponent={
          sending ? (
            <View style={[styles.bubbleRow, styles.bubbleRowIncoming]}>
              <View style={[styles.bubble, styles.bubbleIncoming]}>
                <Text style={styles.typingDots}>• • •</Text>
              </View>
            </View>
          ) : null
        }
      />

      {!isConnected ? (
        <View style={styles.offlineNotice}>
          <Text style={styles.offlineNoticeText}>Vela needs an internet connection</Text>
        </View>
      ) : (
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask Vela"
          placeholderTextColor={COLOURS.text3}
          editable={contextReady}
          onSubmitEditing={() => send(input)}
        />
        <Pressable style={styles.sendButton} onPress={() => send(input)} accessibilityRole="button" accessibilityLabel="Send message">
          <Text style={[styles.sendButtonText, { color: accentColour }]}>➤</Text>
        </Pressable>
      </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLOURS.dark,
    padding: 16,
    paddingTop: 20,
  },
  velaAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLOURS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  velaAvatarIcon: {
    fontSize: 22,
  },
  headerTextBlock: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLOURS.green,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255,255,255,0.6)',
  },
  chipRow: {
    gap: 8,
    padding: 16,
  },
  chip: {
    backgroundColor: COLOURS.card,
    borderWidth: 1,
    borderColor: COLOURS.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxWidth: 220,
  },
  chipText: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text1,
  },
  listContent: {
    padding: 16,
    gap: 8,
    flexGrow: 1,
  },
  bubbleRow: {
    marginBottom: 4,
  },
  bubbleRowOutgoing: {
    alignItems: 'flex-end',
  },
  bubbleRowIncoming: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleOutgoing: {
    backgroundColor: COLOURS.dark,
    borderBottomRightRadius: 4,
  },
  bubbleIncoming: {
    backgroundColor: COLOURS.card,
    borderWidth: 1,
    borderColor: COLOURS.border,
    borderBottomLeftRadius: 4,
  },
  bubbleTextOutgoing: {
    color: '#FFFFFF',
    fontSize: FONT_SIZES.md,
  },
  bubbleTextIncoming: {
    color: COLOURS.text1,
    fontSize: FONT_SIZES.md,
  },
  typingDots: {
    color: COLOURS.text3,
    fontSize: FONT_SIZES.md,
  },
  offlineNotice: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLOURS.border,
    alignItems: 'center',
  },
  offlineNoticeText: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLOURS.border,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLOURS.border,
    backgroundColor: COLOURS.card,
    paddingHorizontal: 14,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text1,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLOURS.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonText: {
    color: COLOURS.gold,
    fontSize: 18,
  },
});
