import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Redirect, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/Text';
import {
  Brand,
  CityPill,
  Dots,
  FeaturedCard,
  GREEN,
  GREEN_DEEP,
  HeaderButton,
  HERO_CALLOUT_H,
  HERO_H,
  HERO_PHOTO,
  HERO_PINS,
  HERO_W,
  heroCalloutWidth,
  HeroCallouts,
  IntentTab,
  LiveMapHead,
  NeedTile,
  PAGE_BG,
  SectionHead,
  Stat,
} from '@/components/home/HomeBits';
import { MapGate } from '@/components/map/MapGate';
import { MapPreview } from '@/components/map/MapPreview';
import { OfflineBanner } from '@/components/OfflineBanner';
import { OptionSheet } from '@/components/ui/OptionSheet';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { colors, fonts } from '@/constants/theme';
import { cityFrom, CITY_LABELS, isCityKey, type CityKey } from '@/lib/city';
import { cityGroups, cityOf, developerGroups, localityGroups } from '@/lib/entities';
import { haversineKm } from '@/lib/geo';
import { useLike } from '@/hooks/useLike';
import { usePins } from '@/hooks/usePublicData';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useUserLocation } from '@/hooks/useUserLocation';
import { awaitingApproval, isDeveloper, panelOf, useAuth } from '@/providers/AuthProvider';
import { useGuestGate } from '@/providers/GuestGateProvider';
import { useToast } from '@/providers/ToastProvider';
import { siteMode } from '@/lib/siteMode';
import { hasCoords } from '@/services/publicData';
import type { Pin } from '@/types/models';

