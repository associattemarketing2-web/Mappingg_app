import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Logo } from '@/components/ProjectBits';
import { Text, TextInput } from '@/components/ui/Text';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { colors, fonts, radius, shadow } from '@/constants/theme';
import { amenityBySlug } from '@/lib/amenities';
import { CITY_LABELS } from '@/lib/city';
import { AREA_BANDS, cityOf, groupsOf, isGroupKind, type Group, type GroupKind } from '@/lib/entities';
import { fuzzyMatch } from '@/lib/fuzzy';
import { useDeveloperLogos, useProjects } from '@/hooks/usePublicData';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';

// Every locality / developer / configuration / amenity with projects behind it
// (home page → "Explore by need"). A row opens that group's projects.

const COPY: Partial<Record<GroupKind, { title: string; lede: string; search: string; noun: [string, string]; icon: keyof typeof MaterialCommunityIcons.glyphMap }>> = {
  locality: { noun: ['locality', 'localities'], title: 'By Locality', lede: 'Pick an area to see every project there.', search: 'Find a locality', icon: 'map-marker-outline' },
  developer: { noun: ['developer', 'developers'], title: 'By Developer', lede: 'Pick a developer to see all their projects.', search: 'Find a developer', icon: 'office-building-outline' },
  config: { noun: ['option', 'options'], title: 'By Configuration', lede: 'Pick a home size or property type.', search: 'Find a configuration, e.g. 3 BHK', icon: 'bed-outline' },
  amenity: { noun: ['amenity', 'amenities'], title: 'By Amenity', lede: 'Projects whose developers list these amenities.', search: 'Find an amenity, e.g. pool', icon: 'star-outline' },
  area: { noun: ['size range', 'size ranges'], title: 'By Sq Ft', lede: 'Pick a home size (carpet area) to see projects that offer it.', search: 'Find a size, e.g. 1000', icon: 'ruler-square' },
  status: { noun: ['status', 'statuses'], title: 'By Status', lede: 'Upcoming, under construction or ready to move.', search: 'Find a status', icon: 'progress-clock' },
  type: { noun: ['type', 'types'], title: 'By Property Type', lede: 'Apartments, villas, plots, offices and more.', search: 'Find a property type', icon: 'home-city-outline' },
  city: { noun: ['city', 'cities'], title: 'By City', lede: 'Pick a city to see its projects.', search: 'Find a city', icon: 'city-variant-outline' },
};

export default function BrowseHubScreen() {
  const { kind = '' } = useLocalSearchParams<{ kind: string }>();
  const router = useRouter();
  const { projects, isPending, isError, error, refetch } = useProjects();
  const pull = usePullToRefresh(refetch);
  const logos = useDeveloperLogos();
  const [query, setQuery] = useState('');
  const groups = useMemo(() => (isGroupKind(kind) ? groupsOf(kind, projects) : []), [kind, projects]);

  // As typed first; if nothing fits, close spellings ("hinjevadi" → Hinjawadi).
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    // Sizes: a number picks the band it falls in ("1200" → 1,000 – 1,500 sq ft).
    const n = Number(q.replace(/[,\s]|sq.*$/g, ''));
    if (kind === 'area' && Number.isFinite(n) && n > 0) {
      return groups.filter((g) => {
        const band = AREA_BANDS.find((b) => b.slug === g.slug);
        return !!band && n >= band.min && n < band.max;
      });
    }
    const exact = groups.filter((g) => g.label.toLowerCase().includes(q));
    return exact.length ? exact : groups.filter((g) => fuzzyMatch(q, g.label));
  }, [groups, kind, query]);

  const copy = isGroupKind(kind) ? COPY[kind] : undefined;
  if (!copy) return <EmptyState title="Nothing here" text="This page doesn't exist." action={{ title: 'Browse all projects', onPress: () => router.replace('/projects') }} />;
  if (isPending) return <LoadingState />;
  if (isError && !projects.length) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const sub = (g: Group) => {
    const n = `${g.count} project${g.count === 1 ? '' : 's'}`;
    return g.kind === 'locality' && g.pins[0] ? `${CITY_LABELS[cityOf(g.pins[0])]} · ${n}` : n;
  };

  return (
    <>
      <Stack.Screen options={{ title: copy.title }} />
      <FlatList
        data={list}
        keyExtractor={(g) => g.slug}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshing={pull.refreshing}
        onRefresh={pull.onRefresh}
        initialNumToRender={16}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.lede}>{copy.lede}</Text>
            <View style={styles.search}>
              <Ionicons name="search" size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={copy.search}
                placeholderTextColor="#8a938f"
                style={styles.searchInput}
                autoCorrect={false}
                returnKeyType="search"
                accessibilityLabel={copy.search}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
                  <Ionicons name="close-circle" size={20} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.count}>
              {list.length} {copy.noun[list.length === 1 ? 0 : 1]}
            </Text>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="search-outline" title="Nothing matches" text="Try a different spelling or clear the search." />}
        renderItem={({ item }) => {
          const logo = item.kind === 'developer' ? logos.get(item.slug) : undefined;
          const icon = (item.kind === 'amenity' && amenityBySlug(item.slug)?.icon) || (item.kind === 'config' && !/^\d/.test(item.label) ? 'home-variant-outline' : copy.icon);
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/browse/[kind]/[slug]', params: { kind: item.kind, slug: item.slug } })}
              accessibilityRole="button"
              accessibilityLabel={`${item.label}, ${sub(item)}`}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              {logo ? (
                <Logo uri={logo} size={44} />
              ) : (
                <View style={styles.icon}>
                  <MaterialCommunityIcons name={icon} size={22} color={colors.forest} />
                </View>
              )}
              <View style={styles.body}>
                <Text style={styles.label} numberOfLines={1}>
                  {item.label}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {sub(item)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 32, flexGrow: 1 },
  header: { marginBottom: 6 },
  lede: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.text },
  search: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.line,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.ink, paddingVertical: 10 },
  count: { marginTop: 12, fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    marginTop: 10,
    borderRadius: radius.md,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow.card,
  },
  pressed: { opacity: 0.85 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.forestTint },
  body: { flex: 1, minWidth: 0 },
  label: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 20, color: colors.ink },
  sub: { marginTop: 2, fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
});
