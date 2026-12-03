import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { AuthTabs, isRole, OrDivider, ROLE_INFO, RoleTiles, useOtpEnabled } from '@/components/auth/AuthPanel';
import { WhatsAppOtpForm } from '@/components/auth/WhatsAppOtpForm';
import { AppText } from '@/components/ui/AppText';
import { AuthHeader } from '@/components/ui/AuthHeader';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Choice';
import { PhoneField } from '@/components/ui/PhoneField';
import { Screen } from '@/components/ui/Screen';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { siteLink } from '@/constants/contact';
import { colors, fonts, radius } from '@/constants/theme';
import { DEFAULT_CODE, formatPhone, isValidNumber, PHONE_ERROR } from '@/lib/phone';
import { useAuth } from '@/providers/AuthProvider';
import { ApiError, errorMessage } from '@/services/api/errors';
import { requestOtp, SIGNUP_OPTIONS, type SignupInput, type SignupRole } from '@/services/auth';

// The website's "Create account" tab. Buyers can start with just a WhatsApp
// number + 6-digit code ("Create account with WhatsApp OTP", while codes are on)
// or fill the form: name, WhatsApp, email and a password. Developers and
// channel partners also give their company + RERA details (verified by the
// team). The account is created directly; a WhatsApp code is asked for only
// while the server requires it. With codes off a buyer's email is optional.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignUpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const { signUp } = useAuth();
  const otpOn = useOtpEnabled();
  const [quick, setQuick] = useState(false);
  const [role, setRole] = useState<SignupRole>(isRole(params.role) ? params.role : 'buyer');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState({ code: DEFAULT_CODE, number: '' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [dev, setDev] = useState({ company: '', designation: '', activeProjects: '', reraProject: '', website: '' });
  const [agent, setAgent] = useState({ agency: '', reraAgent: '', areas: '' });
  const [ticket, setTicket] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [otp, setOtp] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const mailOptional = !otpOn && role === 'buyer';

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Enter your name.';
    if (!isValidNumber(phone.number)) e.phone = PHONE_ERROR;
    if (email.trim() ? !EMAIL_RE.test(email.trim()) : !mailOptional) e.email = 'Enter a valid email address.';
    if (password.length < 8) e.password = 'Use at least 8 characters.';
    if (role === 'developer') {
      if (!dev.company.trim()) e.company = 'Required';
      if (!dev.designation) e.designation = 'Required';
      if (!dev.activeProjects) e.activeProjects = 'Required';
      if (dev.reraProject.trim().length < 4) e.reraProject = 'Enter a MahaRERA project number.';
    } else if (role === 'agent') {
      if (!agent.agency.trim()) e.agency = 'Required';
      if (agent.reraAgent.trim().length < 4) e.reraAgent = 'Enter your MahaRERA agent number.';
      if (!agent.areas.trim()) e.areas = 'Required';
    }
    if (!terms) e.terms = 'Please agree to the Terms and Privacy Policy.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const sendCode = async () => {
    setFormError('');
    setBusy(true);
    try {
      const sent = await requestOtp({ email: email.trim().toLowerCase(), mobile: formatPhone(phone.code, phone.number) }, 'signup', name.trim());
      setSentTo(sent.to);
      setTicket(sent.ticket);
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  /** "Create account": straight away with email + password. Only if the server
   *  insists on verifying the WhatsApp number does it ask for a code. */
  const createNow = async () => {
    setFormError('');
    if (!validate()) {
      setFormError('Please fill in all required fields.');
      return;
    }
    await create(true);
  };

  const create = async (direct = false) => {
    setFormError('');
    if (!direct && !/^\d{6}$/.test(otp.trim())) return setFormError('Enter the 6-digit code we sent on WhatsApp.');
    const base = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobile: formatPhone(phone.code, phone.number),
      password,
      otp: direct ? '' : otp.trim(),
      ticket: direct ? '' : ticket,
    };
    // No plans are sold in the app (Google Play payments policy): every account starts on Free.
    const plan = '';
    const input: SignupInput =
      role === 'buyer'
        ? // Buyers' preferences are no longer asked here (website, Oct 2026): the live map asks later.
          { ...base, role, profile: { area: '', configuration: '', budget: '', timeline: '', purpose: '', plan } }
        : role === 'developer'
          ? { ...base, role, profile: { ...dev, company: dev.company.trim(), reraProject: dev.reraProject.trim(), website: dev.website.trim(), plan } }
          : { ...base, role, profile: { agency: agent.agency.trim(), reraAgent: agent.reraAgent.trim(), areas: agent.areas.trim(), plan } };
    setBusy(true);
    try {
      await signUp(input);
      router.dismissAll();
      router.replace(role === 'buyer' ? '/' : '/account');
    } catch (e) {
      if (direct && e instanceof ApiError && e.code === 'otp') {
        // The server still verifies new numbers: send the code and show that step.
        setBusy(false);
        await sendCode();
        return;
      }
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (ticket) {
    return (
      <Screen>
        <AuthHeader title="One last step" subtitle={`We sent a 6-digit code on WhatsApp to ${sentTo}. Enter it to finish creating your account.`} />
        {formError ? <ErrorBox text={formError} /> : null}
        <TextField label="Verification code" value={otp} onChangeText={(t) => setOtp(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" placeholder="6-digit code" />
        <Button title="Verify & create account" onPress={() => void create(false)} loading={busy} />
        <Button title="Resend code" variant="ghost" onPress={() => void sendCode()} disabled={busy} style={styles.gap} />
        <Button title="Change my details" variant="ghost" onPress={() => setTicket('')} />
      </Screen>
    );
  }

  if (quick && otpOn && role === 'buyer') {
    return (
      <Screen>
        <AuthHeader title="Create account with WhatsApp" subtitle="We’ll send a 6-digit code to your WhatsApp." />
        <AppText style={styles.sub}>Enter your WhatsApp number — we’ll send a 6-digit code. That’s all you need to get started.</AppText>
        <WhatsAppOtpForm />
        <Button title="Back to sign-up" variant="ghost" icon="arrow-back" onPress={() => setQuick(false)} style={styles.gap} />
      </Screen>
    );
  }

  return (
    <Screen>
      <AuthHeader title="Create Your Account" subtitle="Get a personalized experience, save projects, compare & more." />
      <AuthTabs active="signup" role={role} />
      <RoleTiles mode="signup" value={role} onChange={setRole} />
      {role === 'buyer' && otpOn ? (
        <>
          <Button title="Create account with WhatsApp OTP" variant="whatsapp" icon="logo-whatsapp" onPress={() => setQuick(true)} />
          <OrDivider />
        </>
      ) : null}
      <AppText style={styles.sub}>
        {role !== 'buyer'
          ? 'All fields are needed so we can verify your RERA details.'
          : otpOn
            ? 'Your name, WhatsApp number, email and a password — we’ll send a 6-digit code on WhatsApp to verify your number.'
            : 'Just your name, mobile number and a password. Email is optional.'}
      </AppText>
      <TextField label="Full name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" error={errors.name} />
      <PhoneField label="WhatsApp number" code={phone.code} number={phone.number} onChange={(code, number) => setPhone({ code, number })} error={errors.phone} />
      <TextField label="Email" optional={mailOptional} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" error={errors.email} />

      {role === 'buyer' ? null : role === 'developer' ? (
        <View style={styles.group}>
          <AppText variant="label">Company details</AppText>
          <TextField label="Company / developer name" value={dev.company} onChangeText={(v) => setDev({ ...dev, company: v })} placeholder="e.g. ABC Developers Pvt Ltd" error={errors.company} />
          <SelectField label="Your role" value={dev.designation} options={SIGNUP_OPTIONS.designation} onChange={(v) => setDev({ ...dev, designation: v })} error={errors.designation} />
          <SelectField label="Active projects" value={dev.activeProjects} options={SIGNUP_OPTIONS.activeProjects} onChange={(v) => setDev({ ...dev, activeProjects: v })} error={errors.activeProjects} />
          <TextField label="A MahaRERA project no." value={dev.reraProject} onChangeText={(v) => setDev({ ...dev, reraProject: v })} autoCapitalize="characters" placeholder="P52100012345" error={errors.reraProject} />
          <TextField label="Website" optional value={dev.website} onChangeText={(v) => setDev({ ...dev, website: v })} autoCapitalize="none" keyboardType="url" placeholder="https://" />
        </View>
      ) : (
        <View style={styles.group}>
          <AppText variant="label">Agency details</AppText>
          <TextField label="Agency / firm name (or “Individual”)" value={agent.agency} onChangeText={(v) => setAgent({ ...agent, agency: v })} placeholder="e.g. Prime Realty Advisors" error={errors.agency} />
          <TextField label="MahaRERA agent no." value={agent.reraAgent} onChangeText={(v) => setAgent({ ...agent, reraAgent: v })} autoCapitalize="characters" placeholder="A5XXXXXXXXXX" error={errors.reraAgent} />
          <TextField label="Areas you work in" value={agent.areas} onChangeText={(v) => setAgent({ ...agent, areas: v })} placeholder="Mundhwa, Kharadi" error={errors.areas} />
        </View>
      )}

      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        password
        autoComplete="new-password"
        textContentType="newPassword"
        placeholder="At least 8 characters"
        hint={otpOn ? undefined : 'You’ll sign in with your mobile number (or email) and this password.'}
        error={errors.password}
      />

      {role !== 'buyer' ? (
        <View style={styles.verify}>
          <Text style={styles.verifyText}>We verify your RERA number on the MahaRERA website before your account gets full access, usually within one working day.</Text>
        </View>
      ) : null}
      <Checkbox checked={terms} onChange={setTerms} label="I agree to the Terms & Privacy Policy and to be contacted on WhatsApp." />
      <View style={styles.links}>
        <Pressable onPress={() => void WebBrowser.openBrowserAsync(siteLink('/terms'))} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.link}>Read the Terms</Text>
        </Pressable>
        <Pressable onPress={() => void WebBrowser.openBrowserAsync(siteLink('/privacy'))} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.link}>Read the Privacy Policy</Text>
        </Pressable>
      </View>
      {errors.terms ? <Text style={styles.fieldError}>{errors.terms}</Text> : null}
      {formError ? <ErrorBox text={formError} /> : null}
      <Button title={ROLE_INFO[role].cta} onPress={() => void createNow()} loading={busy} style={styles.gap} />
      <Text style={styles.footer}>
        Already have an account?{' '}
        <Text style={styles.link} accessibilityRole="link" onPress={() => router.replace({ pathname: '/auth/sign-in', params: { role } })}>
          Sign in
        </Text>
      </Text>
    </Screen>
  );
}

function ErrorBox({ text }: { text: string }) {
  return (
    <View style={styles.error} accessibilityRole="alert">
      <Text style={styles.errorText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sub: { marginTop: 4, marginBottom: 18 },
  group: { marginTop: 4, marginBottom: 8, padding: 14, borderRadius: radius.md, backgroundColor: colors.land, borderWidth: 1, borderColor: colors.line },
  groupSub: { marginBottom: 12 },
  verify: { backgroundColor: colors.water50, padding: 12, borderRadius: radius.md, marginBottom: 8 },
  verifyText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.ink },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, marginLeft: 32, marginBottom: 4 },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.forest, paddingVertical: 6 },
  fieldError: { color: colors.danger, fontFamily: fonts.medium, fontSize: 13, marginTop: 4 },
  error: { backgroundColor: colors.dangerBg, padding: 12, borderRadius: radius.md, marginTop: 12 },
  errorText: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
  gap: { marginTop: 10 },
  footer: { marginTop: 18, textAlign: 'center', fontFamily: fonts.regular, fontSize: 14, color: colors.text },
});
