import { View } from 'react-native';
import { Tabs } from 'expo-router';
import Svg, { Path, Circle, Rect, Line, Polyline } from 'react-native-svg';
import { COLOURS, FONT_SIZES } from '../../constants/theme';
import { useThemeStore } from '../../store/themeStore';

type IconProps = { color: string; size: number };

function HomeIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline points="9 22 9 12 15 12 15 22" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function TeamIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={9} cy={7} r={4} stroke={color} strokeWidth={2} />
      <Path d="M23 21v-2a4 4 0 0 0-3-3.87" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M16 3.13a4 4 0 0 1 0 7.75" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function VelaIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={4} y={4} width={16} height={16} rx={2} stroke={color} strokeWidth={2} />
      <Rect x={9} y={9} width={6} height={6} stroke={color} strokeWidth={2} />
      <Line x1={9} y1={1} x2={9} y2={4} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={15} y1={1} x2={15} y2={4} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={9} y1={20} x2={9} y2={23} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={15} y1={20} x2={15} y2={23} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={20} y1={9} x2={23} y2={9} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={20} y1={14} x2={23} y2={14} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={1} y1={9} x2={4} y2={9} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={1} y1={14} x2={4} y2={14} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function InboxIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="22 12 16 12 14 15 10 15 8 12 2 12" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path
        d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ProfileIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={12} cy={7} r={4} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

function TabIcon({ icon: Icon, color, focused }: { icon: (p: IconProps) => React.JSX.Element; color: string; focused: boolean }) {
  const accentColour = useThemeStore((s) => s.accentColour);
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Icon color={color} size={22} />
      <View
        style={{
          marginTop: 4,
          width: 18,
          height: 3,
          borderRadius: 2,
          backgroundColor: focused ? accentColour : 'transparent',
        }}
      />
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLOURS.dark,
        tabBarInactiveTintColor: COLOURS.text3,
        tabBarStyle: {
          backgroundColor: COLOURS.card,
          borderTopColor: COLOURS.border,
        },
        tabBarLabelStyle: {
          fontSize: 9,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => <TabIcon icon={HomeIcon} color={color as string} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="team"
        options={{
          title: 'Team',
          tabBarIcon: ({ color, focused }) => <TabIcon icon={TeamIcon} color={color as string} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="vela"
        options={{
          title: 'Vela',
          tabBarIcon: ({ color, focused }) => <TabIcon icon={VelaIcon} color={color as string} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: 'Inbox',
          tabBarIcon: ({ color, focused }) => <TabIcon icon={InboxIcon} color={color as string} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => <TabIcon icon={ProfileIcon} color={color as string} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
