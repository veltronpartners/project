import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

export default function ForgotPasswordScreen() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSend() {
    if (!email) {
      setError('Enter your email address.');
      return;
    }
    setError(null);
    setLoading(true);

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim());

    setLoading(false);

    if (resetError) {
      setError(resetError.message);
      return;
    }

    setSent(true);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Reset your password</Text>
      <Text style={styles.subtitle}>We'll email you a link to reset it</Text>

      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
        placeholder="you@veltronpartners.com"
        placeholderTextColor={COLOURS.text3}
        editable={!sent}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {sent ? <Text style={styles.success}>Reset link sent — check your inbox.</Text> : null}

      <Pressable
        style={({ pressed }) => [
          styles.button,
          pressed && styles.buttonPressed,
          (loading || sent) && styles.buttonDisabled,
        ]}
        onPress={handleSend}
        disabled={loading || sent}
      >
        {loading ? (
          <ActivityIndicator color={COLOURS.dark} />
        ) : (
          <Text style={styles.buttonText}>{sent ? 'Sent' : 'Send reset link'}</Text>
        )}
      </Pressable>

      <Pressable style={styles.backLink} onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
        <Text style={styles.backLinkText}>Back to sign in</Text>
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
  input: {
    marginTop: 32,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLOURS.dark,
    paddingHorizontal: 16,
    fontSize: FONT_SIZES.lg,
    color: COLOURS.text1,
    backgroundColor: COLOURS.card,
  },
  error: {
    marginTop: 12,
    color: COLOURS.red,
    fontSize: FONT_SIZES.md,
    textAlign: 'center',
  },
  success: {
    marginTop: 12,
    color: COLOURS.green,
    fontSize: FONT_SIZES.md,
    textAlign: 'center',
  },
  button: {
    marginTop: 24,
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
  backLink: {
    marginTop: 18,
    alignItems: 'center',
  },
  backLinkText: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
    textDecorationLine: 'underline',
  },
});
