import { supabase } from './supabase';

// Thin client — the actual PathWave API key, OTP generation, and hashing all
// live server-side in supabase/functions/sms/index.ts. sendOTP intentionally
// returns a boolean rather than the OTP itself: the whole point of routing
// this through an Edge Function is that the plaintext code should exist only
// in the SMS sent to the user's phone, never in the client or its logs.
export async function sendSMS(phoneNumber: string, message: string): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke('sms', {
    body: { action: 'send', phoneNumber, message },
  });
  if (error) return false;
  return !!data?.success;
}

export async function sendOTP(phoneNumber: string): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke('sms', {
    body: { action: 'send_otp', phoneNumber },
  });
  if (error) return false;
  return !!data?.success;
}

export async function verifyOTP(phoneNumber: string, code: string): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke('sms', {
    body: { action: 'verify_otp', phoneNumber, code },
  });
  if (error) return false;
  return !!data?.verified;
}
