import NfcManager, { NfcTech, Ndef } from 'react-native-nfc-manager';
import { supabase } from './supabase';
import { awardXP, XP_AWARDS } from './xp';

// HMAC signing is intentionally omitted here — the shared secret needed to
// sign/verify a tag must live server-side (an Edge Function), never in the
// client bundle. This payload is unsigned for Phase 5; server-side
// verification is a Phase 6 follow-up, matching the spec's own note.
export async function writeNfcTag(userId: string, staffId: string, fullName: string): Promise<void> {
  const payload = JSON.stringify({
    userId,
    staffId,
    fullName,
    timestamp: Date.now(),
  });

  try {
    await NfcManager.requestTechnology(NfcTech.Ndef);
    const bytes = Ndef.encodeMessage([Ndef.textRecord(payload)]);
    if (bytes) {
      await NfcManager.ndefHandler.writeNdefMessage(bytes);
    }
  } finally {
    await NfcManager.cancelTechnologyRequest();
  }
}

export async function checkNfcSupport(): Promise<boolean> {
  try {
    return await NfcManager.isSupported();
  } catch {
    return false;
  }
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

// Mirrors the clock-in slider's own guard — an NFC tap after an already
// completed clock-in today should not insert a duplicate row or award XP
// twice for the same day.
export async function logNfcEntry(userId: string): Promise<{ alreadyClockedIn: boolean }> {
  const { data: profile } = await supabase.from('staff_profiles').select('last_clock_in').eq('user_id', userId).single();

  if (profile?.last_clock_in && isToday(profile.last_clock_in)) {
    return { alreadyClockedIn: true };
  }

  await supabase.from('attendance').insert({
    user_id: userId,
    clock_in_at: new Date().toISOString(),
    entry_method: 'nfc',
  });

  await supabase.from('staff_profiles').update({ last_clock_in: new Date().toISOString() }).eq('user_id', userId);
  await awardXP(userId, XP_AWARDS.clock_in, 'clock_in');

  return { alreadyClockedIn: false };
}
