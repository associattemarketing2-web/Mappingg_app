import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { whatsappGeneralUrl } from '@/constants/contact';
import { colors } from '@/constants/theme';
import { openUrl } from '@/lib/openLink';

// The thank-you screen after every form in the app (9 Dec 2026; website: /thank-you):
// contact, site visit, a channel partner's missing project and land. Same look as the
// contact form's old success view. Params: kind, name (first name), detail, back (a
// project slug to return to).

type Kind = 'contact' | 'visit' | 'project' | 'land';

const COPY: Record<Kind, { title: string; text: string; icon: keyof typeof Ionicons.glyphMap }> = {
  contact: { title: 'We’ve got your message', text: 'Our team will get back to you shortly at the contact details you shared.', icon: 'checkmark-circle' },
  visit: { title: 'Your site visit is booked', text: 'Our team will confirm your visit shortly.', icon: 'calendar' },
  project: { title: 'Project sent for approval', text: 'It goes live on the map once the Mappingg team approves it. You can follow it under Account → Add a missing project.', icon: 'checkmark-circle' },
  land: { title: 'Land sent for approval', text: 'It goes live on the map once the Mappingg team approves it, and developers then see your name and number.', icon: 'checkmark-circle' },
};
const isKind = (v: unknown): v is Kind => typeof v === 'string' && v in COPY;

export default function ThankYouScreen() {
  const router = useRouter();
  const p = useLocalSearchParams<{ kind?: string; name?: string; detail?: string; back?: string }>();
  const kind: Kind = isKind(p.kind) ? p.kind : 'contact';
  const c = COPY[kind];
  const first = String(p.name || '').trim().split(/\s+/)[0] || '';
  const home = (href: Href) => (router.canDismiss() ? router.dismissTo(href) : router.replace(href));

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Thank you', headerBackVisible: false, gestureEnabled: false }} />
      <View style={styles.done} accessibilityRole="alert">
        <Ionicons name={c.icon} size={54} color={colors.success} />
        <AppText variant="title" style={styles.center}>
          {first ? `Thank you, ${first}! ` : 'Thank you! '}
          {c.title}.
        </AppText>
        <AppText style={styles.center}>{p.detail ? String(p.detail) : c.text}</AppText>
        {p.back ? (
          <Button title="Back to the project" icon="arrow-back" onPress={() => home({ pathname: '/project/[slug]', params: { slug: String(p.back) } })} style={styles.stretch} />
        ) : kind === 'project' ? (
          <Button title="See my projects" icon="list" onPress={() => (router.canGoBack() ? router.back() : router.replace('/cp-projects'))} style={styles.stretch} />
        ) : kind === 'land' ? (
          <Button title="See my land" icon="list" onPress={() => (router.canGoBack() ? router.back() : router.replace('/my-land'))} style={styles.stretch} />
        ) : null}
        <Button title="Explore projects" variant={p.back || kind === 'project' || kind === 'land' ? 'secondary' : 'primary'} onPress={() => home('/projects')} style={styles.stretch} />
        <Button title="Chat on WhatsApp" variant="whatsapp" icon="logo-whatsapp" onPress={() => void openUrl(whatsappGeneralUrl())} style={styles.stretch} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  done: { alignItems: 'center', gap: 12, paddingTop: 40 },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch' },
});
