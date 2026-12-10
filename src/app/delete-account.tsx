import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { EMAIL } from '@/constants/contact';
import { colors, fonts, radius } from '@/constants/theme';
import { openUrl } from '@/lib/openLink';
import { isStaff, useAuth } from '@/providers/AuthProvider';
import { deleteAccount } from '@/services/account';
import { errorMessage, isApiError } from '@/services/api/errors';
import { requestAccountDeletion } from '@/services/contact';

// Delete my account (required by the App Store and Google Play for apps with
// sign-up). Every role can delete itself: buyer, channel partner, developer,
// employee (sub-admin) and super admin. The password is checked again on the
// server, which refuses only the last super admin ("last_admin"). Accounts
// without a password send a deletion request to the team instead.

export default function DeleteAccountScreen() {
  const router = useRouter();
  const { user, status, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  if (status !== 'signedIn' || !user) {
    return (
      <Screen>
        <AppText variant="title">Delete account</AppText>
        <AppText style={styles.sub}>Please sign in to the account you want to delete.</AppText>
        <Button title="Sign in" onPress={() => router.replace('/auth/sign-in')} />
      </Screen>
    );
  }

  const finish = (title: string, message: string) => {
    void signOut().finally(() => {
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
      Alert.alert(title, message);
    });
  };

  const sendRequestInstead = async () => {
    try {
      await requestAccountDeletion(user);
      finish('Request received', 'We will delete your account and personal data within 30 days and confirm by email. You have been signed out.');
    } catch {
      const body = encodeURIComponent(`Please delete my Mappingg account and personal data.\nEmail: ${user.email}\nAccount ID: ${user.id}`);
      Alert.alert('Could not send the request', `Please email us at ${EMAIL} and we will delete your account.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Email us', onPress: () => void openUrl(`mailto:${EMAIL}?subject=${encodeURIComponent('Delete my account')}&body=${body}`) },
      ]);
    }
  };

  const run = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await deleteAccount(password);
      if (result === 'deleted') {
        finish('Account deleted', 'Your Mappingg account has been deleted.');
      } else {
        await sendRequestInstead();
      }
    } catch (e) {
      // Accounts created with Google on the website have no password to confirm with.
      if (isApiError(e) && e.code === 'no_password') await sendRequestInstead();
      else if (isApiError(e) && e.code === 'last_admin') setError('You are the only super admin. Make another account super admin on the website first, then delete this one.');
      else setError(isApiError(e) && e.code === 'wrong_password' ? 'That password is not correct.' : errorMessage(e));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const confirm = () => {
    if (!password) return setError('Enter your password to confirm.');
    Alert.alert('Delete your account?', 'This permanently deletes your Mappingg account. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete account', style: 'destructive', onPress: () => void run() },
    ]);
  };

  // Accounts made with just a WhatsApp code have no email shown and no password:
  // the deletion goes to the team as a request (the server answers "no_password" too).
  if (!user.email) {
    const requestNow = () =>
      Alert.alert('Delete your account?', 'We will permanently delete your Mappingg account and personal data. It cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: () => {
            if (running.current) return;
            running.current = true;
            setBusy(true);
            void sendRequestInstead().finally(() => {
              running.current = false;
              setBusy(false);
            });
          },
        },
      ]);
    return (
      <Screen>
        <AppText variant="title">Delete account</AppText>
        <AppText style={styles.sub}>
          This deletes the Mappingg account for {user.mobile || user.name}: your profile, saved compare list and favourites. Your account was made with a
          WhatsApp code and has no password, so our team deletes it for you within 30 days and confirms on WhatsApp.
        </AppText>
        <Button title="Delete my account" variant="danger" icon="trash-outline" onPress={requestNow} loading={busy} />
        <Button title="Cancel" variant="ghost" onPress={() => router.back()} disabled={busy} />
      </Screen>
    );
  }

  return (
    <Screen>
      <AppText variant="title">Delete account</AppText>
      <AppText style={styles.sub}>
        This permanently deletes the Mappingg account for {user.email}: your profile, saved compare list and favourites. You will be signed out on
        every device.
      </AppText>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          Records of the projects you enquired about are kept for statistics, with your name, email, phone number and messages removed.
          Projects a developer added stay on the map.
          {isStaff(user) ? ' Accounts and leads assigned to you are unassigned and stay with the team.' : ''}
        </Text>
      </View>
      {error ? (
        <View style={styles.error} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        password
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={confirm}
      />
      <Button title="Delete my account" variant="danger" icon="trash-outline" onPress={confirm} loading={busy} />
      <Button title="Cancel" variant="ghost" onPress={() => router.back()} disabled={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sub: { marginTop: 6, marginBottom: 14 },
  note: { backgroundColor: colors.road50, borderRadius: radius.md, padding: 12, marginBottom: 14 },
  noteText: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
  error: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: 12, marginBottom: 12 },
  errorText: { fontFamily: fonts.medium, color: colors.danger },
});
