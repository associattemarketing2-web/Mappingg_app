import { Redirect } from 'expo-router';

// The app has one home page for everyone (the Home tab); this old address opens it.
export default function WelcomeScreen() {
  return <Redirect href="/" />;
}
