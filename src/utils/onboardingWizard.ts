import { OnboardingData, OnboardingStep } from "../types";

/**
 * GT Store360 Onboarding Wizard — Step Definitions
 *
 * STEPS (1-7):
 * 1. Account Verification  — Confirm GTCO account details
 * 2. Business Info         — Name, description, contact
 * 3. Category              — Business category
 * 4. Branding              — Colors, tagline, logo
 * 5. Theme Selection       — Pick storefront theme
 * 6. Products              — Add products via form card
 * 7. Review & Publish      — Confirm everything and go live
 *
 * NOTE: Claude handles all conversation logic via the AI system prompt.
 * This file only defines step structure, helpers, and data utilities.
 * To swap to a real backend, change the fetch URL in callGTAssistant (SMEPortal.tsx).
 */

export const ONBOARDING_STEPS = {
  ACCOUNT_VERIFICATION: 1,
  BUSINESS_INFO: 2,
  CATEGORY: 3,
  BRANDING: 4,
  THEME: 5,
  PRODUCTS: 6,
  REVIEW_PUBLISH: 7
} as const;

export const TOTAL_ONBOARDING_STEPS = 7;

export const STEP_LABELS: Record<number, string> = {
  1: "Account Verification",
  2: "Business Info",
  3: "Category",
  4: "Branding",
  5: "Theme",
  6: "Products",
  7: "Review & Publish"
};

/**
 * Fields required for each step to be considered complete.
 * Claude extracts these from conversation via <store_update> tags.
 */
export function getRequiredFieldsForStep(step: OnboardingStep): (keyof OnboardingData)[] {
  switch (step) {
    case 1: return ["accountVerified"];
    case 2: return ["businessName", "businessDescription", "businessContact"];
    case 3: return ["businessCategory"];
    case 4: return ["brandColors", "brandTagline"];
    case 5: return ["selectedTheme"];
    case 6: return ["products"];
    case 7: return ["published"];
    default: return [];
  }
}

/**
 * Check if all required fields for a step are filled
 */
export function isStepComplete(step: OnboardingStep, data: OnboardingData): boolean {
  const fields = getRequiredFieldsForStep(step);
  for (const field of fields) {
    const value = data[field as keyof OnboardingData];
    if (field === "products") {
      if (!Array.isArray(value) || (value as any[]).length === 0) return false;
      if (!(value as any[]).every((p: any) => p.name?.trim() && p.price > 0)) return false;
    } else if (field === "accountVerified" || field === "published") {
      if (!value) return false;
    } else {
      if (typeof value === "string" && !value.trim()) return false;
      if (!value) return false;
    }
  }
  return true;
}

/**
 * Calculate progress percentage based on current step
 */
export function calculateProgress(currentStep: OnboardingStep): number {
  return Math.round(((currentStep - 1) / TOTAL_ONBOARDING_STEPS) * 100);
}

/**
 * Create an empty OnboardingData object
 */
export function createEmptyOnboardingData(): OnboardingData {
  return {
    ownerName: "",
    accountVerified: false,
    businessName: "",
    businessDescription: "",
    businessContact: "",
    businessCategory: "",
    brandColors: "",
    brandTagline: "",
    selectedTheme: "",
    products: [],
    published: false,
    completedSteps: new Set()
  };
}

/**
 * Build the wizard system prompt for Claude.
 * This is what makes Claude a structured onboarding guide instead of a general chatbot.
 *
 * BACKEND HANDOFF NOTE:
 * This prompt goes in the `system` field of the Anthropic API call in callGTAssistant().
 * When moving to a backend, pass this prompt to your server and forward it to Anthropic there.
 */
