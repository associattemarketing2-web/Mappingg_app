import Ionicons from '@expo/vector-icons/Ionicons';
// One import per weight: the package's main file requires all 18 Inter files, and every
// file it requires ships in the app (~4.5 MB of weights the app never uses).
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors, fonts } from '@/constants/theme';
import { AuthProvider } from '@/providers/AuthProvider';
import { GuestGateProvider } from '@/providers/GuestGateProvider';
import { PlanGateProvider } from '@/providers/PlanGateProvider';
import { PrefAskProvider } from '@/providers/PrefAskProvider';
import { PushProvider } from '@/providers/PushProvider';
import { QueryProvider } from '@/providers/QueryProvider';
import { ToastProvider } from '@/providers/ToastProvider';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// A crash while rendering any screen shows a "Try again" page instead of a blank app.
export { AppErrorBoundary as ErrorBoundary } from '@/components/AppErrorBoundary';

export default function RootLayout() {
  const [loaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    // Load the icon font up front so icons never render as empty boxes/circles
    // on the first frame (or at all on devices where lazy loading fails).
    ...Ionicons.font,
  });

  useEffect(() => {
    // Fonts are bundled with the app; if they ever fail, carry on with system fonts.
    if (loaded || fontError) void SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded, fontError]);

  if (!loaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <QueryProvider>
        <AuthProvider>
          <ToastProvider>
            <GuestGateProvider>
            <PrefAskProvider>
            <PlanGateProvider>
            <PushProvider>
              <StatusBar style="dark" />
              <Stack
                screenOptions={{
                  headerTintColor: colors.forest,
                  headerTitleStyle: { fontFamily: fonts.bold, color: colors.ink },
                  headerBackTitleStyle: { fontFamily: fonts.medium },
                  headerTransparent: false,
                  headerStyle: { backgroundColor: colors.paper },
                  contentStyle: { backgroundColor: colors.paper },
                }}
              >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade' }} />
                <Stack.Screen name="panel" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
                <Stack.Screen name="live-map" options={{ headerShown: false }} />
                <Stack.Screen name="project/[slug]" options={{ title: 'Project' }} />
                <Stack.Screen name="browse/[kind]/index" options={{ title: '' }} />
                <Stack.Screen name="browse/[kind]/[slug]" options={{ title: '' }} />
                <Stack.Screen name="auth/sign-in" options={{ title: 'Sign in', presentation: 'modal' }} />
                <Stack.Screen name="auth/sign-up" options={{ title: 'Create account', presentation: 'modal' }} />
                <Stack.Screen name="brochure/[id]" options={{ title: 'Brochure' }} />
                <Stack.Screen name="site-visit" options={{ title: 'Book a site visit', presentation: 'modal' }} />
                <Stack.Screen name="auth/forgot-password"options={{ title: 'Reset password', presentation: 'modal' }} />
                <Stack.Screen name="auth/add-mobile" options={{ title: 'Add mobile number', presentation: 'modal' }} />
                <Stack.Screen name="compare" options={{ title: 'Compare projects' }} />
                <Stack.Screen name="favorites" options={{ title: 'My favourites' }} />
                <Stack.Screen name="profile" options={{ title: 'My profile' }} />
                <Stack.Screen name="my-projects/index" options={{ title: 'My projects' }} />
                <Stack.Screen name="my-projects/edit" options={{ title: 'Project', presentation: 'modal' }} />
                <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
                <Stack.Screen name="contact" options={{ title: 'Contact us' }} />
                <Stack.Screen name="subscription/index" options={{ title: 'My subscription' }} />
                <Stack.Screen name="subscription/invoice/[id]" options={{ title: 'Invoice' }} />
                <Stack.Screen name="crm" options={{ title: 'Leads & CRM' }} />
                <Stack.Screen name="cp-projects" options={{ title: 'Missing projects' }} />
                <Stack.Screen name="my-land" options={{ title: 'My land' }} />
                <Stack.Screen name="thank-you" options={{ title: 'Thank you' }} />
                <Stack.Screen name="premium" options={{ title: 'Premium tools' }} />
                <Stack.Screen name="delete-account" options={{ title: 'Delete account', presentation: 'modal' }} />
                <Stack.Screen name="+not-found" options={{ title: 'Not found' }} />
              </Stack>
            </PushProvider>
            </PlanGateProvider>
            </PrefAskProvider>
            </GuestGateProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryProvider>
    </SafeAreaProvider>
  );
}
