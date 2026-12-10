import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from 'react';
import { ActivityIndicator, Alert, FlatList, Keyboard, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InfoSheet } from '@/components/map/InfoSheet';
import { MapGate } from '@/components/map/MapGate';
import { Legend, SearchBar, SearchStatus, SideButtons, Toolbar, type SearchStatusInfo } from '@/components/map/MapControls';
import { nativeMapAvailable } from '@/components/map/nativeMap';
import { PinSheet } from '@/components/map/PinSheet';
import { WebMap } from '@/components/map/WebMap';
import { ProjectCard } from '@/components/ProjectCard';
import { AppText } from '@/components/ui/AppText';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { OfflineBanner } from '@/components/OfflineBanner';
import { BUILT_IN_INFRA } from '@/constants/infra';
import { colors, fonts, radius, shadow } from '@/constants/theme';
import { withTimeout } from '@/lib/async';
import { boundsOf, haversineKm } from '@/lib/geo';
import { buildSuggestions, matchSuggestions, MUNDHWA, searchMap, type Suggestion } from '@/lib/search';
import { useMapData, usePins } from '@/hooks/usePublicData';
import { useProjectActions } from '@/hooks/useProjectActions';
import { useLike } from '@/hooks/useLike';
import { useCompare } from '@/hooks/useSavedList';
import { awaitingApproval, isBuyer, panelOf, useAuth } from '@/providers/AuthProvider';
import { useGuestGate } from '@/providers/GuestGateProvider';
import { useToast } from '@/providers/ToastProvider';
import { siteMode } from '@/lib/siteMode';
import { fetchIpArea, hasCoords } from '@/services/publicData';
import { cityFrom } from '@/lib/city';
import { cityOf } from '@/lib/entities';
import type { AreaBoundary, InfraMarker, Pin, Road } from '@/types/models';
import type { Basemap, LiveMapHandle } from '@/components/map/LiveMap';

// MapLibre is loaded only where its native code exists (not in Expo Go).
type LiveMapComponent = ComponentType<React.ComponentProps<typeof import('@/components/map/LiveMap').LiveMap> & { ref?: Ref<LiveMapHandle> }>;
const LiveMap: LiveMapComponent | null = nativeMapAvailable
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- deliberate lazy native import
    (require('@/components/map/LiveMap') as typeof import('@/components/map/LiveMap')).LiveMap
  : null;

const NEAR_ME_KM = 6;
const LOCATION_TIMEOUT_MS = 15_000;
/** Network (IP) area: projects within this distance of its centre (website: MG_IP_NEAR_KM). */
const IP_NEAR_KM = 25;

export default function MapScreen() {
  const { status, user, signOut } = useAuth();
  if (status === 'loading') return <LoadingState label="Opening the map…" />;
  // Guests get the live map too (a few free pins, then the sign-up popup);
  // staff and approved developers → their panel.
  if (status === 'signedOut' || !user) return <LiveMapScreen />;
  if (user.needsMobile) return <MapGate kind="mobile" />;
  if (panelOf(user) && !siteMode.get()) return <Redirect href="/panel" />;
  if (awaitingApproval(user)) return <MapGate kind="pending" onSignOut={signOut} />;
  return <LiveMapScreen />;
}

