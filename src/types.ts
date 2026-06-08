export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  category: string;
  image: string; // E.g. emoji or a URL/illustration
  stock: number;
  isActive: boolean;
}

export interface StoreConfig {
  name: string;
  tagline: string;
  theme: 'gtbrand' | 'warm' | 'modern' | 'luxury' | 'vibrant' | 'sunset';
  about: string;
  category: string;
  location: string;
  contactPhone: string;
  whatsappEnabled: boolean;
  products: Product[];
  templateId?: 'slow_living' | 'noir' | 'ocean_depth' | 'festival_vibe' | 'classic';
  customColor?: string;
  brandLogoUrl?: string;
  storeBannerUrl?: string;
}

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  items: {
    product: Product;
    quantity: number;
  }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: 'transfer' | 'card';
  paymentReference: string;
  paymentStatus: 'pending' | 'success' | 'failed';
  orderStatus: 'pending' | 'paid' | 'dispatched' | 'completed';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  timestamp: string;
  content: string;
  isSystem?: boolean;
  customType?: "product_catalog" | "price_update_confirm" | "restock_reminder" | "delete_product_confirm" | "reorder_alert";
  customData?: any;
}

export interface Merchant {
  accountNumber: string;
  businessName: string;
  phone: string;
  storeSlug: string;
}

// Onboarding Wizard State
export type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface OnboardingProduct {
  name: string;
  description: string;
  price: number;
}

export interface OnboardingData {
  // Step 1: Account Verification
  ownerName: string;
  accountVerified: boolean;

  // Step 2: Business Info
  businessName: string;
  businessDescription: string;
  businessContact: string;

  // Step 3: Category
  businessCategory: string;

  // Step 4: Branding
  brandColors: string;
  brandTagline: string;

  // Step 5: Theme
  selectedTheme: string;

  // Step 6: Products
  products: OnboardingProduct[];

  // Step 7: Review & Publish
  published: boolean;

  // Flags for step completion
  completedSteps: Set<OnboardingStep>;
}

export interface OnboardingWizardState {
  currentStep: OnboardingStep;
  data: OnboardingData;
  isLoadingResponse: boolean;
  hasStarted: boolean;
}