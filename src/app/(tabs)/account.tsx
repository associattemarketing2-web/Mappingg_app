import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import ExpoConstants from 'expo-constants';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { openUrl } from '@/lib/openLink';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { PlanSummary } from '@/components/subscription/PlanSummary';
import { useSubscriptionsEnabled } from '@/hooks/useSubscriptionsEnabled';
import { config } from '@/constants/config';
import { mapTiles } from '@/constants/mapTiles';
import { EMAIL, LEGAL_PAGES, siteLink, SOCIALS, whatsappGeneralUrl, WHATSAPP_DISPLAY } from '@/constants/contact';
import { colors, fonts, radius, TOUCH } from '@/constants/theme';
import { awaitingApproval, isAgent, isBuyer, isDeveloper, isStaff, panelOf, useAuth } from '@/providers/AuthProvider';
import { getNotifications } from '@/services/account';
import { getMyLands } from '@/services/partner';
import { usePush } from '@/providers/PushProvider';

const ROLE_LABEL: Record<string, string> = {
  buyer: 'Buyer / Investor',
  developer: 'Developer / Builder',
  agent: 'Channel partner',
  admin: 'Mappingg team',
  employee: 'Mappingg team',
};

export default function AccountScreen() {
  const router = useRouter();
  const { status, user, signOut, offline, sessionEnded, refresh } = useAuth();
  const developer = status === 'signedIn' && isDeveloper(user) && !awaitingApproval(user);
  const notif = useQuery({ queryKey: ['me', 'notifications'], queryFn: getNotifications, enabled: developer });
  // "My land" shows once the super admin lets this partner add land, or they already have some (website: can_add_land).
  const partner = status === 'signedIn' && isAgent(user) && !awaitingApproval(user);
  const lands = useQuery({ queryKey: ['me', 'lands'], queryFn: getMyLands, enabled: partner });
  const showLand = !!lands.data && (lands.data.canAdd || lands.data.lands.length > 0);
  // Push notifications were declined: offer to turn them on (asks again, or opens Settings).
  const push = usePush();
  // Plans & billing: buyers always; developers and channel partners once approved (website: same).
  // Only while the website's subscription master switch is on (Super admin → Subscriptions).
  const subsOn = useSubscriptionsEnabled();
  const subscriber = subsOn && status === 'signedIn' && !!user && (isBuyer(user) || ((isAgent(user) || isDeveloper(user)) && !awaitingApproval(user)));

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You will need to sign in again to use the live map.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);

  // Password-confirmed deletion (falls back to a request until the website route exists).
  const confirmDelete = () => router.push('/delete-account');

  const openSite = (path: string) => void WebBrowser.openBrowserAsync(siteLink(path)).catch(() => openUrl(siteLink(path)));

  return (
    <Screen background={colors.land} onRefresh={status === 'signedIn' ? () => void refresh() : undefined}>
      {sessionEnded && status === 'signedOut' ? (
        <View style={styles.notice} accessibilityRole="alert">
          <Text style={styles.noticeText}>Your session has ended. Please sign in again.</Text>
        </View>
      ) : null}
      {offline ? (
        <View style={styles.notice} accessibilityRole="alert">
          <Text style={styles.noticeText}>Couldn’t reach Mappingg — showing your saved account.</Text>
        </View>
      ) : null}

      {status === 'signedIn' && user ? (
        <View style={styles.card}>
          <View style={styles.who}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(user.name || user.email || '?')
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase())
                  .join('')}
              </Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.name} numberOfLines={1}>
                {user.name || 'My account'}
              </Text>
              <Text style={styles.email} numberOfLines={1}>
                {/* WhatsApp-code accounts have no email until they add one. */}
                {user.email || user.mobile}
              </Text>
              <Text style={styles.role}>{ROLE_LABEL[user.role] || user.role}</Text>
            </View>
          </View>
          {awaitingApproval(user) ? (
            <View style={styles.pending}>
              <Ionicons name="hourglass-outline" size={16} color={colors.goldDeep} />
              <Text style={styles.pendingText}>Waiting for verification by the Mappingg team (usually within one working day).</Text>
            </View>
          ) : null}
          {user.needsMobile ? <Row icon="call-outline" label="Add your mobile number" onPress={() => router.push('/auth/add-mobile')} /> : null}
          {push.state === 'off' || push.state === 'blocked' ? (
            <Row icon="notifications-off-outline" label={push.state === 'blocked' ? 'Turn on notifications in phone settings' : 'Turn on notifications'} onPress={push.enable} />
          ) : null}
          {isBuyer(user) ? (
            <>
              <Row icon="person-outline" label="My profile" onPress={() => router.push('/profile')} />
              <Row icon="git-compare-outline" label="Compare projects" onPress={() => router.push('/compare')} />
              <Row icon="heart-outline" label="My favourites" onPress={() => router.push('/favorites')} />
              {subsOn ? <Row icon="diamond-outline" label="Premium tools" onPress={() => router.push('/premium')} /> : null}
            </>
          ) : null}
          {isAgent(user) && !awaitingApproval(user) ? (
            <>
              <Row icon="heart-outline" label="My favourites" onPress={() => router.push('/favorites')} />
              {subsOn ? <Row icon="people-outline" label="Leads & CRM" onPress={() => router.push('/crm')} /> : null}
              <Row icon="add-circle-outline" label="Add a missing project" onPress={() => router.push('/cp-projects')} />
              {showLand ? <Row icon="earth-outline" label="My land" onPress={() => router.push('/my-land')} /> : null}
            </>
          ) : null}
          {subscriber ? <Row icon="ribbon-outline" label="My subscription" onPress={() => router.push('/subscription')} /> : null}
          {developer ? (
            <>
              <Row icon="business-outline" label="My projects" onPress={() => router.push('/my-projects')} />
              <Row
                icon="notifications-outline"
                label="Notifications"
                badge={notif.data?.unread ? String(notif.data.unread) : undefined}
                onPress={() => router.push('/notifications')}
              />
            </>
          ) : null}
          {panelOf(user) ? <Row icon="speedometer-outline" label={isStaff(user) ? 'Open super admin' : 'Open developer panel'} onPress={() => router.replace('/panel')} /> : null}
          <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={confirmSignOut} style={styles.signOut} />
          {!isStaff(user) ? <Button title="Delete my account" variant="ghost" icon="trash-outline" onPress={confirmDelete} /> : null}
        </View>
      ) : status === 'loading' ? null : (
        <View style={styles.card}>
          <Image source={require('@assets/images/mappingg-logo.png')} style={styles.logo} contentFit="contain" accessibilityLabel="Mappingg.com" />
          <AppText variant="title">Welcome to Mappingg</AppText>
          <AppText>Sign in to open the live map, enquire in one tap, and save projects to compare.</AppText>
          <Button title="Sign in" icon="log-in-outline" onPress={() => router.push('/auth/sign-in')} style={styles.btn} />
          <Button title="Create account" variant="secondary" onPress={() => router.push('/auth/sign-up')} />
        </View>
      )}

      {subscriber ? (
        <View style={styles.planCard}>
          <PlanSummary
            links={
              isBuyer(user)
                ? [
                    { href: '/premium', label: 'Premium tools', icon: 'diamond-outline' },
                    { href: '/favorites', label: 'Favourites', icon: 'heart-outline' },
                  ]
                : isAgent(user)
                  ? [
                      { href: '/crm', label: 'Leads & CRM', icon: 'people-outline' },
                      { href: '/favorites', label: 'Favourites', icon: 'heart-outline' },
                    ]
                  : []
            }
          />
        </View>
      ) : null}

      <AppText variant="heading" style={styles.section}>
        Get in touch
      </AppText>
      <View style={styles.card}>
        <Row icon="chatbox-ellipses-outline" label="Send us a message" onPress={() => router.push('/contact' as Href)} />
        <Row icon="logo-whatsapp" label={`WhatsApp ${WHATSAPP_DISPLAY}`} onPress={() => void openUrl(whatsappGeneralUrl())} />
        <Row icon="mail-outline" label={EMAIL} onPress={() => void openUrl(`mailto:${EMAIL}`)} />
        <View style={styles.socials}>
          {SOCIALS.map((s) => (
            <Pressable key={s.name} onPress={() => void openUrl(s.href)} accessibilityRole="link" accessibilityLabel={s.name} style={styles.social}>
              <Ionicons name={s.icon} size={22} color={colors.forest} />
            </Pressable>
          ))}
        </View>
      </View>

      <AppText variant="heading" style={styles.section}>
        Legal
      </AppText>
      <View style={styles.card}>
        {LEGAL_PAGES.map((p) => (
          <Row key={p.path} icon="document-text-outline" label={p.title} onPress={() => openSite(p.path)} external />
        ))}
      </View>

      <Text style={styles.meta}>
        Mappingg {ExpoConstants.expoConfig?.version || ''} · {config.appEnv} · {config.apiBaseUrl.replace(/^https?:\/\//, '')}
      </Text>
      {config.apiBaseUrlProblem ? <Text style={styles.metaWarn}>{config.apiBaseUrlProblem}</Text> : null}
      {mapTiles.problems.map((p) => (
        <Text key={p} style={styles.metaWarn}>
          {p}
        </Text>
      ))}
      <Text style={styles.meta}>
        Map {mapTiles.street.attribution} · {mapTiles.satellite.attribution}
      </Text>
    </Screen>
  );
}