/** The live map. `onBack` adds a back button (used when opened from a panel). */
export function LiveMapScreen({ onBack }: { onBack?: () => void }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ pin?: string; search?: string }>();
  const focused = useIsFocused();
  const toast = useToast();
  const { user } = useAuth();
  const gate = useGuestGate();
  const pinsQ = usePins();
  const mapQ = useMapData();
  const { enquireAbout, share, busyId } = useProjectActions();
  const compare = useCompare(toast);
  const like = useLike();

  const map = useRef<LiveMapHandle>(null);
  const [basemap, setBasemap] = useState<Basemap>('map');
  const [query, setQuery] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [visibleIds, setVisibleIds] = useState<Set<string> | null>(null);
  const [searchStatus, setSearchStatus] = useState<SearchStatusInfo | null>(null);
  const [selected, setSelected] = useState<Pin | null>(null);
  const [info, setInfo] = useState<{ kind: 'infra'; item: InfraMarker } | { kind: 'road'; item: Road } | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const focusedOnce = useRef(false);

  const allPins = useMemo(() => (pinsQ.data || []).filter(hasCoords), [pinsQ.data]);
  const shownPins = useMemo(() => (visibleIds ? allPins.filter((p) => visibleIds.has(p.id)) : allPins), [allPins, visibleIds]);
  const data = mapQ.data;
  const areas = useMemo(() => data?.areas ?? [], [data]);
  const boundary = useMemo(() => data?.settings.boundary ?? [], [data]);
  const suggestionsAll = useMemo(() => buildSuggestions(allPins, areas), [allPins, areas]);
  const suggestions = suggestOpen ? matchSuggestions(suggestionsAll, query) : [];

  const pulse = useCallback((id: string) => {
    setPulseId(id);
    setTimeout(() => setPulseId((cur) => (cur === id ? null : cur)), 4200);
  }, []);

  const fitFullMap = useCallback(() => {
    const pts = boundary.length > 1 ? boundary.map(([lat, lng]) => ({ lat, lng })) : allPins;
    const b = boundsOf(pts);
    if (b) map.current?.fitBounds(b, 60);
    else map.current?.flyTo(MUNDHWA.lat, MUNDHWA.lng, 14.5);
  }, [allPins, boundary]);

  const showNearMe = useCallback(
    (lat: number, lng: number) => {
      setMe({ lat, lng });
      setVisibleIds(null);
      setSearchStatus(null);
      const nearby = allPins
        .map((p) => ({ p, d: haversineKm(lat, lng, p.lat, p.lng) }))
        .filter((x) => x.d <= NEAR_ME_KM)
        .sort((a, b) => a.d - b.d);
      if (nearby.length) {
        const b = boundsOf([{ lat, lng }, ...nearby.map((x) => x.p)]);
        if (b) map.current?.fitBounds(b, 70);
        toast(`📍 ${nearby.length} project${nearby.length > 1 ? 's' : ''} near you`);
        const closest = nearby[0]?.p;
        if (closest) setTimeout(() => pulse(closest.id), 900);
      } else {
        map.current?.flyTo(lat, lng, 14);
        toast('📍 No projects near you yet — showing your location');
      }
    },
    [allPins, pulse, toast],
  );

  /**
   * Location not allowed (denied, blocked, unavailable, timed out): show the projects
   * around the approximate area of the phone's network, else that city's — the
   * website's fallback (/api/geo/ip). No "you are here" dot: it is city-level only.
   * Falls back to the full map when the area is unknown or has no projects.
   */
  const showIpArea = useCallback(async () => {
    const area = await fetchIpArea();
    if (area) {
      const projects = allPins.filter((p) => p.isProject);
      let list = area.accuracyKm <= 60 ? projects.filter((p) => haversineKm(area.lat, area.lng, p.lat, p.lng) <= Math.max(IP_NEAR_KM, area.accuracyKm)) : [];
      if (!list.length && area.city) {
        const key = cityFrom(area.city, area.lat, area.lng);
        list = projects.filter((p) => cityOf(p) === key);
      }
      const b = list.length ? boundsOf(list) : null;
      if (b) {
        setVisibleIds(null);
        setSearchStatus(null);
        map.current?.fitBounds(b, 60);
        toast(`📍 ${list.length} project${list.length > 1 ? 's' : ''} around ${area.city || 'your area'} — approximate, from your network`);
        return;
      }
    }
    fitFullMap();
  }, [allPins, fitFullMap, toast]);

  const locatingRef = useRef(false);
  const locate = useCallback(
    async (opts: { silent: boolean; ask: boolean }) => {
      if (locatingRef.current) return; // "Near me" tapped again while a fix is in progress
      locatingRef.current = true;
      try {
        let perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted' && opts.ask && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') {
          if (!opts.silent) {
            if (!perm.canAskAgain) {
              // Permanently denied: the system dialog can't be shown again, only Settings can change it.
              Alert.alert('Location is off for Mappingg', 'To see projects near you, allow location access for Mappingg in your phone’s settings.', [
                { text: 'Not now', style: 'cancel' },
                { text: 'Open settings', onPress: () => void Linking.openSettings().catch(() => undefined) },
              ]);
            }
          }
          await showIpArea();
          return;
        }
        setLocating(true);
        const pos =
          (await Location.getLastKnownPositionAsync({ maxAge: 120_000 })) ||
          // A GPS fix can wait for a very long time indoors or with location services off.
          (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), LOCATION_TIMEOUT_MS));
        showNearMe(pos.coords.latitude, pos.coords.longitude);
      } catch {
        await showIpArea();
      } finally {
        locatingRef.current = false;
        setLocating(false);
      }
    },
    [showIpArea, showNearMe],
  );

  const openPin = useCallback(
    (pin: Pin, fly = true) => {
      // Guests get a few free pins, then the sign-up popup.
      if (!gate.allow('pin', pin.id)) return;
      setInfo(null);
      setSelected(pin);
      if (fly) map.current?.flyTo(pin.lat, pin.lng, 16);
      pulse(pin.id);
    },
    [gate, pulse],
  );

  const onMapReady = useCallback(() => setMapReady(true), []);

  // First view: a shared / linked pin, else the visitor's location, else the full map
  // (same order as the website's focusOnLoad). The map opens straight away; this runs
  // once both the map and the projects are there.
  const pinsLoaded = !!pinsQ.data;
  useEffect(() => {
    if (!mapReady || !pinsLoaded || focusedOnce.current) return;
    focusedOnce.current = true;
    // A linked project is opened by the effect below; otherwise start near the visitor.
    const linked = params.pin ? allPins.some((p) => p.id === params.pin) : false;
    // locate is async: it sets state only after awaiting the location permission.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!linked) void locate({ silent: true, ask: true });
  }, [allPins, locate, mapReady, params.pin, pinsLoaded]);

  // Later "View on map" links (Compare / Favourites / project pages): fly there,
  // then open the card once the camera has arrived (as the website does).
  useEffect(() => {
    if (!mapReady || !params.pin) return;
    const p = allPins.find((x) => x.id === params.pin);
    if (!p) return;
    map.current?.flyTo(p.lat, p.lng, 16);
    const t = setTimeout(() => openPin(p, false), 1100);
    return () => clearTimeout(t);
  }, [allPins, mapReady, openPin, params.pin]);

  /** Shows a place with no projects yet: its drawn boundary, else its centre. */
  const showPlace = useCallback((area: AreaBoundary | null) => {
    if (!area) return map.current?.flyTo(MUNDHWA.lat, MUNDHWA.lng, MUNDHWA.zoom);
    const b = area.boundary && area.boundary.length > 1 ? boundsOf(area.boundary.map(([lat, lng]) => ({ lat, lng }))) : null;
    if (b) map.current?.fitBounds(b, 50);
    else if (area.fallbackLat != null && area.fallbackLng != null) map.current?.flyTo(area.fallbackLat, area.fallbackLng, area.fallbackZoom);
  }, []);

  /** Runs a search: only the matching pins stay on the map, and a line under
   *  the search bar says what was found (or that nothing is there yet).
   *  Returns the single project the query names, if any. */
  const applyQuery = useCallback(
    (raw: string): Pin | null => {
      const out = searchMap(raw, allPins, areas, boundary);
      if (out.kind === 'all') {
        setVisibleIds(null);
        setSearchStatus(null);
        return null;
      }
      if (out.kind === 'none') {
        // Keep every pin on the map so it never looks empty or broken.
        setVisibleIds(null);
        setSearchStatus({ kind: 'none', query: raw.trim(), place: out.place });
        if (out.area !== undefined) showPlace(out.area);
        return null;
      }
      setVisibleIds(new Set(out.pins.map((p) => p.id)));
      setSearchStatus({ kind: 'results', query: raw.trim(), place: out.place, count: out.pins.length, project: out.project?.title ?? null });
      setSelected((cur) => (cur && out.pins.some((p) => p.id === cur.id) ? cur : null));
      if (out.project) map.current?.flyTo(out.project.lat, out.project.lng, 16);
      else {
        const b = boundsOf(out.pins);
        if (b) map.current?.fitBounds(b, 70);
      }
      return out.project;
    },
    [allPins, areas, boundary, showPlace],
  );

  const clearSearch = useCallback(() => {
    setQuery('');
    setSuggestOpen(false);
    applyQuery('');
  }, [applyQuery]);

  // Typing filters after a short pause; clearing restores every pin at once.
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onType = (v: string) => {
    setQuery(v);
    setSuggestOpen(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    if (!v.trim()) applyQuery('');
    else typingTimer.current = setTimeout(() => applyQuery(v), 350);
  };
  useEffect(
    () => () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
    },
    [],
  );

  const pick = (s: Suggestion) => {
    if (typingTimer.current) clearTimeout(typingTimer.current);
    setQuery(s.label);
    setSuggestOpen(false);
    Keyboard.dismiss();
    if (s.type === 'Project') {
      setVisibleIds(new Set([s.pin.id]));
      setSearchStatus({ kind: 'results', query: s.label, place: null, count: 1, project: s.pin.title });
      map.current?.flyTo(s.pin.lat, s.pin.lng, 16);
      setTimeout(() => openPin(s.pin, false), 300);
      return;
    }
    applyQuery(s.type === 'Area' && !s.area ? 'mundhwa' : s.label);
  };

  // The keyboard's search key: search now; a single named project opens its card.
  const submit = () => {
    if (typingTimer.current) clearTimeout(typingTimer.current);
    setSuggestOpen(false);
    Keyboard.dismiss();
    const project = applyQuery(query);
    if (project) setTimeout(() => openPin(project, false), 300);
  };

  const buyer = isBuyer(user);

  // The map opens at once; the projects appear on it as soon as they arrive.
  if (pinsQ.isError && !pinsQ.data) return <ErrorState error={pinsQ.error} onRetry={() => void pinsQ.refetch()} />;

  if (mapFailed) {
    return <MapListFallback pins={allPins} reason="failed" onRetry={() => setMapFailed(false)} />;
  }

  const infraMeta = (b: InfraMarker) => {
    const custom = data?.infraTypes.find((t) => t.key === b.type);
    return custom ? { emoji: custom.emoji, label: custom.label, color: custom.color } : BUILT_IN_INFRA[b.type] || BUILT_IN_INFRA.bridge!;
  };

  return (
    <View style={styles.flex}>
      {LiveMap ? (
      <LiveMap
        ref={map}
        pins={shownPins}
        infra={data?.infra ?? []}
        roads={data?.roads ?? []}
        infraTypes={data?.infraTypes ?? []}
        boundary={boundary}
        basemap={basemap}
        selectedId={selected?.id ?? null}
        pulseId={pulseId}
        me={me}
        animate={focused && !selected}
        onPinPress={(p) => openPin(p, false)}
        onInfraPress={(item) => {
          setSelected(null);
          setInfo({ kind: 'infra', item });
        }}
        onRoadPress={(item) => {
          setSelected(null);
          setInfo({ kind: 'road', item });
        }}
        onMapPress={() => {
          setSelected(null);
          setInfo(null);
          setSuggestOpen(false);
          Keyboard.dismiss();
        }}
        onReady={onMapReady}
        onLoadError={() => setMapFailed(true)}
      />
      ) : (
        // Expo Go / builds without the native engine: same map, drawn in a WebView.
        <WebMap
          ref={map}
          pins={shownPins}
          selectedId={selected?.id ?? null}
          basemap={basemap}
          me={me}
          onPinPress={(p) => openPin(p, false)}
          onMapPress={() => {
            setSelected(null);
            setInfo(null);
            setSuggestOpen(false);
            Keyboard.dismiss();
          }}
          onReady={onMapReady}
          onLoadError={() => setMapFailed(true)}
        />
      )}

      <SafeAreaView edges={['top']} style={styles.top} pointerEvents="box-none">
        <OfflineBanner />
        <View style={styles.topInner} pointerEvents="box-none">
          <View style={styles.searchRow}>
          {onBack ? (
            <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
              <Ionicons name="arrow-back" size={22} color={colors.mapInk} />
            </Pressable>
          ) : null}
          <View style={styles.flexOnly}>
          <SearchBar
            value={query}
            onChange={onType}
            suggestions={suggestions}
            onPick={pick}
            onSubmit={submit}
            onClear={clearSearch}
            focusKey={params.search}
          />
          </View>
          </View>
          {!suggestions.length ? (
            <>
              {pinsQ.isPending ? (
                // Same note as the website map while the first load has failed and is being retried.
                <View style={styles.loadingChip} accessibilityRole="progressbar" accessibilityLabel="Loading projects">
                  <ActivityIndicator size="small" color={colors.forest} />
                  <Text style={styles.loadingText}>{pinsQ.failureCount > 0 ? 'Couldn’t load the projects. Retrying…' : 'Loading projects…'}</Text>
                </View>
              ) : null}
              {searchStatus ? <SearchStatus info={searchStatus} onClear={clearSearch} /> : null}
              <Toolbar
                basemap={basemap}
                onBasemap={() => setBasemap((b) => (b === 'map' ? 'satellite' : b === 'satellite' ? 'night' : 'map'))}
                onNearMe={() => void locate({ silent: false, ask: true })}
                locating={locating}
              />
            </>
          ) : null}
        </View>
      </SafeAreaView>

      {!selected && !info ? (
        <>
          <SideButtons onZoomIn={() => map.current?.zoomBy(0.75)} onZoomOut={() => map.current?.zoomBy(-0.75)} />
          {/* Bottom-left; sits above the compare / sign-up bar when one is shown. */}
          <Legend bottom={gate.isGuest || (buyer && compare.pins.length) ? 74 : 20} />
          {buyer && compare.pins.length ? (
            <Pressable
              onPress={() => router.push('/compare')}
              accessibilityRole="button"
              accessibilityLabel={`Compare ${compare.pins.length} selected projects`}
              style={styles.compareBar}
            >
              <Ionicons name="git-compare" size={18} color="#fff" />
              <Text style={styles.compareText}>
                Compare {compare.pins.length}/{compare.max}
              </Text>
            </Pressable>
          ) : null}
          {gate.isGuest ? (
            <Pressable
              onPress={() => gate.openSignup(gate.remaining('pin') ? 'feature' : 'limit-pin')}
              accessibilityRole="button"
              accessibilityLabel="Sign up free to unlock every project"
              style={[styles.compareBar, styles.guestBar]}
            >
              <Ionicons name={gate.remaining('pin') ? 'lock-open' : 'lock-closed'} size={16} color="#fff" />
              <Text style={styles.compareText}>
                {gate.remaining('pin') ? `${gate.remaining('pin')} free views left · Sign up` : 'Sign up free to see every project'}
              </Text>
            </Pressable>
          ) : null}
        </>
      ) : null}

      {mapQ.isError ? (
        <View style={styles.notice} pointerEvents="none">
          <Text style={styles.noticeText}>Infrastructure layers couldn’t load — projects are still shown.</Text>
        </View>
      ) : null}

      {selected ? (
        <PinSheet
          pin={selected}
          onClose={() => setSelected(null)}
          onEnquire={(p) => {
            // "Know more" always lands on the project's detail page: signed in,
            // the enquiry is sent first; guests go straight there (free views, then sign-up).
            if (user) void enquireAbout(p, true);
            else if (gate.allow('project', p.id)) router.push({ pathname: '/project/[slug]', params: { slug: p.slug } });
          }}
          onShare={(p) => void share(p)}
          enquiring={busyId === selected.id}
          compare={buyer ? { on: compare.pins.includes(selected.id), toggle: () => compare.toggle(selected.id) } : undefined}
          favorite={like(selected.id)}
        />
      ) : null}

      {info?.kind === 'infra' ? (
        (() => {
          const meta = infraMeta(info.item);
          return (
            <InfoSheet
              emoji={meta.emoji}
              title={info.item.title || meta.label}
              type={meta.label}
              notes={info.item.notes}
              color={info.item.color || meta.color}
              onClose={() => setInfo(null)}
            />
          );
        })()
      ) : info?.kind === 'road' ? (
        (() => {
          const custom = data?.infraTypes.find((t) => t.key === info.item.type);
          const meta = custom ? { emoji: custom.emoji, label: custom.label, color: custom.color } : BUILT_IN_INFRA[info.item.type] || BUILT_IN_INFRA.proposed_road!;
          const n = info.item.points.length;
          return (
            <InfoSheet
              emoji={meta.emoji}
              title={info.item.title || meta.label}
              type={meta.label}
              notes={info.item.notes}
              color={info.item.color || meta.color}
              footer={`📍 ${n} point${n === 1 ? '' : 's'}`}
              onClose={() => setInfo(null)}
            />
          );
        })()
      ) : null}
    </View>
  );
}

