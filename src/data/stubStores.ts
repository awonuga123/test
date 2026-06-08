import { StoreConfig } from "../types";

export const defaultStoreConfig: StoreConfig = {
  name: "Eko Style House",
  tagline: "High-end contemporary Ankara wear and bespoke accessories",
  theme: "luxury",
  about: "Eko Style House blends traditional African aesthetics with modern silhouettes. Hand-tailored in Yaba, Lagos with premium Vlisco fabrics.",
  category: "Fashion & Apparels",
  location: "32 Awolowo Road, Ikoyi, Lagos, Nigeria",
  contactPhone: "+234 803 765 4321",
  whatsappEnabled: true,
  products: [
    {
      id: "prod_1",
      name: "Ankara Sun Dress",
      price: 28500,
      description: "Featherlight sleeveless maxi dress with signature vibrant prints. Fitted bodice and sweeping flared silhouette.",
      category: "Apparel",
      image: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=600&auto=format&fit=crop&q=80",
      stock: 18,
      isActive: true,
    },
    {
      id: "prod_2",
      name: "Adire Kimono",
      price: 45000,
      description: "Mid-length flowing statement drapery piece hand-dyed with rich traditional Lagos indigo dye.",
      category: "Luxury",
      image: "https://images.unsplash.com/photo-1544022613-e87ca75a784a?w=600&auto=format&fit=crop&q=80",
      stock: 5,
      isActive: true,
    },
    {
      id: "prod_3",
      name: "Minimalist Watch",
      price: 45000,
      description: "Clean aesthetic ivory dial with premium polished bezel and interchangeable leather straps.",
      category: "Tech",
      image: "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=600&auto=format&fit=crop&q=80",
      stock: 50,
      isActive: true,
    },
    {
      id: "prod_4",
      name: "Aso-oke Slippers",
      price: 12500,
      description: "Comfortable flats, intricately woven with traditional Aso-oke technique, featuring soft inner padding.",
      category: "Footwear",
      image: "https://images.unsplash.com/photo-1603561591411-07134e71a2a9?w=600&auto=format&fit=crop&q=80",
      stock: 0,
      isActive: false,
    },
    {
      id: "prod_5",
      name: "Premium Wallet",
      price: 15000,
      description: "Sturdy bifold pocket organizer made with high quality textured Nigerian calf leather grain.",
      category: "Leather",
      image: "https://images.unsplash.com/photo-1627124718515-47f923054178?w=600&auto=format&fit=crop&q=80",
      stock: 32,
      isActive: true,
    },
    {
      id: "prod_6",
      name: "Street Sneakers",
      price: 32000,
      description: "Retro street shoes with custom panel stitching, thick shock-absorbent vulcanized sole pads.",
      category: "Urban",
      image: "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=600&auto=format&fit=crop&q=80",
      stock: 12,
      isActive: true,
    },
    {
      id: "prod_7",
      name: "Woven Tote Bag",
      price: 22500,
      description: "Generous everyday shopper tote woven from sturdy native sisal cords with double loop details.",
      category: "Woven",
      image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=600&auto=format&fit=crop&q=80",
      stock: 44,
      isActive: true,
    },
    {
      id: "prod_8",
      name: "Hand-Dyed Indigo Silk Blend Kaftan",
      price: 85050,
      description: "Crafted from premium hand-dyed indigo silk blend fabric, this garment represents the pinnacle of West African artisanal heritage meeting modern luxury. The fabric features a natural sheen and deep obsidian-charcoal undertones. Designed for the modern business leader, it offers expansive comfort without sacrificing structural elegance.",
      category: "Apparel",
      image: "https://images.unsplash.com/photo-1597481499750-3e6b22637e12?w=600&auto=format&fit=crop&q=80",
      stock: 10,
      isActive: true,
    }
  ]
};

export const storeTemplates: Record<string, { title: string; config: StoreConfig }> = {
  boutique: {
    title: "Fashion Boutique (Luxury Gold)",
    config: defaultStoreConfig
  },
  bakery: {
    title: "Artisan Bakery (Gourmet Warm)",
    config: {
      name: "Gbagada Fresh Bakes",
      tagline: "Oven-fresh bread, signature pastries, and sweet treats in Lagos",
      theme: "warm",
      about: "Founded in Gbagada, we believe in using the absolute best premium ingredients to craft sweet and savory moments for your family. Made with love daily, right in Lagos!",
      category: "Bakery & Food",
      location: "Block 12, Gbagada Phase 2, Lagos, Nigeria",
      contactPhone: "+234 812 345 6789",
      whatsappEnabled: true,
      products: defaultStoreConfig.products
    }
  }
};
