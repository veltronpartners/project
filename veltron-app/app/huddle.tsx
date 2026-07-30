import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import HuddleCircles from '../components/HuddleCircles';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { COLOURS, FONT_SIZES } from '../constants/theme';

export default function HuddleScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.backAction}>‹ Team</Text>
        </Pressable>
        <Text style={styles.title}>Huddle</Text>
        <View style={styles.spacer} />
      </View>
      <ErrorBoundary boundaryName="huddle" fallbackMessage="The huddle canvas hit an error. Tap back to return to Team — no data was lost.">
        <HuddleCircles />
      </ErrorBoundary>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  backAction: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.text1,
  },
  spacer: {
    width: 60,
  },
});
