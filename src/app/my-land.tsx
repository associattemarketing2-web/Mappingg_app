import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/ui/Text';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { SelectField } from '@/components/ui/SelectField';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { apiUrl } from '@/constants/config';
import { colors, fonts, radius, TOUCH } from '@/constants/theme';
import { openUrl } from '@/lib/openLink';
import { awaitingApproval, isAgent, useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import { errorMessage } from '@/services/api/errors';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import {
  addLand,
  AREA_UNITS,
  EMPTY_LAND,
  getMyLands,
  LAND_LOGOS,
  LAND_TYPES,
  landArea,
  landFieldsOf,
  landMapsHref,
  requestLandDelete,
  TITLE_STATUS,
  updateLand,
  type Land,
  type LandFields,
  type LandStatus,
} from '@/services/partner';

// "My land" for channel partners the super admin has allowed to add land (website:
// /dashboard/agent/land, /api/my/lands). Every new listing and every edit waits for the
// super admin; approved land goes live on the map and developers see the partner's name
// and number. Deleting is only a request.

const STATUS: Record<LandStatus, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Waiting approval', bg: '#fff4e5', fg: '#9a5b00' },
  approved: { label: 'Approved', bg: '#e6f6ee', fg: '#0f7a4a' },
  rejected: { label: 'Not approved', bg: '#fdecec', fg: '#b42318' },
};
const fmtDate = (d?: string) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

type Mode = { kind: 'list' } | { kind: 'new' } | { kind: 'edit'; land: Land };

