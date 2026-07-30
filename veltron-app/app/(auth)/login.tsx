import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, Link } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import { usePresenceStore } from '../../store/presenceStore';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

export default function LoginScreen() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    if (!email || !password) {
      setError('Enter your email and password.');
      return;
    }
    setError(null);
    setLoading(true);

    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError || !data.user) {
      setLoading(false);
      setError(signInError?.message ?? 'Unable to sign in.');
      return;
    }

    const { data: userRow, error: userError } = await supabase
      .from('users')
      .select('role, staff_id')
      .eq('id', data.user.id)
      .single();

    setLoading(false);

    if (userError || !userRow) {
      setError('Signed in, but no staff profile was found for this account.');
      return;
    }

    setAuth(data.user.id, userRow.role, userRow.staff_id);
    usePresenceStore.getState().init(data.user.id);
    router.replace('/(tabs)/home');
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.logoArea}>
        <Text style={styles.logo}>VELTRON</Text>
        <Text style={styles.logoSubtitle}>Staff Portal</Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={[styles.input, focusedField === 'email' && styles.inputFocused]}
          value={email}
          onChangeText={setEmail}
          onFocus={() => setFocusedField('email')}
          onBlur={() => setFocusedField(null)}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          placeholder="you@veltronpartners.com"
          placeholderTextColor={COLOURS.text3}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={[styles.input, focusedField === 'password' && styles.inputFocused]}
          value={password}
          onChangeText={setPassword}
          onFocus={() => setFocusedField('password')}
          onBlur={() => setFocusedField(null)}
          secureTextEntry
          autoComplete="password"
          placeholder="••••••••"
          placeholderTextColor={COLOURS.text3}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={({ pressed }) => [
            styles.button,
            pressed && styles.buttonPressed,
            loading && styles.buttonDisabled,
          ]}
          onPress={handleSignIn}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={COLOURS.dark} />
          ) : (
            <Text style={styles.buttonText}>Sign in</Text>
          )}
        </Pressable>

        <Link href="/(auth)/forgot-password" asChild>
          <Pressable style={styles.forgotLink} hitSlop={8}>
            <Text style={styles.forgotLinkText}>Forgot password?</Text>
          </Pressable>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
    paddingHorizontal: 28,
    justifyContent: 'center',
  },
  logoArea: {
    alignItems: 'center',
    marginBottom: 48,
  },
  logo: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: 4,
    color: COLOURS.dark,
  },
  logoSubtitle: {
    marginTop: 6,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  form: {
    gap: 6,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLOURS.dark,
    paddingHorizontal: 16,
    fontSize: FONT_SIZES.lg,
    color: COLOURS.text1,
    backgroundColor: COLOURS.card,
  },
  inputFocused: {
    borderColor: COLOURS.gold,
    borderWidth: 2,
  },
  error: {
    marginTop: 12,
    color: COLOURS.red,
    fontSize: FONT_SIZES.md,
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
  forgotLink: {
    marginTop: 18,
    alignItems: 'center',
  },
  forgotLinkText: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
    textDecorationLine: 'underline',
  },
});
