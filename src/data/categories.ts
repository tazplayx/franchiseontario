/** Types and categories on their own, so a page in the browser can use them without loading every listing. */
export type FranchiseTier = 'basic' | 'premium' | 'enterprise';

export type FranchiseCategory =
  // Food & Beverage
  | 'Bar & Grill'
  | 'Seafood'
  | 'Coffee & Café'
  | 'Fast Food'
  | 'Pizza'
  | 'Specialty Food'
  | 'Bakery & Desserts'
  | 'Healthy Eating'
  // Health & Wellness
  | 'Fitness & Wellness'
  | 'Health & Medical'
  | 'Senior Care'
  | 'Sports & Recreation'
  // Home & Property
  | 'Home Services'
  | 'Cleaning Services'
  | 'Real Estate'
  // Children & Families
  | 'Education'
  | "Children's Services"
  // Professional Services
  | 'Financial Services'
  | 'Business Services'
  | 'Technology & IT'
  | 'Printing & Signs'
  // Retail & Other
  | 'Retail'
  | 'Automotive'
  | 'Beauty & Salon'
  | 'Pet Services'
  | 'Travel & Hospitality';

export interface FranchiseFinancials {
  franchiseFee: string;
  royaltyRate: string;
  marketingFee: string;
  investmentMin: number;
  investmentMax: number;
  averageUnitVolume: string;
  netWorthRequired: string;
  liquidCapitalRequired: string;
  royaltyNotes?: string;
}

export interface Franchise {
  id: string;
  name: string;
  tagline: string;
  logoUrl?: string;        // uploaded logo image — used as listing thumbnail when present
  description: string;
  longDescription: string;
  category: FranchiseCategory;
  tier: FranchiseTier;
  isVIP: boolean;
  isFeatured: boolean;
  logoInitials: string;
  logoColor: string;
  logoBg: string;
  locations: number;
  rating: number;
  reviews: number;
  established: number;
  financials: FranchiseFinancials;
  website: string;
  phone: string;
  email: string;
  city: string;
  highlights: string[];
  popularityScore: number;
  rank: number;
  badges: string[];
  trainingWeeks: number;
  territory: string;
  franchiseeCount: number;
  parent: string;
  idealCandidate: string[];
  supportOffered: string[];
  mediaImages: string[];
  videoUrl?: string;
  faqs: { q: string; a: string }[];
  // Sourced listing fields — set by the scraper bot, never edited manually
  sourced?: boolean;
  sourceSite?: string;
  sourceListingUrl?: string;
  /** Regions of Ontario the brand says it is looking to open in. Empty when it has not said. */
  regions?: string[];
  /** The brand has an account here, so it receives its own enquiries. */
  isMember?: boolean;
  /** Someone at the brand has confirmed the account by email or through an admin. */
  isVerified?: boolean;
}

export const categories: { name: FranchiseCategory; icon: string; color: string; bg: string }[] = [
  // Food & Beverage
  { name: 'Bar & Grill', icon: '🍺', color: '#C8102E', bg: '#FFF0F0' },
  { name: 'Coffee & Café', icon: '☕', color: '#6B3E26', bg: '#FFF8F0' },
  { name: 'Seafood', icon: '🦞', color: '#005A8E', bg: '#F0F8FF' },
  { name: 'Fast Food', icon: '🍔', color: '#E8A000', bg: '#FFFBF0' },
  { name: 'Pizza', icon: '🍕', color: '#D4001A', bg: '#FFF0F0' },
  { name: 'Specialty Food', icon: '🥗', color: '#388E3C', bg: '#F0FFF4' },
  { name: 'Bakery & Desserts', icon: '🧁', color: '#E91E63', bg: '#FFF0F8' },
  { name: 'Healthy Eating', icon: '🥑', color: '#2E7D32', bg: '#F0FFF0' },
  // Health & Wellness
  { name: 'Fitness & Wellness', icon: '💪', color: '#FF6B00', bg: '#FFF5F0' },
  { name: 'Health & Medical', icon: '🏥', color: '#0288D1', bg: '#F0F8FF' },
  { name: 'Senior Care', icon: '❤️', color: '#C62828', bg: '#FFF0F0' },
  { name: 'Sports & Recreation', icon: '⚽', color: '#1B5E20', bg: '#F0FFF0' },
  // Home & Property
  { name: 'Home Services', icon: '🏠', color: '#2E7D32', bg: '#F0FFF0' },
  { name: 'Cleaning Services', icon: '🧹', color: '#039BE5', bg: '#F0FAFF' },
  { name: 'Real Estate', icon: '🏡', color: '#795548', bg: '#FFF8F5' },
  // Children & Families
  { name: 'Education', icon: '📚', color: '#0064C8', bg: '#F0F8FF' },
  { name: "Children's Services", icon: '🧸', color: '#F57C00', bg: '#FFF8F0' },
  // Professional Services
  { name: 'Financial Services', icon: '💼', color: '#37474F', bg: '#F5F5F5' },
  { name: 'Business Services', icon: '📊', color: '#283593', bg: '#F0F2FF' },
  { name: 'Technology & IT', icon: '💻', color: '#0D47A1', bg: '#F0F4FF' },
  { name: 'Printing & Signs', icon: '🖨️', color: '#4527A0', bg: '#F4F0FF' },
  // Retail & Other
  { name: 'Retail', icon: '🛍️', color: '#7B2D8B', bg: '#F8F0FF' },
  { name: 'Automotive', icon: '🚗', color: '#1565C0', bg: '#F0F4FF' },
  { name: 'Beauty & Salon', icon: '💅', color: '#E91E8C', bg: '#FFF0F8' },
  { name: 'Pet Services', icon: '🐾', color: '#4CAF50', bg: '#F0FFF4' },
  { name: 'Travel & Hospitality', icon: '✈️', color: '#00695C', bg: '#F0FFFD' },
];
