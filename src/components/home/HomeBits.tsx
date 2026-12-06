import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo, useState, type ReactNode } from 'react';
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

/** One of the Buy / Rent / Invest / Compare tabs under the search bar. */
export function IntentTab({ icon, label, active, onPress }: { icon: McIconName; label: string; active?: boolean; onPress(): void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [styles.intent, active && styles.intentOn, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} size={30} color={active ? '#fff' : GREEN_DEEP} />
      <Text style={[styles.intentText, active && styles.intentTextOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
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

// The hero's skyline (assets/images/hero/skyline.webp, 941 × 266, cut from the
// design) has four towers marked with glowing dots. Each slot is one of them:
// the dot's centre in image pixels and the width of the design's callout there.
// The first slot (the tallest tower) gets the gold callout.
const SKYLINE = require('@assets/images/hero/skyline.webp');
const SKYLINE_W = 941;
const SKYLINE_H = 266;
const CALLOUT_SLOTS = [
  { x: 628, y: 27, w: 207 }, // tallest tower, centre
  { x: 424, y: 104, w: 175 },
  { x: 826, y: 94, w: 153 },
  { x: 198, y: 142, w: 182 },
];
/** Room above the skyline for the callouts that stand over its top. */
const SCENE_TOP = 44;

export const heroStripHeight = (width: number) => Math.round(width * (SKYLINE_H / SKYLINE_W));

const priceText = (pin: Pin) => {
  const price = shown(pin, 'price', pin.price);
  return price ? (/^\d/.test(price) ? `₹${price}` : price) : '';
};

/** The hero's skyline with up to four real projects pinned on its towers (name + price). */
export function HeroScene({ pins, width, onOpen }: { pins: Pin[]; width: number; onOpen(pin: Pin): void }) {
  const scale = width / SKYLINE_W;
  const stripH = heroStripHeight(width);
  const sceneH = SCENE_TOP + stripH;
  const stem = Math.max(8, Math.round(20 * scale));
  const picked = pins.filter((p) => priceText(p)).slice(0, CALLOUT_SLOTS.length);
  return (
    <View style={[styles.scene, { width, height: sceneH }]}>
      <Image source={SKYLINE} style={[styles.sceneSkyline, { width, height: stripH }]} contentFit="fill" pointerEvents="none" accessibilityIgnoresInvertColors />
      {picked.map((pin, i) => {
        const slot = CALLOUT_SLOTS[i]!;
        const gold = i === 0;
        const w = Math.max(80, Math.round(slot.w * scale * 1.1));
        // Anchored at the top of the tower's dot; the stem and pointer reach down to it.
        const left = Math.min(Math.max(2, Math.round(slot.x * scale - w / 2)), width - w - 2);
        const bottom = Math.round(sceneH - (SCENE_TOP + (slot.y - 12) * scale));
        return (
          <View key={pin.id} style={[styles.calloutWrap, { left, bottom, width: w }]} pointerEvents="box-none">
            <Pressable
              onPress={() => onOpen(pin)}
              accessibilityRole="button"
              accessibilityLabel={`${pin.title}, ${priceText(pin)}`}
              style={({ pressed }) => [styles.callout, gold && styles.calloutGold, pressed && styles.pressed]}
            >
              <View style={[styles.calloutIcon, gold && styles.calloutIconGold]}>
                <MaterialCommunityIcons name="office-building" size={13} color="#fff" />
              </View>
              <View style={styles.calloutText}>
                <Text style={[styles.calloutName, gold && styles.calloutOnGold]} numberOfLines={1}>
                  {pin.title}
                </Text>
                <Text style={[styles.calloutPrice, gold && styles.calloutOnGold]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {priceText(pin)}
                </Text>
              </View>
            </Pressable>
            <View style={[styles.pointer, gold && styles.pointerGold]} pointerEvents="none" />
            <View style={[styles.stem, { height: stem }, gold && styles.stemGold]} pointerEvents="none" />
          </View>
        );
      })}
    </View>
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

/** One of "Search · Compare · Shortlist · Decide" under the headline. */
export function Step({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <View style={styles.step}>
      {icon}
      <Text style={styles.stepText} numberOfLines={1}>
        {label}
      </Text>
    </View>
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

  intent: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 82,
    paddingHorizontal: 4,
    borderRadius: 18,
    backgroundColor: TINT,
    borderWidth: 1,
    borderColor: '#d9ecdf',
  },
  intentOn: { backgroundColor: GREEN_DEEP, borderColor: GREEN_DEEP, backgroundImage: `linear-gradient(160deg, #2a8a46 0%, ${GREEN_DEEP} 100%)`, ...cardShadow },
  intentText: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 21, color: '#123d22' },
  intentTextOn: { color: '#fff' },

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

  scene: { alignSelf: 'center' },
  sceneSkyline: { position: 'absolute', left: 0, bottom: 0 },
  calloutWrap: { position: 'absolute', alignItems: 'center' },
  callout: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 4,
    paddingRight: 7,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.97)',
    ...cardShadow,
  },
  calloutGold: { backgroundColor: GOLD_DEEP, backgroundImage: 'linear-gradient(160deg, #e3ad25 0%, #a87400 100%)' },
  calloutIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: GREEN_DEEP },
  calloutIconGold: { backgroundColor: 'rgba(255,255,255,0.25)' },
  calloutText: { flex: 1, minWidth: 0 },
  calloutName: { fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 13, color: colors.ink },
  calloutPrice: { fontFamily: fonts.semibold, fontSize: 10.5, lineHeight: 13, color: colors.ink },
  calloutOnGold: { color: '#fff' },
  pointer: { width: 0, height: 0, marginTop: -1, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: 'rgba(255,255,255,0.97)' },
  pointerGold: { borderTopColor: '#b98309' },
  stem: { width: 2, backgroundColor: 'rgba(255,255,255,0.95)' },
  stemGold: { backgroundColor: GOLD },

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

  step: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stepText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
});
