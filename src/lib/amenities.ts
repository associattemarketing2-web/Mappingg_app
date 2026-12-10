import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { Pin } from '@/types/models';
import { shown } from './fieldVisibility';

// Amenities a project offers, read from what the developer wrote (key USP,
// description, "what's available"). Projects have no amenity field of their
// own, so only clear wording counts: whole words, never a fragment ("space" is
// not a spa, an "IT park" is not a garden). Nothing is invented.

export interface Amenity {
  slug: string;
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  re: RegExp;
}

export const AMENITIES: readonly Amenity[] = [
  { slug: 'clubhouse', label: 'Clubhouse', icon: 'home-group', re: /\bclub\s*-?\s*houses?\b/i },
  { slug: 'swimming-pool', label: 'Swimming Pool', icon: 'pool', re: /\bswimming\s*pools?\b|\b(?:infinity|lap|kids'?|rooftop|temperature[-\s]controlled)\s*pools?\b|\bpool\s*(?:deck|side)\b/i },
  { slug: 'gym', label: 'Gym & Fitness', icon: 'dumbbell', re: /\bgym(?:nasium)?s?\b|\bfitness\s*(?:centre|center|studio|zone)\b/i },
  { slug: 'garden', label: 'Gardens & Landscaping', icon: 'flower-outline', re: /\bgardens?\b|\blandscap(?:ed|ing)\b|\bcentral\s*park\b|\bgreen\s*(?:spaces?|cover|zones?)\b|\bopen\s*spaces?\b/i },
  { slug: 'kids-play-area', label: "Kids' Play Area", icon: 'human-child', re: /\b(?:kids?'?|children'?s?)\s*(?:play\s*(?:area|zone|ground)|zone|area|pool|club)\b|\bplay\s*(?:area|ground|zone)s?\b/i },
  { slug: 'sports', label: 'Sports Courts', icon: 'tennis', re: /\b(?:tennis|badminton|basketball|squash|pickleball|padel|football|cricket|volleyball|skating)\b|\bsports?\s*(?:courts?|complex|arena|facilit(?:y|ies)|zone)\b/i },
  { slug: 'jogging-track', label: 'Jogging & Cycling Track', icon: 'run', re: /\bjogging\b|\b(?:walking|cycling|running)\s*(?:tracks?|trails?|paths?)\b/i },
  { slug: 'yoga', label: 'Yoga & Meditation', icon: 'yoga', re: /\byoga\b|\bmeditation\b/i },
  { slug: 'spa', label: 'Spa & Sauna', icon: 'spa-outline', re: /\bspa\b|\bsauna\b|\bjacuzzi\b|\bsteam\s*rooms?\b/i },
  { slug: 'rooftop', label: 'Rooftop & Sky Deck', icon: 'weather-sunset', re: /\broof\s*-?\s*top\b|\bsky\s*(?:deck|lounge|garden|walk)s?\b|\bterrace\s*gardens?\b/i },
  { slug: 'party-hall', label: 'Party & Banquet Hall', icon: 'party-popper', re: /\b(?:party|banquet|multi\s*-?\s*purpose|community)\s*(?:halls?|lawns?)\b/i },
  { slug: 'amphitheatre', label: 'Amphitheatre', icon: 'theater', re: /\bamphi\s*-?\s*theat(?:re|er)s?\b/i },
  { slug: 'co-working', label: 'Co-working & Business Lounge', icon: 'laptop', re: /\bco\s*-?\s*working\b|\bbusiness\s*(?:centre|center|lounge)\b/i },
  { slug: 'ev-charging', label: 'EV Charging', icon: 'ev-station', re: /\bev\s*charg(?:ing|ers?)\b|\belectric\s*vehicle\s*charg/i },
  { slug: 'security', label: 'Gated & 24×7 Security', icon: 'shield-home-outline', re: /\bgated\b|\bcctv\b|\b24\s*[x×*/]\s*7\s*security\b|\b(?:3|three)\s*-?\s*tier\s*security\b/i },
  { slug: 'parking', label: 'Car Parking', icon: 'parking', re: /\bcar\s*parks?\b|\bcar\s*parkings?\b|\b(?:covered|podium|stilt|basement|visitors?'?)\s*parkings?\b/i },
  { slug: 'power-backup', label: 'Power Backup', icon: 'flash-outline', re: /\bpower\s*back\s*-?\s*up\b|\bdg\s*back\s*-?\s*up\b/i },
  { slug: 'green-certified', label: 'Green Certified', icon: 'leaf', re: /\bigbc\b|\bgreen\s*(?:building|certified|homes?)\b|\bleed\s*(?:certified|gold|platinum)\b/i },
];

/** The text a project's amenities are read from (only parts shown publicly). */
const amenityText = (p: Pin) => [shown(p, 'key_usp', p.keyUsp), p.description, p.whatsAvailable].filter(Boolean).join(' \n ');

export function amenitiesOf(p: Pin): Amenity[] {
  const text = amenityText(p);
  return text ? AMENITIES.filter((a) => a.re.test(text)) : [];
}

export const amenityBySlug = (slug: string) => AMENITIES.find((a) => a.slug === slug);
