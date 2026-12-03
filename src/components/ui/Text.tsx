import type { ComponentRef, Ref } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from 'react-native';

/**
 * Largest system font scale the app follows. Phones set to "huge" text would
 * otherwise blow labels, pills and buttons past the edge of the screen.
 */
export const MAX_FONT_SCALE = 1.3;

/**
 * The app's Text (use it instead of react-native's). React Native text keeps its
 * full width inside a row (flexShrink 0), so a long name pushes everything after
 * it off the screen; this one shrinks and wraps to the space it has instead.
 */
export function Text({ style, maxFontSizeMultiplier = MAX_FONT_SCALE, ref, ...rest }: TextProps & { ref?: Ref<ComponentRef<typeof RNText>> }) {
  return <RNText ref={ref} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.text, style]} {...rest} />;
}

/** The app's TextInput (use it instead of react-native's): same font-scale cap as Text. */
export function TextInput({ maxFontSizeMultiplier = MAX_FONT_SCALE, ref, ...rest }: TextInputProps & { ref?: Ref<ComponentRef<typeof RNTextInput>> }) {
  return <RNTextInput ref={ref} maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} />;
}

const styles = StyleSheet.create({
  text: { flexShrink: 1 },
});
