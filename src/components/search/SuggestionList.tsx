import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { colors, fonts, radius, shadow } from '@/constants/theme';
import type { Suggestion } from '@/lib/search';

// The dropdown under every project search box: projects, places, developers
// and configurations matching what's typed (spelling slips allowed).

const ICON: Record<Suggestion['type'], keyof typeof Ionicons.glyphMap> = {
  Project: 'business-outline',
  Area: 'location-outline',
  Location: 'location-outline',
  Developer: 'people-outline',
  Configuration: 'bed-outline',
};
const KIND: Record<Suggestion['type'], string> = {
  Project: 'Project',
  Area: 'Locality',
  Location: 'Locality',
  Developer: 'Developer',
  Configuration: 'Configuration',
};

/** Plain list (not virtualised): never more than a handful of rows, and safe inside a ScrollView or list header. */
export function SuggestionList({ suggestions, onPick }: { suggestions: Suggestion[]; onPick(s: Suggestion): void }) {
  if (!suggestions.length) return null;
  return (
    <View style={styles.box} accessibilityRole="list">
      {suggestions.map((item, i) => (
        <Pressable
          key={`${item.type}-${item.label}-${i}`}
          onPress={() => onPick(item)}
          style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`${item.label}, ${KIND[item.type]}`}
        >
          <Ionicons name={ICON[item.type]} size={17} color={colors.forest} />
          <Text style={styles.label} numberOfLines={1}>
            {item.label}
          </Text>
          <Text style={styles.kind}>{KIND[item.type]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 6, backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', ...shadow.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 14, paddingVertical: 10 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  pressed: { backgroundColor: colors.land },
  label: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 14.5, color: colors.ink },
  kind: { flexShrink: 0, fontFamily: fonts.medium, fontSize: 11.5, color: colors.muted },
});
