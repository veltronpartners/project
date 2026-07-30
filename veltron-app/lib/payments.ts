export interface PaymentConfig {
  amount: number;
  currency: 'NGN';
  email: string;
  fullName: string;
  reference: string;
  description: string;
}

export function generateReference(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export const ONBOARDING_FEES = {
  small: 100000,
  medium: 250000,
  large: 500000,
};
