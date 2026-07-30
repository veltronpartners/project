import { supabase } from './supabase';

export interface VelaMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface VelaContext {
  userName: string;
  role: string;
  staffId: string | null;
  ventureName?: string;
  staffDirectory: { name: string; email: string; phone: string; staffId: string }[];
  pendingTasks: { title: string; due: string | null }[];
}

export async function askVela(messages: VelaMessage[], userContext: VelaContext): Promise<string> {
  const { data, error } = await supabase.functions.invoke('vela', {
    body: { messages, userContext },
  });
  if (error) throw error;
  return data.reply as string;
}

export function getQuickPrompts(role: string): string[] {
  if (role === 'director') {
    return [
      "What's our company-wide task status?",
      'Any royalty milestones this month?',
      'Summarise open approvals',
      "Who's on the team?",
    ];
  }
  if (role === 'veltron_lead') {
    return [
      "What's my venture's royalty tier this month?",
      'What are my pending tasks?',
      'Explain the royalty waterfall',
      'Who do I contact in Finance?',
    ];
  }
  return [
    'What are my pending tasks?',
    'Explain the royalty waterfall',
    "Who's on the team?",
    "What's my rank progress?",
  ];
}
