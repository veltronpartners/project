import { useEffect } from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { COLOURS, FONT_SIZES } from '../constants/theme';
import { useThemeStore } from '../store/themeStore';

const ENTRANCE_SPRING = { mass: 1, damping: 14, stiffness: 180 };

interface CelebrationModalProps {
  visible: boolean;
  icon: string;
  title: string;
  subtitle: string;
  onClose: () => void;
}

export default function CelebrationModal({ visible, icon, title, subtitle, onClose }: CelebrationModalProps) {
  const accentColour = useThemeStore((s) => s.accentColour);
  const scale = useSharedValue(0.8);
  const opacity = useSharedValue(0);

  useEffect(() => {
    scale.value = withSpring(visible ? 1 : 0.8, ENTRANCE_SPRING);
    opacity.value = withSpring(visible ? 1 : 0, ENTRANCE_SPRING);
  }, [visible]);

  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View style={contentStyle}>
          <Text style={styles.icon}>{icon}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <Pressable
            style={({ pressed }) => [styles.button, { backgroundColor: accentColour }, pressed && styles.buttonPressed]}
            onPress={onClose}
          >
            <Text style={styles.buttonText}>Let's go</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(52, 51, 31, 0.93)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  icon: {
    fontSize: 56,
    textAlign: 'center',
  },
  title: {
    marginTop: 16,
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    fontSize: FONT_SIZES.md,
    color: 'rgba(255,255,255,0.55)',
    textAlign: 'center',
  },
  button: {
    marginTop: 32,
    height: 52,
    paddingHorizontal: 40,
    borderRadius: 14,
    backgroundColor: COLOURS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.dark,
  },
});
