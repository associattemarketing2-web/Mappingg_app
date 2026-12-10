import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/constants/theme';

/** Round white ♡ button for project cards. */
export function LikeButton({ on, onPress, size = 34, style }: { on: boolean; onPress(): void; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? 'Remove from saved' : 'Save project'}
      style={({ pressed }) => [styles.btn, { width: size, height: size, borderRadius: size / 2 }, pressed && styles.pressed, style]}
    >
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={Math.round(size * 0.55)} color={on ? '#e03131' : colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    shadowColor: '#1d2b26',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  pressed: { transform: [{ scale: 0.9 }] },
});
