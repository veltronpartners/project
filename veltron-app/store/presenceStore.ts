import { create } from 'zustand';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface PresenceState {
  onlineUserIds: Set<string>;
  channel: RealtimeChannel | null;
  init: (myId: string) => void;
  teardown: () => void;
}

// One shared presence channel for the whole app — every StaffAvatar reads
// from this instead of opening its own channel, which would otherwise mean
// one Realtime connection per rendered avatar.
export const usePresenceStore = create<PresenceState>((set, get) => ({
  onlineUserIds: new Set(),
  channel: null,

  init: (myId: string) => {
    if (get().channel) return;

    const channel = supabase.channel('online-staff', {
      config: { presence: { key: myId } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        set({ onlineUserIds: new Set(Object.keys(channel.presenceState())) });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    set({ channel });
  },

  teardown: () => {
    const channel = get().channel;
    if (channel) {
      supabase.removeChannel(channel);
      set({ channel: null, onlineUserIds: new Set() });
    }
  },
}));
