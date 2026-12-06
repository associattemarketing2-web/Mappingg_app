import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Redirect, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/Text';
import { Brand, CompareBanner, Dots, FeaturedCard, GREEN, GREEN_DEEP, HeaderButton, IntentTab, NeedTile, PAGE_BG, SectionHead, Stat } from '@/components/home/HomeBits';
import { MapGate } from '@/components/map/MapGate';
import { MapPreview } from '@/components/map/MapPreview';
import { OfflineBanner } from '@/components/OfflineBanner';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { colors, fonts } from '@/constants/theme';
import { cityOf, developerGroups, localityGroups } from '@/lib/entities';
import { usePins } from '@/hooks/usePublicData';
import { useFavorites } from '@/hooks/useSavedList';
import { awaitingApproval, isAgent, isDeveloper, panelOf, useAuth } from '@/providers/AuthProvider';
import { useGuestGate } from '@/providers/GuestGateProvider';
import { useToast } from '@/providers/ToastProvider';
import { siteMode } from '@/lib/siteMode';
import { hasCoords } from '@/services/publicData';
import type { Pin } from '@/types/models';

// The app's one home page, for everyone: brand header, "Find your next home in
// Pune" with search, Buy / Rent / Invest / Compare, the live map of Pune, the
// live numbers, featured projects, the compare banner and "Explore by need".
// Guests see the same page; the profile button takes them to sign in.
// The full-screen map is the "Map" tab.

export default function HomeScreen() {
  const { status, user, signOut } = useAuth();
  if (status === 'loading') return <LoadingState label="Opening Mappingg…" />;
  if (status === 'signedOut' || !user) return <Home />;
  // Staff and approved developers → their panel.
  if (user.needsMobile) return <MapGate kind="mobile" />;
  if (panelOf(user) && !siteMode.get()) return <Redirect href="/panel" />;
  if (awaitingApproval(user)) return <MapGate kind="pending" onSignOut={signOut} />;
  return <Home />;
}

const GUTTER = 18;
const FEATURED_GAP = 12;
const TOWERS = require('@assets/images/hero/towers.webp');
const count = (n: number) => n.toLocaleString('en-IN');

