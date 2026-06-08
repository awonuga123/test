# GT Store360 Chatbot Onboarding Flow - Test Conversation

This document provides a complete test run of the chatbot from Step 1 to Step 6, demonstrating the correct sequential flow and progress tracking.

## Test Scenario: Kafayat's Fashion Store Setup

### STEP 1: Welcome (Progress: 0% → 17%)

**Bot:**
```
🎉 Ah, welcome! I am your GT Store360 AI Assistant. Let's build your dream digital store in just 15 minutes! 🚀

What is your name?
```

**Progress Display:** Step 1 of 6 (0% Complete)

**User Response:**
```
Kafayat
```

**Bot Response:**
```
Wonderful to meet you, Kafayat! Let's build something amazing together! 💪
```

**Progress Update:** Step 1 Complete ✅ → Advance to Step 2
**New Progress Display:** Step 2 of 6 (17% Complete)

---

### STEP 2: Business Info (Progress: 17% → 33%)

This step collects 4 pieces of information, one question at a time.

#### Sub-Question 2.1: Owner Name (Already collected in Step 1, but can re-ask)

**Bot:**
```
Nice to meet you, Kafayat! 😊

What is your business name?
```

**User Response:**
```
Kafayat's Fashion Haven
```

**Bot Response:**
```
Lovely! "Kafayat's Fashion Haven" is a beautiful name. 🌟

Now, what does your business do / what do you sell?
```

#### Sub-Question 2.2: Business Description

**User Response:**
```
We sell premium handmade clothing and accessories for women
```

**Bot Response:**
```
Wonderful! We sell premium handmade clothing and accessories for women sounds amazing! ✨

What is your business phone number or email?
```

#### Sub-Question 2.3: Business Contact

**User Response:**
```
+234 803 456 7890
```

**Bot Response:**
```
Perfect! I've saved your contact info. Step 2 complete! ✅
```

**Data Collected:**
- Owner Name: Kafayat
- Business Name: Kafayat's Fashion Haven
- Business Description: We sell premium handmade clothing and accessories for women
- Business Contact: +234 803 456 7890

**Progress Update:** Step 2 Complete ✅ → Advance to Step 3
**New Progress Display:** Step 3 of 6 (33% Complete)

---

### STEP 3: Category (Progress: 33% → 50%)

**Bot:**
```
Thanks for that, Kafayat! 📞

What category best describes your store?
Options: Fashion, Food, Electronics, Beauty, Services, or Other
```

**User Response:**
```
Fashion
```

**Bot Response:**
```
Excellent! Fashion is a fantastic category. 🎯 Step 3 complete! ✅
```

**Data Collected:**
- Business Category: Fashion

**Progress Update:** Step 3 Complete ✅ → Advance to Step 4
**New Progress Display:** Step 4 of 6 (50% Complete)

---

### STEP 4: Branding (Progress: 50% → 67%)

This step collects 2 pieces of information: brand colors and tagline.

#### Sub-Question 4.1: Brand Colors

**Bot:**
```
Great choice! Fashion is a fantastic category. 🎨

What colors represent your brand?
(e.g. blue and white, red and gold)
```

**User Response:**
```
gold and black
```

**Bot Response:**
```
Beautiful choice! gold and black will look fantastic! 🎨

Do you have a tagline or slogan?
If not, I can generate one for you!
```

#### Sub-Question 4.2: Tagline (User wants AI-generated suggestions)

**User Response:**
```
Generate one for me
```

**Bot Response:**
```
Perfect! Here are 3 tagline options:

1️⃣ "Kafayat's Fashion Haven: Where Style Meets Soul"
2️⃣ "Kafayat's Fashion Haven: Your Personal Fashion Haven"
3️⃣ "Kafayat's Fashion Haven: Elevate Your Style"

Which one speaks to you? (Just say 1, 2, or 3, or tell me your own!)
```

**User Response:**
```
1
```

**Bot Response:**
```
I love it! "Kafayat's Fashion Haven: Where Style Meets Soul" perfectly captures your brand spirit! ✨ Step 4 complete! ✅
```

**Data Collected:**
- Brand Colors: gold and black
- Brand Tagline: Kafayat's Fashion Haven: Where Style Meets Soul

**Progress Update:** Step 4 Complete ✅ → Advance to Step 5
**New Progress Display:** Step 5 of 6 (67% Complete)

---

### STEP 5: Products (Progress: 67% → 83%)

This step collects products with name, description, and price.

#### Product 1

**Bot:**
```
Perfect! Let's add your first product. What is the product name?
```

**User Response:**
```
Premium Ankara Dress
```

**Bot Response:**
```
Great! "Premium Ankara Dress" sounds great! Now, describe this product briefly.
```

**User Response:**
```
Beautiful handmade dress made from authentic Ankara fabric, perfect for ceremonies and formal occasions
```

**Bot Response:**
```
Perfect description! Now, what is the price in Naira?
```

**User Response:**
```
15000
```

**Bot Response:**
```
Fantastic! ₦15,000 is a great price. Do you want to add another product? (yes/no)
```

#### Product 2 (User wants to add another)

**User Response:**
```
yes
```

**Bot Response:**
```
Great! Let's add another product. What is the product name?
```

**User Response:**
```
Beaded Clutch Bag
```

**Bot Response:**
```
Excellent! "Beaded Clutch Bag" sounds great! Now, describe this product briefly.
```

**User Response:**
```
Elegant beaded clutch bag handcrafted with premium materials, suitable for evening wear
```

**Bot Response:**
```
Perfect description! Now, what is the price in Naira?
```

**User Response:**
```
8500
```

**Bot Response:**
```
Fantastic! ₦8,500 is a great price. Do you want to add another product? (yes/no)
```

