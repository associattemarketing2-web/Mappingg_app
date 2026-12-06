import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/Text';
import { GOLD, GREEN_DEEP } from '@/components/home/HomeBits';
import { colors, fonts } from '@/constants/theme';
import { usePins } from '@/hooks/usePublicData';
import { loadLogos, pinLogoUrls } from '@/services/logoCache';
import { hasCoords } from '@/services/publicData';

type IconName = keyof typeof Ionicons.glyphMap;

/** Bottom-bar item: outline icon over its label; filled on a green pill when active. */
function icon(on: IconName, off: IconName, label: string) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return (
      <View style={[styles.pill, focused && styles.pillOn]}>
        <Ionicons name={focused ? on : off} size={22} color={focused ? '#fff' : colors.ink} />
        <Text style={[styles.label, focused && styles.labelOn]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
          {label}
        </Text>
      </View>
    );
  };
}

/** The raised gold search button in the middle of the bar. */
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
        tabBarStyle: [styles.bar, { height: 74 + insets.bottom, paddingBottom: insets.bottom }],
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
    backgroundColor: '#fff',
    borderTopWidth: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 10,
    shadowColor: '#1d4a30',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -4 },
    elevation: 16,
  },
  item: { paddingVertical: 0 },
  iconBox: { width: 76, height: 54 },
  pill: { width: '100%', height: '100%', borderRadius: 27, alignItems: 'center', justifyContent: 'center', gap: 2 },
  pillOn: { backgroundColor: GREEN_DEEP, backgroundImage: `linear-gradient(160deg, #2a8a46 0%, ${GREEN_DEEP} 100%)` },
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 15, color: colors.ink },
  labelOn: { color: '#fff' },
  searchBox: { width: 66, height: 54 },
  search: {
    width: 66,
    height: 66,
    marginTop: -26,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GOLD,
    backgroundImage: 'linear-gradient(160deg, #f2c94c 0%, #d39b12 100%)',
    borderWidth: 4,
    borderColor: '#fff',
    shadowColor: '#a87400',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
});
