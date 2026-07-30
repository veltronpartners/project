import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { PayWithFlutterwave } from 'flutterwave-react-native';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { generateReference, ONBOARDING_FEES } from '../lib/payments';
import CelebrationModal from '../components/CelebrationModal';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { COLOURS, FONT_SIZES } from '../constants/theme';

type CompanySize = keyof typeof ONBOARDING_FEES;

const FLUTTERWAVE_PUBLIC_KEY = process.env.EXPO_PUBLIC_FLUTTERWAVE_PUBLIC_KEY;

const SIZE_LABELS: Record<CompanySize, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

export default function PaymentsScreen() {
  return (
    <ErrorBoundary boundaryName="payments" fallbackMessage="Payment processing hit an error. No charge was made if you didn't see a confirmation.">
      <PaymentsScreenContent />
    </ErrorBoundary>
  );
}

function PaymentsScreenContent() {
  const router = useRouter();
  const { userId, role } = useAuthStore();
  const accentColour = useThemeStore((s) => s.accentColour);

  const [companySize, setCompanySize] = useState<CompanySize>('small');
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [reference, setReference] = useState(() => generateReference('onboarding'));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  if (role !== 'director' && role !== 'partnerships_officer') {
    return <Redirect href="/(tabs)/home" />;
  }

  const amount = ONBOARDING_FEES[companySize];
  const formReady = partnerName.trim().length > 0 && partnerEmail.trim().length > 0;

  async function recordPayment(status: 'success' | 'failed', flutterwaveReference: string) {
    await supabase.from('partner_payments').insert({
      partner_name: partnerName.trim(),
      company_size: companySize,
      amount,
      flutterwave_reference: flutterwaveReference,
      status,
      processed_by: userId,
    });
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.backAction}>‹ Back</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>Onboarding fee</Text>

        <View style={styles.sizeRow}>
          {(Object.keys(ONBOARDING_FEES) as CompanySize[]).map((size) => (
            <Pressable
              key={size}
              style={[styles.sizeOption, companySize === size && { borderColor: accentColour, borderWidth: 2 }]}
              onPress={() => setCompanySize(size)}
            >
              <Text style={styles.sizeOptionLabel}>{SIZE_LABELS[size]}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.feeText}>₦{amount.toLocaleString()} onboarding fee</Text>

        <TextInput
          style={styles.input}
          value={partnerName}
          onChangeText={setPartnerName}
          placeholder="Partner company name"
          placeholderTextColor={COLOURS.text3}
        />
        <TextInput
          style={styles.input}
          value={partnerEmail}
          onChangeText={setPartnerEmail}
          placeholder="Partner email"
          placeholderTextColor={COLOURS.text3}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

        {!FLUTTERWAVE_PUBLIC_KEY ? (
          <Text style={styles.errorText}>Payments are not configured on this build.</Text>
        ) : (
          <PayWithFlutterwave
            onRedirect={async (data) => {
              try {
                if (data.status === 'successful') {
                  await recordPayment('success', data.transaction_id ? String(data.transaction_id) : reference);
                  setErrorMessage(null);
                  setShowSuccess(true);
                } else {
                  await recordPayment('failed', reference);
                  setErrorMessage('Payment was not completed. You can try again.');
                  setReference(generateReference('onboarding'));
                }
              } catch {
                setErrorMessage('Payment status could not be recorded. Please contact support if you were charged.');
              }
            }}
            onInitializeError={() => {
              setErrorMessage('Could not start payment. Check your connection and try again.');
            }}
            options={{
              tx_ref: reference,
              authorization: FLUTTERWAVE_PUBLIC_KEY,
              amount,
              currency: 'NGN',
              customer: {
                email: partnerEmail.trim(),
                name: partnerName.trim(),
              },
              customizations: {
                title: 'Veltron Partners Onboarding',
                description: `${SIZE_LABELS[companySize]} company onboarding fee`,
              },
            }}
            customButton={(buttonProps) => (
              <Pressable
                style={[styles.payButton, { backgroundColor: accentColour }, (!formReady || buttonProps.disabled) && styles.payButtonDisabled]}
                onPress={buttonProps.onPress}
                disabled={!formReady || buttonProps.disabled}
              >
                <Text style={styles.payButtonText}>Proceed to payment</Text>
              </Pressable>
            )}
          />
        )}
      </View>

      <CelebrationModal
        visible={showSuccess}
        icon="💳"
        title="Payment received!"
        subtitle={`${partnerName} — ${SIZE_LABELS[companySize]} onboarding`}
        onClose={() => {
          setShowSuccess(false);
          router.back();
        }}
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
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  backAction: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  content: {
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLOURS.text1,
  },
  sizeRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  sizeOption: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    backgroundColor: COLOURS.card,
    alignItems: 'center',
  },
  sizeOptionLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  feeText: {
    marginTop: 4,
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLOURS.text1,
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
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.red,
  },
  payButton: {
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  payButtonDisabled: {
    opacity: 0.5,
  },
  payButtonText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.dark,
  },
});
