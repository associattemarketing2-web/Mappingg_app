import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useFavorites } from '@/hooks/useSavedList';
import { isAgent, isBuyer, useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';

/** The ♡ on every project card. Buyers and channel partners save to their
 *  favourites; guests are sent to sign in; other accounts are told why not. */
export function useLike() {
  const router = useRouter();
  const toast = useToast();
  const { user, status } = useAuth();
  const favorites = useFavorites(toast);
  const canSave = status === 'signedIn' && (isAgent(user) || isBuyer(user));

  const toggle = useCallback(
    (id: string) => {
      if (canSave) favorites.toggle(id);
      else if (status !== 'signedIn') {
        toast('Sign in to save projects you like');
        router.push('/auth/sign-in');
      } else toast('Saving projects is for buyer and channel-partner accounts');
    },
    [canSave, favorites, router, status, toast],
  );

  const like = useCallback((id: string) => ({ on: canSave && favorites.pins.includes(id), toggle: () => toggle(id) }), [canSave, favorites.pins, toggle]);
  return like;
}