function Row({ icon, label, onPress, badge, external }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress(): void; badge?: string; external?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole={external ? 'link' : 'button'} accessibilityLabel={badge ? `${label}, ${badge} new` : label} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.land }]}>
      <Ionicons name={icon} size={20} color={colors.forest} />
      <Text style={styles.rowText} numberOfLines={2}>
        {label}
      </Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
      <Ionicons name={external ? 'open-outline' : 'chevron-forward'} size={16} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.forest, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontFamily: fonts.bold, fontSize: 18 },
  name: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  email: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  role: { fontFamily: fonts.semibold, fontSize: 12, color: colors.park, marginTop: 2 },
  pending: { flexDirection: 'row', gap: 8, backgroundColor: colors.road50, padding: 10, borderRadius: radius.md },
  pendingText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  row: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4, borderRadius: radius.sm },
  rowText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#fff', fontFamily: fonts.bold, fontSize: 12 },
  signOut: { marginTop: 6 },
  planCard: { marginTop: 14 },
  logo: { width: 180, maxWidth: '100%', height: 64 },
  btn: { marginTop: 6 },
  section: { marginTop: 22, marginBottom: 10 },
  socials: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  social: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: TOUCH / 2, backgroundColor: colors.forestTint },
  notice: { backgroundColor: colors.road50, borderRadius: radius.md, padding: 12, marginBottom: 12 },
  noticeText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  meta: { marginTop: 18, textAlign: 'center', fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  metaWarn: { marginTop: 6, textAlign: 'center', fontFamily: fonts.medium, fontSize: 12, color: colors.danger },
});
