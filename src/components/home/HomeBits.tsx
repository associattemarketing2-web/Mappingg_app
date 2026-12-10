import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LikeButton } from '@/components/LikeButton';
import { Text } from '@/components/ui/Text';
import { listStatusLabel } from '@/constants/status';
import { CITY_LABELS } from '@/lib/city';
import { cityOf } from '@/lib/entities';
import { colors, fonts } from '@/constants/theme';
import { isFieldOn, shown } from '@/lib/fieldVisibility';
import { withWidth } from '@/services/publicData';
import type { Pin } from '@/types/models';

// Pieces of the home page: brand, section heads, the Buy / Rent / Invest /
// Compare tabs, the live-map heading, the stats strip, featured project cards and
// the "Explore by need" tiles.

export const PAGE_BG = '#f6fbf8';
export const GREEN = '#1f7a3f';
export const GREEN_DEEP = '#145c2e';
export const GREEN_LIME = '#7ed321';
export const GOLD = '#d39b12';
export const GOLD_DEEP = '#b07d0a';
const GOLD_TINT = '#fdf3dc';
const TINT = '#eaf6ee';
const LINE = '#e3eee7';

type IconName = keyof typeof Ionicons.glyphMap;
export type McIconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Mappingg mark + "Mappingg.com" wordmark, with an optional small tagline under it. */
export function Brand({ tagline }: { tagline?: string }) {
  return (
    <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel={tagline ? `Mappingg.com, ${tagline}` : 'Mappingg.com'}>
      <Image source={require('@assets/images/mappingg-mark.png')} style={styles.mark} contentFit="contain" />
      <View style={styles.wordCol}>
        <Text style={styles.word} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          Mappingg<Text style={styles.dotCom}>.com</Text>
        </Text>
        {tagline ? (
          <Text style={styles.tagline} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {tagline}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Round white header button (bell). */
export function HeaderButton({ icon, label, dot, onPress }: { icon: IconName; label: string; dot?: boolean; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}>
      <Ionicons name={icon} size={24} color={GREEN_DEEP} />
      {dot ? <View style={styles.headerDot} /> : null}
    </Pressable>
  );
}

export function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?(): void }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="link" style={({ pressed }) => [styles.sectionAction, pressed && styles.pressed]}>
          <Text style={styles.sectionActionText} numberOfLines={1}>
            {action}
          </Text>
          <Ionicons name="arrow-forward" size={18} color={GOLD_DEEP} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** One of the Buy / Invest / Compare / Shortlist shortcuts under the search bar: a round icon over its label. */
export function IntentTab({ icon, label, onPress }: { icon: McIconName; label: string; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.intent, pressed && styles.pressed]}>
      <View style={styles.intentCircle}>
        <MaterialCommunityIcons name={icon} size={28} color={HERO_INK_GREEN} />
      </View>
      <Text style={styles.intentText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Heading of the live-map card: "Explore on Live Map" and the open button. */
export function LiveMapHead({ onOpen }: { onOpen(): void }) {
  return (
    <View style={styles.liveHead}>
      <View style={styles.liveText}>
        <Text style={styles.liveTitle} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.1}>
          Explore on <Text style={styles.liveAccent}>Live Map</Text>
        </Text>
        <Text style={styles.liveSub} numberOfLines={2}>
          See projects, prices, amenities and more in your area
        </Text>
      </View>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel="Open live map" style={({ pressed }) => [styles.liveBtn, pressed && styles.pressed]}>
        <Text style={styles.liveBtnText} numberOfLines={1}>
          Open
        </Text>
        <Ionicons name="arrow-forward" size={16} color="#fff" />
      </Pressable>
    </View>
  );
}

// The hero photo (assets/images/hero/hero-photo.webp, 1024 × 1300, cut from the
// design) keeps the design's three green pins on the tower tops. Positions are
// in photo pixels; the first slot is the tallest tower, centre.
export const HERO_PHOTO = require('@assets/images/hero/hero-photo.webp');
export const HERO_W = 1024;
export const HERO_H = 1300;
/** Where each pin's head starts (a callout sits just above it). */
export const HERO_PINS = [
  { x: 590, y: 713 },
  { x: 323, y: 797 },
  { x: 842, y: 786 },
];
const CALLOUT_H = 42;
export const HERO_CALLOUT_H = CALLOUT_H;
const HERO_INK_GREEN = '#0f5c47';

const priceText = (pin: Pin) => {
  const price = shown(pin, 'price', pin.price);
  return price ? (/^\d/.test(price) ? `₹${price}` : price) : '';
};

export const heroCalloutWidth = (scale: number) => Math.round(Math.min(120, Math.max(92, 200 * scale)));

/** Up to three real projects named over the photo's pins (name + price). `top` is
 *  where the photo starts on screen, `scale` its size against the design. */
export function HeroCallouts({ pins, scale, top, width, onOpen }: { pins: Pin[]; scale: number; top: number; width: number; onOpen(pin: Pin): void }) {
  const picked = pins.filter((p) => priceText(p)).slice(0, HERO_PINS.length);
  const w = heroCalloutWidth(scale);
  return (
    <>
      {picked.map((pin, i) => {
        const slot = HERO_PINS[i]!;
        const left = Math.min(Math.max(4, Math.round(slot.x * scale - w / 2)), width - w - 4);
        return (
          <Pressable
            key={pin.id}
            onPress={() => onOpen(pin)}
            accessibilityRole="button"
            accessibilityLabel={`${pin.title}, ${priceText(pin)}`}
            style={({ pressed }) => [styles.callout, { left, top: Math.round(top + slot.y * scale - CALLOUT_H - 2), width: w }, pressed && styles.pressed]}
          >
            <View style={styles.calloutIcon}>
              <MaterialCommunityIcons name="office-building-outline" size={15} color={colors.ink} />
            </View>
            <View style={styles.calloutText}>
              <Text style={styles.calloutName} numberOfLines={1}>
                {pin.title}
              </Text>
              <Text style={styles.calloutPrice} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {priceText(pin)}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </>
  );
}

/** "📍 Pune ⌄" — opens the city picker. */
export function CityPill({ label, onPress }: { label: string; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`City: ${label}. Change city`} style={({ pressed }) => [styles.cityPill, pressed && styles.pressed]}>
      <Ionicons name="location-outline" size={20} color={HERO_INK_GREEN} />
      <Text style={styles.cityText} numberOfLines={1}>
        {label}
      </Text>
      <Ionicons name="chevron-down" size={17} color={colors.ink} />
    </Pressable>
  );
}

/** One figure in the stats strip: outline icon, number, label. */
export function Stat({ value, label, icon }: { value: string; label: string; icon: McIconName }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <MaterialCommunityIcons name={icon} size={28} color={GREEN} />
      <View style={styles.statText}>
        <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {value}
        </Text>
        <Text style={styles.statLabel} numberOfLines={2}>
          {label}
        </Text>
      </View>
    </View>
  );
}

/** Featured project card: photo on top with status badge and ♡, then title,
 *  place, configuration and price. */
export const FeaturedCard = memo(function FeaturedCard({
  pin,
  width,
  onPress,
  like,
  distanceKm,
}: {
  pin: Pin;
  width: number;
  onPress(): void;
  like: { on: boolean; toggle(): void };
  /** How far the project is from the visitor, when known. */
  distanceKm?: number;
}) {
  const [failed, setFailed] = useState(false);
  const price = shown(pin, 'price', pin.price);
  const config = [shown(pin, 'configuration', pin.configuration), shown(pin, 'configuration', pin.sqft)].filter(Boolean).join('  |  ');
  const img = withWidth(pin.brochureImage || pin.image, 400);
  const place = [pin.locality, CITY_LABELS[cityOf(pin)]].filter(Boolean).join(', ');
  const badge = pin.status && isFieldOn(pin, 'status') ? listStatusLabel(pin.status) : '';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${pin.title}, ${place}${price ? `, ${price}` : ''}`}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressedSoft]}
    >
      <View style={styles.cover}>
        {img && !failed ? (
          <>
            <Image source={{ uri: img }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={16} cachePolicy="memory-disk" />
            <Image source={{ uri: img }} style={StyleSheet.absoluteFill} contentFit="contain" transition={200} onError={() => setFailed(true)} cachePolicy="memory-disk" />
          </>
        ) : (
          <View style={styles.coverEmpty}>
            <Ionicons name="business" size={38} color={GREEN} />
          </View>
        )}
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText} numberOfLines={1}>
              {badge}
            </Text>
          </View>
        ) : null}
        <LikeButton on={like.on} onPress={like.toggle} size={34} style={styles.heart} />
        {distanceKm !== undefined ? (
          <View style={styles.distance}>
            <Ionicons name="navigate" size={11} color="#fff" />
            <Text style={styles.distanceText} numberOfLines={1}>
              {formatKm(distanceKm)}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {pin.title}
        </Text>
        <View style={styles.bodyRow}>
          <View style={styles.bodyLeft}>
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={14} color={GOLD_DEEP} />
              <Text style={styles.meta} numberOfLines={1}>
                {place}
              </Text>
            </View>
            {config ? (
              <Text style={styles.config} numberOfLines={1}>
                {config}
              </Text>
            ) : null}
          </View>
          <View style={styles.pricePill}>
            <Text style={styles.price} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {price ? (/^\d/.test(price) ? `₹${price}` : price) : 'On request'}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
});

const formatKm = (km: number) => (km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m away` : `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en-IN')} km away`);

/** Page dots under the featured row. */
export function Dots({ count, active }: { count: number; active: number }) {
  return (
    <View style={styles.dots} pointerEvents="none">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i === active && styles.dotOn]} />
      ))}
    </View>
  );
}

