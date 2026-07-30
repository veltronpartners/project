import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { roleLabel } from '../lib/roles';
import { rankColour } from '../lib/rank';
import { writeNfcTag, checkNfcSupport, logNfcEntry } from '../lib/nfc';
import StaffAvatar from '../components/StaffAvatar';
import { useThemeStore } from '../store/themeStore';
import { ErrorBoundary } from '../components/ErrorBoundary';
import LoadingSpinner from '../components/LoadingSpinner';
import { COLOURS, FONT_SIZES } from '../constants/theme';

interface CardData {
  fullName: string;
  role: string;
  avatarUrl: string | null;
  avatarBg: string;
  avatarFg: string;
  rank: string;
  memberSince: string;
}

function formatMonthYear(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export default function IdCardScreen() {
  return (
    <ErrorBoundary boundaryName="id-card" fallbackMessage="NFC behaves differently across devices — this screen hit a snag. Your ID and QR code are unaffected.">
      <IdCardScreenContent />
    </ErrorBoundary>
  );
}

function IdCardScreenContent() {
  const router = useRouter();
  const { userId, staffId } = useAuthStore();
  const accentColour = useThemeStore((s) => s.accentColour);
  const [card, setCard] = useState<CardData | null>(null);
  const [nfcSupported, setNfcSupported] = useState<boolean | null>(null);
  const [nfcStatus, setNfcStatus] = useState<'idle' | 'writing' | 'ready' | 'error'>('idle');

  useEffect(() => {
    if (!userId) return;
    Promise.all([
      supabase.from('users').select('full_name, role, avatar_url').eq('id', userId).single(),
      supabase.from('staff_profiles').select('avatar_bg, avatar_fg, rank, created_at').eq('user_id', userId).single(),
    ]).then(([{ data: userRow }, { data: profileRow }]) => {
      if (userRow && profileRow) {
        setCard({
          fullName: userRow.full_name,
          role: userRow.role,
          avatarUrl: userRow.avatar_url,
          avatarBg: profileRow.avatar_bg,
          avatarFg: profileRow.avatar_fg,
          rank: profileRow.rank,
          memberSince: profileRow.created_at,
        });
      }
    });
  }, [userId]);

  useEffect(() => {
    checkNfcSupport().then(setNfcSupported);
  }, []);

  async function handleNfcTap() {
    if (!userId || !staffId || !card) return;
    setNfcStatus('writing');
    try {
      await writeNfcTag(userId, staffId, card.fullName);
      await logNfcEntry(userId);
      setNfcStatus('ready');
      setTimeout(() => setNfcStatus('idle'), 3000);
    } catch {
      setNfcStatus('error');
      setTimeout(() => setNfcStatus('idle'), 3000);
    }
  }

  if (!card || !userId) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <LoadingSpinner />
      </View>
    );
  }

  const qrValue = JSON.stringify({
    vltId: staffId,
    userId,
    name: card.fullName,
    timestamp: Date.now(),
  });

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.backAction}>‹ Profile</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={[styles.header, { color: accentColour }]}>VELTRON PARTNERS LIMITED</Text>

        <View style={[styles.avatarRing, { borderColor: accentColour }]}>
          <StaffAvatar userId={userId} size={80} avatarUrl={card.avatarUrl} avatarBg={card.avatarBg} avatarFg={card.avatarFg} name={card.fullName} />
        </View>

        <Text style={styles.fullName}>{card.fullName}</Text>
        <Text style={styles.roleSubtitle}>{roleLabel(card.role)}</Text>
        {staffId && <Text style={[styles.staffId, { color: accentColour }]}>{staffId}</Text>}

        <View style={[styles.rankChip, { backgroundColor: rankColour(card.rank) }]}>
          <Text style={styles.rankChipText}>🏅 {card.rank}</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.qrWrapper}>
          <QRCode value={qrValue} size={160} color={COLOURS.dark} backgroundColor="#FFFFFF" quietZone={8} />
        </View>

        {nfcSupported === false ? (
          <Text style={styles.nfcUnavailable}>NFC not available on this device</Text>
        ) : (
          <Pressable
            style={[styles.nfcButton, { borderColor: accentColour }, nfcStatus === 'ready' && styles.nfcButtonReady]}
            onPress={handleNfcTap}
            disabled={nfcStatus === 'writing'}
          >
            <Text
              style={[
                styles.nfcButtonText,
                { color: accentColour },
                nfcStatus === 'ready' && styles.nfcButtonTextReady,
              ]}
            >
              {nfcStatus === 'writing' ? 'Hold near reader…' : nfcStatus === 'ready' ? 'Ready to tap ✓' : nfcStatus === 'error' ? 'Try again' : 'Tap to use NFC'}
            </Text>
          </Pressable>
        )}

        <Text style={styles.memberSince}>Member since {formatMonthYear(card.memberSince)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.dark,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    flex: 1,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: 'rgba(255,255,255,0.6)',
    fontSize: FONT_SIZES.lg,
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  backAction: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  card: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 12,
  },
  header: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLOURS.gold,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  avatarRing: {
    marginTop: 24,
    borderWidth: 3,
    borderColor: COLOURS.gold,
    borderRadius: 46,
    padding: 3,
  },
  fullName: {
    marginTop: 16,
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  roleSubtitle: {
    marginTop: 4,
    fontSize: FONT_SIZES.md,
    color: 'rgba(255,255,255,0.6)',
  },
  staffId: {
    marginTop: 8,
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.gold,
    letterSpacing: 3,
  },
  rankChip: {
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 14,
  },
  rankChipText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  divider: {
    marginTop: 24,
    width: '60%',
    height: 1,
    backgroundColor: 'rgba(227,163,29,0.4)',
  },
  qrWrapper: {
    marginTop: 24,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  nfcButton: {
    marginTop: 24,
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: COLOURS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nfcButtonReady: {
    backgroundColor: COLOURS.green,
    borderColor: COLOURS.green,
  },
  nfcButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLOURS.gold,
  },
  nfcButtonTextReady: {
    color: COLOURS.dark,
  },
  nfcUnavailable: {
    marginTop: 24,
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255,255,255,0.4)',
  },
  memberSince: {
    marginTop: 20,
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255,255,255,0.4)',
  },
});
