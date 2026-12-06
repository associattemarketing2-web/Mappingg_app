import {
  Camera,
  GeoJSONSource,
  Images,
  Layer,
  LogManager,
  Map as MapLibreMap,
  Marker,
  RasterSource,
  TransformRequestManager,
  type CameraRef,
  type StyleSpecification,
} from '@maplibre/maplibre-react-native';
import { forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import ExpoConstants from 'expo-constants';
import { BUILT_IN_INFRA, INFRA_SIZES, isBridgeLike, type InfraTypeMeta } from '@/constants/infra';
import { mapTiles, tileUserAgent } from '@/constants/mapTiles';
import { mapAttribution } from '@/lib/mapAttribution';
import { openUrl } from '@/lib/openLink';
import { asPinStatus, statusColor } from '@/constants/status';
import { colors } from '@/constants/theme';
import type { Bounds } from '@/lib/geo';
import { loadLogos, logoKey, pinLogoUrl, pinLogoUrls, readyLogos, subscribeLogos } from '@/services/logoCache';
import type { InfraMarker, InfraTypeRow, Pin, Road } from '@/types/models';

// The native live map (MapLibre). Same tiles as the website: OpenStreetMap for
// the map view, Esri World Imagery for satellite, and an inverted OSM layer for
// night mode (the website inverts the tiles with a CSS filter).

export type Basemap = 'map' | 'satellite' | 'night';

export interface LiveMapHandle {
  flyTo(lat: number, lng: number, zoom: number): void;
  fitBounds(bounds: Bounds, padding?: number): void;
  zoomBy(delta: number): void;
}

interface Props {
  pins: Pin[];
  infra: InfraMarker[];
  roads: Road[];
  infraTypes: InfraTypeRow[];
  boundary: [number, number][];
  basemap: Basemap;
  selectedId: string | null;
  pulseId: string | null;
  me: { lat: number; lng: number } | null;
  /** Run the highlighted-pin radar animation (off while the screen is hidden). */
  animate?: boolean;
  onPinPress(pin: Pin): void;
  onInfraPress(marker: InfraMarker): void;
  onRoadPress(road: Road): void;
  onMapPress(): void;
  onReady?(): void;
  onLoadError?(): void;
}

// Identify the app on every tile request (required by OpenStreetMap's tile
// policy; also lets a MapTiler key be locked to this app). Runs once when the
// map module loads. Never let a header problem stop the map from opening.
try {
  TransformRequestManager.addHeader({
    id: 'mappingg-user-agent',
    name: 'User-Agent',
    value: tileUserAgent(ExpoConstants.expoConfig?.version ?? ''),
  });
} catch {
  /* older native build without the transform module: tiles still load */
}

// A tile that times out or is cancelled (the user panned away before it
// arrived) is normal on a phone network: MapLibre retries it on its own.
// The library only downgrades iOS's "Canceled" wording, so Android's
// "stream was reset: CANCEL" and tile timeouts would otherwise show the red
// error screen in development. Keep every other MapLibre log as it was.
const TILE_NETWORK_NOISE = /timeout|timed out|cancel|stream was reset|connection|unable to resolve host|network/i;
LogManager.onLog(({ tag, message }) => {
  const tileFailure = tag === 'Mbgl-HttpRequest' || (tag === 'Mbgl' && message.includes('Failed to load tile'));
  return tileFailure && TILE_NETWORK_NOISE.test(message);
});

const START = { lat: 18.5215, lng: 73.914, zoom: 14.5 };
const PIN_SCALE: Record<Pin['size'], number> = { small: 0.78, medium: 1, large: 1.35 };
const PIN_SIZES = ['small', 'medium', 'large'] as const;

// The website's teardrop pin (scripts/build-pin-icons.mjs draws them from the
// website's CSS). The tip sits on the coordinate; the round head's centre is
// 30pt above it and its white face has an 11pt radius.
const PIN_IMAGES = {
  'pin-available': require('@assets/pins/pin-available.png'),
  'pin-available-dot': require('@assets/pins/pin-available-dot.png'),
  'pin-sold': require('@assets/pins/pin-sold.png'),
  'pin-sold-dot': require('@assets/pins/pin-sold-dot.png'),
  'pin-construction': require('@assets/pins/pin-construction.png'),
  'pin-construction-dot': require('@assets/pins/pin-construction-dot.png'),
  'pin-upcoming': require('@assets/pins/pin-upcoming.png'),
  'pin-upcoming-dot': require('@assets/pins/pin-upcoming-dot.png'),
} as const;
const HEAD_Y = 30;
const FACE_R = 10.5;

/** Logo size (pt) that fits inside the round face, keeping its aspect ratio. */
function logoFit(aspect: number): number {
  const a = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  return (2 * FACE_R * a) / Math.sqrt(1 + a * a); // width of the inscribed box
}

// An empty base style; the raster sources are added below as components so the
// basemap can be switched without reloading the style.
const BASE_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'paper', type: 'background', paint: { 'background-color': '#f6f4ef' } }],
};

