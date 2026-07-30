import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, FlatList, StyleSheet, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { fetchStaffMembers, StaffMember } from '../../lib/staff';
import { roleLabel, departmentForRole, DEPARTMENTS, Department } from '../../lib/roles';
import { rankColour } from '../../lib/rank';
import StaffAvatar from '../../components/StaffAvatar';
import SkeletonCard from '../../components/SkeletonCard';
import { useThemeStore } from '../../store/themeStore';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

const CARD_WIDTH = (Dimensions.get('window').width - 40 - 12) / 2;

export default function TeamScreen() {
  const router = useRouter();
  const accentColour = useThemeStore((s) => s.accentColour);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState<Department>('All');

  useEffect(() => {
    fetchStaffMembers()
      .then(setStaff)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return staff.filter((member) => {
      const matchesDepartment = department === 'All' || departmentForRole(member.role) === department;
      if (!matchesDepartment) return false;
      if (!query) return true;
      return (
        member.fullName.toLowerCase().includes(query) ||
        roleLabel(member.role).toLowerCase().includes(query) ||
        (member.staffId ?? '').toLowerCase().includes(query)
      );
    });
  }, [staff, search, department]);

  const renderStaffCard = useCallback(
    ({ item }: { item: StaffMember }) => (
      <Pressable style={styles.card} onPress={() => router.push(`/staff/${item.id}`)}>
        <StaffAvatar userId={item.id} size={56} showOnlineDot avatarUrl={item.avatarUrl} avatarBg={item.avatarBg} avatarFg={item.avatarFg} name={item.shortName ?? item.fullName} />
        <Text style={styles.cardName}>{item.shortName ?? item.fullName}</Text>
        <Text style={styles.cardRole}>{roleLabel(item.role)}</Text>
        <View style={[styles.rankBadge, { backgroundColor: rankColour(item.rank) }]}>
          <Text style={styles.rankBadgeText}>{item.rank}</Text>
        </View>
      </Pressable>
    ),
    [router]
  );

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>Team</Text>
        <Pressable style={styles.huddleButton} onPress={() => router.push('/huddle')}>
          <Text style={[styles.huddleButtonText, { color: accentColour }]}>Huddle</Text>
        </Pressable>
      </View>

      <TextInput
        style={styles.searchInput}
        value={search}
        onChangeText={setSearch}
        placeholder="Search by name, role, or staff ID"
        placeholderTextColor={COLOURS.text3}
      />

      <View style={styles.pillRow}>
        {DEPARTMENTS.map((dept) => (
          <Pressable
            key={dept}
            style={[styles.pill, department === dept && styles.pillActive]}
            onPress={() => setDepartment(dept)}
          >
            <Text style={[styles.pillText, department === dept && styles.pillTextActive]}>{dept}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.skeletonGrid}>
          {[0, 1, 2, 3].map((i) => (
            <SkeletonCard key={i} width={CARD_WIDTH} height={168} borderRadius={16} />
          ))}
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          windowSize={9}
          maxToRenderPerBatch={12}
          initialNumToRender={12}
          removeClippedSubviews
          renderItem={renderStaffCard}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🔍</Text>
              <Text style={styles.emptyTitle}>No staff found</Text>
              <Text style={styles.emptySubtitle}>Try a different search term or department filter.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
    padding: 20,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLOURS.text1,
  },
  huddleButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: COLOURS.dark,
  },
  huddleButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLOURS.gold,
  },
  searchInput: {
    marginTop: 16,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    backgroundColor: COLOURS.card,
    paddingHorizontal: 14,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text1,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLOURS.card,
    borderWidth: 1,
    borderColor: COLOURS.border,
  },
  pillActive: {
    backgroundColor: COLOURS.dark,
    borderColor: COLOURS.dark,
  },
  pillText: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    paddingTop: 16,
    paddingBottom: 32,
  },
  row: {
    gap: 12,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 16,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 32,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.text1,
  },
  emptySubtitle: {
    marginTop: 4,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
    textAlign: 'center',
  },
  card: {
    flex: 1,
    backgroundColor: COLOURS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 14,
    marginBottom: 12,
    alignItems: 'center',
  },
  cardName: {
    marginTop: 10,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  cardRole: {
    marginTop: 2,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
    textAlign: 'center',
  },
  rankBadge: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  rankBadgeText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
