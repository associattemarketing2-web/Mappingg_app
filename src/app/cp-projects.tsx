import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { SelectField } from '@/components/ui/SelectField';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { colors, fonts, radius } from '@/constants/theme';
import { awaitingApproval, isAgent, useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import { errorMessage } from '@/services/api/errors';
import { addCpProject, getCpProjects, type CpProject, type CpProjectReview } from '@/services/partner';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';

// "Add a missing project" for approved channel partners (website: /dashboard/agent/projects,
// POST /api/my/cp-projects). Each one waits for the super admin before it goes live; partners
// can't edit or delete them once sent.

const STATUSES = [
  { value: 'under_construction', label: 'Under construction' },
  { value: 'upcoming', label: 'Upcoming / new launch' },
  { value: 'available', label: 'Ready to move' },
  { value: 'sold', label: 'Sold out' },
];
const REVIEW: Record<CpProjectReview, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Waiting approval', bg: '#fff4e5', fg: '#9a5b00' },
  live: { label: 'Approved · live', bg: '#e6f6ee', fg: '#0f7a4a' },
  rejected: { label: 'Not approved', bg: '#fdecec', fg: '#b42318' },
};
const EMPTY = { title: '', developer: '', location: '', status: 'under_construction', rera_number: '', configuration: '', price: '', description: '', maps: '' };

/** "18.59, 73.74" or a Google Maps link with @lat,lng / q=lat,lng → coordinates (same as the website). */
function coordsOf(s: string): { lat: number; lng: number } | null {
  const m = s.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
const fmtDate = (s: string) => (s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export default function CpProjectsScreen() {
  const { user, status } = useAuth();
  const enabled = status === 'signedIn' && isAgent(user) && !awaitingApproval(user);
  const q = useQuery({ queryKey: ['me', 'cp-projects'], queryFn: getCpProjects, enabled });
  const pull = usePullToRefresh(q.refetch);
  const [adding, setAdding] = useState(false);

  if (!enabled) return <EmptyState icon="business-outline" title="For approved channel partners" text="You can add missing projects once the Mappingg team has verified your account." />;
  if (adding) return <AddForm onDone={() => setAdding(false)} />;
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;

  return (
    <FlatList
      data={q.data}
      keyExtractor={(p) => p.id}
      contentContainerStyle={styles.list}
      refreshing={pull.refreshing}
      onRefresh={pull.onRefresh}
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="caption">Know a project that isn’t on the map? Send it — it goes live once the Mappingg team approves it.</AppText>
          <Button title="Add a missing project" icon="add" onPress={() => setAdding(true)} style={styles.gap} />
        </View>
      }
      ListEmptyComponent={<EmptyState icon="map-outline" title="No projects sent yet" text="Projects you add appear here with their approval status." />}
      renderItem={({ item }) => <Row p={item} />}
    />
  );
}

function Row({ p }: { p: CpProject }) {
  const r = REVIEW[p.review] || REVIEW.pending;
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.title} numberOfLines={2}>
          {p.number != null ? `#${p.number} · ` : ''}
          {p.title}
        </Text>
        <View style={[styles.badge, { backgroundColor: r.bg }]}>
          <Text style={[styles.badgeText, { color: r.fg }]}>{r.label}</Text>
        </View>
      </View>
      <Text style={styles.meta}>{[p.developer, p.location, p.configuration, p.price].filter(Boolean).join(' · ')}</Text>
      {p.rera_number ? <Text style={styles.meta}>RERA no. {p.rera_number}</Text> : null}
      {p.created_at ? <Text style={styles.meta}>Sent {fmtDate(p.created_at)}</Text> : null}
      {p.review === 'rejected' && p.review_note ? <Text style={styles.note}>Reason: {p.review_note}</Text> : null}
    </View>
  );
}

function AddForm({ onDone }: { onDone(): void }) {
  const toast = useToast();
  const router = useRouter();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const set = (k: keyof typeof EMPTY) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  const fillMyLocation = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return toast('Location permission is needed to fill this in.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setF((x) => ({ ...x, maps: `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}` }));
    } catch {
      toast('Could not get your location.');
    } finally {
      setLocating(false);
    }
  };

  const submit = async () => {
    setError('');
    if (f.title.trim().length < 2 || f.location.trim().length < 2) return setError('Please fill in the project name and location.');
    const c = f.maps.trim() ? coordsOf(f.maps) : null;
    if (f.maps.trim() && !c) return setError('Couldn’t read a location from that — paste a Google Maps link with coordinates, or “lat, lng”.');
    setBusy(true);
    try {
      await addCpProject({
        title: f.title.trim(),
        developer: f.developer.trim(),
        location: f.location.trim(),
        status: f.status,
        rera_number: f.rera_number.trim(),
        configuration: f.configuration.trim(),
        price: f.price.trim(),
        description: f.description.trim(),
        ...(c ? { lat: c.lat, lng: c.lng } : {}),
      });
      await qc.invalidateQueries({ queryKey: ['me', 'cp-projects'] });
      onDone();
      router.push({ pathname: '/thank-you', params: { kind: 'project', name: user?.name || '', detail: `“${f.title.trim()}” goes live on the map once the Mappingg team approves it.` } });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Add a missing project' }} />
      <View style={styles.info}>
        <Text style={styles.infoText}>The Mappingg team checks every project before it appears on the live map. Once sent, only the team can change it.</Text>
      </View>
      <TextField label="Project name" value={f.title} onChangeText={set('title')} maxLength={160} />
      <TextField label="Developer" optional value={f.developer} onChangeText={set('developer')} maxLength={120} />
      <TextField label="Location" value={f.location} onChangeText={set('location')} placeholder="e.g. Mundhwa, Pune" maxLength={160} />
      <SelectField label="Status" value={f.status} options={STATUSES} onChange={set('status')} />
      <TextField label="RERA no." optional value={f.rera_number} onChangeText={set('rera_number')} maxLength={60} />
      <TextField label="Configuration" optional value={f.configuration} onChangeText={set('configuration')} placeholder="e.g. 2, 3 BHK" maxLength={120} />
      <TextField label="Price" optional value={f.price} onChangeText={set('price')} placeholder="e.g. ₹ 1.2 Cr onwards" maxLength={80} />
      <TextField label="Google Maps link or “lat, lng”" optional value={f.maps} onChangeText={set('maps')} autoCapitalize="none" />
      <Button title="Use my current location" variant="ghost" icon="locate" onPress={() => void fillMyLocation()} loading={locating} />
      <TextField label="Notes" optional value={f.description} onChangeText={set('description')} multiline maxLength={2000} />
      {error ? (
        <View style={styles.error} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      <Button title="Send for approval" onPress={() => void submit()} loading={busy} style={styles.gap} />
      <Button title="Cancel" variant="ghost" onPress={onDone} disabled={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 32, flexGrow: 1 },
  header: { marginBottom: 14, gap: 8 },
  gap: { marginTop: 12 },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 12, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  badge: { flexShrink: 0, maxWidth: '45%', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11 },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  note: { fontFamily: fonts.medium, fontSize: 13, color: colors.earth },
  info: { backgroundColor: colors.water50, padding: 12, borderRadius: radius.md, marginBottom: 16 },
  infoText: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
  error: { backgroundColor: colors.dangerBg, padding: 12, borderRadius: radius.md, marginTop: 10 },
  errorText: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
});
