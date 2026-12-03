import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AuthTabs, isRole, OrDivider, ROLE_LABEL, RoleTiles, useOtpEnabled } from '@/components/auth/AuthPanel';
import { WhatsAppOtpForm } from '@/components/auth/WhatsAppOtpForm';
import { AppText } from '@/components/ui/AppText';
import { AuthHeader } from '@/components/ui/AuthHeader';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { colors, fonts, radius } from '@/constants/theme';
import { panelOf, useAuth } from '@/providers/AuthProvider';
import { errorMessage } from '@/services/api/errors';
import type { SignupRole } from '@/services/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The website's "Sign in" tab: account type, email (or mobile number) +
// password, "Forgot password?", and "Sign in with WhatsApp OTP" while WhatsApp
// codes are on. The server finds the account by email or mobile number.
export default function SignInScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const { signIn } = useAuth();
  const otpOn = useOtpEnabled();
  const [role, setRole] = useState<SignupRole>(isRole(params.role) ? params.role : 'buyer');
  const [whatsapp, setWhatsapp] = useState(false);
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return; // e.g. the keyboard's "Go" key while signing in
    setError('');
    const value = login.trim();
    const valid = value.includes('@') ? EMAIL_RE.test(value) : value.replace(/\D/g, '').length >= 10;
    if (!valid || !password) return setError(otpOn ? 'Enter a valid email and password.' : 'Enter your mobile number (or email) and password.');
    setBusy(true);
    try {
      const user = await signIn(value.toLowerCase(), password);
      // Each account opens its own home: live map, developer panel or super-admin.
      if (user.needsMobile) router.replace('/auth/add-mobile');
      else {
        if (router.canDismiss()) router.dismissAll();
        router.replace(panelOf(user) ? '/panel' : '/');
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (whatsapp && otpOn) {
    return (
      <Screen>
        <AuthHeader title="Sign in with WhatsApp" subtitle="We’ll send a 6-digit code to your WhatsApp." />
        <AppText style={styles.intro}>Enter the WhatsApp number on your account — we’ll send you a 6-digit code to sign in.</AppText>
        <WhatsAppOtpForm mode="login" />
        <Button title="Sign in with password" variant="ghost" icon="arrow-back" onPress={() => setWhatsapp(false)} style={styles.gap} />
      </Screen>
    );
  }

  return (
    <Screen>
      <AuthHeader title="Welcome Back" subtitle="Sign in to continue your property search and saved preferences." />
      <AuthTabs active="signin" role={role} />
      <RoleTiles mode="signin" value={role} onChange={setRole} />
      {error ? (
        <View style={styles.error} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      <TextField
        label={otpOn ? 'Email' : 'Mobile number or email'}
        value={login}
        onChangeText={setLogin}
        autoCapitalize="none"
        autoComplete={otpOn ? 'email' : 'username'}
        keyboardType="email-address"
        textContentType="username"
        placeholder={otpOn ? 'you@example.com' : 'Mobile number or email'}
        returnKeyType="next"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        password
        autoComplete="current-password"
        textContentType="password"
        placeholder="••••••••"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <View style={styles.forgotRow}>
        <Text style={styles.link} accessibilityRole="link" onPress={() => router.push('/auth/forgot-password')}>
          Forgot password?
        </Text>
      </View>
      <Button title={`Sign in as ${ROLE_LABEL[role]}`} onPress={() => void submit()} loading={busy} />
      {otpOn ? (
        <>
          <OrDivider />
          <Button title="Sign in with WhatsApp OTP" variant="whatsapp" icon="logo-whatsapp" onPress={() => setWhatsapp(true)} />
        </>
      ) : null}
      <Text style={styles.footer}>
        New to Mappingg?{' '}
        <Text style={styles.link} accessibilityRole="link" onPress={() => router.replace({ pathname: '/auth/sign-up', params: { role } })}>
          Create an account
        </Text>
      </Text>
      <AppText variant="caption" style={styles.note}>
        “Continue with Google” is on the website only for now. Signed up with Google? Use “Forgot password?” to set a password for the app
        {otpOn ? ', or sign in with WhatsApp OTP.' : '.'}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: 16 },
  error: { backgroundColor: colors.dangerBg, padding: 12, borderRadius: radius.md, marginBottom: 14 },
  errorText: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
  forgotRow: { alignItems: 'flex-end', marginTop: -6, marginBottom: 14 },
  link: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.forest, paddingVertical: 4 },
  gap: { marginTop: 8 },
  footer: { marginTop: 20, textAlign: 'center', fontFamily: fonts.regular, fontSize: 14, color: colors.text },
  note: { marginTop: 14, textAlign: 'center' },
});
