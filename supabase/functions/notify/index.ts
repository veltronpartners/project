// Push notification relay for Phase 3 gestures (task assignment, huddle
// formation). Looks up push tokens server-side by user id rather than
// trusting client-supplied tokens — otherwise any authenticated caller could
// use this as an open relay to spam arbitrary Expo push tokens.
// Deploy: supabase functions deploy notify
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are auto-injected into every
// Edge Function by Supabase — no secrets to set for this one.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

serve(async (req) => {
  try {
    const { userId, userIds, title, body, data } = await req.json();
    const targets: string[] = userIds ?? (userId ? [userId] : []);

    if (targets.length === 0) {
      return new Response(JSON.stringify({ error: 'userId or userIds is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const { data: profiles } = await supabaseAdmin
      .from('staff_profiles')
      .select('push_token')
      .in('user_id', targets)
      .not('push_token', 'is', null);

    const messages = (profiles ?? [])
      .filter((p) => p.push_token)
      .map((p) => ({ to: p.push_token, title, body, data, sound: 'default' }));

    if (messages.length === 0) {
      return new Response(JSON.stringify({ skipped: true, reason: 'no registered push tokens' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
    });

    const result = await response.json();
    return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
