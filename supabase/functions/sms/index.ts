// PathWave SMS/OTP relay. The PathWave API key must never reach the client —
// every call goes through here. Deploy: supabase functions deploy sms
// Secrets: supabase secrets set PATHWAVE_API_KEY=... PATHWAVE_API_URL=... PATHWAVE_SENDER_ID=...
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const PATHWAVE_API_KEY = Deno.env.get('PATHWAVE_API_KEY')!;
const PATHWAVE_API_URL = Deno.env.get('PATHWAVE_API_URL')!;
const PATHWAVE_SENDER_ID = Deno.env.get('PATHWAVE_SENDER_ID') ?? 'VeltronApp';
const OTP_TTL_MINUTES = 10;

async function hashOtp(code: string): Promise<string> {
  const data = new TextEncoder().encode(code);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sendViaPathWave(phoneNumber: string, message: string): Promise<boolean> {
  try {
    const response = await fetch(PATHWAVE_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${PATHWAVE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ to: phoneNumber, message, sender_id: PATHWAVE_SENDER_ID }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

serve(async (req) => {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const {
      data: { user },
    } = await supabaseAdmin.auth.getUser(authHeader.replace('Bearer ', ''));
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthenticated' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const { action, phoneNumber, message, code } = await req.json();

    if (action === 'send') {
      const success = await sendViaPathWave(phoneNumber, message);
      await supabaseAdmin.from('sms_logs').insert({
        phone_number: phoneNumber,
        message_preview: String(message).slice(0, 60),
        status: success ? 'sent' : 'failed',
        sent_by: user.id,
      });
      return new Response(JSON.stringify({ success }), { headers: { 'Content-Type': 'application/json' } });
    }

    if (action === 'send_otp') {
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const success = await sendViaPathWave(phoneNumber, `Your Veltron verification code is ${otp}. It expires in ${OTP_TTL_MINUTES} minutes.`);

      if (success) {
        const otpHash = await hashOtp(otp);
        const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000).toISOString();
        await supabaseAdmin.from('otp_verifications').insert({ phone_number: phoneNumber, otp_hash: otpHash, expires_at: expiresAt });
      }

      await supabaseAdmin.from('sms_logs').insert({
        phone_number: phoneNumber,
        message_preview: 'OTP code',
        status: success ? 'sent' : 'failed',
        sent_by: user.id,
      });

      return new Response(JSON.stringify({ success }), { headers: { 'Content-Type': 'application/json' } });
    }

    if (action === 'verify_otp') {
      const otpHash = await hashOtp(code);
      const { data: record } = await supabaseAdmin
        .from('otp_verifications')
        .select('id, expires_at, used')
        .eq('phone_number', phoneNumber)
        .eq('otp_hash', otpHash)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!record || record.used || new Date(record.expires_at) < new Date()) {
        return new Response(JSON.stringify({ verified: false }), { headers: { 'Content-Type': 'application/json' } });
      }

      await supabaseAdmin.from('otp_verifications').update({ used: true }).eq('id', record.id);
      return new Response(JSON.stringify({ verified: true }), { headers: { 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