/** "Explore by need" tile — mint or cream. */
export function NeedTile({ icon, label, tone = 'mint', onPress }: { icon: McIconName; label: string; tone?: 'mint' | 'cream'; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.need, tone === 'cream' && styles.needCream, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={28} color={GREEN} />
      <Text style={styles.needText} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const cardShadow = {
  shadowColor: '#1d4a30',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
} as const;

const styles = StyleSheet.create({
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  pressedSoft: { opacity: 0.95 },

  brand: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  mark: { width: 34, height: 44 },
  wordCol: { flexShrink: 1 },
  word: { flexShrink: 1, fontFamily: fonts.extrabold, fontSize: 27, lineHeight: 33, letterSpacing: -0.6, color: GREEN_DEEP },
  tagline: { marginTop: -1, fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 2.2, color: colors.ink },
  dotCom: { fontFamily: fonts.extrabold, color: GOLD },
  headerBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },
  headerDot: { position: 'absolute', top: 10, right: 11, width: 10, height: 10, borderRadius: 5, backgroundColor: '#f2b81c', borderWidth: 1.5, borderColor: '#fff' },

  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 24, marginBottom: 12 },
  sectionTitle: { flex: 1, fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: '#123d22' },
  sectionAction: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36 },
  sectionActionText: { fontFamily: fonts.bold, fontSize: 15, color: GOLD_DEEP },

  intent: { flex: 1, minWidth: 0, alignItems: 'center', gap: 8, paddingVertical: 4 },
  intentCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fdfaf3',
    backgroundImage: 'radial-gradient(circle at 50% 35%, #ffffff 0%, #f6efe1 100%)',
    shadowColor: '#7a6a45',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  intentText: { fontFamily: fonts.medium, fontSize: 14.5, lineHeight: 19, color: colors.ink },

  liveHead: { marginTop: 18, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  liveText: { flex: 1, minWidth: 0 },
  liveTitle: { fontFamily: fonts.extrabold, fontSize: 21, lineHeight: 26, letterSpacing: -0.5, color: '#123d22' },
  liveAccent: { color: GOLD_DEEP },
  liveSub: { marginTop: 2, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.text },
  liveBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    backgroundColor: GREEN_DEEP,
    backgroundImage: `linear-gradient(160deg, #2a8a46 0%, ${GREEN_DEEP} 100%)`,
  },
  liveBtnText: { fontFamily: fonts.bold, fontSize: 14, color: '#fff' },

  callout: {
    position: 'absolute',
    height: CALLOUT_H,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 5,
    paddingRight: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.97)',
    ...cardShadow,
  },
  calloutIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fdf0d8' },
  calloutText: { flex: 1, minWidth: 0 },
  calloutName: { fontFamily: fonts.semibold, fontSize: 10.5, lineHeight: 13, color: colors.ink },
  calloutPrice: { fontFamily: fonts.extrabold, fontSize: 12.5, lineHeight: 16, color: '#17703f' },
  cityPill: {
    alignSelf: 'flex-start',
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1.5,
    borderColor: '#cfe9df',
  },
  cityText: { maxWidth: 160, fontFamily: fonts.semibold, fontSize: 15.5, color: colors.ink },

  stat: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 2 },
  statText: { flexShrink: 1, minWidth: 0 },
  statValue: { fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 21, color: colors.ink },
  statLabel: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: colors.muted },

  card: { borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: LINE, overflow: 'hidden', ...cardShadow },
  cover: { width: '100%', aspectRatio: 1.75, backgroundColor: TINT },
  coverEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundImage: 'linear-gradient(135deg, #e3f3e8, #c9e7d3)' },
  badge: { position: 'absolute', top: 10, left: 10, maxWidth: '70%', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: GOLD_DEEP, backgroundImage: 'linear-gradient(160deg, #d9a21a 0%, #a87400 100%)' },
  badgeText: { fontFamily: fonts.bold, fontSize: 11.5, color: '#fff' },
  heart: { position: 'absolute', top: 8, right: 8 },
  distance: { position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: 'rgba(20,40,30,0.72)' },
  distanceText: { fontFamily: fonts.semibold, fontSize: 11, color: '#fff' },
  body: { gap: 4, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  title: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 20, letterSpacing: -0.3, color: '#123d22' },
  bodyRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  bodyLeft: { flexGrow: 1, flexShrink: 1, minWidth: 90, gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.text },
  config: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.text },
  pricePill: { maxWidth: '100%', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: GOLD_TINT },
  price: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 19, color: GOLD_DEEP },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginTop: 2 },
  dot: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: '#d5ddd8' },
  dotOn: { backgroundColor: GREEN_DEEP },

  need: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 84,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 16,
    backgroundColor: TINT,
  },
  needCream: { backgroundColor: GOLD_TINT },
  needText: { fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 16, color: colors.ink, textAlign: 'center' },
});
