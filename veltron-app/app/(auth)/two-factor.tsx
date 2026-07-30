import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import { usePresenceStore } from '../../store/presenceStore';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

export default function TwoFactorScreen() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [code, setCode] = useState('');
  const [factorId, setFactorId] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error: factorsError } = await supabase.auth.mfa.listFactors();
      const totpFactor = data?.totp?.find((f) => f.status === 'verified');

      if (factorsError || !totpFactor) {
        setError('No verified authenticator found for this account.');
        setPreparing(false);
        return;
      }

      setFactorId(totpFactor.id);

      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: totpFactor.id,
      });

      if (challengeError || !challenge) {
        setError(challengeError?.message ?? 'Could not start verification.');
        setPreparing(false);
        return;
      }

      setChallengeId(challenge.id);
      setPreparing(false);
    })();
  }, []);

  async function handleVerify() {
    if (!factorId || !challengeId) return;
    setError(null);
    setLoading(true);

    const { data, error: verifyError } = await supabase.auth.mfa.verify({
      factorId,
      challengeId,
      code,
    });

    setLoading(false);

    if (verifyError || !data?.user) {
      setError(verifyError?.message ?? 'Invalid code. Try again.');
      return;
    }

    const { data: userRow } = await supabase
      .from('users')
      .select('role, staff_id')
      .eq('id', data.user.id)
      .single();

    if (userRow) {
      setAuth(data.user.id, userRow.role, userRow.staff_id);
      usePresenceStore.getState().init(data.user.id);
    }

    router.replace('/(tabs)/home');
  }

  const canSubmit = !preparing && !loading && code.length === 6;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Two-factor verification</Text>
      <Text style={styles.subtitle}>Enter the 6-digit code from your authenticator app</Text>

      <TextInput
        style={styles.codeInput}
        value={code}
        onChangeText={(v) => setCode(v.replace(/[^0-9]/g, '').slice(0, 6))}
        keyboardType="number-pad"
        maxLength={6}
        editable={!preparing}
        placeholder="000000"
        placeholderTextColor={COLOURS.text3}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={({ pressed }) => [
          styles.button,
          pressed && styles.buttonPressed,
          !canSubmit && styles.buttonDisabled,
        ]}
        onPress={handleVerify}
        disabled={!canSubmit}
      >
        {loading || preparing ? (
          <ActivityIndicator color={COLOURS.dark} />
        ) : (
          <Text style={styles.buttonText}>Verify</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
    paddingHorizontal: 28,
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLOURS.dark,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
    textAlign: 'center',
  },
  codeInput: {
    marginTop: 40,
    height: 64,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLOURS.dark,
    backgroundColor: COLOURS.card,
    textAlign: 'center',
    fontSize: 28,
    letterSpacing: 12,
    fontVariant: ['tabular-nums'],
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: COLOURS.text1,
  },
  error: {
    marginTop: 16,
    color: COLOURS.red,
    fontSize: FONT_SIZES.md,
    textAlign: 'center',
  },
  button: {
    marginTop: 28,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLOURS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.dark,
  },
});
