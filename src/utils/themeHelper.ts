export interface ThemeClassMap {
  outerBg: string;
  cardBg: string;
  textPrimary: string;
  textSecondary: string;
  accentBg: string; // Background for badges/highlights
  accentText: string;
  primaryButton: string;
  secondaryButton: string;
  borderColor: string;
  heroGradient: string;
}

export const themes: Record<string, ThemeClassMap> = {
  gtbrand: {
    outerBg: "bg-slate-900",
    cardBg: "bg-slate-800/80 backdrop-blur-md border border-slate-700",
    textPrimary: "text-white",
    textSecondary: "text-slate-300",
    accentBg: "bg-orange-500/10 border border-orange-500/20",
    accentText: "text-orange-400",
    primaryButton: "bg-orange-600 hover:bg-orange-700 text-white font-medium shadow-lg hover:shadow-orange-700/20 transition-all",
    secondaryButton: "bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-600",
    borderColor: "border-slate-700",
    heroGradient: "from-orange-600/20 via-slate-800 to-slate-900",
  },
  warm: {
    outerBg: "bg-[#FDFBF7]",
    cardBg: "bg-white border border-[#EFE9DD] shadow-sm",
    textPrimary: "text-[#4A3B2B]",
    textSecondary: "text-[#7A6B5B]",
    accentBg: "bg-[#F3ECE0]",
    accentText: "text-[#B35412]",
    primaryButton: "bg-[#B35412] hover:bg-[#8F3F0B] text-white font-medium shadow-md transition-all",
    secondaryButton: "bg-[#F9F7F3] hover:bg-[#F0EDE6] text-[#4A3B2B] border border-[#EFE9DD]",
    borderColor: "border-[#EFE9DD]",
    heroGradient: "from-[#F3ECE0]/40 to-[#FDFBF7]",
  },
  modern: {
    outerBg: "bg-slate-50",
    cardBg: "bg-white border border-slate-200 shadow-sm",
    textPrimary: "text-slate-900",
    textSecondary: "text-slate-600",
    accentBg: "bg-indigo-50 border border-indigo-100",
    accentText: "text-indigo-600",
    primaryButton: "bg-indigo-600 hover:bg-indigo-700 text-white font-medium shadow-md transition-all",
    secondaryButton: "bg-white hover:bg-slate-50 text-slate-700 border border-slate-200",
    borderColor: "border-slate-200",
    heroGradient: "from-indigo-50 via-white to-slate-50",
  },
  luxury: {
    outerBg: "bg-[#0B0C10]",
    cardBg: "bg-[#1F2833]/50 border border-[#C5A880]/30 backdrop-blur-md shadow-xl",
    textPrimary: "text-[#F5F5FAF5]",
    textSecondary: "text-slate-300",
    accentBg: "bg-[#C5A880]/10 border border-[#C5A880]/20",
    accentText: "text-[#C5A880]",
    primaryButton: "bg-[#C5A880] hover:bg-[#B3936B] text-neutral-900 font-semibold shadow-md transition-all",
    secondaryButton: "bg-neutral-800 hover:bg-neutral-700 text-[#C5A880] border border-[#C5A880]/20",
    borderColor: "border-[#C5A880]/20",
    heroGradient: "from-neutral-950 via-[#1F2833]/30 to-[#0B0C10]",
  },
  vibrant: {
    outerBg: "bg-[#F4FDF8]",
    cardBg: "bg-white border border-[#D1EBE1] shadow-sm",
    textPrimary: "text-[#0F3D2E]",
    textSecondary: "text-[#2B614E]",
    accentBg: "bg-[#E6F7F0]",
    accentText: "text-[#0F9D58]",
    primaryButton: "bg-[#0F9D58] hover:bg-[#0B854A] text-white font-medium shadow-md transition-all",
    secondaryButton: "bg-white hover:bg-[#F0FAF5] text-[#0F3D2E] border border-[#D1EBE1]",
    borderColor: "border-[#D1EBE1]",
    heroGradient: "from-[#E6F7F0]/60 to-[#F4FDF8]",
  },
  sunset: {
    outerBg: "bg-[#FEFAF6]",
    cardBg: "bg-white border border-[#EBDAD2] shadow-sm",
    textPrimary: "text-[#5C2E16]",
    textSecondary: "text-[#8C5F4A]",
    accentBg: "bg-[#F6E7DF]",
    accentText: "text-[#E07A5F]",
    primaryButton: "bg-[#E07A5F] hover:bg-[#D46B4E] text-white font-medium shadow-md transition-all",
    secondaryButton: "bg-white hover:bg-[#FAF0EB] text-[#5C2E16] border border-[#EBDAD2]",
    borderColor: "border-[#EBDAD2]",
    heroGradient: "from-[#F6E7DF]/40 to-[#FEFAF6]",
  },
};

