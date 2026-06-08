import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));

// Lazy-initialize Gemini client to avoid crashes on startup when key is missing
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is required for AI StoreBuilder assistance. Please provide it in the Secrets panel in AI Studio.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Check key availability
app.get("/api/ai-status", (req, res) => {
  const hasKey = !!process.env.GEMINI_API_KEY;
  res.json({ available: hasKey });
});

// AI StoreBuilder conversing and storefront patching endpoint
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, currentStore } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Messages array is required" });
    }

    let client: GoogleGenAI;
    try {
      client = getGeminiClient();
    } catch (err: any) {
      console.warn("Gemini client lazy init failed:", err.message);
      return res.status(503).json({
        error: "AI_KEY_MISSING",
        message: err.message,
        // Send a simulated warm Nigerian response to let the merchant continue manually
        responseText: "Ah, my friend! It looks like our AI engine is running in offline mode because the Gemini API Key is not set in AI Studio Secrets. But don't worry at all! You can still fully customize your beautiful GT Store360 manually using the controls on your dashboard. Oya, let's keep building! 🚀",
        storeConfig: currentStore,
      });
    }

    // Format chat history for Gemini
    // We convert history to standard text representation or structure for the model
    const chatPrompt = `
You are "GT Store360 AI Assistant", an expert retail store brand strategist representing Guaranty Trust Bank (GTBank) Nigeria.
Your job is to assist a Nigerian micro-business merchant in building and customizing their digital storefront.

GUIDELINE FOR CONVERSATIONAL REPLY:
- Speak with warm, professional Nigerian business hospitality (e.g., use energetic phrases like 'Ah, excellent choice!', 'Oya, let's make it look sharp!', 'A dapper store brand is born!', 'No wahala at all'). Be cheerful, respectful, and highly encouraging of their entrepreneurial spirit!
- Keep replies focused, relatively short, and invite them to explore their storefront preview on the right.

YOUR INSTRUCTIONS:
1. Examine the current store configuration:
${JSON.stringify(currentStore, null, 2)}

2. Read the latest user instruction/chat message.

3. Determine if the user is asking to add a product, delete a product, change the product price/attributes, rename the store, set a tagline, change the theme, update location, or edit settings.
   - If they specify a theme change, map it to one of these valid themes exactly: 'gtbrand' (Standard orange/slate), 'warm' (Cream/pastry), 'modern' (Minimalist/tech), 'luxury' (Charcoal/gold), 'vibrant' (Emerald/retail), 'sunset' (Coral/ sage).
   - If they add a product, generate a new ID like "prod_${Date.now()}", assign it a highly appropriate emoji for its image (e.g. 🍞, 🍰, 👚, 👠, 💄, 🧴, ⌚), a default stock count (like 15 or 20), make it active, and set the price in Naira.
   - If they specify a price in Naira, save it as a number (e.g., 25,000 becomes 25000).
   - If they request to delete a product, filter it out of the array based on its name or ID.
   - If they request to edit any text (tagline, about, location, contact, phone), apply it.
   - If they don't ask for any edits, leave the store config as-is.

Make sure you return a valid JSON matching the schema precisely.
`;

    // Construct the contents with context
    const modelContents = [
      {
        role: "user",
        parts: [
          { text: chatPrompt },
          { text: `Here is our conversation history:\n${messages.map(m => `${m.role === "user" ? "Merchant" : "AI Assistant"}: ${m.content}`).join("\n")}` },
          { text: "Help me. Process the last message and adjust my store layout/products as needed." }
        ]
      }
    ];

    const modelResponse = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: modelContents,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            responseText: {
              type: Type.STRING,
              description: "A friendly, welcoming conversational answer guiding the SME owner with standard Nigerian warm hospitality, notifying them of what was updated.",
            },
            storeConfig: {
              type: Type.OBJECT,
              description: "The complete, validated, updated store configuration containing existing and newly modified products.",
              properties: {
                name: { type: Type.STRING },
                tagline: { type: Type.STRING },
                theme: { type: Type.STRING, description: "Must be: gtbrand, warm, modern, luxury, vibrant, or sunset" },
                about: { type: Type.STRING },
                category: { type: Type.STRING },
                location: { type: Type.STRING },
                contactPhone: { type: Type.STRING },
                whatsappEnabled: { type: Type.BOOLEAN },
                products: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      name: { type: Type.STRING },
                      price: { type: Type.NUMBER },
                      description: { type: Type.STRING },
                      category: { type: Type.STRING },
                      image: { type: Type.STRING, description: "A representative emoji or system graphic tag" },
                      stock: { type: Type.NUMBER },
                      isActive: { type: Type.BOOLEAN },
                    },
                    required: ["id", "name", "price", "description", "category", "image", "stock", "isActive"],
                  },
                },
              },
              required: ["name", "tagline", "theme", "about", "category", "location", "contactPhone", "whatsappEnabled", "products"],
            },
          },
          required: ["responseText", "storeConfig"],
        },
      },
    });

    const output = JSON.parse(modelResponse.text || "{}");
    res.json({
      responseText: output.responseText || "Store updated nicely! Have a look on the preview page.",
      updatedStore: output.storeConfig || currentStore,
    });
  } catch (err: any) {
    console.error("Error handling AI chat request:", err);
    res.status(500).json({ error: "Internal Server Error", message: err.message });
  }
});

// Vite Server Setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GT Store360 backend online running on http://localhost:${PORT}`);
  });
}

startServer();
