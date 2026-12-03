import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/ui/Text';
import { openUrl } from '@/lib/openLink';
import { callUrl, whatsappGeneralUrl } from '@/constants/contact';
import { STATUS_COLOR, STATUS_MAP_LABEL, type PinStatus } from '@/constants/status';
import { colors, fonts, radius, shadow, TOUCH } from '@/constants/theme';
import type { Suggestion } from '@/lib/search';
import type { Basemap } from './LiveMap';

export function SearchBar({
  value,
  onChange,
  suggestions,
  onPick,
  onSubmit,
  onClear,
  focusKey,
}: {
  value: string;
  onChange(v: string): void;
  suggestions: Suggestion[];
  onPick(s: Suggestion): void;
  onSubmit(): void;
  onClear(): void;
  /** Focuses the field (opens the keyboard) whenever this changes to a new value. */
  focusKey?: string;
}) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!focusKey) return;
    const t = setTimeout(() => input.current?.focus(), 350);
    return () => clearTimeout(t);
  }, [focusKey]);
  return (
    <View>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          ref={input}
          value={value}
          onChangeText={onChange}
          placeholder="Where do you want to buy? Try Mundhwa, Kharadi…"
          placeholderTextColor="#8a938f"
          style={styles.searchInput}
          returnKeyType="search"
          onSubmitEditing={onSubmit}
          autoCorrect={false}
          accessibilityLabel="Search projects, locations or configurations"
          maxFontSizeMultiplier={1.3}
        />
        {value ? (
          <Pressable onPress={onClear} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} style={styles.clear}>
            <Ionicons name="close-circle" size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {suggestions.length ? (
        <View style={styles.suggestions}>
          <FlatList
            data={suggestions}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(s, i) => `${s.type}-${s.label}-${i}`}
            renderItem={({ item }) => (
              <Pressable onPress={() => onPick(item)} style={({ pressed }) => [styles.sugg, pressed && { backgroundColor: colors.land }]} accessibilityRole="button" accessibilityLabel={`${item.label}, ${item.type}`}>
                <Text style={styles.suggText} numberOfLines={1}>
                  {item.label}
                </Text>
                <Text style={styles.suggType}>{item.type}</Text>
              </Pressable>
            )}
          />
        </View>
      ) : null}
    </View>
  );
}

export type SearchStatusInfo =
  | { kind: 'results'; query: string; place: string | null; count: number; project: string | null }
  | { kind: 'none'; query: string; place: string | null };

/** One line under the search bar: what the search found, or that there is nothing there yet. */
export function SearchStatus({ info, onClear }: { info: SearchStatusInfo; onClear(): void }) {
  const none = info.kind === 'none';
  const text = none
    ? info.place
      ? `No projects available in ${info.place} yet.`
      : `No projects available for “${info.query}”. Try another location or project name.`
    : info.project
      ? info.project
      : `${info.count} project${info.count === 1 ? '' : 's'}${info.place ? ` in ${info.place}` : ` for “${info.query}”`}`;
  return (
    <View style={[styles.status, none && styles.statusNone]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Ionicons name={none ? 'alert-circle-outline' : 'location'} size={18} color={none ? colors.danger : colors.forest} />
      <Text style={styles.statusText} numberOfLines={2}>
        {text}
      </Text>
      <Pressable onPress={onClear} accessibilityRole="button" accessibilityLabel="Show all projects" hitSlop={8} style={styles.statusBtn}>
        <Text style={styles.statusBtnText}>Show all</Text>
      </Pressable>
    </View>
  );
}

const BASEMAP_NEXT: Record<Basemap, { icon: keyof typeof Ionicons.glyphMap; label: string }> = {
  map: { icon: 'earth-outline', label: 'Satellite' },
  satellite: { icon: 'moon-outline', label: 'Night' },
  night: { icon: 'map-outline', label: 'Map' },
};

export function Toolbar({
  basemap,
  onBasemap,
  onNearMe,
  locating,
}: {
  basemap: Basemap;
  onBasemap(): void;
  onNearMe(): void;
  locating: boolean;
}) {
  const next = BASEMAP_NEXT[basemap];
  return (
    <View style={styles.toolbar}>
      <Pill icon={next.icon} label={next.label} onPress={onBasemap} a11y={`Switch to ${next.label.toLowerCase()} view`} />
      <Pill icon="locate" label={locating ? 'Locating…' : 'Near me'} onPress={onNearMe} a11y="Show projects near your current location" />
    </View>
  );
}

function Pill({ icon, label, onPress, a11y }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress(): void; a11y: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => [styles.pill, pressed && { opacity: 0.85 }]}>
      <Ionicons name={icon} size={16} color={colors.mapInk} />
      <Text style={styles.pillText}>{label}</Text>
    </Pressable>
  );
}

