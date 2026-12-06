import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Redirect, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/Text';
import { Brand, Dots, FeaturedCard, GOLD, GREEN, GREEN_DEEP, HeaderButton, IntentTab, LiveMapHead, NeedTile, PAGE_BG, SectionHead, Stat, Step } from '@/components/home/HomeBits';
import { MapGate } from '@/components/map/MapGate';
import { MapPreview } from '@/components/map/MapPreview';
import { OfflineBanner } from '@/components/OfflineBanner';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { colors, fonts } from '@/constants/theme';
import { cityOf, developerGroups, localityGroups } from '@/lib/entities';
import { haversineKm } from '@/lib/geo';
import { useLike } from '@/hooks/useLike';
import { usePins } from '@/hooks/usePublicData';
import { useUserLocation } from '@/hooks/useUserLocation';
import { awaitingApproval, isDeveloper, panelOf, useAuth } from '@/providers/AuthProvider';
import { useGuestGate } from '@/providers/GuestGateProvider';
import { useToast } from '@/providers/ToastProvider';
import { siteMode } from '@/lib/siteMode';
import { hasCoords } from '@/services/publicData';
import type { Pin } from '@/types/models';

// The app's one home page, for everyone: brand header with the bell, "Find,
// Compare & Choose the Right Property Anywhere" with search, Buy / Invest /
// Compare / Favorite (Rent hidden for now), the live map, the live numbers,
// featured projects near the visitor (each with a ♡) and "Explore by need".
// Profile is in the bottom bar only.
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
  const like = useLike();
  const loc = useUserLocation();
  const [scrollOn, setScrollOn] = useState(true);
  const [page, setPage] = useState(0);
  // Two cards on screen, as in the design; the row scrolls for the rest.
  const cardW = Math.round(Math.min(300, (width - GUTTER * 2 - FEATURED_GAP) / 2));

  const pins = useMemo(() => (pinsQ.data || []).filter(hasCoords), [pinsQ.data]);
  const projects = useMemo(() => pins.filter((p) => p.isProject), [pins]);
  const pune = useMemo(() => projects.filter((p) => cityOf(p) === 'pune'), [projects]);
  // With the visitor's location: the nearest live projects, closest first.
  // Without it: highlighted projects with photos, newest first.
  const nearby = useMemo(() => {
    if (!loc.coords) return null;
    const { lat, lng } = loc.coords;
    return projects
      .filter((p) => p.status !== 'sold')
      .map((p) => ({ p, km: haversineKm(lat, lng, p.lat, p.lng) }))
      .sort((a, b) => a.km - b.km);
  }, [loc.coords, projects]);
  const featured = useMemo((): { p: Pin; km?: number }[] => {
    if (nearby) return nearby.slice(0, 8);
    const live = projects.filter((p) => p.status !== 'sold');
    const hasImg = (p: Pin) => Number(!!(p.image || p.brochureImage));
    return [...live]
      .sort((a, b) => hasImg(b) - hasImg(a) || Number(b.highlighted) - Number(a.highlighted) || (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 8)
      .map((p) => ({ p }));
  }, [nearby, projects]);
  // The live map opens on the projects around the visitor, else on Pune (most listings).
  const mapFocus = useMemo(() => (nearby ? nearby.slice(0, 12).map((n) => n.p) : pune.length ? pune : projects), [nearby, pune, projects]);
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
  const bell = () => {
    if (isDeveloper(user)) router.push('/notifications');
    else if (!user) router.push('/auth/sign-in');
    else toast('You are all caught up');
  };
  const onFeaturedScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / (cardW + FEATURED_GAP)));

  if (pinsQ.isError && !pinsQ.data) return <ErrorState error={pinsQ.error} onRetry={() => void pinsQ.refetch()} />;

  const loading = pinsQ.isPending;
  const num = (n: number) => (loading ? '—' : `${count(n)}+`);
  // Two cards show at once, so the last page starts at the second-to-last card.
  const pages = Math.max(1, featured.length - 1);

  return (
    <View style={styles.root}>
      {focused ? <StatusBar style="dark" /> : null}
      <ScrollView
        contentContainerStyle={styles.scroll}
        scrollEnabled={scrollOn}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={pinsQ.isRefetching}
            onRefresh={() => {
              void pinsQ.refetch();
              loc.refresh();
            }}
            colors={[GREEN]}
            tintColor={GREEN}
            progressViewOffset={insets.top}
          />
        }
      >
        {/* ---- Hero ---------------------------------------------------------- */}
        <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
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
              ) : null}
              {/* Profile lives in the bottom bar only. */}
              <HeaderButton icon="notifications-outline" label="Notifications" dot={isDeveloper(user)} onPress={bell} />
            </View>
          </View>

          <View style={styles.banner}>
            <OfflineBanner />
          </View>

          <View style={styles.eyebrowRow}>
            <Text style={styles.eyebrow} numberOfLines={1}>
              REAL ESTATE, WORLDWIDE
            </Text>
            <View style={styles.eyebrowLine} />
          </View>
          <View accessible accessibilityRole="header" accessibilityLabel="Find, compare and choose the right property, anywhere">
            <Text style={styles.headline} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.15}>
              Find, Compare &amp;
            </Text>
            <Text style={styles.headline} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.15}>
              Choose the Right
            </Text>
            <View style={styles.headRow}>
              <Text style={styles.headline} maxFontSizeMultiplier={1.15}>
                Property{' '}
              </Text>
              <View>
                <Text style={[styles.headline, styles.accent]} maxFontSizeMultiplier={1.15}>
                  Anywhere
                </Text>
                <View style={styles.swoosh} />
              </View>
            </View>
          </View>

          <View style={styles.steps}>
            <Step icon={<Ionicons name="search-outline" size={17} color={colors.ink} />} label="Search" />
            <Step icon={<Ionicons name="copy-outline" size={16} color={colors.ink} />} label="Compare" />
            <Step icon={<Ionicons name="checkmark-circle-outline" size={17} color={colors.ink} />} label="Shortlist" />
            <Step icon={<Ionicons name="bar-chart-outline" size={16} color={colors.ink} />} label="Decide" />
          </View>

          {/* Skyline under the text (never behind it); the search bar overlaps its foot. */}
          <Image
            source={TOWERS}
            style={[styles.towers, { height: Math.round(Math.min(width - GUTTER * 2, 520) * (288 / 712)) }]}
            contentFit="contain"
            pointerEvents="none"
            accessibilityIgnoresInvertColors
          />

          <Pressable onPress={search} accessibilityRole="search" accessibilityLabel="Search projects, localities or developers" style={({ pressed }) => [styles.search, pressed && styles.pressed]}>
            <Ionicons name="search" size={24} color={GREEN_DEEP} />
            <Text style={styles.searchText} numberOfLines={1}>
              Search projects, localities, developers...
            </Text>
            <View style={styles.searchLine} />
            <Ionicons name="mic-outline" size={22} color={GREEN_DEEP} />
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
          {/* ---- Buy / Invest / Compare / Favorite ---------------------------- */}
          <View style={styles.intents}>
            <IntentTab icon="home-outline" label="Buy" active onPress={() => router.push('/projects')} />
            <IntentTab icon="chart-line-variant" label="Invest" onPress={() => status('upcoming')} />
            <IntentTab icon="scale-balance" label="Compare" onPress={() => router.push('/compare')} />
            <IntentTab icon="heart-outline" label="Favorite" onPress={() => router.push('/saved')} />
          </View>

          {/* ---- Live map ---------------------------------------------------- */}
          <LiveMapHead onOpen={() => router.push('/map')} />
          <MapPreview
            pins={pins}
            focus={mapFocus}
            loading={loading}
            height={340}
            canOpen={(p) => gate.allow('pin', p.id)}
            onOpenProject={open}
            onExpand={() => router.push('/map')}
            onTouching={(t) => setScrollOn(!t)}
          />

          {/* ---- Live numbers ------------------------------------------------ */}
          <View style={styles.stats}>
            <Stat icon="office-building-outline" value={num(projects.length)} label="Projects" />
            <View style={styles.statLine} />
            <Stat icon="map-marker-outline" value={num(stats.localities)} label="Localities" />
            <View style={styles.statLine} />
            <Stat icon="account-group-outline" value={num(stats.developers)} label="Developers" />
            <View style={styles.statLine} />
            <Stat icon="shield-check-outline" value={num(stats.rera)} label="RERA Registered" />
          </View>

          {/* ---- Featured ---------------------------------------------------- */}
          {featured.length ? (
            <>
              <SectionHead title={nearby ? 'Featured Projects Near You' : 'Featured Projects'} action="View All" onAction={() => router.push('/projects')} />
              {loc.state === 'locating' && !nearby ? (
                <Text style={styles.locNote}>Finding projects near you…</Text>
              ) : !nearby ? (
                <Pressable onPress={loc.retry} hitSlop={6} accessibilityRole="button" style={({ pressed }) => [styles.locBtn, pressed && styles.pressed]}>
                  <Ionicons name="navigate-outline" size={15} color={GREEN_DEEP} />
                  <Text style={styles.locBtnText} numberOfLines={1}>
                    {loc.state === 'blocked' ? 'Allow location in settings to see projects near you' : 'Use my location to see projects near you'}
                  </Text>
                </Pressable>
              ) : null}
              <FlatList
                data={featured}
                horizontal
                keyExtractor={(f) => f.p.id}
                showsHorizontalScrollIndicator={false}
                style={styles.bleed}
                contentContainerStyle={styles.list}
                snapToInterval={cardW + FEATURED_GAP}
                decelerationRate="fast"
                initialNumToRender={3}
                windowSize={5}
                onMomentumScrollEnd={onFeaturedScroll}
                renderItem={({ item }) => <FeaturedCard pin={item.p} width={cardW} distanceKm={item.km} onPress={() => open(item.p)} like={like(item.p.id)} />}
              />
              <Dots count={pages} active={Math.min(page, pages - 1)} />
            </>
          ) : null}

          {/* ---- Explore by need --------------------------------------------- */}
          <SectionHead title="Explore by Need" />
          <View style={styles.needs}>
            <NeedTile icon="map-marker-outline" label="By Locality" onPress={() => router.push({ pathname: '/explore', params: { tab: 'localities' } })} />
            <NeedTile icon="office-building-outline" label="By Developer" tone="cream" onPress={() => router.push({ pathname: '/explore', params: { tab: 'developers' } })} />
            <NeedTile icon="layers-outline" label="By Configuration" onPress={() => router.push('/projects')} />
            <NeedTile icon="sofa-outline" label="By Amenity" tone="cream" onPress={() => router.push({ pathname: '/explore', params: { tab: 'more' } })} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE_BG },
  scroll: { paddingBottom: 36 },
  pressed: { opacity: 0.85 },

  hero: {
    paddingHorizontal: GUTTER,
    paddingBottom: 6,
    backgroundImage: `linear-gradient(200deg, #e3f5ea 0%, #f4fbf6 45%, ${PAGE_BG} 100%)`,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headerBtns: { flexShrink: 0, flexDirection: 'row', gap: 10 },
  panelBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 46, paddingHorizontal: 14, borderRadius: 23, backgroundColor: GREEN_DEEP },
  panelBtnText: { fontFamily: fonts.semibold, fontSize: 13, color: '#fff' },
  banner: { marginTop: 10, borderRadius: 12, overflow: 'hidden' },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, marginBottom: 6 },
  eyebrow: { fontFamily: fonts.bold, fontSize: 12.5, letterSpacing: 2.6, color: colors.ink },
  eyebrowLine: { width: 70, height: 2, borderRadius: 1, backgroundColor: GOLD },
  headline: { fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36, letterSpacing: -0.8, color: '#123d22' },
  headRow: { flexDirection: 'row', alignItems: 'flex-start' },
  accent: { color: GOLD },
  swoosh: { height: 4, marginTop: -3, marginRight: -12, borderRadius: 2, backgroundColor: GOLD, transform: [{ rotate: '-3deg' }] },
  towers: { width: '100%', maxWidth: 520, alignSelf: 'center', marginTop: 4, marginBottom: -30 },
  steps: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  search: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 62,
    paddingLeft: 18,
    paddingRight: 6,
    borderRadius: 31,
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
  searchLine: { width: 1, height: 26, backgroundColor: '#dcebe1' },
  filter: { width: 64, height: 48, borderRadius: 24, backgroundColor: GREEN_DEEP, backgroundImage: `linear-gradient(160deg, #2a8a46 0%, ${GREEN_DEEP} 100%)`, alignItems: 'center', justifyContent: 'center' },

  content: { paddingHorizontal: GUTTER },
  intents: { flexDirection: 'row', gap: 10, marginTop: 16 },

  stats: {
    marginTop: 16,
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

  locNote: { marginTop: -6, marginBottom: 8, fontFamily: fonts.medium, fontSize: 12.5, color: colors.muted },
  locBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -6, marginBottom: 8, minHeight: 32 },
  locBtnText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 12.5, color: GREEN_DEEP },
  bleed: { marginHorizontal: -GUTTER },
  list: { gap: FEATURED_GAP, paddingHorizontal: GUTTER, paddingTop: 2, paddingBottom: 12 },
  needs: { flexDirection: 'row', gap: 10 },
});
