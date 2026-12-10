import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { colors, fonts, radius } from '@/constants/theme';
import { otpEnabled, type SignupRole } from '@/services/auth';

// The website's sign-in / create-account modal (components/landing/body.ts +
// public/landing.js): "Sign in | Create account" tabs, the three account-type
// tiles, and what each account type gets.

export const ROLE_LABEL: Record<SignupRole, string> = {
  buyer: 'Buyer / Investor',
  developer: 'Developer / Builder',
  agent: 'Channel Partner',
};

const ROLE_ICON: Record<SignupRole, keyof typeof Ionicons.glyphMap> = {
  buyer: 'home-outline',
  developer: 'business-outline',
  agent: 'people-outline',
};

/** Same copy as the website's ROLES (public/landing.js). */
export const ROLE_INFO: Record<SignupRole, { title: string; items: string[]; cta: string }> = {
  buyer: {
    title: 'Find, check and compare every project',
    items: ['Full project details on the live map', 'Status, MahaRERA-verified RERA numbers and possession dates', 'What’s nearby: schools, hospitals, metro', 'Always complimentary for buyers'],
    cta: 'Create buyer account',
  },
  developer: {
    title: 'Put your projects on the map',
    items: ['Your project live as a pin on the map', 'Plot-level availability and layouts', 'Share links and QR codes for hoardings', 'Buyer enquiries straight to your team', 'Verified badge once your RERA no. is checked on MahaRERA'],
    cta: 'Create developer account',
  },
  agent: {
    title: 'Close faster with verified data',
    items: ['Full details for every live project', 'Share project maps with clients on WhatsApp', 'Plan multi-project site visits', 'Stay current on new launches', 'Verified partner badge once your agent no. is checked on MahaRERA'],
    cta: 'Create partner account',
  },
};

const ROLES: SignupRole[] = ['buyer', 'developer', 'agent'];
export const isRole = (v: unknown): v is SignupRole => v === 'buyer' || v === 'developer' || v === 'agent';

/**
 * Whether WhatsApp codes are on (server OTP_ENABLED). Off: no code is sent and
 * people sign in with mobile number (or email) + password, as on the website.
 * Unknown (offline) counts as on, like the website's page default.
 */
export function useOtpEnabled(): boolean {
  const q = useQuery({ queryKey: ['auth', 'otp'], queryFn: otpEnabled, staleTime: 5 * 60_000, retry: 1 });
  return q.data !== false;
}

/** "Sign in | Create account" — switches screen, keeping the account type. */
export function AuthTabs({ active, role }: { active: 'signin' | 'signup'; role: SignupRole }) {
  const router = useRouter();
  const tab = (key: 'signin' | 'signup', label: string) => {
    const on = key === active;
    return (
      <Pressable
        key={key}
        onPress={() => !on && router.replace({ pathname: key === 'signin' ? '/auth/sign-in' : '/auth/sign-up', params: { role } })}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        style={[styles.tab, on && styles.tabOn]}
      >
        <Text style={[styles.tabText, on && styles.tabTextOn]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {tab('signin', 'Sign in')}
      {tab('signup', 'Create account')}
    </View>
  );
}

/** "I am a" — the three account-type tiles, plus what that account gets. */
export function RoleTiles({ value, onChange, mode }: { value: SignupRole; onChange: (r: SignupRole) => void; mode: 'signin' | 'signup' }) {
  const info = ROLE_INFO[value];
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{mode === 'signin' ? 'Choose your account type' : 'I am a'}</Text>
      <View style={styles.tiles} accessibilityRole="radiogroup">
        {ROLES.map((r) => {
          const on = r === value;
          return (
            <Pressable key={r} onPress={() => onChange(r)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.tile, on && styles.tileOn]}>
              <Ionicons name={ROLE_ICON[r]} size={22} color={on ? colors.forest : colors.muted} />
              <Text style={[styles.tileText, on && styles.tileTextOn]} numberOfLines={2}>
                {ROLE_LABEL[r]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.benefits}>
        <Text style={styles.benefitsTitle}>{mode === 'signin' ? `Your ${ROLE_LABEL[value]} access` : info.title}</Text>
        {info.items.map((t) => (
          <View key={t} style={styles.item}>
            <Ionicons name="checkmark" size={15} color={colors.forest} style={styles.check} />
            <Text style={styles.itemText}>{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** "──── or ────" */
export function OrDivider() {
  return (
    <View style={styles.or}>
      <View style={styles.orLine} />
      <Text style={styles.orText}>or</Text>
      <View style={styles.orLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: colors.land2, borderRadius: radius.pill, padding: 4, marginBottom: 18 },
  tab: { flex: 1, minHeight: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: '#fff', shadowColor: '#1d2b26', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  tabText: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.muted },
  tabTextOn: { color: colors.forest },
  wrap: { marginBottom: 16 },
  label: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink, marginBottom: 8 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    minHeight: 78,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: '#fff',
  },
  tileOn: { borderColor: colors.forest, backgroundColor: colors.forestTint },
  tileText: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 16, color: colors.text, textAlign: 'center' },
  tileTextOn: { fontFamily: fonts.semibold, color: colors.forest },
  benefits: { marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.land, borderWidth: 1, borderColor: colors.line, gap: 5 },
  benefitsTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink, marginBottom: 2 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  check: { marginTop: 2 },
  itemText: { flex: 1, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.text },
  or: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 16 },
  orLine: { flex: 1, height: 1, backgroundColor: colors.line },
  orText: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
});