export interface TemplateConfig {
  id: 'slow_living' | 'noir' | 'ocean_depth' | 'festival_vibe' | 'classic';
  name: string;
  tagline: string;
  fontFamilyClass: string;
  headingFontClass: string;
  outerBg: string;
  cardBg: string;
  borderColor: string;
  defaultAccent: string;
  textPrimary: string;
  textSecondary: string;
  badgeStyle: string;
  cardBorderRadius: string;
  layoutType: 'asymmetric' | 'minimal' | 'stacked' | 'grid';
  tickerMessage?: string;
  accentColors: { name: string; hex: string }[];
}

export const STOREFRONT_TEMPLATES: Record<string, TemplateConfig> = {
  slow_living: {
    id: 'slow_living',
    name: "Earth & Clay",
    tagline: "The Art of Slow Living. Warm natural oatmeal linen with earthy highlights.",
    fontFamilyClass: "font-serif",
    headingFontClass: "font-serif italic font-medium tracking-normal text-[#3C2F2F]",
    outerBg: "bg-[#FAF7F2]",
    cardBg: "bg-white border border-[#E8DFC8]/40 hover:shadow-lg transition-all duration-300",
    borderColor: "border-[#E8DFC8]/40",
    defaultAccent: "#B35412",
    textPrimary: "text-[#3C2F2F]",
    textSecondary: "text-[#7A6B5B] font-serif italic text-[11px]",
    badgeStyle: "bg-[#F5EDE1] text-[#B35412] font-serif italic font-semibold text-[10px]",
    cardBorderRadius: "rounded-3xl",
    layoutType: 'asymmetric',
    tickerMessage: "🌾 SELECTED WITH INTENT • EARTHEN EMBERS • FREE LAGOS SHIPPING",
    accentColors: [
      { name: "Terracotta Red", hex: "#B35412" },
      { name: "Muted Olive", hex: "#606C38" },
      { name: "Raw Ochre", hex: "#D4A373" },
      { name: "Charcoal Dust", hex: "#433D3C" },
      { name: "Linen Ash", hex: "#A98467" }
    ]
  },
  noir: {
    id: 'noir',
    name: "Minimalist Noir",
    tagline: "The Elegance of Silence. Ultra polished velvet black surfaces and fine lines.",
    fontFamilyClass: "font-sans",
    headingFontClass: "font-serif tracking-[0.16em] uppercase font-light text-white/90",
    outerBg: "bg-[#090A0C]",
    cardBg: "bg-neutral-900 border border-neutral-800/80 hover:border-neutral-700/80 hover:shadow-2xl transition-all duration-300",
    borderColor: "border-neutral-800/60",
    defaultAccent: "#C5A880",
    textPrimary: "text-neutral-100",
    textSecondary: "text-neutral-400 font-mono text-[10px] tracking-widest uppercase",
    badgeStyle: "bg-neutral-800/80 text-[#C5A880] font-mono uppercase tracking-[0.12em] text-[9px] font-bold border border-neutral-700/30",
    cardBorderRadius: "rounded-sm",
    layoutType: 'minimal',
    tickerMessage: "✦ THE ELEGANCE OF SILENCE • BESPOKE FINERY • HAND-BOUND PACKAGES",
    accentColors: [
      { name: "Champagne Gold", hex: "#C5A880" },
      { name: "Raw Copper", hex: "#C87A53" },
      { name: "Midnight Silver", hex: "#C0C0C0" },
      { name: "Imperial Crimson", hex: "#B23B3B" },
      { name: "Obsidian Jade", hex: "#1C352D" }
    ]
  },
  ocean_depth: {
    id: 'ocean_depth',
    name: "Oceanic Chic",
    tagline: "Define Your Depth. Soft coastal ocean breeze background with deep wave overlays.",
    fontFamilyClass: "font-sans",
    headingFontClass: "font-display font-extrabold tracking-tight text-[#073B4C]",
    outerBg: "bg-[#F0FDFB]",
    cardBg: "bg-white border border-[#CCE3DE] hover:shadow-indigo-50/80 hover:shadow-xl transition-all duration-300",
    borderColor: "border-[#CCE3DE]",
    defaultAccent: "#0D828A",
    textPrimary: "text-[#073B4C]",
    textSecondary: "text-[#3F8880] text-[11px] font-semibold",
    badgeStyle: "bg-[#E6F4F1] text-[#0D828A] font-bold tracking-tight text-[10px]",
    cardBorderRadius: "rounded-3xl",
    layoutType: 'grid',
    tickerMessage: "🌊 DEFINE YOUR DEPTH • THE SURF & SILK BUNDLE • CRUELTY CLEAR",
    accentColors: [
      { name: "Capri Turquoise", hex: "#0D828A" },
      { name: "Deep Navy Blue", hex: "#1D3557" },
      { name: "Pistachio Coral", hex: "#E07A5F" },
      { name: "Dune Sand", hex: "#E9C46A" },
      { name: "Lagoon Mint", hex: "#2A9D8F" }
    ]
  },
  festival_vibe: {
    id: 'festival_vibe',
    name: "Naija Beats & Threads",
    tagline: "Festival Essentials. Sunburst, energy, and rich indigo music layers.",
    fontFamilyClass: "font-sans",
    headingFontClass: "font-display font-black text-white italic tracking-tighter uppercase",
    outerBg: "bg-[#091526]",
    cardBg: "bg-[#0F223D] border border-orange-500/20 hover:border-orange-500/80 hover:shadow-orange-950/40 shadow-md transition-all duration-300",
    borderColor: "border-orange-500/10",
    defaultAccent: "#D14D14",
    textPrimary: "text-[#F8F9FA]",
    textSecondary: "text-orange-200 font-mono text-[9px] tracking-tight uppercase",
    badgeStyle: "bg-orange-500/20 text-[#D14D14] border border-orange-500/30 font-black uppercase text-[9px]",
    cardBorderRadius: "rounded-xl",
    layoutType: 'stacked',
    tickerMessage: "🎧 NAIJA BEATS & THREADS • DRUMBEAT DROP • LAGOS CORAL PRINTS",
    accentColors: [
      { name: "Lagos Coral", hex: "#D14D14" },
      { name: "Osun Sunburst", hex: "#F59E0B" },
      { name: "Afro Beats Purple", hex: "#8A2BE2" },
      { name: "Soundwave Neon", hex: "#FF007F" },
      { name: "Yoruba Indigo", hex: "#2563EB" }
    ]
  },
  classic: {
    id: 'classic',
    name: "Classic Slate",
    tagline: "Standard versatile layout for crisp digital sales & easy browsing.",
    fontFamilyClass: "font-sans",
    headingFontClass: "font-display font-bold tracking-tight text-slate-800",
    outerBg: "bg-slate-50",
    cardBg: "bg-white border border-slate-200/80 hover:border-slate-300 shadow-xs transition-all duration-300",
    borderColor: "border-slate-200",
    defaultAccent: "#FF7A00",
    textPrimary: "text-slate-900",
    textSecondary: "text-slate-500 text-[11px]",
    badgeStyle: "bg-slate-100 text-[#FF7A00] font-semibold text-[10px]",
    cardBorderRadius: "rounded-2xl",
    layoutType: 'grid',
    tickerMessage: "⚡ OFFICIAL EXPEDITE DEALS • SECURE ESCROW ENFORCED • NO WORRIES",
    accentColors: [
      { name: "Classic Orange", hex: "#FF7A00" },
      { name: "Lagos Ink", hex: "#0F172A" },
      { name: "Royal Purple", hex: "#7C3AED" },
      { name: "Eko Emerald", hex: "#059669" },
      { name: "Pacific Wave", hex: "#0284C7" }
    ]
  }
};