// The app's one home page, for everyone: over the hero photo the brand, bell
// and ♡, a city picker, "Find, Compare & Choose the Right Property in <city>"
// with live counts, three of the city's projects named on the photo's pins and
// the search bar; then Buy / Invest / Compare / Shortlist (Rent hidden for
// now), the live map, the live numbers, featured projects (each with a ♡) and
// "Explore by need". Profile is in the bottom bar only.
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
const WAVE = require('@assets/images/hero/wave.webp');
/** The design's status bar is this tall (photo pixels); the photo starts that far above the safe area. */
const PHOTO_STATUS = 80;
/** Centre of the design's search bar (photo pixels). */
const PHOTO_SEARCH_Y = 1204;
const SEARCH_H = 58;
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
  const { refetch: refetchPins } = pinsQ;
  const { refresh: refreshLocation } = loc;
  const pull = usePullToRefresh(
    useCallback(() => {
      refreshLocation();
      return refetchPins();
    }, [refetchPins, refreshLocation]),
  );
  const [scrollOn, setScrollOn] = useState(true);
  const [page, setPage] = useState(0);
  // Where the headline and the line under it end (hero coordinates), measured.
  const [headBottom, setHeadBottom] = useState(0);
  const [textBottom, setTextBottom] = useState(0);
  const [picked, setPicked] = useState<CityKey | 'all' | null>(null);
  const [cityOpen, setCityOpen] = useState(false);
  // Two cards on screen, as in the design; the row scrolls for the rest.
  const cardW = Math.round(Math.min(300, (width - GUTTER * 2 - FEATURED_GAP) / 2));

  const pins = useMemo(() => (pinsQ.data || []).filter(hasCoords), [pinsQ.data]);
  const projects = useMemo(() => pins.filter((p) => p.isProject), [pins]);
  const cities = useMemo(() => cityGroups(projects), [projects]);
  // The city shown: the one picked, else the visitor's own (when we list it), else Pune.
  // Location not allowed: the approximate area of the phone's network picks the city (never "near you").
  const userCity = loc.coords ? cityFrom('', loc.coords.lat, loc.coords.lng) : loc.approx ? cityFrom(loc.approx.city, loc.approx.lat, loc.approx.lng) : null;
  const city: CityKey | 'all' = picked ?? (userCity && cities.some((c) => c.slug === userCity) ? userCity : 'pune');
  const cityName = city === 'all' ? '' : CITY_LABELS[city].split(' & ')[0]!;
  const inCity = useMemo(() => (city === 'all' ? projects : projects.filter((p) => cityOf(p) === city)), [city, projects]);
  // With the visitor's location (and their own city shown): the nearest live
  // projects, closest first. Otherwise: highlighted projects with photos, newest first.
  const nearby = useMemo(() => {
    if (!loc.coords || (city !== 'all' && city !== userCity)) return null;
    const { lat, lng } = loc.coords;
    return inCity
      .filter((p) => p.status !== 'sold')
      .map((p) => ({ p, km: haversineKm(lat, lng, p.lat, p.lng) }))
      .sort((a, b) => a.km - b.km);
  }, [city, inCity, loc.coords, userCity]);
  const featured = useMemo((): { p: Pin; km?: number }[] => {
    if (nearby) return nearby.slice(0, 8);
    const live = inCity.filter((p) => p.status !== 'sold');
    const hasImg = (p: Pin) => Number(!!(p.image || p.brochureImage));
    return [...live]
      .sort((a, b) => hasImg(b) - hasImg(a) || Number(b.highlighted) - Number(a.highlighted) || (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 8)
      .map((p) => ({ p }));
  }, [nearby, inCity]);
  // The live map opens on the projects around the visitor, else on the city's.
  const mapFocus = useMemo(() => (nearby ? nearby.slice(0, 12).map((n) => n.p) : inCity.length ? inCity : projects), [nearby, inCity, projects]);
  const stats = useMemo(
    () => ({
      localities: localityGroups(inCity).length,
      developers: developerGroups(inCity).length,
      rera: inCity.filter((p) => p.reraNumber.trim()).length,
    }),
    [inCity],
  );
  const cityOptions = useMemo(
    () => [...cities.map((c) => ({ value: c.slug, label: `${c.label} (${c.count})` })), { value: 'all', label: `All cities (${projects.length})` }],
    [cities, projects.length],
  );

  // Guests get a few free project pages, then the sign-up popup.
  const open = useCallback(
    (p: Pin) => {
      if (gate.allow('project', p.id)) router.push({ pathname: '/project/[slug]', params: { slug: p.slug } });
    },
    [gate, router],
  );
  const status = (slug: string) => router.push({ pathname: '/browse/[kind]/[slug]', params: { kind: 'status', slug } });
  // Explore by need: the list of localities / developers / configurations / sizes.
  const hub = (kind: 'locality' | 'developer' | 'config' | 'area') => router.push({ pathname: '/browse/[kind]', params: { kind } });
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

  // Hero: the photo spans the width at the design's proportions and starts where
  // the design's status bar would. If the text runs longer than in the design
  // (small phone, large font), the photo moves down so no callout sits on it:
  // the headline must end above the centre (highest) callout, the short line
  // under it (kept to the left half) above the left one.
  const scale = width / HERO_W;
  const calloutTop = (i: number) => HERO_PINS[i]!.y * scale - HERO_CALLOUT_H - 2;
  const photoTop = Math.round(
    Math.max(insets.top - PHOTO_STATUS * scale, headBottom ? headBottom + 8 - calloutTop(0) : -Infinity, textBottom ? textBottom + 8 - calloutTop(1) : -Infinity),
  );
  const searchTop = Math.round(photoTop + PHOTO_SEARCH_Y * scale - SEARCH_H / 2);
  const heroH = Math.max(Math.round(photoTop + HERO_H * scale), searchTop + SEARCH_H + 8);

  return (
    <View style={styles.root}>
      {focused ? <StatusBar style="dark" /> : null}
      <ScrollView
        contentContainerStyle={styles.scroll}
        scrollEnabled={scrollOn}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            colors={[GREEN]}
            tintColor={GREEN}
            progressViewOffset={insets.top}
          />
        }
      >
        {/* ---- Hero ---------------------------------------------------------- */}
        <View style={[styles.hero, { height: heroH }]}>
          <Image
            source={HERO_PHOTO}
            style={[styles.photo, { top: photoTop, height: Math.round(HERO_H * scale) }]}
            contentFit="fill"
            pointerEvents="none"
            accessibilityIgnoresInvertColors
          />

          <View style={[styles.heroText, { paddingTop: insets.top + 6 }]}>
            <View style={styles.header}>
              <Brand tagline="REAL ESTATE, WORLDWIDE" />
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
                <HeaderButton icon="heart-outline" label="Saved projects" onPress={() => router.push('/saved')} />
              </View>
            </View>

            <View style={styles.banner}>
              <OfflineBanner />
            </View>

            <CityPill label={city === 'all' ? 'All cities' : CITY_LABELS[city]} onPress={() => setCityOpen(true)} />

            <View
              style={styles.headBlock}
              onLayout={(e) => setHeadBottom(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}
              accessible
              accessibilityRole="header"
              accessibilityLabel={`Find, compare and choose the right property ${cityName ? `in ${cityName}` : 'anywhere'}`}
            >
              <Text style={styles.headline} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.1}>
                Find, Compare &amp;
              </Text>
              <Text style={styles.headline} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.1}>
                Choose the Right
              </Text>
              <View style={styles.headRow}>
                <Text style={styles.headline} maxFontSizeMultiplier={1.1}>
                  {cityName ? 'Property in ' : 'Property '}
                </Text>
                <View style={styles.accentWrap}>
                  <Text style={[styles.headline, styles.accent]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.1}>
                    {cityName || 'Anywhere'}
                  </Text>
                  <View style={styles.swoosh} />
                </View>
              </View>
            </View>

            <Text
              // Kept left of the centre callout, which can sit beside it.
              style={[styles.sub, { maxWidth: Math.min(340, Math.round(HERO_PINS[0]!.x * scale - heroCalloutWidth(scale) / 2) - GUTTER - 8) }]}
              maxFontSizeMultiplier={1.15}
              onLayout={(e) => setTextBottom(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}
            >
              Explore {num(inCity.length)} Projects  •  {num(stats.developers)} Developers across {num(stats.localities)} Locations
            </Text>
          </View>

          {/* Three of the city's projects named over the photo's pins. */}
          <HeroCallouts pins={featured.map((f) => f.p)} scale={scale} top={photoTop} width={width} onOpen={open} />

          <Pressable
            onPress={search}
            accessibilityRole="search"
            accessibilityLabel="Search projects, localities or developers"
            style={({ pressed }) => [styles.search, { top: searchTop }, pressed && styles.pressed]}
          >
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

        {/* ---- Buy / Invest / Compare / Shortlist ---------------------------- */}
        <View style={styles.intents}>
          <IntentTab icon="home-outline" label="Buy" onPress={() => router.push('/projects')} />
          <View style={styles.intentLine} />
          <IntentTab icon="chart-line-variant" label="Invest" onPress={() => status('upcoming')} />
          <View style={styles.intentLine} />
          <IntentTab icon="scale-balance" label="Compare" onPress={() => router.push('/compare')} />
          <View style={styles.intentLine} />
          <IntentTab icon="heart-outline" label="Shortlist" onPress={() => router.push('/saved')} />
        </View>
        <Image source={WAVE} style={[styles.wave, { height: Math.round(width * (108 / 1024)) }]} contentFit="fill" pointerEvents="none" accessibilityIgnoresInvertColors />

        <View style={styles.content}>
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
            <Stat icon="office-building-outline" value={num(inCity.length)} label="Projects" />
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
              <SectionHead
                title={nearby ? 'Featured Projects Near You' : cityName ? `Featured Projects in ${cityName}` : 'Featured Projects'}
                action="View All"
                onAction={() => router.push('/projects')}
              />
              {city !== 'all' && userCity !== null && city !== userCity ? null : loc.state === 'locating' && !nearby ? (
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
            <NeedTile icon="map-marker-outline" label="By Locality" onPress={() => hub('locality')} />
            <NeedTile icon="office-building-outline" label="By Developer" tone="cream" onPress={() => hub('developer')} />
            <NeedTile icon="layers-outline" label="By Configuration" onPress={() => hub('config')} />
            <NeedTile icon="ruler-square" label="By Sq Ft" tone="cream" onPress={() => hub('area')} />
          </View>
        </View>
      </ScrollView>
      <OptionSheet
        visible={cityOpen}
        title="Choose a city"
        options={cityOptions}
        selected={city}
        onSelect={(v) => setPicked(v === 'all' ? 'all' : isCityKey(v) ? v : 'pune')}
        onClose={() => setCityOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE_BG },
  scroll: { paddingBottom: 36 },
  pressed: { opacity: 0.85 },

  hero: {
    overflow: 'hidden',
    // Shows only if the photo had to move down: the colours of its top edge.
    backgroundImage: 'linear-gradient(90deg, #fdfcff 0%, #f0fbfe 25%, #93c9f6 50%, #6eb8f5 75%, #56aff5 100%)',
  },
  photo: { position: 'absolute', left: 0, right: 0 },
  heroText: { paddingHorizontal: GUTTER },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headerBtns: { flexShrink: 0, flexDirection: 'row', gap: 10 },
  panelBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 46, paddingHorizontal: 14, borderRadius: 23, backgroundColor: GREEN_DEEP },
  panelBtnText: { fontFamily: fonts.semibold, fontSize: 13, color: '#fff' },
  banner: { borderRadius: 12, overflow: 'hidden' },
  headBlock: { marginTop: 10 },
  headline: { fontFamily: fonts.extrabold, fontSize: 29, lineHeight: 32, letterSpacing: -0.8, color: '#0d2620' },
  headRow: { flexDirection: 'row', alignItems: 'flex-start' },
  accentWrap: { flexShrink: 1 },
  accent: { color: '#eda60c' },
  swoosh: { height: 4, marginTop: -2, marginRight: -6, borderRadius: 2, backgroundColor: '#eda60c', transform: [{ rotate: '-2deg' }] },
  sub: { marginTop: 8, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: '#3e4b5a' },
  search: {
    position: 'absolute',
    left: GUTTER - 4,
    right: GUTTER - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: SEARCH_H,
    paddingLeft: 18,
    paddingRight: 6,
    borderRadius: SEARCH_H / 2,
    backgroundColor: '#fff',
    shadowColor: '#1d4a30',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  searchText: { flex: 1, minWidth: 0, fontFamily: fonts.regular, fontSize: 14.5, color: colors.muted },
  searchLine: { width: 1, height: 26, backgroundColor: '#dcebe1' },
  filter: { width: 62, height: 46, borderRadius: 23, backgroundColor: GREEN_DEEP, backgroundImage: `linear-gradient(160deg, #1f7a55 0%, #0f5c47 100%)`, alignItems: 'center', justifyContent: 'center' },

  intents: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: GUTTER - 6, paddingTop: 10, paddingBottom: 4 },
  intentLine: { width: 1, height: 52, backgroundColor: '#e4e1d8' },
  wave: { width: '100%', marginTop: 4 },

  content: { paddingHorizontal: GUTTER },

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
