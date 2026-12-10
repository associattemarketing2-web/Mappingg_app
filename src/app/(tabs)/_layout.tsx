import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/Text';
import { GOLD, PAGE_BG } from '@/components/home/HomeBits';
import { colors, fonts } from '@/constants/theme';
import { usePins } from '@/hooks/usePublicData';
import { loadLogos, pinLogoUrls } from '@/services/logoCache';
import { hasCoords } from '@/services/publicData';

type IconName = keyof typeof Ionicons.glyphMap;

const ACTIVE = '#11745b';
const MINT = '#d2eee7';
const SIDE = 12;

/** Bottom-bar item: outline icon over its label; filled icon on a mint pill when active. */
function icon(on: IconName, off: IconName, label: string) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return (
      <View style={[styles.pill, focused && styles.pillOn]}>
        <Ionicons name={focused ? on : off} size={22} color={focused ? ACTIVE : colors.ink} />
        <Text style={[styles.label, focused && styles.labelOn]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
          {label}
        </Text>
      </View>
    );
  };
}

/** The floating white pill the items sit on (the bar itself stays page-coloured). */
function BarBackground({ bottom }: { bottom: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.barBack]} pointerEvents="none">
      <View style={[styles.barPill, { bottom: bottom + 8 }]} />
    </View>
  );
}

/** The gold search button in the middle of the bar, standing slightly above it. */
function SearchIcon() {
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={28} color="#fff" />
    </View>
  );
}

/** Starts saving the map's pin logos soon after launch, so the live map opens
 *  with them already on the phone instead of filling them in one by one. */
function PinLogoWarmup() {
  const { data } = usePins();
  useEffect(() => {
    if (Platform.OS === 'web' || !data?.length) return;
    const t = setTimeout(() => void loadLogos(pinLogoUrls(data.filter(hasCoords), 73.914, 18.5215)), 1200);
    return () => clearTimeout(t);
  }, [data]);
  return null;
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <>
    <PinLogoWarmup />
    <Tabs
      screenOptions={{
        tabBarShowLabel: false,
        tabBarStyle: [styles.bar, { height: 84 + insets.bottom, paddingBottom: insets.bottom + 8 }],
        tabBarBackground: () => <BarBackground bottom={insets.bottom} />,
        tabBarItemStyle: styles.item,
        tabBarIconStyle: styles.iconBox,
        headerTitleStyle: { fontFamily: fonts.bold, color: colors.ink },
        headerStyle: { backgroundColor: colors.paper },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', headerShown: false, tabBarIcon: icon('home', 'home-outline', 'Home') }} />
      <Tabs.Screen name="map" options={{ title: 'Map', headerShown: false, tabBarIcon: icon('map', 'map-outline', 'Map'), tabBarAccessibilityLabel: 'Live map' }} />
      <Tabs.Screen
        name="projects"
        options={{ title: 'Search projects', tabBarIcon: SearchIcon, tabBarIconStyle: styles.searchBox, tabBarAccessibilityLabel: 'Search projects' }}
      />
      <Tabs.Screen name="saved" options={{ title: 'Saved projects', tabBarIcon: icon('heart', 'heart-outline', 'Saved'), tabBarAccessibilityLabel: 'Saved projects' }} />
      <Tabs.Screen
        name="account"
        options={{ title: 'Profile', headerTitle: 'Profile & more', tabBarIcon: icon('person', 'person-outline', 'Profile'), tabBarAccessibilityLabel: 'Profile, settings and more' }}
      />
      {/* Still reachable from "Explore by need" on the home page. */}
      <Tabs.Screen name="explore" options={{ title: 'Explore', href: null }} />
    </Tabs>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: PAGE_BG,
    borderTopWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
    paddingTop: 8,
    paddingHorizontal: SIDE + 6,
  },
  barBack: { backgroundColor: PAGE_BG },
  barPill: {
    position: 'absolute',
    top: 8,
    left: SIDE,
    right: SIDE,
    borderRadius: 34,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#eef1f0',
    shadowColor: '#1d2b26',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  item: { paddingVertical: 0 },
  iconBox: { width: 70, height: 52 },
  pill: { width: '100%', height: '100%', borderRadius: 26, alignItems: 'center', justifyContent: 'center', gap: 2 },
  pillOn: { backgroundColor: MINT },
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 15, color: colors.ink },
  labelOn: { fontFamily: fonts.bold, color: colors.ink },
  searchBox: { width: 62, height: 52 },
  search: {
    width: 62,
    height: 62,
    marginTop: -8,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GOLD,
    backgroundImage: 'linear-gradient(160deg, #fcc63a 0%, #e59a00 100%)',
    borderWidth: 4,
    borderColor: '#fff',
    shadowColor: '#a87400',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 12,
  },
});
