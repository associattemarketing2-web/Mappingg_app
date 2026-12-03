import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View, type TextInput as RNTextInput } from 'react-native';
import { Button } from '@/components/ui/Button';
import { PhoneField } from '@/components/ui/PhoneField';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { siteLink } from '@/constants/contact';
import { colors, fonts, radius } from '@/constants/theme';
import { DEFAULT_CODE, formatPhone, isValidNumber, PHONE_ERROR } from '@/lib/phone';
import { panelOf, useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import { errorMessage } from '@/services/api/errors';
import { requestOtp } from '@/services/auth';

// Sign in / sign up with a WhatsApp number and a 6-digit code, like the website:
// - mode 'quick' ("Create account with WhatsApp OTP", /api/auth/otp-quick): a
//   number that already has an account signs in to it; a new number gets a
//   buyer account. Name, email and preferences are asked later (PrefAskProvider).
// - mode 'login' ("Sign in with WhatsApp OTP", /api/auth/otp-login): only
//   numbers that already have an account.

/** Seconds before "Resend code" works again (the server allows 5 codes per 15 minutes). */
const RESEND_AFTER = 30;

export function WhatsAppOtpForm({ mode = 'quick' }: { mode?: 'quick' | 'login' }) {
  const router = useRouter();
  const toast = useToast();
  const { quickWithOtp, signInWithOtp } = useAuth();
  const [phone, setPhone] = useState({ code: DEFAULT_CODE, number: '' });
  const [ticket, setTicket] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const codeInput = useRef<ComponentRef<typeof RNTextInput>>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const sendCode = async () => {
    if (busy) return;
    setError('');
    if (!isValidNumber(phone.number)) return setPhoneError(PHONE_ERROR);
    setPhoneError('');
    const to = formatPhone(phone.code, phone.number);
    setBusy(true);
    try {
      const sent = await requestOtp({ mobile: to }, mode);
      setTicket(sent.ticket);
      setSentTo(sent.to);
      setMobile(to);
      setOtp('');
      setWait(RESEND_AFTER);
      toast(`Code sent on WhatsApp to ${sent.to}`);
      setTimeout(() => codeInput.current?.focus(), 300);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (busy) return;
    setError('');
    const code = otp.replace(/\D/g, '');
    if (code.length !== 6) return setError('Enter the 6-digit code we sent on WhatsApp.');
    setBusy(true);
    try {
      const user: Awaited<ReturnType<typeof quickWithOtp>> =
        mode === 'login' ? await signInWithOtp(mobile, code, ticket) : await quickWithOtp(mobile, code, ticket);
      if (user.needsMobile) {
        router.replace('/auth/add-mobile');
        return;
      }
      if (user.created) toast('Welcome to Mappingg — your account is ready.');
      if (router.canDismiss()) router.dismissAll();
      // Each account opens its own home: live map, developer panel or super-admin.
      router.replace(panelOf(user) ? '/panel' : '/');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // A different number needs a new code.
  const changePhone = (code: string, number: string) => {
    setPhone({ code, number });
    setPhoneError('');
    if (ticket) {
      setTicket('');
      setOtp('');
      setWait(0);
    }
  };

  return (
    <View>
      {error ? (
        <View style={styles.error} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      <PhoneField label="WhatsApp number" code={phone.code} number={phone.number} onChange={changePhone} error={phoneError} />
      {ticket ? (
        <>
          <Text style={styles.hint}>Code sent on WhatsApp to {sentTo}.</Text>
          <TextField
            ref={codeInput}
            label="6-digit code"
            value={otp}
            onChangeText={(t) => setOtp(t.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            inputMode="numeric"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            placeholder="••••••"
            returnKeyType="go"
            onSubmitEditing={() => void verify()}
          />
          <Button title={mode === 'login' ? 'Verify & sign in' : 'Verify & continue'} icon="checkmark-circle-outline" onPress={() => void verify()} loading={busy} />
          <Button
            title={wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
            variant="ghost"
            onPress={() => void sendCode()}
            disabled={busy || wait > 0}
            style={styles.gap}
          />
        </>
      ) : (
        <Button title="Send code on WhatsApp" variant="whatsapp" icon="logo-whatsapp" onPress={() => void sendCode()} loading={busy} />
      )}
      <Text style={styles.terms}>
        By continuing you agree to the{' '}
        <Text style={styles.link} accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync(siteLink('/terms'))}>
          Terms
        </Text>{' '}
        and{' '}
        <Text style={styles.link} accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync(siteLink('/privacy'))}>
          Privacy Policy
        </Text>
        , and to be contacted on WhatsApp.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  error: { backgroundColor: colors.dangerBg, padding: 12, borderRadius: radius.md, marginBottom: 14 },
  errorText: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
  hint: { marginTop: -6, marginBottom: 12, fontFamily: fonts.medium, fontSize: 13, color: colors.success },
  gap: { marginTop: 8 },
  terms: { marginTop: 18, textAlign: 'center', fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.muted },
  link: { fontFamily: fonts.semibold, color: colors.forest },
});
