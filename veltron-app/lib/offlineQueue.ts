import AsyncStorage from '@react-native-async-storage/async-storage';

const CLOCK_IN_QUEUE_KEY = 'pendingClockIn';
const CHAT_QUEUE_KEY_PREFIX = 'pendingMessages:';

export interface PendingClockIn {
  userId: string;
  queuedAt: string;
}

export async function queuePendingClockIn(entry: PendingClockIn): Promise<void> {
  await AsyncStorage.setItem(CLOCK_IN_QUEUE_KEY, JSON.stringify(entry));
}

export async function getPendingClockIn(): Promise<PendingClockIn | null> {
  const raw = await AsyncStorage.getItem(CLOCK_IN_QUEUE_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearPendingClockIn(): Promise<void> {
  await AsyncStorage.removeItem(CLOCK_IN_QUEUE_KEY);
}

export interface PendingMessage {
  localId: string;
  channelId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

export async function queuePendingMessage(message: PendingMessage): Promise<void> {
  const key = CHAT_QUEUE_KEY_PREFIX + message.channelId;
  const existing = await getPendingMessages(message.channelId);
  existing.push(message);
  await AsyncStorage.setItem(key, JSON.stringify(existing));
}

export async function getPendingMessages(channelId: string): Promise<PendingMessage[]> {
  const raw = await AsyncStorage.getItem(CHAT_QUEUE_KEY_PREFIX + channelId);
  return raw ? JSON.parse(raw) : [];
}

export async function clearPendingMessages(channelId: string): Promise<void> {
  await AsyncStorage.removeItem(CHAT_QUEUE_KEY_PREFIX + channelId);
}
