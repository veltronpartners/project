import { useEffect, useState } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import Svg, { Circle, Ellipse } from 'react-native-svg';
import { fetchStaffMember } from '../lib/staff';
import { usePresenceStore } from '../store/presenceStore';
import { COLOURS } from '../constants/theme';

interface StaffAvatarProps {
  userId: string;
  size: number;
  showOnlineDot?: boolean;
  avatarUrl?: string | null;
  avatarBg?: string;
  avatarFg?: string;
  name?: string;
}

export default function StaffAvatar({
  userId,
  size,
  showOnlineDot = false,
  avatarUrl: avatarUrlProp,
  avatarBg: avatarBgProp,
  avatarFg: avatarFgProp,
  name,
}: StaffAvatarProps) {
  const hasProvidedColours = avatarBgProp !== undefined && avatarFgProp !== undefined;

  const [fetched, setFetched] = useState<{ avatarUrl: string | null; avatarBg: string; avatarFg: string; fullName: string } | null>(null);
  const isOnline = usePresenceStore((s) => s.onlineUserIds.has(userId));

  useEffect(() => {
    if (hasProvidedColours) return;
    let cancelled = false;
    fetchStaffMember(userId).then((member) => {
      if (!cancelled && member) {
        setFetched({ avatarUrl: member.avatarUrl, avatarBg: member.avatarBg, avatarFg: member.avatarFg, fullName: member.fullName });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId, hasProvidedColours]);

  const avatarUrl = hasProvidedColours ? avatarUrlProp ?? null : fetched?.avatarUrl ?? null;
  const avatarBg = hasProvidedColours ? avatarBgProp! : fetched?.avatarBg ?? COLOURS.dark;
  const avatarFg = hasProvidedColours ? avatarFgProp! : fetched?.avatarFg ?? COLOURS.gold;
  const resolvedName = name ?? fetched?.fullName;

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={resolvedName ? `${resolvedName}'s profile photo` : 'Staff profile photo'}
    >
      {avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={50} fill={avatarBg} />
          <Ellipse cx={50} cy={78} rx={32} ry={26} fill={avatarFg} fillOpacity={0.7} />
          <Circle cx={50} cy={40} r={19} fill={avatarFg} />
        </Svg>
      )}
      {showOnlineDot && (
        <View
          style={[
            styles.onlineDot,
            {
              width: size * 0.18,
              height: size * 0.18,
              borderRadius: size * 0.09,
              backgroundColor: isOnline ? COLOURS.green : COLOURS.text3,
              right: -1,
              bottom: -1,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  onlineDot: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