/** Shown in Expo Go (no native map) or if the map engine fails: projects nearest first. */
function MapListFallback({ pins, reason, onRetry }: { pins: Pin[]; reason: 'expo-go' | 'failed'; onRetry(): void }) {
  // Nearest first when the device location is already allowed; otherwise the default order.
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted') return;
        const pos = await Location.getLastKnownPositionAsync({ maxAge: 600_000 });
        if (pos && !cancelled) setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      } catch {
        /* keep the default order */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const sorted = useMemo(
    () => (origin ? [...pins].sort((a, b) => haversineKm(origin.lat, origin.lng, a.lat, a.lng) - haversineKm(origin.lat, origin.lng, b.lat, b.lng)) : pins),
    [origin, pins],
  );
  return (
    <SafeAreaView edges={['top']} style={styles.flex}>
      <OfflineBanner />
      <FlatList
        data={sorted.filter((p) => p.isProject)}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.fallbackList}
        ListHeaderComponent={
          <View style={styles.fallbackHead} accessibilityRole="alert">
            <AppText variant="heading">{reason === 'expo-go' ? 'Map view needs the full app build' : 'The map couldn’t load'}</AppText>
            <AppText variant="caption">
              {reason === 'expo-go'
                ? 'Expo Go doesn’t include the native map engine. Use a development build or the APK to see the map. All projects are listed below.'
                : 'Check your connection. All projects are listed below.'}
            </AppText>
            {reason === 'failed' ? (
              <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retry}>
                <Text style={styles.retryText}>Try the map again</Text>
              </Pressable>
            ) : null}
          </View>
        }
        renderItem={({ item }) => <ProjectCard pin={item} />}
        initialNumToRender={8}
        windowSize={7}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loadingChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: '#fff',
    ...shadow.card,
  },
  loadingText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  flex: { flex: 1, backgroundColor: colors.mapPaper },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  searchRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  flexOnly: { flex: 1 },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.97)', alignItems: 'center', justifyContent: 'center', ...shadow.card },
  topInner: { paddingHorizontal: 12, paddingTop: 8 },
  compareBar: {
    position: 'absolute',
    left: 12,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    maxWidth: '72%',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.mapInk,
    ...shadow.card,
  },
  compareText: { color: '#fff', fontFamily: fonts.semibold, fontSize: 14 },
  guestBar: { backgroundColor: colors.forest, right: 80, maxWidth: undefined },
  notice: { position: 'absolute', left: 12, right: 80, bottom: 76, backgroundColor: colors.road50, borderRadius: radius.md, padding: 8 },
  noticeText: { fontFamily: fonts.medium, fontSize: 12, color: colors.ink },
  fallbackList: { padding: 16 },
  fallbackHead: { backgroundColor: colors.road50, borderRadius: radius.md, padding: 14, marginBottom: 14, gap: 4 },
  retry: { marginTop: 8, alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, justifyContent: 'center' },
  retryText: { fontFamily: fonts.semibold, color: colors.forest },
});