function Home() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const gate = useGuestGate();
  const pinsQ = usePins();
  const favorites = useFavorites(toast);
  const agent = isAgent(user);
  const [scrollOn, setScrollOn] = useState(true);
  const [page, setPage] = useState(0);
  // About 1.15 cards on screen, so the row reads as scrollable.
  const cardW = Math.round(Math.min(400, width - GUTTER * 2 - 34));
  const towersW = Math.round(Math.min(300, width * 0.56));

  const pins = useMemo(() => (pinsQ.data || []).filter(hasCoords), [pinsQ.data]);
  const projects = useMemo(() => pins.filter((p) => p.isProject), [pins]);
  const pune = useMemo(() => projects.filter((p) => cityOf(p) === 'pune'), [projects]);
  const featured = useMemo(() => {
    const live = projects.filter((p) => p.status !== 'sold');
    const hasImg = (p: Pin) => Number(!!(p.image || p.brochureImage));
    return [...live]
      .sort((a, b) => hasImg(b) - hasImg(a) || Number(b.highlighted) - Number(a.highlighted) || (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 6);
  }, [projects]);
  const stats = useMemo(
    () => ({
      localities: localityGroups(projects).length,
      developers: developerGroups(projects).length,
      rera: projects.filter((p) => p.reraNumber.trim()).length,
    }),
    [projects],
  );

  // Guests get a few free project pages, then the sign-up popup.
  const open = useCallback(
    (p: Pin) => {
      if (gate.allow('project', p.id)) router.push({ pathname: '/project/[slug]', params: { slug: p.slug } });
    },
    [gate, router],
  );
  const status = (slug: string) => router.push({ pathname: '/browse/[kind]/[slug]', params: { kind: 'status', slug } });
  const search = () => router.push({ pathname: '/map', params: { search: String(Date.now()) } });
  const onFeaturedScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / (cardW + FEATURED_GAP)));

  if (pinsQ.isError && !pinsQ.data) return <ErrorState error={pinsQ.error} onRetry={() => void pinsQ.refetch()} />;

  const loading = pinsQ.isPending;
  const num = (n: number) => (loading ? '—' : count(n));

  return (
    <View style={styles.root}>
      {focused ? <StatusBar style="dark" /> : null}
      <ScrollView
        contentContainerStyle={styles.scroll}
        scrollEnabled={scrollOn}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={pinsQ.isRefetching} onRefresh={() => void pinsQ.refetch()} colors={[GREEN]} tintColor={GREEN} progressViewOffset={insets.top} />
        }
      >
        {/* ---- Hero ---------------------------------------------------------- */}
        <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
          <Image
            source={TOWERS}
            style={[styles.towers, { top: insets.top + 50, width: towersW, height: Math.round(towersW * (288 / 712)) }]}
            contentFit="contain"
            pointerEvents="none"
            accessibilityIgnoresInvertColors
          />

          <View style={styles.header}>
            <Brand />
            <View style={styles.headerBtns}>
              {panelOf(user) ? (
                // Opened from the panel's logo: the way back to the panel.
                <Pressable
                  onPress={() => {
                    siteMode.set(false);
                    if (router.canGoBack()) router.back();
                    else router.replace('/panel');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Back to your panel"
                  style={({ pressed }) => [styles.panelBtn, pressed && styles.pressed]}
                >
                  <Ionicons name="grid" size={15} color="#fff" />
                  <Text style={styles.panelBtnText}>Panel</Text>
                </Pressable>
              ) : isDeveloper(user) ? (
                <HeaderButton icon="notifications-outline" label="Notifications" dot onPress={() => router.push('/notifications')} />
              ) : null}
              <HeaderButton
                icon="person-outline"
                label={user ? 'Profile' : 'Sign in'}
                onPress={() => router.push(user ? '/account' : '/auth/sign-in')}
              />
            </View>
          </View>

          <View style={styles.banner}>
            <OfflineBanner />
          </View>

          <Text style={styles.headline} accessibilityRole="header" maxFontSizeMultiplier={1.15}>
            Find Your Next
          </Text>
          <View style={styles.headRow}>
            <Text style={styles.headline} maxFontSizeMultiplier={1.15}>
              Home in{' '}
            </Text>
            <View>
              <Text style={[styles.headline, styles.accent]} maxFontSizeMultiplier={1.15}>
                Pune
              </Text>
              <View style={styles.swoosh} />
            </View>
          </View>
          <Text style={styles.tagline} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            Search  •  Explore on Map  •  Compare  •  Decide
          </Text>

          <Pressable onPress={search} accessibilityRole="search" accessibilityLabel="Search projects, localities or developers" style={({ pressed }) => [styles.search, pressed && styles.pressed]}>
            <Ionicons name="search" size={22} color={colors.ink} />
            <Text style={styles.searchText} numberOfLines={1}>
              Search projects, localities, or developers
            </Text>
            <Pressable
              onPress={() => router.push('/projects')}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Filters"
              style={({ pressed }) => [styles.filter, pressed && styles.pressed]}
            >
              <Ionicons name="options-outline" size={22} color="#fff" />
            </Pressable>
          </Pressable>
        </View>

        <View style={styles.content}>
          {/* ---- Buy / Rent / Invest / Compare -------------------------------- */}
          <View style={styles.intents}>
            <IntentTab icon="home-outline" label="Buy" active onPress={() => router.push('/projects')} />
            <IntentTab icon="key-outline" label="Rent" onPress={() => status('ready-to-move')} />
            <IntentTab icon="stats-chart-outline" label="Invest" onPress={() => status('upcoming')} />
            <IntentTab icon="copy-outline" label="Compare" onPress={() => router.push('/compare')} />
          </View>

          {/* ---- Live map ---------------------------------------------------- */}
          <View style={styles.map}>
            <MapPreview
              pins={pins}
              focus={pune}
              loading={loading}
              height={360}
              canOpen={(p) => gate.allow('pin', p.id)}
              onOpenProject={open}
              onExpand={() => router.push('/map')}
              onTouching={(t) => setScrollOn(!t)}
              topLeft={
                <View style={styles.switch}>
                  <View style={[styles.switchBtn, styles.switchOn]}>
                    <Ionicons name="location-outline" size={16} color="#fff" />
                    <Text style={[styles.switchText, styles.switchTextOn]}>Map</Text>
                  </View>
                  <Pressable onPress={() => router.push('/projects')} accessibilityRole="button" accessibilityLabel="Show projects as a list" style={styles.switchBtn}>
                    <Ionicons name="list" size={17} color={colors.ink} />
                    <Text style={styles.switchText}>List</Text>
                  </Pressable>
                </View>
              }
            />
          </View>

          {/* ---- Live numbers ------------------------------------------------ */}
          <View style={styles.stats}>
            <Stat icon="business-outline" value={num(projects.length)} label="Projects" />
            <View style={styles.statLine} />
            <Stat icon="location-outline" value={num(stats.localities)} label="Localities" />
            <View style={styles.statLine} />
            <Stat icon="people-outline" value={num(stats.developers)} label="Developers" />
            <View style={styles.statLine} />
            <Stat icon="shield-checkmark-outline" value={num(stats.rera)} label="RERA Registered" />
          </View>

          {/* ---- Featured ---------------------------------------------------- */}
          {featured.length ? (
            <>
              <SectionHead title="Featured Projects in Pune" action="View All" onAction={() => router.push('/projects')} />
              <FlatList
                data={featured}
                horizontal
                keyExtractor={(p) => p.id}
                showsHorizontalScrollIndicator={false}
                style={styles.bleed}
                contentContainerStyle={styles.list}
                snapToInterval={cardW + FEATURED_GAP}
                decelerationRate="fast"
                initialNumToRender={2}
                windowSize={5}
                onMomentumScrollEnd={onFeaturedScroll}
                renderItem={({ item }) => (
                  <FeaturedCard
                    pin={item}
                    width={cardW}
                    onPress={() => open(item)}
                    favorite={agent ? { on: favorites.pins.includes(item.id), toggle: () => favorites.toggle(item.id) } : undefined}
                  />
                )}
              />
              <Dots count={featured.length} active={Math.min(page, featured.length - 1)} />
            </>
          ) : null}

          {/* ---- Compare ----------------------------------------------------- */}
          <CompareBanner onPress={() => router.push('/compare')} />

          {/* ---- Explore by need --------------------------------------------- */}
          <SectionHead title="Explore by Need" />
          <View style={styles.needs}>
            <NeedTile icon="location-outline" label="By Locality" onPress={() => router.push({ pathname: '/explore', params: { tab: 'localities' } })} />
            <NeedTile icon="business-outline" label="By Developer" onPress={() => router.push({ pathname: '/explore', params: { tab: 'developers' } })} />
            <NeedTile icon="layers-outline" label="By Configuration" onPress={() => router.push('/projects')} />
            <NeedTile icon="star-outline" label="By Amenity" onPress={() => router.push({ pathname: '/explore', params: { tab: 'more' } })} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE_BG },
  scroll: { paddingBottom: 28 },
  pressed: { opacity: 0.85 },

  hero: {
    paddingHorizontal: GUTTER,
    paddingBottom: 6,
    backgroundImage: `linear-gradient(200deg, #e3f5ea 0%, #f4fbf6 45%, ${PAGE_BG} 100%)`,
  },
  towers: { position: 'absolute', right: 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headerBtns: { flexShrink: 0, flexDirection: 'row', gap: 10 },
  panelBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 46, paddingHorizontal: 14, borderRadius: 23, backgroundColor: GREEN_DEEP },
  panelBtnText: { fontFamily: fonts.semibold, fontSize: 13, color: '#fff' },
  banner: { marginTop: 10, borderRadius: 12, overflow: 'hidden' },
  headline: { fontFamily: fonts.extrabold, fontSize: 31, lineHeight: 38, letterSpacing: -0.8, color: '#123d22' },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap' },
  accent: { color: '#5cb82e' },
  swoosh: { height: 4, marginTop: -3, marginRight: -10, borderRadius: 2, backgroundColor: '#5cb82e', transform: [{ rotate: '-2deg' }] },
  tagline: { marginTop: 10, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.ink },
  search: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 60,
    paddingLeft: 18,
    paddingRight: 6,
    borderRadius: 30,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dcebe1',
    shadowColor: '#1d4a30',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  searchText: { flex: 1, minWidth: 0, fontFamily: fonts.regular, fontSize: 14.5, color: colors.muted },
  filter: { width: 68, height: 48, borderRadius: 24, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },

  content: { paddingHorizontal: GUTTER },
  intents: { flexDirection: 'row', gap: 10, marginTop: 14 },
  map: { marginTop: 16 },
  switch: { alignSelf: 'flex-start', flexDirection: 'row', padding: 4, borderRadius: 22, backgroundColor: '#fff', shadowColor: '#1d2b26', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  switchBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, paddingHorizontal: 14, borderRadius: 18 },
  switchOn: { backgroundColor: GREEN_DEEP },
  switchText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  switchTextOn: { color: '#fff' },

  stats: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e3eee7',
    shadowColor: '#1d4a30',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  statLine: { width: 1, alignSelf: 'stretch', marginVertical: 4, backgroundColor: '#e3eee7' },

  bleed: { marginHorizontal: -GUTTER },
  list: { gap: FEATURED_GAP, paddingHorizontal: GUTTER, paddingTop: 2, paddingBottom: 12 },
  needs: { flexDirection: 'row', gap: 10 },
});
