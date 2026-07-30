// Vela — Veltron's internal AI assistant. Runs server-side so the Groq API
// key is never exposed to the React Native client (spec §11).
// Deploy: supabase functions deploy vela
// Secret: supabase secrets set GROQ_API_KEY=... (or dashboard → Edge Functions → Secrets)
// verify_jwt defaults to true, so Supabase rejects unauthenticated calls before this code runs.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

interface VelaContext {
  userName: string;
  role: string;
  staffId: string | null;
  ventureName?: string;
  staffDirectory: { name: string; email: string; phone: string; staffId: string }[];
  pendingTasks: { title: string; due: string | null }[];
}

interface VelaMessage {
  role: 'user' | 'assistant';
  content: string;
}

function buildSystemPrompt(userContext: VelaContext): string {
  return `You are Vela, the internal AI assistant for Veltron Partners Limited.
You are talking to ${userContext.userName} (${userContext.role}, ${userContext.staffId ?? 'no staff ID on file'}).
${userContext.ventureName ? `They manage the ${userContext.ventureName} venture.` : ''}

Veltron royalty waterfall (in order):
1. Operations costs
2. Venture staff salaries
3. Veltron royalty (% of gross monthly revenue)
4. Lead Incentive Pool
5. Remainder retained by Veltron

Royalty tier table:
₦0–₦500,000/month → 0%
₦500,001–₦2,000,000/month → 10%
₦2,000,001–₦5,000,000/month → 15%
₦5,000,001–₦10,000,000/month → 20%
Above ₦10,000,000/month → 25%

Staff directory (for contact lookups):
${JSON.stringify(userContext.staffDirectory)}

Current pending tasks: ${JSON.stringify(userContext.pendingTasks)}

Respond concisely and in plain English. Never invent numbers or policy you were not given.`;
}

serve(async (req) => {
  try {
    const { messages, userContext }: { messages: VelaMessage[]; userContext: VelaContext } = await req.json();

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${Deno.env.get('GROQ_API_KEY')}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        max_tokens: 1024,
        messages: [{ role: 'system', content: buildSystemPrompt(userContext) }, ...messages],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      return new Response(JSON.stringify({ error: errorBody }), {
        status: response.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const data = await response.json();
    return new Response(JSON.stringify({ reply: data.choices[0].message.content }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