const LiveMapInner = forwardRef<LiveMapHandle, Props>(function LiveMap(latest, ref) {
  // Callbacks are read from a ref, so a new callback from the screen never
  // redraws the map (see the memo below).
  const propsRef = useRef(latest);
  useEffect(() => {
    propsRef.current = latest;
  });
  const props = useMemo(
    () => ({
      onPinPress: (p: Pin) => propsRef.current.onPinPress(p),
      onInfraPress: (m: InfraMarker) => propsRef.current.onInfraPress(m),
      onRoadPress: (r: Road) => propsRef.current.onRoadPress(r),
      onMapPress: () => propsRef.current.onMapPress(),
      onReady: () => propsRef.current.onReady?.(),
      onLoadError: () => propsRef.current.onLoadError?.(),
    }),
    [],
  );
  const [moving, setMoving] = useState(false);
  const { pins, infra, roads, infraTypes, boundary, basemap, selectedId, pulseId, me, animate = true } = latest;
  const camera = useRef<CameraRef>(null);
  const zoom = useRef(START.zoom);
  const center = useRef<[number, number]>([START.lng, START.lat]);
  const featurePressAt = useRef(0);

  useImperativeHandle(ref, () => ({
    flyTo(lat, lng, z) {
      camera.current?.flyTo({ center: [lng, lat], zoom: z, duration: 1100 });
    },
    fitBounds(bounds, padding = 70) {
      camera.current?.fitBounds(bounds, { padding: { top: padding + 60, bottom: padding + 40, left: padding, right: padding }, duration: 1100 });
    },
    zoomBy(delta) {
      const next = Math.max(4, Math.min(20, zoom.current + delta));
      camera.current?.easeTo({ center: center.current, zoom: next, duration: 250 });
    },
  }));

  // ---- pin logos ---------------------------------------------------------------
  // Logos are saved on the phone (services/logoCache): saved ones show on the
  // first frame, missing ones download in the background, nearest pins first.
  // A pin switches to its logo face only once the logo is ready, so the map
  // never waits on a "missing image" (which made logos appear only after zooming).
  const logoUrlOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of pins) {
      const u = pinLogoUrl(p.image);
      if (u) m.set(p.id, u);
    }
    return m;
  }, [pins]);
  // Shared with the rest of the app (services/logoCache), so logos already
  // fetched — at app start or on an earlier visit — show on the first frame.
  const logos = useSyncExternalStore(subscribeLogos, readyLogos);
  useEffect(() => {
    const [cx, cy] = center.current;
    void loadLogos(pinLogoUrls(pins, cx, cy));
  }, [pins]);

  const allImages = useMemo(() => {
    const out: Record<string, string | number> = { ...PIN_IMAGES };
    for (const [url, logo] of Object.entries(logos)) out[logoKey(url)] = logo.uri;
    return out;
  }, [logos]);

  const anyHighlighted = useMemo(() => pins.some((p) => p.highlighted), [pins]);

  const pinById = useMemo(() => new Map(pins.map((p) => [p.id, p])), [pins]);
  const pinFeatures = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(
    () => ({
      type: 'FeatureCollection',
      features: pins.map((p) => {
        const scale = PIN_SCALE[p.size] ?? 1;
        const url = logoUrlOf.get(p.id);
        const dims = url ? logos[url] : undefined;
        const hasImage = !!dims;
        const icon = url ? logoKey(url) : '';
        // icon-size for the logo: its fitted width (pt) over its pixel width.
        const logoSize = dims && dims.w > 0 && dims.h > 0 ? (logoFit(dims.w / dims.h) * scale) / dims.w : 0.16 * scale;
        return {
          type: 'Feature' as const,
          id: p.id,
          geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
          properties: {
            id: p.id,
            color: statusColor(p.status),
            size: p.size,
            scale,
            highlighted: p.highlighted,
            hasImage,
            shape: `pin-${asPinStatus(p.status)}${hasImage ? '' : '-dot'}`,
            icon,
            logoSize,
            // icon-offset is in the logo's own (scaled) pixels: lift it onto the head.
            logoOffset: [0, -(HEAD_Y * scale) / logoSize],
            sort: p.highlighted ? 1 : 0,
          },
        };
      }),
    }),
    [pins, logoUrlOf, logos],
  );

  const roadFeatures = useMemo<GeoJSON.FeatureCollection<GeoJSON.LineString>>(() => {
    const meta = (t: string) => typeMeta(t, infraTypes) || BUILT_IN_INFRA.proposed_road!;
    return {
      type: 'FeatureCollection',
      features: roads.map((r) => ({
        type: 'Feature',
        id: r.id,
        geometry: { type: 'LineString', coordinates: r.points.map(([lat, lng]) => [lng, lat]) },
        properties: {
          id: r.id,
          color: r.color || meta(r.type).color,
          width: r.type === 'metro_line' ? Math.min(r.weight, 3) : r.weight,
          kind: r.type === 'proposed_road' ? 'proposed' : r.type === 'metro_line' ? 'metro' : 'solid',
          bridge: isBridgeLike(r.type),
        },
      })),
    };
  }, [roads, infraTypes]);

  const boundaryFeature = useMemo<GeoJSON.Feature<GeoJSON.Polygon> | null>(() => {
    if (boundary.length < 2) return null;
    const ring = boundary.map(([lat, lng]) => [lng, lat]);
    const first = ring[0]!;
    const last = ring[ring.length - 1]!;
    if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} };
  }, [boundary]);

  const featurePressed = () => {
    featurePressAt.current = Date.now();
  };

  const night = basemap === 'night';
  const credit = mapAttribution(basemap);
  return (
    <>
    <MapLibreMap
      style={StyleSheet.absoluteFill}
      mapStyle={BASE_STYLE}
      attribution={false}
      logo={false}
      compass={false}
      touchPitch={false}
      touchRotate={false}
      onDidFinishLoadingMap={() => props.onReady?.()}
      onDidFailLoadingMap={() => props.onLoadError?.()}
      onRegionWillChange={() => setMoving(true)}
      onRegionDidChange={(e) => {
        zoom.current = e.nativeEvent.zoom;
        center.current = e.nativeEvent.center;
        setMoving(false);
      }}
      onPress={() => {
        // A pin / road tap also reaches the map; ignore that one.
        if (Date.now() - featurePressAt.current > 350) props.onMapPress();
      }}
      accessibilityLabel="Map of real estate projects"
    >
      <Camera ref={camera} initialViewState={{ center: [START.lng, START.lat], zoom: START.zoom }} minZoom={4} maxZoom={20} />

      {/* Tile sources come from constants/mapTiles (OSM + Esri by default, or a licensed provider). */}
      <RasterSource
        id={mapTiles.street.id}
        tiles={mapTiles.street.tiles}
        tileSize={mapTiles.street.tileSize}
        maxzoom={mapTiles.street.maxzoom}
        attribution={mapTiles.street.attribution}
      >
        <Layer key="street-tiles"
          id="street-tiles"
          type="raster"
          layout={{ visibility: basemap === 'satellite' ? 'none' : 'visible' }}
          paint={
            night
              ? { 'raster-brightness-min': 1, 'raster-brightness-max': 0, 'raster-hue-rotate': 180, 'raster-contrast': -0.12 }
              : { 'raster-brightness-min': 0, 'raster-brightness-max': 1, 'raster-hue-rotate': 0, 'raster-contrast': 0 }
          }
        />
      </RasterSource>
      <RasterSource
        id={mapTiles.satellite.id}
        tiles={mapTiles.satellite.tiles}
        tileSize={mapTiles.satellite.tileSize}
        maxzoom={mapTiles.satellite.maxzoom}
        attribution={mapTiles.satellite.attribution}
      >
        <Layer key="satellite-tiles" id="satellite-tiles" type="raster" layout={{ visibility: basemap === 'satellite' ? 'visible' : 'none' }} />
      </RasterSource>

      {boundaryFeature ? (
        <GeoJSONSource id="boundary" data={boundaryFeature}>
          <Layer key="boundary-fill" id="boundary-fill" type="fill" paint={{ 'fill-color': '#e74c3c', 'fill-opacity': 0.03 }} />
          <Layer key="boundary-line" id="boundary-line" type="line" paint={{ 'line-color': '#e74c3c', 'line-width': 2, 'line-dasharray': [2.5, 2.5] }} />
        </GeoJSONSource>
      ) : null}

      <GeoJSONSource
        id="roads"
        data={roadFeatures}
        hitbox={{ top: 10, bottom: 10, left: 10, right: 10 }}
        onPress={(e) => {
          featurePressed();
          const id = String(e.nativeEvent.features[0]?.properties?.id || '');
          const road = roads.find((r) => r.id === id);
          if (road && (road.title || road.notes)) props.onRoadPress(road);
        }}
      >
        <Layer key="road-bridge-casing"
          id="road-bridge-casing"
          type="line"
          filter={['==', ['get', 'bridge'], true]}
          layout={{ 'line-join': 'round', 'line-cap': 'round' }}
          paint={{ 'line-color': '#ffffff', 'line-width': ['+', ['get', 'width'], 6], 'line-opacity': 0.9 }}
        />
        <Layer key="road-solid"
          id="road-solid"
          type="line"
          filter={['==', ['get', 'kind'], 'solid']}
          layout={{ 'line-join': 'round', 'line-cap': 'round' }}
          paint={{ 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': 0.95 }}
        />
        <Layer key="road-proposed"
          id="road-proposed"
          type="line"
          filter={['==', ['get', 'kind'], 'proposed']}
          layout={{ 'line-join': 'round' }}
          paint={{ 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': 0.95, 'line-dasharray': [2, 1.6] }}
        />
        <Layer key="road-metro"
          id="road-metro"
          type="line"
          filter={['==', ['get', 'kind'], 'metro']}
          layout={{ 'line-join': 'round' }}
          paint={{ 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': 0.95, 'line-dasharray': [2.3, 1.7] }}
        />
      </GeoJSONSource>

      <Images images={allImages} />

      <GeoJSONSource
        id="pins"
        data={pinFeatures}
        hitbox={{ top: 14, bottom: 14, left: 14, right: 14 }}
        onPress={(e) => {
          featurePressed();
          const id = String(e.nativeEvent.features[0]?.properties?.id || '');
          const pin = pinById.get(id);
          if (pin) props.onPinPress(pin);
        }}
      >
        {/* Every layer here has a key: the source drops a null child (no radar
            when nothing is highlighted), and unkeyed layers would then shift into
            each other's place — MapLibre throws "`id` cannot be changed". */}
        {/* Rings drawn around the pin's round head (30pt above the tip, scaled per
            pin size). circle-translate can't vary per pin, so one layer per size.
            The lift is screen-anchored ('viewport'): the pin icon always stands
            upright on screen, so a map-anchored lift would swing the ring off to
            the side of the pin whenever the map isn't facing north. */}
        {/* Paused while the map moves, so panning and zooming stay smooth. */}
        {anyHighlighted ? <RadarLayers key="radar" animate={animate && !moving} /> : null}
        {PIN_SIZES.map((size) => {
          const s = PIN_SCALE[size];
          const lift: [number, number] = [0, -HEAD_Y * s];
          return (
            <Layer
              key={`sel-${size}`}
              id={`pin-selected-${size}`}
              type="circle"
              filter={['all', ['in', ['get', 'id'], ['literal', [selectedId || '', pulseId || '']]], ['==', ['get', 'size'], size]]}
              paint={{
                'circle-radius': 19 * s,
                'circle-color': 'rgba(0,0,0,0)',
                'circle-stroke-color': colors.mapInk,
                'circle-stroke-width': 3,
                'circle-translate': lift,
                'circle-translate-anchor': 'viewport',
              }}
            />
          );
        })}
        {/* The teardrop pin itself — tip on the project's coordinate. */}
        <Layer key="pin-shape"
          id="pin-shape"
          type="symbol"
          layout={{
            'icon-image': ['get', 'shape'],
            'icon-size': ['get', 'scale'],
            'icon-anchor': 'bottom',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
            'symbol-sort-key': ['get', 'sort'],
          }}
        />
        {/* Project logo on the pin's white face. */}
        <Layer key="pin-logo"
          id="pin-logo"
          type="symbol"
          filter={['==', ['get', 'hasImage'], true]}
          layout={{
            'icon-image': ['get', 'icon'],
            'icon-size': ['get', 'logoSize'],
            'icon-offset': ['get', 'logoOffset'],
            'icon-anchor': 'center',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
            'symbol-sort-key': ['get', 'sort'],
          }}
        />
      </GeoJSONSource>

      {infra.map((b) => {
        const meta = typeMeta(b.type, infraTypes) || BUILT_IN_INFRA.bridge!;
        const sz = INFRA_SIZES[b.size] || INFRA_SIZES.medium!;
        const title = b.title || meta.label;
        return (
          <Marker
            key={b.id}
            id={`infra-${b.id}`}
            lngLat={[b.lng, b.lat]}
            anchor="bottom"
            onPress={() => {
              featurePressed();
              props.onInfraPress(b);
            }}
          >
            <View
              accessible
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${meta.label}`}
              style={[styles.infra, { width: sz.px, height: sz.px, borderRadius: sz.px / 2, backgroundColor: b.color || meta.color }]}
            >
              <Text style={{ fontSize: sz.font }}>{meta.emoji}</Text>
            </View>
          </Marker>
        );
      })}

      {me ? (
        <Marker id="me" lngLat={[me.lng, me.lat]} anchor="center">
          <View style={styles.meOuter} accessible accessibilityLabel="Your location">
            <View style={styles.meDot} />
          </View>
        </Marker>
      ) : null}
    </MapLibreMap>
    {/* Tile credit (required by OpenStreetMap / Esri); tap for the full notice. */}
    <Pressable
      onPress={() => void openUrl(credit.url)}
      accessibilityRole="link"
      accessibilityLabel={`Map data ${credit.text}`}
      hitSlop={8}
      style={styles.credit}
    >
      <Text style={styles.creditText} numberOfLines={1}>
        {credit.text}
      </Text>
    </Pressable>
    </>
  );
});

const sameArray = <T,>(a: T[], b: T[]) => a === b || (a.length === b.length && a.every((x, i) => x === b[i]));

/** Redraws only when what's on the map changes — not for new callbacks. */
export const LiveMap = memo(
  LiveMapInner,
  (a, b) =>
    sameArray(a.pins, b.pins) &&
    a.infra === b.infra &&
    a.roads === b.roads &&
    a.infraTypes === b.infraTypes &&
    a.boundary === b.boundary &&
    a.basemap === b.basemap &&
    a.selectedId === b.selectedId &&
    a.pulseId === b.pulseId &&
    a.me === b.me &&
    a.animate === b.animate,
);

/** The website's pulsing radar ring on highlighted pins: grows from 0.6x to
 * 2.6x of the 28pt head while fading out, every 1.6s. Own state, so only these
 * layers update on each tick. */
/** `source`: given by the parent source to its children; passed on to these layers. */
function RadarLayers({ animate, source }: { animate: boolean; source?: string }) {
  const [radar, setRadar] = useState({ radius: 14, opacity: 0 });
  useEffect(() => {
    // Each tick re-renders map layers; don't spend battery on it while the map is hidden.
    if (!animate) return;
    const started = Date.now();
    const timer = setInterval(() => {
      const t = ((Date.now() - started) % 1600) / 1600;
      const eased = 1 - (1 - t) * (1 - t);
      setRadar({ radius: 14 * (0.6 + 2 * eased), opacity: 0.9 * (1 - eased) });
    }, 100);
    return () => clearInterval(timer);
  }, [animate]);
  return (
    <>
      {PIN_SIZES.map((size) => {
        const s = PIN_SCALE[size];
        return (
          <Layer
            key={size}
            id={`pin-radar-${size}`}
            source={source}
            type="circle"
            filter={['all', ['==', ['get', 'highlighted'], true], ['==', ['get', 'size'], size]]}
            paint={{
              'circle-radius': radar.radius * s,
              'circle-color': 'rgba(0,0,0,0)',
              'circle-stroke-color': ['get', 'color'],
              'circle-stroke-width': 3 * s,
              'circle-stroke-opacity': radar.opacity,
              'circle-translate': [0, -HEAD_Y * s],
              'circle-translate-anchor': 'viewport',
            }}
          />
        );
      })}
    </>
  );
}

function typeMeta(type: string, custom: InfraTypeRow[]): InfraTypeMeta | undefined {
  const c = custom.find((t) => t.key === type);
  if (c) return { emoji: c.emoji, label: c.label, color: c.color };
  return BUILT_IN_INFRA[type];
}

export function infraMeta(type: string, custom: InfraTypeRow[]): InfraTypeMeta {
  return typeMeta(type, custom) || BUILT_IN_INFRA.bridge!;
}

const styles = StyleSheet.create({
  infra: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  meOuter: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(59,110,165,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  credit: {
    position: 'absolute',
    right: 4,
    bottom: 2,
    maxWidth: '70%',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  creditText: { fontSize: 10, color: '#333' },
  meDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#3b6ea5', borderWidth: 2.5, borderColor: '#fff' },
});