export function getStorefrontAesthetic(storeConfig: any) {
  let templateId = storeConfig.templateId;

  // Fallback mapping for backward compatibility if templateId isn't explicitly set yet
  if (!templateId) {
    if (storeConfig.theme === "luxury") templateId = "noir";
    else if (storeConfig.theme === "warm") templateId = "slow_living";
    else if (storeConfig.theme === "modern") templateId = "ocean_depth";
    else if (storeConfig.theme === "sunset") templateId = "festival_vibe";
    else if (storeConfig.theme === "vibrant") templateId = "ocean_depth";
    else templateId = "classic";
  }

  const baseTemplate = STOREFRONT_TEMPLATES[templateId as string] || STOREFRONT_TEMPLATES.classic;

  // Override accent color with user custom color choice, or fall back to template's default
  const accentColor = storeConfig.customColor || baseTemplate.defaultAccent;

  return {
    ...baseTemplate,
    accentColor,
    accentTextStyle: {
      color: accentColor,
    },
    accentBgStyle: {
      backgroundColor: `${accentColor}1A`, // 10% transparency for background highlights
      borderColor: `${accentColor}33`,     // 20% transparency for borders
      color: accentColor,
    },
    primaryBtnStyle: {
      backgroundColor: accentColor,
      color: "#FFFFFF",
    },
    cardStyle: baseTemplate.cardBg,
  };
}