export default function MyLandScreen() {
  const toast = useToast();
  const qc = useQueryClient();
  const { user, status } = useAuth();
  const enabled = status === 'signedIn' && isAgent(user) && !awaitingApproval(user);
  const q = useQuery({ queryKey: ['me', 'lands'], queryFn: getMyLands, enabled });
  const pull = usePullToRefresh(q.refetch);
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [open, setOpen] = useState<string | null>(null);
  const del = useMutation({
    mutationFn: requestLandDelete,
    onSuccess: () => {
      toast('Delete request sent — the Mappingg team will review it');
      void qc.invalidateQueries({ queryKey: ['me', 'lands'] });
    },
    onError: (e) => toast(errorMessage(e)),
  });

  if (!enabled) return <EmptyState icon="earth-outline" title="For approved channel partners" text="You can list land once the Mappingg team has verified your account." />;
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (mode.kind !== 'list') {
    return <LandForm key={mode.kind === 'edit' ? mode.land.id : 'new'} land={mode.kind === 'edit' ? mode.land : undefined} onDone={() => setMode({ kind: 'list' })} />;
  }

  const { lands, canAdd, reason } = q.data;
  const c = { approved: 0, pending: 0, rejected: 0 };
  for (const l of lands) c[l.status] = (c[l.status] || 0) + 1;
  const confirmDelete = (l: Land) =>
    Alert.alert('Request delete?', `“${l.title}” stays as it is until the Mappingg team approves the deletion.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send request', style: 'destructive', onPress: () => del.mutate(l.id) },
    ]);

  return (
    <FlatList
      data={lands}
      keyExtractor={(l) => l.id}
      contentContainerStyle={styles.list}
      refreshing={pull.refreshing}
      onRefresh={pull.onRefresh}
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="caption">Land you add goes live on the map once the Mappingg team approves it.</AppText>
          {!canAdd ? (
            <View style={styles.lock}>
              <Ionicons name="lock-closed-outline" size={16} color={colors.goldDeep} />
              <Text style={styles.lockText}>{reason || 'Adding land is not switched on for your account yet.'}</Text>
            </View>
          ) : (
            <Button title="Add land" icon="add" onPress={() => setMode({ kind: 'new' })} />
          )}
          {lands.length ? (
            <AppText variant="caption">
              {c.approved} approved · {c.pending} waiting approval{c.rejected ? ` · ${c.rejected} not approved` : ''}
            </AppText>
          ) : null}
        </View>
      }
      ListEmptyComponent={<EmptyState icon="earth-outline" title="No land added yet" text={canAdd ? 'Tap “Add land” to list your first one.' : undefined} />}
      renderItem={({ item: l }) => {
        const s = STATUS[l.status] || STATUS.pending;
        const expanded = open === l.id;
        const href = landMapsHref(l);
        const details: [string, string][] = (
          [
            ['Location', [l.location, l.city].filter(Boolean).join(', ')],
            ['Land type', l.land_type],
            ['Area', landArea(l)],
            ['Price', l.price],
            ['Deal type', l.deal_type],
            ['Survey / Gat no.', l.survey_no],
            ['Title', l.title_status],
            ['Zone', l.zone],
            ['Road access', l.road_access],
          ] as [string, string][]
        ).filter(([, v]) => v);
        return (
          <View style={styles.card}>
            <Pressable onPress={() => setOpen(expanded ? null : l.id)} accessibilityRole="button" accessibilityState={{ expanded }} style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.title} numberOfLines={2}>
                  {l.title}
                </Text>
                <Text style={styles.meta}>
                  {[l.location, l.city].filter(Boolean).join(', ')} · added {fmtDate(l.created_at)}
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: s.bg }]}>
                <Text style={[styles.badgeText, { color: s.fg }]}>{s.label}</Text>
              </View>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
            </Pressable>
            {l.status === 'rejected' && l.review_note ? <Text style={styles.note}>{l.review_note}</Text> : null}
            {l.delete_requested_at ? <Text style={styles.note}>Delete requested — waiting for the Mappingg team to approve.</Text> : null}
            {expanded ? (
              <View style={styles.body}>
                {details.map(([k, v]) => (
                  <View key={k} style={styles.spec}>
                    <Text style={styles.specK}>{k}</Text>
                    <Text style={styles.specV} selectable>
                      {v}
                    </Text>
                  </View>
                ))}
                {l.description ? <Text style={styles.desc}>{l.description}</Text> : null}
                {href ? <Button title="Open in Google Maps" compact variant="secondary" icon="location-outline" onPress={() => void openUrl(href)} /> : null}
                {canAdd ? (
                  <View style={styles.actions}>
                    <Button title="Edit" compact variant="secondary" icon="create-outline" onPress={() => setMode({ kind: 'edit', land: l })} style={styles.flex} />
                    {!l.delete_requested_at ? (
                      <Button title="Request delete" compact variant="danger" icon="trash-outline" onPress={() => confirmDelete(l)} loading={del.isPending && del.variables === l.id} style={styles.flex} />
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      }}
    />
  );
}

function LandForm({ land, onDone }: { land?: Land; onDone(): void }) {
  const router = useRouter();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState<LandFields>(land ? landFieldsOf(land) : EMPTY_LAND);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof LandFields) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const titleOpts = f.title_status && !(TITLE_STATUS as readonly string[]).includes(f.title_status) ? [...TITLE_STATUS, f.title_status] : TITLE_STATUS;

  const save = async () => {
    setError('');
    if (f.title.trim().length < 3) return setError('Give the land a short title');
    if (f.location.trim().length < 2) return setError('Location is required');
    if (!(LAND_TYPES as readonly string[]).includes(f.land_type)) return setError('Choose Land for JV or Land for Sale');
    if (!f.maps_link.trim()) return setError('Add the Google Maps link — the pin goes there on the live map');
    setBusy(true);
    try {
      if (land) await updateLand(land.id, f);
      else await addLand(f);
      await qc.invalidateQueries({ queryKey: ['me', 'lands'] });
      onDone();
      router.push({
        pathname: '/thank-you',
        params: {
          kind: 'land',
          name: user?.name || '',
          detail: land
            ? `Your changes to “${f.title.trim()}” go live once the Mappingg team approves them.`
            : `“${f.title.trim()}” goes live on the map once the Mappingg team approves it, and developers then see your name and number.`,
        },
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: land ? 'Edit land' : 'Add land' }} />
      <TextField label="Title" value={f.title} onChangeText={set('title')} maxLength={160} placeholder="e.g. 5 acre NA plot near Hinjewadi Phase 3" />
      <TextField label="Location / village" value={f.location} onChangeText={set('location')} maxLength={200} placeholder="e.g. Maan, Hinjewadi" />
      <TextField label="City" optional value={f.city} onChangeText={set('city')} maxLength={80} placeholder="e.g. Pune" />
      <Text style={styles.label}>Land type</Text>
      <View style={styles.types} accessibilityRole="radiogroup" accessibilityLabel="Land type">
        {LAND_TYPES.map((t) => {
          const on = f.land_type === t;
          return (
            <Pressable key={t} onPress={() => set('land_type')(t)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.type, on && styles.typeOn]}>
              <Image source={{ uri: apiUrl(LAND_LOGOS[t]!) }} style={styles.typeLogo} contentFit="cover" accessibilityIgnoresInvertColors />
              <Text style={[styles.typeText, on && styles.typeTextOn]}>{t}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.pair}>
        <View style={styles.flex}>
          <TextField label="Area" optional value={f.area} onChangeText={set('area')} maxLength={40} placeholder="e.g. 5" keyboardType="decimal-pad" />
        </View>
        <View style={styles.unit}>
          <SelectField label="Unit" value={f.area_unit} options={AREA_UNITS} onChange={set('area_unit')} />
        </View>
      </View>
      <TextField label="Price / expectation" optional value={f.price} onChangeText={set('price')} maxLength={80} placeholder="e.g. ₹4.5 Cr total or ₹90 L per acre" />
      <TextField label="Survey / Gat no. (7/12)" optional value={f.survey_no} onChangeText={set('survey_no')} maxLength={120} placeholder="e.g. Gat no. 123/2" />
      <SelectField label="Title status" value={f.title_status} options={titleOpts} onChange={set('title_status')} placeholder="Choose…" />
      <TextField label="Zone (DP / RP)" optional value={f.zone} onChangeText={set('zone')} maxLength={120} placeholder="e.g. Residential zone, R-zone" />
      <TextField label="Road access / frontage" optional value={f.road_access} onChangeText={set('road_access')} maxLength={200} placeholder="e.g. 60 ft road, 200 ft frontage" />
      <TextField
        label="Google Maps link (the pin goes here on the live map)"
        value={f.maps_link}
        onChangeText={set('maps_link')}
        maxLength={600}
        placeholder="Paste the location link or lat, lng"
        autoCapitalize="none"
      />
      <TextField
        label="Description"
        optional
        value={f.description}
        onChangeText={set('description')}
        multiline
        maxLength={3000}
        placeholder="Anything a developer should know — water, electricity, nearby projects, owner details…"
      />
      <View style={styles.info}>
        <Text style={styles.infoText}>Your name and WhatsApp number are shown to developers with this listing.</Text>
      </View>
      {error ? (
        <View style={styles.error} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      <Button title={land ? 'Save & send for approval' : 'Add land'} onPress={() => void save()} loading={busy} style={styles.gap} />
      <Button title="Cancel" variant="ghost" onPress={onDone} disabled={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 32, flexGrow: 1 },
  header: { marginBottom: 14, gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  gap: { marginTop: 12 },
  lock: { flexDirection: 'row', gap: 8, backgroundColor: colors.road50, padding: 10, borderRadius: radius.md },
  lockText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 12, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  badge: { flexShrink: 0, maxWidth: '40%', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11 },
  note: { fontFamily: fonts.medium, fontSize: 13, color: colors.earth },
  body: { gap: 8, marginTop: 4 },
  spec: { flexDirection: 'row', gap: 10 },
  specK: { width: 120, fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  specV: { flex: 1, fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
  desc: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: 8 },
  label: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink, marginBottom: 8 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  type: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff' },
  typeOn: { borderColor: colors.forest, backgroundColor: colors.forestTint },
  typeLogo: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#fff' },
  typeText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  typeTextOn: { color: colors.forest },
  pair: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  unit: { width: 130 },
  info: { backgroundColor: colors.water50, padding: 12, borderRadius: radius.md, marginTop: 4 },
  infoText: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
  error: { backgroundColor: colors.dangerBg, padding: 12, borderRadius: radius.md, marginTop: 10 },
  errorText: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
});