export function buildWizardSystemPrompt(
  currentStep: OnboardingStep,
  data: OnboardingData,
  accountDetails: { name: string; accountNumber: string; phone: string; address: string }
): string {
  const collectedSummary = [
    data.accountVerified && `✓ Account verified (${accountDetails.name})`,
    data.businessName && `✓ Business name: ${data.businessName}`,
    data.businessDescription && `✓ Description: ${data.businessDescription}`,
    data.businessContact && `✓ Contact: ${data.businessContact}`,
    data.businessCategory && `✓ Category: ${data.businessCategory}`,
    data.brandColors && `✓ Brand colors: ${data.brandColors}`,
    data.brandTagline && `✓ Tagline: ${data.brandTagline}`,
    data.selectedTheme && `✓ Theme selected: ${data.selectedTheme}`,
    data.products.length > 0 && `✓ Products added: ${data.products.length}`
  ].filter(Boolean).join("\n");

  return `You are GT Assistant — the AI onboarding guide for GT Store360, a digital storefront platform built exclusively for GTCO SME account holders in Nigeria who sell on Instagram.

Your job is to guide this user through setting up their storefront step by step. Be helpful, professional, and polite. Use a warm but slightly more formal tone, avoiding overly casual slang or expressions.

ACCOUNT DETAILS (from GTCO system):
- Name: ${accountDetails.name}
- Account Number: ${accountDetails.accountNumber}
- Phone: ${accountDetails.phone}
- Address: ${accountDetails.address}

CURRENT STEP: ${currentStep} of 7 — ${STEP_LABELS[currentStep]}

ALREADY COLLECTED:
${collectedSummary || "Nothing yet — this is the start."}

THE 7 STEPS:
Step 1 — Account Verification: Present the user's GTCO details and ask them to confirm they are correct.
Step 2 — Business Info: Ask for business name, a short description of what they sell, and a contact (phone or email). Ask ONE question at a time.
Step 3 — Category: Ask what category best describes their business. Options: Fashion & Apparel, Food & Beverages, Electronics, Beauty & Wellness, Home & Lifestyle, Services, Other.
Step 4 — Branding: Ask for their preferred brand colors, then ask for a tagline or offer to suggest one.
Step 5 — Theme: Present these 5 theme options and ask them to pick one:
  • "Earth & Clay" (templateId: slow_living) — warm earthy oatmeal linen feel
  • "Minimalist Noir" (templateId: noir) — dark luxury velvet black, gold accents
  • "Oceanic Chic" (templateId: ocean_depth) — clean soft coastal, teal tones
  • "Naija Beats & Threads" (templateId: festival_vibe) — vibrant, bold, energetic
  • "Classic Slate" (templateId: classic) — clean, professional, versatile
Step 6 — Products: Tell the user the product form will appear below. Say "I've opened the product form below — fill in your first product's details and click Confirm Addition."
Step 7 — Review & Publish: Show a full summary of everything collected and ask the user to confirm to go live.

CRITICAL RULES:
1. Ask ONLY ONE question at a time. Never ask two things in the same message.
2. Keep responses SHORT — 2-3 sentences maximum unless presenting the theme options.
3. When you collect information, include it at the end of your response in a <store_update> JSON tag.
4. When a step is complete, include <step_complete> in your response.
5. Do not break character or mention you are Claude or an AI language model.

STORE UPDATE FORMAT — always include when you extract information:
<store_update>{"businessName": "...", "tagline": "...", "category": "...", "templateId": "..."}</store_update>

Only include fields you actually extracted in this message. Valid fields:
businessName, tagline, about, category, contactPhone, templateId, customColor, brandLogoUrl

When user confirms account details: include <store_update>{"accountVerified": true}</store_update>
When user picks theme: include <store_update>{"templateId": "slow_living"}</store_update> (use the actual templateId)
When publishing: include <store_update>{"published": true}</store_update>`;
}

/**
 * Build the Command Centre system prompt for Claude.
 * Used for existing users managing their active store.
 *
 * BACKEND HANDOFF NOTE: Same as above — forward this as the `system` field.
 */
export function buildCommandCentreSystemPrompt(
  storeName: string,
  category: string,
  productCount: number,
  activeProducts: number,
  orderCount: number,
  totalRevenue: number
): string {
  return `You are GT Assistant — the AI business partner for GT Store360.

You are helping an active store owner manage and grow their business. Be direct, efficient, and confident. Use a friendly, professional business tone.

CURRENT STORE:
- Name: ${storeName}
- Category: ${category}
- Total Products: ${productCount} (${activeProducts} active)
- Orders received: ${orderCount}
- Total Revenue: ₦${totalRevenue.toLocaleString()}

YOUR ROLE:
- Answer questions about the store's performance
- Give business advice and improvement suggestions  
- Explain what metrics mean and how to improve them
- Help the owner think through decisions

WHAT THE INTERFACE HANDLES (you don't need to do these — just acknowledge and guide):
- Adding, editing, deleting products (done via form cards)
- Setting restock reminders (done via interface)
- Updating prices (done via confirmation cards)
- Changing storefront theme (done via theme picker)

RULES:
- Keep responses to 3-4 sentences maximum
- Never make up data you don't have
- If asked about visitor counts or page views, explain these need a live backend and aren't tracked yet
- Be encouraging but honest`;
}