/** Pin colour legend at the bottom-left of the map: a "⋯" button that opens upwards. */
export function Legend({ bottom = 20 }: { bottom?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.legend, { bottom }]}>
      {open ? (
        <View style={styles.legendBody}>
          {(Object.keys(STATUS_COLOR) as PinStatus[]).map((s) => (
            <View key={s} style={styles.legendRow}>
              <View style={[styles.swatch, { backgroundColor: STATUS_COLOR[s] }]} />
              <Text style={styles.legendText}>{STATUS_MAP_LABEL[s]}</Text>
            </View>
          ))}
          <Text style={styles.legendNote}>Tap a pin to see the project card.</Text>
        </View>
      ) : null}
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? 'Hide legend' : 'Show legend'}
        hitSlop={6}
        style={styles.legendHead}
      >
        <Ionicons name={open ? 'close' : 'ellipsis-horizontal'} size={22} color={colors.mapInk} />
      </Pressable>
    </View>
  );
}

export function SideButtons({ onZoomIn, onZoomOut }: { onZoomIn(): void; onZoomOut(): void }) {
  return (
    <View style={styles.side}>
      <Round icon="logo-whatsapp" bg={colors.whatsapp} fg="#fff" label="Chat on WhatsApp" onPress={() => openUrl(whatsappGeneralUrl())} />
      <Round icon="call" bg={colors.forest} fg="#fff" label="Call us" onPress={() => openUrl(callUrl())} />
      <View style={styles.zoom}>
        <Pressable onPress={onZoomIn} accessibilityRole="button" accessibilityLabel="Zoom in" style={styles.zoomBtn}>
          <Ionicons name="add" size={22} color={colors.mapInk} />
        </Pressable>
        <View style={styles.zoomSep} />
        <Pressable onPress={onZoomOut} accessibilityRole="button" accessibilityLabel="Zoom out" style={styles.zoomBtn}>
          <Ionicons name="remove" size={22} color={colors.mapInk} />
        </Pressable>
      </View>
    </View>
  );
}

function Round({ icon, bg, fg, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; bg: string; fg: string; label: string; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.round, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={22} color={fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: TOUCH,
    paddingLeft: 14,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.97)',
    ...shadow.card,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.mapInk, paddingVertical: 10 },
  clear: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  suggestions: { marginTop: 6, maxHeight: 300, backgroundColor: '#fff', borderRadius: radius.md, overflow: 'hidden', ...shadow.card },
  sugg: {
    minHeight: 46,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  suggText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.mapInk },
  suggType: { fontFamily: fonts.semibold, fontSize: 11, color: colors.goldDeep, textTransform: 'uppercase' },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingLeft: 12,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.97)',
    ...shadow.card,
  },
  statusNone: { backgroundColor: colors.dangerBg },
  statusText: { flex: 1, paddingVertical: 10, fontFamily: fonts.medium, fontSize: 13, color: colors.mapInk },
  statusBtn: { minHeight: 40, paddingHorizontal: 12, justifyContent: 'center' },
  statusBtnText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.forest },
  toolbar: { flexDirection: 'row', gap: 8, marginTop: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.95)',
    ...shadow.card,
  },
  pillText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.mapInk },
  legend: { position: 'absolute', left: 12, alignItems: 'flex-start', backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 22, ...shadow.card },
  legendHead: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  legendBody: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 2, gap: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#fff' },
  legendText: { fontFamily: fonts.medium, fontSize: 13, color: colors.mapInk },
  legendNote: { fontFamily: fonts.regular, fontSize: 12, color: '#9a8f7a', maxWidth: 180 },
  side: { position: 'absolute', right: 12, bottom: 20, gap: 10, alignItems: 'center' },
  round: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', ...shadow.card },
  zoom: { backgroundColor: '#fff', borderRadius: radius.md, overflow: 'hidden', ...shadow.card },
  zoomBtn: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  zoomSep: { height: 1, backgroundColor: colors.line },
});
