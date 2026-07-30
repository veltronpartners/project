import { supabase } from './supabase';

interface NotifyParams {
  userId?: string;
  userIds?: string[];
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export async function sendPushNotification(params: NotifyParams): Promise<void> {
  await supabase.functions.invoke('notify', { body: params });
}
