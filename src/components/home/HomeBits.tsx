import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { colors, fonts } from '@/constants/theme';
import { shown } from '@/lib/fieldVisibility';
import { withWidth } from '@/services/publicData';
import type { Pin } from '@/types/models';

// Pieces of the home page: brand, section heads, the Buy / Rent / Invest /
// Compare tabs, the stats strip, featured project cards, the compare banner
// and the "Explore by need" tiles.

export const PAGE_BG = '#f6fbf8';
export const GREEN = '#1f7a3f';
export const GREEN_DEEP = '#145c2e';
export const GREEN_LIME = '#7ed321';
const TINT = '#eaf6ee';
const LINE = '#e3eee7';

type IconName = keyof typeof Ionicons.glyphMap;

/** Mappingg mark + wordmark. */
export function Brand() {
  return (
    <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="Mappingg">
      <Image source={require('@assets/images/mappingg-mark.png')} style={styles.mark} contentFit="contain" />
      <Text style={styles.word} numberOfLines={1}>
        Mappingg<Text style={styles.reg}>®</Text>
      </Text>
    </View>
  );
}

/** Round light-green header button (bell, profile). */
export function HeaderButton({ icon, label, dot, onPress }: { icon: IconName; label: string; dot?: boolean; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}>
      <Ionicons name={icon} size={22} color={GREEN_DEEP} />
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
          <Ionicons name="arrow-forward" size={17} color={GREEN} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** One of the Buy / Rent / Invest / Compare tabs under the search bar. */
export function IntentTab({ icon, label, active, onPress }: { icon: IconName; label: string; active?: boolean; onPress(): void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [styles.intent, active && styles.intentOn, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={24} color={active ? '#fff' : GREEN_DEEP} />
      <Text style={[styles.intentText, active && styles.intentTextOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
      {active ? <View style={styles.intentBar} /> : null}
    </Pressable>
  );
}

/** One figure in the stats strip: outline icon, number, label. */
export function Stat({ value, label, icon }: { value: string; label: string; icon: IconName }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Ionicons name={icon} size={24} color={GREEN} />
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

/** Featured project card: photo on the left, title / place / config / price on the right. */
export const FeaturedCard = memo(function FeaturedCard({
  pin,
  width,
  onPress,
  favorite,
}: {
  pin: Pin;
  width: number;
  onPress(): void;
  /** Shown only when the account can keep favourites. */
  favorite?: { on: boolean; toggle(): void };
}) {
  const [failed, setFailed] = useState(false);
  const price = shown(pin, 'price', pin.price);
  const config = [shown(pin, 'configuration', pin.configuration), shown(pin, 'configuration', pin.sqft)].filter(Boolean).join('  |  ');
  const img = withWidth(pin.brochureImage || pin.image, 400);
  const place = [pin.locality, 'Pune'].filter(Boolean).join(', ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${pin.title}, ${place}${price ? `, ${price}` : ''}`}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}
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
        {favorite ? (
          <Pressable
            onPress={favorite.toggle}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={favorite.on ? 'Remove from favourites' : 'Add to favourites'}
            style={styles.heart}
          >
            <Ionicons name={favorite.on ? 'heart' : 'heart-outline'} size={18} color={favorite.on ? '#e03131' : colors.ink} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {pin.title}
        </Text>
        <View style={styles.metaRow}>
          <Ionicons name="location" size={13} color={GREEN} />
          <Text style={styles.meta} numberOfLines={1}>
            {place}
          </Text>
        </View>
        {config ? (
          <Text style={styles.config} numberOfLines={1}>
            {config}
          </Text>
        ) : null}
        <View style={styles.pricePill}>
          <Text style={styles.price} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {price ? (/^\d/.test(price) ? `₹${price}` : price) : 'Price on request'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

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

/** Green "Compare projects smarter" banner. */
export function CompareBanner({ onPress }: { onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Compare projects smarter on Mappingg" style={({ pressed }) => [styles.promo, pressed && styles.pressed]}>
      <View style={styles.promoText}>
        <Text style={styles.promoTitle} numberOfLines={2}>
          Compare Projects Smarter on <Text style={styles.promoAccent}>Mappingg</Text>
        </Text>
        <Text style={styles.promoSub} numberOfLines={2}>
          Location • Price • Amenities • Connectivity
        </Text>
      </View>
      <View style={styles.promoArt} pointerEvents="none">
        <View style={[styles.promoCard, styles.promoCardL]}>
          <Ionicons name="business" size={22} color={GREEN} />
        </View>
        <View style={styles.vs}>
          <Text style={styles.vsText}>VS</Text>
        </View>
        <View style={[styles.promoCard, styles.promoCardR]}>
          <Ionicons name="business" size={22} color="#2b6fb5" />
        </View>
      </View>
      <View style={styles.promoGo}>
        <Ionicons name="arrow-forward" size={20} color={GREEN_DEEP} />
      </View>
    </Pressable>
  );
}

/** "Explore by need" tile. */
export function NeedTile({ icon, label, onPress }: { icon: IconName; label: string; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.need, pressed && styles.pressed]}>
      <Ionicons name={icon} size={28} color={GREEN} />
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

  brand: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  mark: { width: 30, height: 38 },
  word: { flexShrink: 1, fontFamily: fonts.extrabold, fontSize: 25, lineHeight: 31, letterSpacing: -0.6, color: GREEN_DEEP },
  reg: { fontFamily: fonts.semibold, fontSize: 12, color: GREEN_DEEP },
  headerBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(234,246,238,0.92)',
    borderWidth: 1,
    borderColor: '#d6ecdd',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerDot: { position: 'absolute', top: 9, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: '#ffd12e', borderWidth: 1.5, borderColor: '#fff' },

  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 26, marginBottom: 12 },
  sectionTitle: { flex: 1, fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: colors.ink },
  sectionAction: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36 },
  sectionActionText: { fontFamily: fonts.bold, fontSize: 15, color: GREEN },

  intent: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 76,
    paddingHorizontal: 4,
    borderRadius: 18,
    backgroundColor: TINT,
    borderWidth: 1,
    borderColor: '#d9ecdf',
    overflow: 'hidden',
  },
  intentOn: { backgroundColor: GREEN_DEEP, borderColor: GREEN_DEEP, backgroundImage: `linear-gradient(160deg, #2a8a46 0%, ${GREEN_DEEP} 100%)`, ...cardShadow },
  intentText: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 20, color: colors.ink },
  intentTextOn: { color: '#fff' },
  intentBar: { position: 'absolute', bottom: 8, width: '58%', height: 4, borderRadius: 2, backgroundColor: '#ffd12e' },

  stat: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 2 },
  statText: { flexShrink: 1, minWidth: 0 },
  statValue: { fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 21, color: colors.ink },
  statLabel: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: colors.muted },

  card: { flexDirection: 'row', padding: 8, gap: 12, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: LINE, ...cardShadow },
  cover: { width: '46%', aspectRatio: 1.45, borderRadius: 14, overflow: 'hidden', backgroundColor: TINT },
  coverEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundImage: 'linear-gradient(135deg, #e3f3e8, #c9e7d3)' },
  heart: { position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 4, paddingRight: 4 },
  title: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 20, letterSpacing: -0.3, color: colors.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.text },
  config: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.text },
  pricePill: { alignSelf: 'flex-start', maxWidth: '100%', marginTop: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: TINT },
  price: { fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 22, color: GREEN },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#d5ddd8' },
  dotOn: { width: 20, backgroundColor: GREEN_DEEP },

  promo: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 104,
    paddingVertical: 16,
    paddingLeft: 18,
    paddingRight: 12,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: GREEN_DEEP,
    backgroundImage: `linear-gradient(120deg, ${GREEN_DEEP} 0%, #1f7a3f 60%, #5fb83a 100%)`,
  },
  promoText: { flex: 1, minWidth: 0 },
  promoTitle: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 23, letterSpacing: -0.3, color: '#fff' },
  promoAccent: { color: '#c6f36b' },
  promoSub: { marginTop: 6, fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 15, color: 'rgba(255,255,255,0.88)' },
  promoArt: { flexShrink: 0, flexDirection: 'row', alignItems: 'center' },
  promoCard: { width: 46, height: 52, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)' },
  promoCardL: { transform: [{ rotate: '-6deg' }] },
  promoCardR: { transform: [{ rotate: '6deg' }] },
  vs: { zIndex: 1, width: 28, height: 28, marginHorizontal: -8, borderRadius: 14, backgroundColor: '#3aa04f', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  vsText: { fontFamily: fonts.extrabold, fontSize: 10, color: '#fff' },
  promoGo: { flexShrink: 0, width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },

  need: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 92,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 18,
    backgroundColor: TINT,
    borderWidth: 1,
    borderColor: '#d9ecdf',
  },
  needText: { fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 16, color: colors.ink, textAlign: 'center' },
});

