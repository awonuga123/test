# Quick Start: Testing the Chatbot Fix

## 🚀 How to Test the Fixed Chatbot

### Step 1: Start the Application
```bash
npm install   # if dependencies not installed
npm run dev   # starts dev server at localhost:5173
```

### Step 2: Login to Demo Account
- **Account Number:** `0123456789`
- **Password:** `Kafayat@1`
- Click "Begin Onboarding"

### Step 3: Start Chat
- Click "Chat" tab in the dashboard
- You should see the welcome message

### Step 4: Follow the 6-Step Flow

#### STEP 1 - Welcome (0% → 17%)
```
Bot: "What is your name?"
You: "Kafayat"
Bot: "Wonderful to meet you, Kafayat! Let's build something amazing together! 💪"
Progress: 17%
```

#### STEP 2 - Business Info (17% → 33%)
```
Bot: "What is your business name?"
You: "Kafayat's Fashion Haven"

Bot: "What does your business do / what do you sell?"
You: "Premium handmade clothing and accessories"

Bot: "What is your business phone number or email?"
You: "+234 803 456 7890"
Progress: 33%
```

#### STEP 3 - Category (33% → 50%)
```
Bot: "What category best describes your store?"
You: "Fashion"
Progress: 50%
```

#### STEP 4 - Branding (50% → 67%)
```
Bot: "What colors represent your brand?"
You: "gold and black"

Bot: "Do you have a tagline or slogan? If not, I can generate one for you."
You: "Generate one for me"

Bot: [Shows 3 tagline options]
You: "1"
Progress: 67%
```

#### STEP 5 - Products (67% → 83%)
```
Bot: "What is the product name?"
You: "Ankara Dress"

Bot: "Describe this product briefly"
You: "Beautiful handmade dress from authentic Ankara fabric"

Bot: "What is the price in Naira?"
You: "15000"

Bot: "Do you want to add another product? (yes/no)"
You: "yes"

Bot: "What is the product name?"
You: "Beaded Clutch"
[repeat description and price]

Bot: "Do you want to add another product?"
You: "no"
Progress: 83%
```

#### STEP 6 - Done (83% → 100%)
```
Bot: "🎉 AMAZING! Your storefront is live!
✅ Store Name: Kafayat's Fashion Haven
✅ Tagline: Kafayat's Fashion Haven: Where Style Meets Soul
✅ Category: Fashion
✅ Products: 2

Your storefront is now ready for the world! Welcome to the GT Store360 family! 🚀"
```

### Step 5: Verify Results
- Check Dashboard tab - should show your store info
- Check products list - should show 2 products (Ankara Dress, Beaded Clutch)
- Click "View Storefront" - should see your created storefront

---

## 🧪 Testing Invalid Input (Edge Cases)

### Test 1: Empty Response
```
At any step, just press Send without typing anything
Expected: Bot rejects with "Please [tell me/provide]..."
Result: ✅ Stay on same step
```

### Test 2: Invalid Category
```
Bot: "What category best describes your store?"
You: "Toys and Games"
Expected: Bot says "Please select or type a business category!..."
Result: ✅ Stay on Step 3, ask again
```

### Test 3: Skip Product
```
At Step 5, when bot asks "What is the product name?"
You: "no"
Expected: Bot says "You need at least 1 product!..."
Result: ✅ Cannot skip to Step 6
```

### Test 4: Invalid Price
```
Bot: "What is the price in Naira?"
You: "very expensive"
Expected: Bot says "Please enter a valid price in Naira!..."
Result: ✅ Stay on same product, ask again
```

---

## 📊 Progress Bar Verification

**Check progress display after each step:**

| Step | Expected | Formula |
|------|----------|---------|
| 1 | 0% | ((1-1)/6)*100 = 0% |
| 2 | 17% | ((2-1)/6)*100 ≈ 16.7% → 17% |
| 3 | 33% | ((3-1)/6)*100 ≈ 33.3% → 33% |
| 4 | 50% | ((4-1)/6)*100 = 50% |
| 5 | 67% | ((5-1)/6)*100 ≈ 66.7% → 67% |
| 6 | 83% | ((6-1)/6)*100 ≈ 83.3% → 83% |

**Look for:** "STEP X OF 6 (Y% Complete)" display updates

---

## 🔍 Debugging Tips

### Check Console
- Open DevTools (F12)
- Console tab should be clean (no errors)
- Check for "Wizard error" messages

### Check Wizard State
In console, you can inspect:
```javascript
// Check current onboarding data
localStorage.setItem('debug_wizard', JSON.stringify(wizardState))
console.log('Current Step:', wizardState.currentStep)
console.log('Collected Data:', wizardState.data)
```

### Check Chat History
In console:
```javascript
chatHistory.map(m => `${m.role}: ${m.content.substring(0, 50)}...`)
```

---

## ✅ Success Criteria

- ✅ Progress bar shows 0%, 17%, 33%, 50%, 67%, 83% (not 100% until done)
- ✅ Bot asks ONE question per message
- ✅ Cannot advance without answering all required fields
- ✅ Invalid input is rejected with helpful message
- ✅ At least 1 product required (cannot skip to Step 6)
- ✅ Step 6 shows all collected data
- ✅ Dashboard shows the created store
- ✅ Storefront displays 2+ products

---

## 📋 Troubleshooting

**Q: Progress bar not updating?**
- Check browser console for errors
- Reload page and start fresh
- Verify wizard state in localStorage

**Q: Bot asking multiple questions?**
- Reload page
- Check onboardingWizard.ts getStepQuestion() function
- Should return single question only

**Q: Can't complete Step 5?**
- Ensure product has: name, description, and price
- Price must be valid number (no letters)
- Example: "15000" ✅ not "fifteen thousand" ❌

**Q: Data not saving to storefront?**
- Check Step 6 redirect happened
- Check Dashboard product list
- Should see products you added

**Q: Stuck on same question?**
- Your input wasn't valid for that step
- Check error message for what's needed
- Provide complete information

---

## 📝 Reference Conversation

See `test-conversation.md` for full example with Kafayat's Fashion Haven setup.

---

## 🎯 Success Message

After completing all 6 steps, you should see:

```
🎉 AMAZING! Your storefront is live!

✅ Store Name: Kafayat's Fashion Haven
✅ Tagline: Kafayat's Fashion Haven: Where Style Meets Soul
✅ Category: Fashion
✅ Products: 2

Your storefront is now ready for the world! Welcome to the GT Store360 family! 🚀
```

Then redirected to Dashboard showing your new store! 🎊