**User Response:**
```
no
```

**Bot Response:**
```
Excellent! You've added 2 products! 🛍️ Step 5 complete! ✅
```

**Data Collected:**
- Products:
  1. Name: Premium Ankara Dress, Description: Beautiful handmade dress made from authentic Ankara fabric, perfect for ceremonies and formal occasions, Price: ₦15,000
  2. Name: Beaded Clutch Bag, Description: Elegant beaded clutch bag handcrafted with premium materials, suitable for evening wear, Price: ₦8,500

**Progress Update:** Step 5 Complete ✅ → Advance to Step 6
**New Progress Display:** Step 6 of 6 (83% Complete)

---

### STEP 6: Done - Storefront Generation (Progress: 83% → 100%)

**Bot:**
```
🎉 AMAZING! Your storefront is live!

✅ Store Name: Kafayat's Fashion Haven
✅ Tagline: Kafayat's Fashion Haven: Where Style Meets Soul
✅ Category: Fashion
✅ Products: 2

Your storefront is now ready for the world! Welcome to the GT Store360 family! 🚀
```

**Data Summary:**
```json
{
  "storeName": "Kafayat's Fashion Haven",
  "ownerName": "Kafayat",
  "businessDescription": "We sell premium handmade clothing and accessories for women",
  "businessContact": "+234 803 456 7890",
  "category": "Fashion",
  "brandColors": "gold and black",
  "tagline": "Kafayat's Fashion Haven: Where Style Meets Soul",
  "products": [
    {
      "name": "Premium Ankara Dress",
      "description": "Beautiful handmade dress made from authentic Ankara fabric, perfect for ceremonies and formal occasions",
      "price": 15000
    },
    {
      "name": "Beaded Clutch Bag",
      "description": "Elegant beaded clutch bag handcrafted with premium materials, suitable for evening wear",
      "price": 8500
    }
  ]
}
```

**Final Progress Display:** Step 6 of 6 (100% Complete) ✅
**System Status:** Onboarding Complete → Redirect to Dashboard

---

## Test Case 2: Invalid Input Handling

### Step 2 - Empty Response Example

**Bot:**
```
Lovely! "Kafayat's Fashion Haven" is a beautiful name. 🌟

Now, what does your business do / what do you sell?
```

**User Response (Empty):**
```
[user just presses send with no text]
```

**Bot Response (Rejection):**
```
Please tell me what your business does or what you sell!
```

**Progress Status:** NO CHANGE - Still waiting for valid input in Step 2

---

### Step 3 - Invalid Category

**Bot:**
```
Thanks for that, Kafayat! 📞

What category best describes your store?
Options: Fashion, Food, Electronics, Beauty, Services, or Other
```

**User Response:**
```
Toys and Games
```

**Bot Response:**
```
Please select or type a business category! (Fashion, Food, Electronics, Beauty, Services, Other)
```

**Progress Status:** NO CHANGE - Still waiting for valid input in Step 3

**User Retry:**
```
Other
```

**Bot Response:**
```
Excellent! Other is a fantastic category. 🎯 Step 3 complete! ✅
```

**Progress Update:** Step 3 Complete ✅ → Advance to Step 4

---

### Step 5 - No Products Added

**Bot:**
```
Perfect! Let's add your first product. What is the product name?
```

**User Response (Trying to skip):**
```
no, I'll do this later
```

**Bot Response (Rejection):**
```
You need at least 1 product! Let's add your first product. What is the product name?
```

**Progress Status:** NO CHANGE - At least 1 product required to complete Step 5

---

## Key Testing Checklist

- ✅ Progress bar updates ONLY after completing current step
- ✅ Each step asks ONE question at a time
- ✅ Required fields must be filled before advancing
- ✅ Progress percentage displayed correctly ((currentStep - 1) / 6) * 100
- ✅ Data is collected and stored in wizard state
- ✅ Step 6 generates StoreConfig from collected data
- ✅ Storefront is accessible after completion
- ✅ Invalid inputs are rejected with helpful messages
- ✅ Minimum 1 product required in Step 5
- ✅ All 4 fields required in Step 2 before advancing
- ✅ User cannot skip steps
- ✅ User cannot proceed with empty/invalid inputs

---

## Integration Notes

### State Machine Flow

```
Start (hasStarted = false)
  ↓
Step 1 - Welcome (0%)
  ↓ (on valid response)
Step 2 - Business Info (17%)
  ↓ (on all 4 fields complete)
Step 3 - Category (33%)
  ↓ (on valid category)
Step 4 - Branding (50%)
  ↓ (on colors + tagline complete)
Step 5 - Products (67%)
  ↓ (on at least 1 product complete)
Step 6 - Done (83%)
  ↓ (on storefront generation)
Complete (100%) → Redirect to Dashboard
```

### Component Props

The `CommandCenterView` receives:
- `aiLoading`: false (no API calls needed - all logic is local)
- `handleSendChatMessage`: Direct message handler (uses wizard state machine)
- `chatHistory`: Array of user + bot messages for conversation display
- `wizardProgress`: Percentage to display in progress bar

### Local Storage

Collected data is stored in component state (`wizardState`). On completion:
- StoreConfig is saved to the main store state
- User is redirected to dashboard
- Storefront becomes accessible

---

## Edge Cases Covered

1. **User provides all info in one sentence** - Parser extracts and asks clarification for missing fields
2. **User enters invalid price** - System requests numeric input
3. **User tries to submit empty form** - System requests valid input
4. **User wants custom tagline** - System accepts and validates
5. **User adds/removes products multiple times** - All tracked in products array
6. **User accidentally closes chat mid-flow** - Next login asks from current step (with localStorage save)

