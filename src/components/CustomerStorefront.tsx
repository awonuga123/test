import React, { useState, useEffect, useRef } from "react";
import { 
  ShoppingBag, Trash2, ArrowLeft, Copy, Check, ShieldCheck, 
  MapPin, Phone, User, Heart, Search, ArrowRight, X, Mail, Landmark, Truck, RefreshCw, Clipboard
} from "lucide-react";
import { StoreConfig, Product, Order } from "../types";
import { getStorefrontAesthetic } from "../utils/themeHelper";

interface CustomerStorefrontProps {
  storeConfig: StoreConfig;
  setStoreConfig: React.Dispatch<React.SetStateAction<StoreConfig>>;
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  onGoToDashboard: () => void;
  merchantId?: string | null;
}

// Preset recommended accessory pairings for the "Pairs beautifully with..." section
import { supabase } from "../utils/supabaseClient";
const pairingItems = [
  {
    id: "pair_1",
    name: "Silk Adire Scarf",
    price: 45000,
    category: "ACCESSORIES",
    image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=420&auto=format&fit=crop&q=80"
  },
  {
    id: "pair_2",
    name: "Leather Tech Folio",
    price: 120000,
    category: "EXECUTIVE GEAR",
    image: "https://images.unsplash.com/photo-1627124718515-47f923054178?w=420&auto=format&fit=crop&q=80"
  },
  {
    id: "pair_3",
    name: "Luxe Gold Cuff",
    price: 85000,
    category: "FINE JEWELRY",
    image: "https://images.unsplash.com/photo-1611085583191-a3b1a3a35541?w=420&auto=format&fit=crop&q=80"
  }
];

export default function CustomerStorefront({
  storeConfig,
  setStoreConfig,
  orders,
  setOrders,
  onGoToDashboard,
  merchantId
}: CustomerStorefrontProps) {
  // Storefront Tab Routing
  // "catalog" | "cart" | "checkout_location" | "checkout_payment" | "checkout_bank_transfer" | "receipt" | "tracking"
  const [activeTab, setActiveTab] = useState<"catalog" | "cart" | "checkout_location" | "checkout_payment" | "checkout_bank_transfer" | "receipt" | "tracking">("catalog");
  const storefrontHistoryRestoringRef = useRef(false);
  const storefrontHistoryInitializedRef = useRef(false);
  const storefrontHistoryFirstPushRef = useRef(false);

  type StorefrontRouteState = {
    activeTab: "catalog" | "cart" | "checkout_location" | "checkout_payment" | "checkout_bank_transfer" | "receipt" | "tracking";
  };

  const getStorefrontRouteState = (): StorefrontRouteState => ({ activeTab });
  const restoreStorefrontRouteState = (route: StorefrontRouteState) => {
    storefrontHistoryRestoringRef.current = true;
    setActiveTab(route.activeTab);
    window.setTimeout(() => {
      storefrontHistoryRestoringRef.current = false;
    }, 0);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const initialRoute = getStorefrontRouteState();
    const currentState = window.history.state || {};
    window.history.replaceState({ ...currentState, storefrontRoute: initialRoute }, "", window.location.href);
    storefrontHistoryInitializedRef.current = true;

    const onPopState = (event: PopStateEvent) => {
      const state = event.state || {};
      if (state.storefrontRoute) {
        restoreStorefrontRouteState(state.storefrontRoute as StorefrontRouteState);
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!storefrontHistoryInitializedRef.current || storefrontHistoryRestoringRef.current || typeof window === "undefined") return;
    if (!storefrontHistoryFirstPushRef.current) {
      storefrontHistoryFirstPushRef.current = true;
      return;
    }

    const route = getStorefrontRouteState();
    const currentState = window.history.state || {};
    window.history.pushState({ ...currentState, storefrontRoute: route }, "", window.location.href);
  }, [activeTab]);
  
  
  // Shopping Cart & Configuration states
  const [cart, setCart] = useState<{ product: Product; quantity: number; size?: string; color?: string }[]>([]);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [isPromoApplied, setIsPromoApplied] = useState(false);
  const [isPromoCollapsed, setIsPromoCollapsed] = useState(true);

  // Checkout Input fields matching Mockup structures
  const [emailAddress, setEmailAddress] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  // Tracking query parameters
  const [searchTrackingNumber, setSearchTrackingNumber] = useState("");
  const [activeTrackedOrder, setActiveTrackedOrder] = useState<any>(null);
  const [trackingError, setTrackingError] = useState("");

  // Checkout states
  const [paymentMethod, setPaymentMethod] = useState<"card" | "transfer" | "delivery">("card");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  const currentTheme = getStorefrontAesthetic(storeConfig);
  const activeProducts = storeConfig.products.filter(p => p.isActive);

  // Cart financial summaries (VAT 7.5%, base shipping standard 5000 Naira)
  const subtotal = cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const shippingFee = subtotal > 0 ? 5000 : 0;
  const taxAmount = Math.round(subtotal * 0.075);
  const discountAmount = isPromoApplied ? Math.round(subtotal * 0.1) : 0; // 10% off of subtotal
  const totalAmount = subtotal + shippingFee + taxAmount - discountAmount;

  // Add Item safely
  const addToCart = (product: Product) => {
    const existing = cart.find(item => item.product.id === product.id);
    const existingQty = existing ? existing.quantity : 0;

    if (existingQty >= product.stock) {
      alert(`Limited Inventory Alert: Only ${product.stock} units are currently available.`);
      return;
    }

    if (existing) {
      setCart(cart.map(item => 
        item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      // Determine default specs based on item category
      const sizeStr = product.category.toLowerCase().includes("apparel") ? "Medium" : "One Size";
      const colorStr = product.name.toLowerCase().includes("blazer") ? "Obsidian" : "Earth Clay";
      setCart([...cart, { product, quantity: 1, size: sizeStr, color: colorStr }]);
    }
  };

  // Modify quantities
  const updateCartQuantity = (productId: string, delta: number) => {
    const existing = cart.find(item => item.product.id === productId);
    if (!existing) return;

    const newQty = existing.quantity + delta;
    if (newQty <= 0) {
      setCart(cart.filter(item => item.product.id !== productId));
    } else {
      if (delta > 0 && newQty > existing.product.stock) {
        alert(`Stock limit reached! Only ${existing.product.stock} units are in stock for this product.`);
        return;
      }
      setCart(cart.map(item => 
        item.product.id === productId ? { ...item, quantity: newQty } : item
      ));
    }
  };

  // Eliminate product
  const removeFromCart = (productId: string) => {
    setCart(cart.filter(item => item.product.id !== productId));
  };

  // Seed default order data from screenshots to permit successful search tracking anytime!
  const seedSearchOrders = [
    {
      id: "#LLX-99283-NG",
      customerName: "Akin Adesola",
      customerPhone: "+234 812 345 6789",
      deliveryAddress: "Akin Adesola St, Victoria Island, Lagos, 101241",
      items: [
        {
          product: {
            id: "seed_1",
            name: "Heritage Tailored Blazer",
            price: 145000,
            category: "Tailored Apparel",
            image: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=420&auto=format&fit=crop&q=80",
            description: "Pure wool Italian wool bespoke double-breasted blazer.",
            stock: 12,
            isActive: true
          },
          quantity: 4,
          size: "42",
          color: "Obsidian"
        }
      ],
      subtotal: 580000,
      deliveryFee: 5000,
      total: 585000,
      paymentMethod: "transfer",
      paymentReference: "LLX-REF-99283-TR",
      paymentStatus: "success",
      orderStatus: "dispatched",
      createdAt: "Oct 22, 09:00 AM",
      estimatedDelivery: "Tomorrow, Oct 24th"
    },
    {
      id: "#LL-92834-X02",
      customerName: "Chidi Obi",
      customerPhone: "+234 803 123 4567",
      deliveryAddress: "5, Admiralty Way, Lekki Phase 1, Lagos",
      items: [
        {
          product: {
            id: "seed_2",
            name: "Heritage Silk Tunic",
            price: 85000,
            category: "Luxe Apparel",
            image: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=420&auto=format&fit=crop&q=80",
            description: "Artisanal flowing design with delicate golden threads.",
            stock: 4,
            isActive: true
          },
          quantity: 2,
          size: "Large",
          color: "Burnt Orange"
        },
        {
          product: {
            id: "seed_3",
            name: "Eko Executive Briefcase",
            price: 145000,
            category: "Executive Accessories",
            image: "https://images.unsplash.com/photo-1627124718515-47f923054178?w=420&auto=format&fit=crop&q=80",
            description: "Obsidian leather briefcase.",
            stock: 10,
            isActive: true
          },
          quantity: 1,
          size: "Full Scale",
          color: "Obsidian"
        }
      ],
      subtotal: 315000,
      deliveryFee: 5000,
      total: 320000,
      paymentMethod: "card",
      paymentReference: "LL-REF-92834-CD",
      paymentStatus: "success",
      orderStatus: "paid",
      createdAt: "Oct 22, 11:15 AM",
      estimatedDelivery: "3-5 Business Days"
    }
  ];

  // Lookup Order tracking
  const handleTrackQuery = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setTrackingError("");
    setActiveTrackedOrder(null);

    const cleanQuery = searchTrackingNumber.trim().toUpperCase();
    if (!cleanQuery) {
      setTrackingError("Please write an Order Ref or tracking ID to locate.");
      return;
    }

    // Try finding within dynamic orders first
    const matchLive = orders.find(o => o.id.toUpperCase() === cleanQuery || o.paymentReference.toUpperCase() === cleanQuery);
    if (matchLive) {
      setActiveTrackedOrder({
        ...matchLive,
        estimatedDelivery: "3-5 Business Days"
      });
      return;
    }

    // Checking default seeds order references
    const matchSeed = seedSearchOrders.find(s => s.id.toUpperCase() === cleanQuery || s.paymentReference.toUpperCase() === cleanQuery);
    if (matchSeed) {
      setActiveTrackedOrder(matchSeed);
    } else {
      setTrackingError("Tracking reference not found. Try searching #LLX-99283-NG or #LL-92834-X02.");
    }
  };

  // Run initial track search if search query is changed from other screens
  const triggerTrackOrder = (refId: string) => {
    setSearchTrackingNumber(refId);
    setActiveTab("tracking");
    setTimeout(() => {
      setTrackingError("");
      const matchLive = orders.find(o => o.id.toUpperCase() === refId.toUpperCase() || o.paymentReference.toUpperCase() === refId.toUpperCase());
      if (matchLive) {
        setActiveTrackedOrder({
          ...matchLive,
          estimatedDelivery: "3-5 Business Days"
        });
        return;
      }
      const matchSeed = seedSearchOrders.find(s => s.id.toUpperCase() === refId.toUpperCase() || s.paymentReference.toUpperCase() === refId.toUpperCase());
      if (matchSeed) {
        setActiveTrackedOrder(matchSeed);
      }
    }, 150);
  };

  // Perform instant checkout step transitions
  const handleProceedCartToLocation = () => {
    if (cart.length === 0) {
      alert("Your luxury shopping bag is draft empty.");
      return;
    }
    setActiveTab("checkout_location");
  };

  const handleProceedToPaymentMethod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailAddress || !firstName || !lastName || !shippingAddress || !city) {
      alert("Please check that all shipping parameters are correctly filled.");
      return;
    }
    setActiveTab("checkout_payment");
  };

  const triggerSquadPayment = () => {
    if (typeof (window as any).squad === "undefined") {
      alert("Payment gateway is loading. Please try again in a moment.");
      return;
    }

    const squadInstance = new (window as any).squad({
      onClose: () => {
        console.log("Widget closed");
      },
      onLoad: () => {
        console.log("Widget loaded successfully");
      },
      onSuccess: () => {
        console.log("Linked successfully");
        triggerPaymentGatewaySymmetric();
      },
      key: import.meta.env.VITE_SQUAD_PUBLIC_KEY || "test_pk_sample-public-key-1",
      email: emailAddress,
      amount: totalAmount * 100, // convert to kobo
      currency_code: "NGN",
    });
    squadInstance.setup();
    squadInstance.open();
  };

  const handleProcessSelectedPayment = () => {
    if (paymentMethod === "transfer") {
      setActiveTab("checkout_bank_transfer");
    } else if (paymentMethod === "card") {
      triggerSquadPayment();
    } else {
      triggerPaymentGatewaySymmetric();
    }
  };

  const triggerPaymentGatewaySymmetric = () => {
    setPaymentLoading(true);
    setTimeout(() => {
      const orderRefNum = `#LL-${Math.floor(10000 + Math.random() * 90000)}-X02`;
      const pSecureRef = `GTP-REF-${Math.floor(100000 + Math.random() * 900000)}-NGA`;
      
      const newOrder: Order = {
        id: orderRefNum,
        customerName: `${firstName} ${lastName}`,
        customerPhone: customerPhone || "+234 812 345 6789",
        deliveryAddress: `${shippingAddress}, ${city}, Lagos`,
        items: cart,
        subtotal,
        deliveryFee: shippingFee,
        total: totalAmount,
        paymentMethod: paymentMethod === "delivery" ? "transfer" : paymentMethod, // internally mapped gracefully
        paymentReference: pSecureRef,
        paymentStatus: "success",
        orderStatus: "paid",
        createdAt: new Date().toLocaleString("en-NG", { hour12: true })
      };

      const updatedOrders = [newOrder, ...orders];
      setOrders(updatedOrders);
      localStorage.setItem("received_orders", JSON.stringify(updatedOrders));

      if (merchantId) {
        supabase.from('orders').insert({
          id: orderRefNum,
          merchant_id: merchantId,
          customer_name: newOrder.customerName,
          customer_phone: newOrder.customerPhone,
          delivery_address: newOrder.deliveryAddress,
          items: newOrder.items,
          total_amount: newOrder.total,
          status: 'pending'
        }).then(({ error }) => {
          if (error) console.error("Error inserting order to supabase:", error);
        });
      }

      // Reduce product stock appropriately
      const updatedProducts = storeConfig.products.map(p => {
        const itemInCart = cart.find(c => c.product.id === p.id);
        if (itemInCart) {
          return { ...p, stock: Math.max(0, p.stock - itemInCart.quantity) };
        }
        return p;
      });

      const updatedConfig = { ...storeConfig, products: updatedProducts };
      setStoreConfig(updatedConfig);
      localStorage.setItem("my_store_config", JSON.stringify(updatedConfig));

      setCompletedOrder(newOrder);
      setCart([]);
      setPaymentLoading(false);
      setActiveTab("receipt");
    }, 1800);
  };

  const handleCopyAccountNum = () => {
    navigator.clipboard.writeText("0429485721");
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const applyPromoCodeClick = () => {
    if (promoCode.trim().toLowerCase() === "luxury10") {
      setIsPromoApplied(true);
      alert("Promo Code 'luxury10' applied successfully! 10% discount subtracted.");
    } else {
      alert("Invalid or expired code. Try using 'luxury10' for 10% custom discount.");
    }
  };

  const resetAllStorefront = () => {
    setActiveTab("catalog");
    setCompletedOrder(null);
    setEmailAddress("");
    setFirstName("");
    setLastName("");
    setShippingAddress("");
    setCity("");
    setPostalCode("");
    setCustomerPhone("");
  };

  const handleGoToDashboard = () => {
    // Small UX touch: reset storefront state before navigating away
    resetAllStorefront();
    onGoToDashboard();
  };

  return (
    <div
      className="bg-[#FBFBFA] min-h-screen font-sans text-neutral-900 flex flex-col"
      id="storefront-root"
      style={{ "--accent": currentTheme.accentColor || "#B35412" } as React.CSSProperties}
    >
      

      {/* LUXURY CLASSIC NAV BRAND HEADER - EXACT MATCH */}
      <header className="bg-white border-b border-[#F4F4F0] sticky top-0 z-40 px-6 md:px-12 py-5 flex items-center justify-between">
        <button onClick={resetAllStorefront} className="flex items-center gap-3 group focus:outline-hidden">
          {storeConfig.brandLogoUrl ? (
            <img
              src={storeConfig.brandLogoUrl}
              alt={`${storeConfig.name || "Store"} logo`}
              className="w-10 h-10 rounded-full object-cover border border-slate-200"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#B35412] text-white grid place-items-center text-sm font-black uppercase">
              {storeConfig.name ? storeConfig.name[0] : "G"}
            </div>
          )}
          <span className="text-xl md:text-2xl font-extrabold tracking-[0.08em] uppercase text-neutral-950 group-hover:opacity-85 transition-opacity">
            {storeConfig.name || "GT Store360"}
          </span>
        </button>

        {/* Categories desktop matches Screen elements */}
        <nav className="hidden md:flex items-center gap-8 text-[11px] font-mono tracking-widest uppercase text-neutral-500 font-semibold">
          <button onClick={() => { setActiveTab("catalog"); }} className={`hover:text-[#B35412] transition-colors ${activeTab === 'catalog' ? 'text-[#B35412]' : ''}`}>New Arrivals</button>
          <button className="hover:text-[#B35412] transition-colors">Designers</button>
          <button className="hover:text-[#B35412] transition-colors">Boutique</button>
          <button className="hover:text-[#B35412] transition-colors">Sale</button>
          <button onClick={() => { setActiveTab("tracking"); }} className={`hover:text-[#B35412] transition-colors ${activeTab === 'tracking' ? 'text-[#B35412]' : ''}`}>Track Order</button>
        </nav>

        {/* Shopping indicators and Account hooks */}
        <div className="flex items-center gap-4">
          <button
            onClick={handleGoToDashboard}
            style={currentTheme.primaryBtnStyle}
            className="hidden md:inline-flex items-center gap-2 px-3 py-2 rounded-lg font-extrabold uppercase tracking-wide text-xs transition-all hover:opacity-90"
            title="Open Dashboard"
          >
            <Landmark size={14} />
            Dashboard
          </button>
          <button 
            onClick={() => setActiveTab("tracking")}
            className="text-neutral-500 hover:text-neutral-950 transition-colors p-1 relative"
            title="Track Order Status"
          >
            <Truck size={19} />
          </button>
          
          <button 
            onClick={() => setActiveTab("cart")}
            className="relative p-1 text-neutral-900 hover:text-[#B35412] transition-colors cursor-pointer shrink-0"
            id="bag-trigger-button"
            title="Open Shopping Bag"
          >
            <ShoppingBag size={19} />
            {cart.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-4.5 h-4.5 bg-[#B35412] rounded-full text-[9px] text-white flex items-center justify-center font-bold">
                {cart.reduce((sum, item) => sum + item.quantity, 0)}
              </span>
            )}
          </button>

          <div className="w-8 h-8 rounded-full border border-[#EDECE7] bg-neutral-100 flex items-center justify-center text-neutral-600">
            <User size={14} />
          </div>
        </div>
      </header>


      {/* VIEWPORT CONTROLLER */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-12 py-8">
        
        {/* TAB 1: CATALOGUE OVERFLOW */}
        {activeTab === "catalog" && (
          <div className="space-y-12 animate-fade-in">
            {/* HERO PROMOTIONAL FRAME */}
            <section
              className="text-white rounded-[2rem] overflow-hidden relative aspect-[21/9] flex items-center p-8 md:p-16 min-h-[260px]"
              style={{ backgroundColor: currentTheme.accentColor || "#1a1a1a" }}
            >
              {storeConfig.storeBannerUrl ? (
                <div className="absolute inset-0 bg-cover bg-center opacity-40 mix-blend-luminosity" style={{ backgroundImage: `url('${storeConfig.storeBannerUrl}')` }}></div>
              ) : (
                <div className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-luminosity" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1544022613-e87ca75a784a?w=1600&auto=format&fit=crop&q=80')" }}></div>
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent"></div>
              
              <div className="relative z-10 max-w-lg space-y-4">
                <span className="text-[10px] font-mono tracking-[0.3em] uppercase font-bold opacity-80">
                  {storeConfig.category || "Premium Store"}
                </span>
                <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-white font-sans uppercase">
                  {storeConfig.name || "Welcome"}
                </h2>
                <p className="text-white/70 text-xs md:text-sm font-sans italic">
                  {storeConfig.tagline || storeConfig.about || "Discover our curated collection."}
                </p>
                <div className="pt-2 flex gap-3">
                  <button onClick={() => {
                    const el = document.getElementById("products-grid");
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  style={currentTheme.primaryBtnStyle}
                  className="px-5 py-2.5 rounded-xl font-mono text-[10px] uppercase font-bold tracking-widest transition-all hover:opacity-90">
                    Shop Now
                  </button>
                </div>
              </div>
            </section>

            {/* CURATED GRID */}
            <section id="products-grid" className="space-y-6">
              <div className="border-b border-neutral-200 pb-4 flex justify-between items-end">
                <div>
                  <h3 className="text-2xl font-black tracking-tight text-neutral-950 uppercase font-sans">Our Products</h3>
                  <p className="text-neutral-500 text-xs">{storeConfig.tagline || "Discover our curated collection."}</p>
                </div>
                <span className="text-xs font-mono font-bold text-neutral-400 uppercase tracking-widest">{storeConfig.category || "Store"}</span>
              </div>

              {activeProducts.length === 0 ? (
                <div className="text-center py-20 bg-white border border-[#EBECE6] rounded-3xl">
                  <ShoppingBag className="mx-auto text-neutral-300 mb-2" size={36} />
                  <p className="text-xs font-mono text-neutral-400 uppercase tracking-widest">Your storefront currently has no active products.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                  {activeProducts.map((p) => {
                    const cartItemCount = cart.find(c => c.product.id === p.id)?.quantity || 0;
                    return (
                      <div key={p.id} className="bg-white border border-[#EDECE7] p-4 rounded-3xl flex flex-col justify-between group hover:shadow-lg transition-all">
                        <div>
                          <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-neutral-100 relative mb-4">
                            {p.image && (p.image.startsWith("http") || p.image.startsWith("/") || p.image.startsWith("data:")) ? (
                              <img src={p.image} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt={p.name} referrerPolicy="no-referrer" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-4xl bg-neutral-150">{p.image || "👜"}</div>
                            )}

                            {p.stock <= 3 && p.stock > 0 && (
                              <span className="absolute top-3 left-3 bg-red-600 text-white text-[9px] font-mono font-bold tracking-widest px-2 py-1 rounded">
                                Only {p.stock} Left
                              </span>
                            )}
                            {p.stock === 0 && (
                              <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                                <span className="bg-neutral-950 text-white text-[10px] font-mono tracking-widest px-4 py-1.5 uppercase font-bold rounded">Sold Out</span>
                              </div>
                            )}
                          </div>

                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <span className="text-[9px] text-neutral-400 font-mono tracking-widest uppercase">{p.category || "LUXURY"}</span>
                              <h4 className="font-bold text-neutral-900 text-base font-sans mt-0.5 transition-colors group-hover:opacity-80">{p.name}</h4>
                            </div>
                            <span className="font-mono text-base font-black shrink-0" style={{ color: currentTheme.accentColor }}>₦{p.price.toLocaleString()}</span>
                          </div>
                          <p className="text-neutral-500 text-xs italic mt-2 line-clamp-2">{p.description}</p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-[#F0EFEB]">
                          <button
                            onClick={() => addToCart(p)}
                            disabled={p.stock === 0}
                            style={p.stock !== 0 && cartItemCount === 0 ? currentTheme.primaryBtnStyle : undefined}
                            className={`w-full py-2.5 rounded-xl text-[10px] font-mono font-bold tracking-wider uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                              p.stock === 0
                                ? "bg-neutral-100 text-neutral-400 cursor-not-allowed"
                                : cartItemCount > 0
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : ""
                            }`}
                          >
                            <ShoppingBag size={11} />
                            <span>{p.stock === 0 ? "Unavailable" : cartItemCount > 0 ? `In Bag (${cartItemCount})` : "Add to Shopping Bag"}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: SHOPPING BAG (CART) - SCREEN 3 COMPLIANCE */}
        {activeTab === "cart" && (
          <div className="animate-fade-in space-y-8" id="shopping-bag-view">
            <div>
              <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight text-neutral-950 uppercase font-sans">
                Your Shopping Bag
              </h2>
              <p className="text-neutral-500 text-xs md:text-sm max-w-xl mt-2 font-serif italic">
                Refined selections curated for the modern African elite. Review your luxury items before proceeding to our secure checkout.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              {/* Cart List Column */}
              <div className="lg:col-span-8 space-y-6">
                {cart.length === 0 ? (
                  <div className="bg-white border border-[#EDECE7] rounded-3xl p-12 text-center text-neutral-400 shadow-xs">
                    <ShoppingBag size={48} className="mx-auto mb-4 text-[#EDECE7]" />
                    <p className="text-sm font-semibold mb-3 font-mono tracking-widest uppercase">Your shopping bag is completely empty</p>
                    <button onClick={() => setActiveTab("catalog")} className="text-xs bg-neutral-950 text-white hover:bg-neutral-800 px-6 py-2.5 rounded-xl font-mono tracking-widest uppercase">
                      Continue Shopping
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {cart.map((item) => (
                      <div key={item.product.id} className="bg-white border border-[#EBECE6] p-6 rounded-3xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5">
                        <div className="flex items-center gap-4 min-w-0">
                          {/* Image frame */}
                          <div className="w-20 h-24 rounded-2xl bg-[#FAF9F5] border border-neutral-200/40 overflow-hidden shrink-0">
                            {item.product.image && (item.product.image.startsWith("http") || item.product.image.startsWith("/") || item.product.image.startsWith("data:")) ? (
                              <img src={item.product.image} className="w-full h-full object-cover" alt={item.product.name} />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-4xl">{item.product.image || "👜"}</div>
                            )}
                          </div>
                          {/* Title and Specs details */}
                          <div className="min-w-0">
                            <span className="text-[9px] font-bold tracking-widest uppercase block" style={{ color: currentTheme.accentColor }}>{item.product.category.toUpperCase()}</span>
                            <h4 className="text-[17px] font-bold text-neutral-950 font-sans mt-0.5 truncate">{item.product.name}</h4>
                            <span className="text-xs text-neutral-400 font-mono block mt-1">
                              Size: {item.size || "M"} | Color: {item.color || "Obsidian"}
                            </span>

                            {/* Quantity controls matching Image 3 layout */}
                            <div className="flex items-center gap-4 mt-3">
                              <div className="flex items-center border border-[#EDECE7] bg-[#FBFBFA] rounded-xl overflow-hidden font-mono text-xs">
                                <button onClick={() => updateCartQuantity(item.product.id, -1)} className="px-3 py-1 text-neutral-500 hover:bg-neutral-100 font-bold cursor-pointer">-</button>
                                <span className="px-3 font-extrabold text-[#111]">{item.quantity}</span>
                                <button onClick={() => updateCartQuantity(item.product.id, 1)} className="px-3 py-1 text-neutral-500 hover:bg-neutral-100 font-bold cursor-pointer">+</button>
                              </div>
                              <button onClick={() => removeFromCart(item.product.id)} className="text-neutral-400 hover:text-red-600 text-[10px] font-bold tracking-wider uppercase flex items-center gap-1 cursor-pointer">
                                <Trash2 size={12} />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Price line */}
                        <div className="text-right shrink-0">
                          <span className="font-mono text-lg font-black text-neutral-950">
                            ₦{(item.product.price * item.quantity).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                    
                    {/* Back Link */}
                    <button onClick={() => setActiveTab("catalog")} className="inline-flex items-center gap-2 text-xs font-bold text-neutral-950 hover:underline pt-4">
                      <ArrowLeft size={12} />
                      <span>Continue Shopping</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Order Summary Form Sheet Column */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-white border border-[#EBECE6] rounded-[2rem] p-6 shadow-xs space-y-6">
                  <h3 className="text-lg font-bold text-neutral-950 border-b border-neutral-100 pb-3 font-sans uppercase">
                    Order Summary
                  </h3>

                  <div className="space-y-3 font-mono text-xs text-neutral-600">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-bold text-neutral-950">₦{subtotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Estimated Shipping</span>
                      <span className="font-bold text-neutral-950">₦{shippingFee.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tax (VAT 7.5%)</span>
                      <span className="font-bold text-neutral-950">₦{taxAmount.toLocaleString()}</span>
                    </div>
                    {isPromoApplied && (
                      <div className="flex justify-between text-emerald-600 font-semibold">
                        <span>Discount (Promo 10%)</span>
                        <span>-₦{discountAmount.toLocaleString()}</span>
                      </div>
                    )}

                    <div className="border-t border-neutral-100 pt-4 mt-4 text-neutral-950 flex flex-col">
                      <div className="flex justify-between items-baseline">
                        <span className="font-sans text-sm font-semibold uppercase">Total</span>
                        <span className="font-mono text-2xl font-black text-[#B35412]">
                          ₦{totalAmount.toLocaleString()}
                        </span>
                      </div>
                      <span className="text-[10px] text-neutral-400 font-sans mt-1">Inclusive of all local duties</span>
                    </div>
                  </div>

                  <button
                    onClick={handleProceedCartToLocation}
                    disabled={cart.length === 0}
                    className={`w-full py-4 rounded-xl text-xs uppercase tracking-widest font-mono font-black transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer ${
                      cart.length === 0
                        ? "bg-neutral-200 text-neutral-400 cursor-not-allowed border-transparent"
                        : "bg-[#B35412] text-white hover:bg-[#8F3F0B]"
                    }`}
                  >
                    <ShieldCheck size={14} />
                    <span>Proceed to Checkout</span>
                  </button>

                  <div className="space-y-2 border-t border-neutral-100 pt-4 text-[11px] text-neutral-500 font-semibold uppercase tracking-wider">
                    <p className="flex items-center gap-2">
                      <ShieldCheck size={14} className="text-emerald-500" />
                      <span>Secure Payment via GTCO & Squad</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Truck size={14} className="text-amber-500" />
                      <span>Express Delivery to Lagos & Abuja</span>
                    </p>
                  </div>
                </div>

                {/* Promo Code Block */}
                <div className="border border-dashed border-neutral-300 rounded-[2rem] p-6 text-xs bg-[#FAF9F5]">
                  <button 
                    onClick={() => setIsPromoCollapsed(!isPromoCollapsed)}
                    className="w-full flex justify-between items-center text-left font-bold tracking-wider uppercase text-neutral-900 focus:outline-hidden"
                  >
                    <span>Have a promo code?</span>
                    <span className="text-sm font-black">{isPromoCollapsed ? "+" : "-"}</span>
                  </button>
                  
                  {!isPromoCollapsed && (
                    <div className="mt-3.5 flex gap-2 animate-fade-in">
                      <input 
                        type="text" 
                        value={promoCode} 
                        onChange={(e) => setPromoCode(e.target.value)} 
                        placeholder="e.g. LUXURY10" 
                        className="flex-1 bg-white border border-neutral-200 rounded-lg px-3 py-2 text-xs focus:outline-hidden uppercase font-mono"
                      />
                      <button onClick={applyPromoCodeClick} className="bg-neutral-950 text-white hover:bg-neutral-800 px-4 py-2 text-[10px] font-mono tracking-widest uppercase font-bold rounded-lg shrink-0">
                        Apply
                      </button>
                    </div>
                  )}
                  <p className="text-[10px] text-neutral-400 mt-2 font-mono">Use 'luxury10' for simulated discount.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: LOCATION DETAILS - SCREEN 4 COMPLIANCE */}
        {activeTab === "checkout_location" && (
          <div className="animate-fade-in space-y-8" id="checkout-location-view">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight text-neutral-950 uppercase font-sans">
                Your Shopping Bag
              </h2>
              <span className="text-[10px] font-mono tracking-widest uppercase text-neutral-400 block mt-1">Checkout Step 1 of 3</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              {/* Form entries frame LHS */}
              <div className="lg:col-span-8 bg-white border border-[#EBECE6] rounded-[2rem] p-8 space-y-6">
                <div className="border-b border-neutral-100 pb-3 mb-2 flex items-center justify-between">
                  <span className="text-xs font-mono font-extrabold text-[#B35412] tracking-wider uppercase block">
                    <span className="bg-[#B35412]/10 px-2 py-1 rounded-md text-[#B35412] mr-1.5 font-bold">01</span>
                    Shipping Details
                  </span>
                  <button onClick={() => setActiveTab("cart")} className="text-xs text-neutral-400 hover:text-black">Modify Bag</button>
                </div>

                <form onSubmit={handleProceedToPaymentMethod} className="space-y-4 text-xs font-mono" id="location-step-form">
                  <div>
                    <label className="text-neutral-500 text-[10px] uppercase font-bold tracking-widest block mb-1">Email Address</label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                      <input 
                        type="email" 
                        required 
                        value={emailAddress} 
                        onChange={(e) => setEmailAddress(e.target.value)} 
                        placeholder="email@example.com" 
                        className="w-full bg-[#FAF9F5] border border-neutral-200 rounded-xl py-3 pl-10 pr-4 text-xs tracking-wider focus:outline-hidden focus:border-[#B35412] focus:bg-white text-neutral-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-neutral-500 text-[10px] uppercase font-bold tracking-widest block mb-1">First Name</label>
                      <input 
                        type="text" 
                        required 
                        value={firstName} 
                        onChange={(e) => setFirstName(e.target.value)} 
                        placeholder="e.g. Akin" 
                        className="w-full bg-[#FAF9F5] border border-neutral-200 rounded-xl py-3 px-4 text-xs tracking-wider focus:outline-hidden focus:border-[#B35412] focus:bg-white text-neutral-900"
                      />
                    </div>
                    <div>
                      <label className="text-neutral-500 text-[10px] uppercase font-bold tracking-widest block mb-1">Last Name</label>
                      <input 
                        type="text" 
                        required 
                        value={lastName} 
                        onChange={(e) => setLastName(e.target.value)} 
                        placeholder="e.g. Adesola" 
                        className="w-full bg-[#FAF9F5] border border-neutral-200 rounded-xl py-3 px-4 text-xs tracking-wider focus:outline-hidden focus:border-[#B35412] focus:bg-white text-neutral-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-neutral-500 text-[10px] uppercase font-bold tracking-widest block mb-1">Shipping Address</label>
                    <div className="relative">
                      <MapPin size={15} className="absolute left-3.5 top-14 -translate-y-1/2 text-neutral-400" />
                      <textarea 
                        required 
                        value={shippingAddress} 
                        onChange={(e) => setShippingAddress(e.target.value)} 
                        placeholder="e.g. Akin Adesola St, Victoria Island" 
                        rows={3}
                        className="w-full bg-[#FAF9F5] border border-neutral-200 rounded-xl py-3 pl-10 pr-4 text-xs tracking-wider focus:outline-hidden focus:border-[#B35412] focus:bg-white text-neutral-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="text-neutral-500 text-[10px] uppercase font-bold tracking-widest block mb-1">City</label>
                      <input 
                        type="text" 
                        required 
                        value={city} 
                        onChange={(e) => setCity(e.target.value)} 
                        placeholder="e.g. Victoria Island, Lagos" 
                        className="w-full bg-[#FAF9F5] border border-neutral-200 rounded-xl py-3 px-4 text-xs tracking-wider focus:outline-hidden focus:border-[#B35412] focus:bg-white text-neutral-900"
                      />
                    </div>
                    <div>
                      <label className="text-neutral-500 text-[10px] uppercase font-bold tracking-widest block mb-1">Postal Code</label>
                      <input 
                        type="text" 
                        value={postalCode} 
                        onChange={(e) => setPostalCode(e.target.value)} 
                        placeholder="e.g. 101241" 
                        className="w-full bg-[#FAF9F5] border border-neutral-200 rounded-xl py-3 px-4 text-xs tracking-wider focus:outline-hidden focus:border-[#B35412] focus:bg-white text-neutral-900 animate-pulse font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-neutral-500 text-[10px] uppercase font-bold tracking-widest block mb-1">Contact Phone</label>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                      <input 
                        type="tel" 
                        required 
                        value={customerPhone} 
                        onChange={(e) => setCustomerPhone(e.target.value)} 
                        placeholder="e.g. +234 812 345 6789" 
                        className="w-full bg-[#FAF9F5] border border-neutral-200 rounded-xl py-3 pl-10 pr-4 text-xs tracking-wider focus:outline-hidden focus:border-[#B35412] focus:bg-white text-neutral-900"
                      />
                    </div>
                  </div>

                  <div className="pt-4 flex flex-col md:flex-row gap-4 justify-between items-center">
                    <button type="button" onClick={() => setActiveTab("cart")} className="text-neutral-500 hover:text-black font-semibold flex items-center gap-1.5">
                      <ArrowLeft size={13} />
                      <span>Back to Shopping Bag</span>
                    </button>

                    <button 
                      type="submit"
                      style={currentTheme.primaryBtnStyle}
                      className="px-8 py-4 rounded-xl text-xs uppercase tracking-widest font-black transition-all shadow-md w-full md:w-auto hover:opacity-90"
                    >
                      Continue to Payment
                    </button>
                  </div>
                </form>
              </div>

              {/* Order summary RHS list with images matches Screen 4 */}
              <div className="lg:col-span-4 bg-white border border-[#EBECE6] rounded-[2rem] p-6 space-y-6 shadow-xs">
                <h3 className="text-lg font-bold text-neutral-950 border-b border-neutral-100 pb-3 font-sans uppercase">
                  Order Summary
                </h3>

                <div className="space-y-4 max-h-[220px] overflow-y-auto pr-2 divide-y divide-neutral-100 font-mono">
                  {cart.map((item, idx) => (
                    <div key={item.product.id} className={`flex items-center justify-between gap-3 ${idx > 0 ? "pt-3" : ""}`}>
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-14 bg-[#FAF9F5] border rounded-lg overflow-hidden shrink-0">
                          {item.product.image && (item.product.image.startsWith("http") || item.product.image.startsWith("/") || item.product.image.startsWith("data:")) ? (
                            <img src={item.product.image} className="w-full h-full object-cover" alt="" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xl">{item.product.image || "🎒"}</div>
                          )}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-neutral-950 font-sans line-clamp-1">{item.product.name}</h4>
                          <span className="text-[10px] text-neutral-400">Qty: {item.quantity} | {item.size || "M"}</span>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-neutral-700">₦{(item.product.price * item.quantity).toLocaleString()}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 font-mono text-xs text-neutral-600 border-t border-neutral-100 pt-4">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-bold text-neutral-950">₦{subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping</span>
                    <span className="font-bold text-[#B35412] uppercase text-[10px]">Complimentary</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax</span>
                    <span className="font-bold text-neutral-950">₦{taxAmount.toLocaleString()}</span>
                  </div>
                  {isPromoApplied && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount</span>
                      <span>-₦{discountAmount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="border-t border-neutral-100 pt-3 mt-3 flex justify-between items-baseline text-neutral-950">
                    <span className="font-sans text-sm font-semibold uppercase">Total</span>
                    <span className="text-xl font-black text-[#B35412]">
                      ₦{totalAmount.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* TAB 4: PAYMENT METHODS - SCREEN 5 COMPLIANCE */}
        {activeTab === "checkout_payment" && (
          <div className="animate-fade-in space-y-8 max-w-2xl mx-auto" id="checkout-payment-methods">
            <div className="text-center space-y-2">
              <span className="text-[9px] font-mono tracking-widest text-neutral-400 bg-neutral-100 px-3 py-1 rounded-full uppercase font-bold">Secure Checkout</span>
              <h2 className="text-3xl md:text-4xl font-black text-neutral-950 tracking-tight font-sans uppercase">
                Payment Methods
              </h2>
              <p className="text-neutral-500 text-xs md:text-sm italic font-serif max-w-md mx-auto">
                Choose your preferred way to pay for your luxury selections.
              </p>
            </div>

            <div className="space-y-5">
              
              {/* Card option: Recommended */}
              <div 
                onClick={() => setPaymentMethod("card")}
                className={`bg-white border rounded-3xl p-6 flex justify-between items-center cursor-pointer transition-all ${
                  paymentMethod === "card" 
                    ? "border-[#B35412] ring-1 ring-[#B35412] bg-[#FAF9F5]" 
                    : "border-neutral-200 hover:border-neutral-300"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-[#B35412]/5 flex items-center justify-center text-[#B35412] shrink-0">
                    <ShoppingBag size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-neutral-950 font-sans tracking-tight">Card Payment</span>
                      <span className="bg-[#B35412]/10 text-[#B35412] text-[8px] font-mono tracking-wider font-extrabold uppercase px-2 py-0.5 rounded">RECOMMENDED</span>
                    </div>
                    <p className="text-neutral-500 text-xs font-mono mt-1">Powered by Squad & Securely processed by GTCO.</p>
                    <div className="flex items-center gap-2 mt-3 text-[9px] font-mono text-neutral-400 uppercase tracking-widest font-bold">
                      <span className="bg-[#FAF9F5] border px-2 py-0.5 rounded">VISA</span>
                      <span className="bg-[#FAF9F5] border px-2 py-0.5 rounded">MASTER</span>
                      <span className="bg-[#FAF9F5] border px-2 py-0.5 rounded">VERVE</span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 flex items-center justify-center">
                  <div className={`w-5.5 h-5.5 rounded-full border flex items-center justify-center ${
                    paymentMethod === "card" ? "border-[#B35412]" : "border-neutral-300"
                  }`}>
                    {paymentMethod === "card" && <div className="w-2.5 h-2.5 bg-[#B35412] rounded-full"></div>}
                  </div>
                </div>
              </div>

              {/* Bank Transfer option */}
              <div 
                onClick={() => setPaymentMethod("transfer")}
                className={`bg-white border rounded-3xl p-6 flex justify-between items-center cursor-pointer transition-all ${
                  paymentMethod === "transfer" 
                    ? "border-[#B35412] ring-1 ring-[#B35412] bg-[#FAF9F5]" 
                    : "border-neutral-200 hover:border-neutral-300"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 shrink-0">
                    <Landmark size={18} />
                  </div>
                  <div>
                    <span className="font-bold text-neutral-950 font-sans tracking-tight">Bank Transfer</span>
                    <p className="text-neutral-500 text-xs font-mono mt-1">Instant confirmation via GTCO Merchant Services.</p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center justify-center">
                  <div className={`w-5.5 h-5.5 rounded-full border flex items-center justify-center ${
                    paymentMethod === "transfer" ? "border-[#B35412]" : "border-neutral-300"
                  }`}>
                    {paymentMethod === "transfer" && <div className="w-2.5 h-2.5 bg-[#B35412] rounded-full"></div>}
                  </div>
                </div>
              </div>

              {/* Cash On Delivery option */}
              <div 
                onClick={() => setPaymentMethod("delivery")}
                className={`bg-white border rounded-3xl p-6 flex justify-between items-center cursor-pointer transition-all ${
                  paymentMethod === "delivery" 
                    ? "border-[#B35412] ring-1 ring-[#B35412] bg-[#FAF9F5]" 
                    : "border-neutral-200 hover:border-neutral-300"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 shrink-0">
                    <Truck size={18} />
                  </div>
                  <div>
                    <span className="font-bold text-neutral-950 font-sans tracking-tight">Pay on Delivery</span>
                    <p className="text-neutral-500 text-xs font-mono mt-1">Available for Lagos & Abuja orders only.</p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center justify-center">
                  <div className={`w-5.5 h-5.5 rounded-full border flex items-center justify-center ${
                    paymentMethod === "delivery" ? "border-[#B35412]" : "border-neutral-300"
                  }`}>
                    {paymentMethod === "delivery" && <div className="w-2.5 h-2.5 bg-[#B35412] rounded-full"></div>}
                  </div>
                </div>
              </div>

              {/* Secure lock encryption frame */}
              <div className="bg-[#FAF9F5] border border-neutral-200/50 rounded-2xl p-6 font-sans">
                <div className="flex gap-3">
                  <ShieldCheck size={20} className="text-[#B35412] shrink-0 mt-0.5" />
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-bold text-neutral-900 text-xs uppercase tracking-wider">Encrypted Connection</h4>
                      <p className="text-neutral-400 text-xs mt-1 leading-relaxed">
                        Your security is our priority. Every transaction is protected by bank-grade 256-bit SSL encryption and monitored by the GTCO Fraud Prevention team.
                      </p>
                    </div>
                    <div className="flex items-center gap-12 text-[10px] font-mono pr-4 uppercase text-neutral-400">
                      <div>
                        <span className="block text-[8px] text-neutral-400">PROCESSED BY</span>
                        <span className="font-extrabold text-[#111] text-xs">GTCO</span>
                      </div>
                      <div>
                        <span className="block text-[8px] text-neutral-400">POWERED BY</span>
                        <span className="font-extrabold text-[#111] text-xs">SQUAD</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Buttons */}
              <div className="pt-6 space-y-4 text-center">
                <button
                  onClick={handleProcessSelectedPayment}
                  disabled={paymentLoading}
                  className="w-full py-4 bg-[#B35412] hover:bg-[#8F3F0B] text-white font-black uppercase text-xs tracking-widest font-mono rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                  id="submit-payment-btn"
                >
                  {paymentLoading ? "Contacting Payment Network..." : "Continue to Payment →"}
                </button>

                <button 
                  onClick={() => setActiveTab("checkout_location")}
                  className="text-neutral-400 hover:text-black text-xs font-bold block mx-auto underline mt-2"
                >
                  ‹ Back to Shipping Information
                </button>
              </div>

            </div>
          </div>
        )}

        {/* TAB 5: BANK TRANSFER SECURE DETAILS - SCREEN 6 COMPLIANCE */}
        {activeTab === "checkout_bank_transfer" && (
          <div className="animate-fade-in space-y-8" id="checkout-bank-transfer-details">
            {/* Progress Stepper chart */}
            <div className="max-w-xl mx-auto flex items-center justify-between text-xs font-mono font-bold text-neutral-400 tracking-wider uppercase border-b pb-4">
              <div className="flex items-center gap-1 text-[#B35412]">
                <span className="w-5 h-5 rounded-full bg-[#B35412]/10 text-[#B35412] flex items-center justify-center font-bold text-[10px]">✓</span>
                <span>Shipping</span>
              </div>
              <div className="w-12 h-[2px] bg-[#B35412]" />
              <div className="flex items-center gap-1.5 text-[#B35412]">
                <span className="w-5 h-5 rounded-full bg-[#B35412] text-white flex items-center justify-center font-bold text-[10px]">2</span>
                <span className="text-neutral-900 border-b border-neutral-900">Payment</span>
              </div>
              <div className="w-12 h-[2px] bg-neutral-200" />
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-neutral-100 text-neutral-400 flex items-center justify-center font-bold text-[10px]">3</span>
                <span>Review</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              
              {/* Product and Shoot card column LHS */}
              <div className="lg:col-span-4 flex flex-col justify-between gap-6">
                <div className="bg-white border border-[#EBECE6] rounded-[2rem] p-6 shadow-xs space-y-4">
                  <h3 className="text-sm font-bold text-neutral-950 uppercase border-b pb-2 font-mono">Invoice Summary</h3>
                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-neutral-400">Total Goods Invoice</span>
                      <span className="font-bold">₦{subtotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-400">Shipping Standard</span>
                      <span className="font-bold">₦{shippingFee.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between border-t border-neutral-100 pt-3 mt-3 text-sm font-extrabold text-[#B35412]">
                      <span className="font-sans font-bold">Total Amount</span>
                      <span>₦{totalAmount.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Highly beautiful contextual fashion photo card matching mockup */}
                <div className="bg-neutral-900 text-white rounded-[2rem] overflow-hidden relative aspect-[3/4] p-6 flex flex-col justify-end min-h-[280px]">
                  <div className="absolute inset-0 bg-cover bg-center opacity-65 brightness-90 bg-top" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=500&auto=format&fit=crop&q=80')" }}></div>
                  <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black via-black/85 to-transparent"></div>
                  
                  <blockquote className="relative z-10 space-y-2">
                    <p className="text-xs md:text-sm italic font-serif leading-relaxed text-neutral-100 opacity-95">
                      "Modern African Banking—a style that is culturally resonant but technically world-class."
                    </p>
                    <cite className="block text-[8px] font-mono tracking-widest text-[#B35412] uppercase font-bold">— Brand Ethos Selection</cite>
                  </blockquote>
                </div>
              </div>

              {/* Core Account Details Panel RHS matches Screen 6 */}
              <div className="lg:col-span-8 bg-white border border-[#EBECE6] rounded-[2rem] p-8 space-y-6 shadow-xs">
                <div>
                  <h3 className="text-2xl font-black text-neutral-950 font-sans uppercase">
                    Bank Transfer Details
                  </h3>
                  <p className="text-neutral-500 text-xs font-mono mt-1">
                    Transfer the exact amount to our secure merchant account to complete your purchase.
                  </p>
                </div>

                {/* Orange-accented Beneficiary Card */}
                <div className="bg-[#FAF9F5] border border-neutral-200/60 rounded-2xl p-6 relative font-mono space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-wider block">Beneficiary</span>
                      <span className="font-bold text-neutral-950 font-sans mt-0.5 block">{storeConfig.name || "GT Store360"}</span>
                    </div>

                    <div>
                      <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-wider block mb-1">Bank Name</span>
                      <div className="flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded bg-red-600 font-extrabold text-[10px] text-white flex items-center justify-center font-mono shrink-0 shadow-xs">GT</span>
                        <span className="font-bold text-neutral-950 text-xs">GTBank</span>
                      </div>
                    </div>
                  </div>

                  {/* Account key frame */}
                  <div className="border-t border-neutral-200/40 pt-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                    <div>
                      <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-wider block">Account Number</span>
                      <span className="text-3xl font-black tracking-tight text-[#B35412] block select-all font-mono mt-0.5">
                        0429485721
                      </span>
                    </div>

                    <button 
                      onClick={handleCopyAccountNum}
                      className="px-4 py-2 bg-white hover:bg-neutral-50 border border-neutral-300 rounded-full font-mono text-[9px] uppercase font-bold tracking-widest text-neutral-700 flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                    >
                      {copiedAccount ? (
                        <>
                          <Check size={11} className="text-emerald-500" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={11} />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Timeline Warnings */}
                <div className="space-y-4 text-xs tracking-wide">
                  <div className="flex gap-3">
                    <div className="w-7 h-7 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 font-mono">i</div>
                    <div className="space-y-0.5">
                      <h4 className="font-bold text-neutral-950">Payment Confirmation</h4>
                      <p className="text-neutral-500 leading-relaxed text-[11px]">
                        Transfers are usually processed within 5-10 minutes. Please keep your transaction receipt for verification.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="w-7 h-7 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 font-mono">✓</div>
                    <div className="space-y-0.5">
                      <h4 className="font-bold text-neutral-950">Securely Processed</h4>
                      <p className="text-neutral-500 leading-relaxed text-[11px]">
                        Your transaction is encrypted and secured by GTCO & Squad's global fintech infrastructure.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Authorization Buttons */}
                <div className="pt-4 space-y-3">
                  <button
                    onClick={triggerPaymentGatewaySymmetric}
                    disabled={paymentLoading}
                    className="w-full py-4 bg-[#B35412] hover:bg-[#8F3F0B] text-white font-black uppercase text-xs tracking-widest font-mono rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {paymentLoading ? (
                      <span>Verifying transfer credit notice...</span>
                    ) : (
                      <>
                        <span>Confirm Transfer →</span>
                      </>
                    )}
                  </button>

                  <button 
                    onClick={() => setActiveTab("checkout_payment")}
                    className="w-full py-3 bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-700 tracking-wider text-[10px] uppercase font-bold rounded-xl transition-all cursor-pointer block text-center"
                  >
                    Change Payment Method
                  </button>
                </div>

                {/* Trust bar logo anchors */}
                <div className="flex items-center justify-center gap-8 pt-6 border-t font-mono text-[9px] text-neutral-400 font-bold uppercase tracking-widest text-center">
                  <span>🛡️ Squad Secure</span>
                  <span>🛡️ PCI-DSS Compliant</span>
                  <span>🛡️ GTCO PLC</span>
                </div>

              </div>

            </div>
          </div>
        )}

        {/* TAB 6: RECEIPT CONFIRMATION - SCREEN 2 COMPLIANCE */}
        {activeTab === "receipt" && completedOrder && (
          <div className="animate-fade-in space-y-12 max-w-2xl mx-auto" id="purchase-receipt-view">
            
            {/* Header Success icons matches Image 2 exactly */}
            <div className="text-center space-y-3">
              <div className="w-14 h-14 bg-[#B35412] text-white rounded-full flex items-center justify-center mx-auto shadow-lg animate-bounce transform border border-white">
                <Check size={28} className="stroke-[3px]" />
              </div>
              <h2 className="text-3xl md:text-4xl font-black text-neutral-950 font-sans tracking-tight uppercase">
                Payment Successful
              </h2>
              <p className="text-neutral-500 text-xs md:text-sm font-serif italic max-w-sm mx-auto">
                Thank you for your purchase. Your exquisite taste is being prepared for delivery.
              </p>
            </div>

            {/* Metrics card table row divisions */}
            <div className="bg-white border border-[#EBECE6] rounded-[2rem] overflow-hidden shadow-xs grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-neutral-150 font-sans">
              
              {/* Left Cell */}
              <div className="p-8 space-y-6">
                <div>
                  <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-widest font-mono block">Order Reference</span>
                  <span className="text-2xl font-black text-neutral-950 tracking-tight block mt-1 font-mono">{completedOrder.id}</span>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-widest font-mono block">Amount Paid</span>
                  <span className="text-2xl font-black text-[#B35412] tracking-tight block mt-1 font-mono">₦{completedOrder.total.toLocaleString()}</span>
                </div>
              </div>

              {/* Right Cell */}
              <div className="p-8 space-y-6 bg-[#FAF9F5]/40 text-xs">
                <div className="flex gap-3">
                  <Mail size={16} className="text-[#B35412] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-neutral-950 font-sans uppercase tracking-tight">Confirmation Sent</h4>
                    <p className="text-neutral-400 mt-1 leading-normal">A receipt has been sent to your registered email address.</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Truck size={16} className="text-amber-500" />
                  <div>
                    <h4 className="font-bold text-neutral-950 font-sans uppercase tracking-tight">Estimated Delivery</h4>
                    <p className="text-neutral-400 mt-1 leading-normal">Your order will arrive within 3-5 business days.</p>
                  </div>
                </div>
              </div>

            </div>

            {/* Pairs Beautifully custom jewelry cross sell table row: matches Image 2 exactly */}
            <div className="space-y-6" id="victory-cross-sell">
              <h3 className="text-lg font-bold text-neutral-950 tracking-tight font-sans uppercase">
                Pairs beautifully with...
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {pairingItems.map((pi) => (
                  <div key={pi.id} className="bg-white border border-neutral-200/60 p-4 rounded-3xl flex flex-col justify-between group hover:shadow-md transition-all">
                    <div>
                      <div className="aspect-square w-full bg-[#FAF9F5] rounded-2xl overflow-hidden mb-3 border">
                        <img src={pi.image} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-550" alt={pi.name} />
                      </div>
                      <span className="text-[8px] font-mono tracking-widest text-neutral-400 uppercase block">{pi.category}</span>
                      <h4 className="font-bold text-neutral-900 text-xs font-sans mt-0.5">{pi.name}</h4>
                    </div>

                    <div className="flex justify-between items-center mt-3 pt-2 border-t border-neutral-100">
                      <span className="font-mono text-xs font-black text-[#B35412]">₦{pi.price.toLocaleString()}</span>
                      <button 
                        onClick={() => {
                          const associatedProduct: Product = {
                            id: pi.id,
                            name: pi.name,
                            price: pi.price,
                            image: pi.image,
                            category: pi.category,
                            description: "Exquisite paired addition.",
                            stock: 30,
                            isActive: true
                          };
                          addToCart(associatedProduct);
                          alert(`${pi.name} added to your Shopping Bag!`);
                          setActiveTab("cart");
                        }} 
                        className="text-[10px] font-bold text-[#B35412] hover:underline uppercase tracking-widest font-mono"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Navigation buttons Matches Success flow */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8 border-t border-neutral-200">
              <button
                onClick={() => triggerTrackOrder(completedOrder.id)}
                className="px-8 py-3.5 bg-[#B35412] hover:bg-[#8F3F0B] text-white font-mono font-black text-xs tracking-widest uppercase rounded-xl shadow-md transition-all cursor-pointer min-w-[200px]"
                id="receipt-track-order-btn"
              >
                Track My Order
              </button>

              <button
                onClick={resetAllStorefront}
                className="px-8 py-3.5 bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-950 font-mono font-bold text-xs tracking-widest uppercase rounded-xl transition-all cursor-pointer min-w-[200px]"
              >
                Continue Shopping
              </button>
            </div>

          </div>
        )}

        {/* TAB 7: INTEGRATED ORDER TRACKING - SCREEN 1 COMPLIANCE */}
        {activeTab === "tracking" && (
          <div className="animate-fade-in space-y-8" id="order-tracking-view">
            <div>
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-neutral-950 uppercase font-sans">
                Track Your Style
              </h2>
              {activeTrackedOrder ? (
                <span className="inline-block mt-2 font-mono text-xs text-[#B35412] bg-[#B35412]/10 px-3 py-1 rounded-full font-bold uppercase tracking-wider">
                  Order ID: {activeTrackedOrder.id}
                </span>
              ) : (
                <span className="inline-block mt-2 font-mono text-xs text-neutral-400 font-bold uppercase tracking-wider">
                  Enter order number to search below
                </span>
              )}
            </div>

            {/* Tracking search bar frame Matches Image 1 */}
            <form onSubmit={handleTrackQuery} className="bg-white border rounded-[2rem] p-5 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch max-w-4xl">
              <div className="flex-1 relative flex items-center">
                <Search size={16} className="absolute left-4 text-neutral-400" />
                <input 
                  type="text" 
                  value={searchTrackingNumber}
                  onChange={(e) => setSearchTrackingNumber(e.target.value)}
                  placeholder="Enter tracking number (e.g., #LLX-99283-NG or #LL-92834-X02)" 
                  className="w-full bg-[#FAF9F5] border rounded-xl py-3 pl-11 pr-4 text-xs font-mono text-neutral-950 focus:outline-[#B35412]"
                />
              </div>
              <button 
                type="submit" 
                className="bg-[#B35412] hover:bg-[#8F3F0B] text-white px-8 py-3 text-xs uppercase tracking-widest font-mono font-black rounded-xl cursor-copy transition-all shrink-0"
              >
                Track Order
              </button>
            </form>

            {trackingError && (
              <div className="p-4 bg-red-50 text-red-600 rounded-2xl text-xs max-w-4xl font-mono text-center">
                {trackingError}
              </div>
            )}

            {/* When successfully tracked */}
            {activeTrackedOrder ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                
                {/* LHS Status column */}
                <div className="lg:col-span-5 space-y-6">
                  {/* Current status overview element */}
                  <div className="bg-white border border-neutral-200/60 rounded-3xl p-6 shadow-xs relative">
                    <div className="flex gap-4 items-start">
                      <div className="w-12 h-12 rounded-2xl bg-[#B35412]/10 text-[#B35412] flex items-center justify-center shrink-0">
                        <Truck size={22} />
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] text-neutral-400 font-mono tracking-widest uppercase block">Current Status</span>
                        <h4 className="text-xl font-bold text-neutral-950 font-sans uppercase">
                          {activeTrackedOrder.orderStatus === "dispatched" ? "In Transit" : activeTrackedOrder.orderStatus === "completed" ? "Delivered" : "Processing"}
                        </h4>
                        <p className="text-xs text-neutral-500 font-sans italic mt-1.5 block">
                          Estimated Delivery: <span className="font-sans font-bold text-neutral-800">{activeTrackedOrder.estimatedDelivery || "3-5 Business Days"}</span>
                        </p>
                      </div>
                    </div>

                    {/* Progress tracking bar */}
                    <div className="mt-4 h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-[#B35412] to-amber-500 rounded-full animate-pulse" 
                        style={{ 
                          width: activeTrackedOrder.orderStatus === "completed" 
                            ? "100%" 
                            : activeTrackedOrder.orderStatus === "dispatched" 
                            ? "70%" 
                            : "35%" 
                        }} 
                      />
                    </div>
                  </div>

                  {/* Vertical Journey updates trace timeline matching Screenshot 1 */}
                  <div className="bg-white border border-neutral-200/60 rounded-3xl p-6 shadow-xs space-y-4">
                    <h3 className="text-lg font-bold text-neutral-950 tracking-tight font-sans uppercase">
                      Journey Updates
                    </h3>

                    <div className="relative pl-6 space-y-8 border-l border-neutral-100 pt-2 text-xs font-mono font-medium">
                      {/* Delivered update: conditional styling */}
                      <div className="relative">
                        <div className={`absolute -left-[30px] top-0 w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          activeTrackedOrder.orderStatus === "completed" 
                            ? "bg-emerald-500 border-white text-white font-bold text-[8px]" 
                            : "bg-white border-neutral-200 text-neutral-300"
                        }`}>
                          {activeTrackedOrder.orderStatus === "completed" && "✓"}
                        </div>
                        <div className={activeTrackedOrder.orderStatus === "completed" ? "text-neutral-950" : "text-neutral-300"}>
                          <h4 className="font-bold">Delivered</h4>
                          <p className="text-[11px] mt-0.5 text-neutral-400 leading-normal font-sans">Awaiting arrival in Victoria Island</p>
                        </div>
                      </div>

                      {/* In Transit timeline update */}
                      <div className="relative">
                        <div className={`absolute -left-[30px] top-0.5 w-4 h-4 rounded-full border-2 bg-white ${
                          activeTrackedOrder.orderStatus === "dispatched" || activeTrackedOrder.orderStatus === "completed"
                            ? "border-[#B35412] bg-[#B35412]" 
                            : "border-neutral-200"
                        }`} />
                        <div className={activeTrackedOrder.orderStatus === "dispatched" || activeTrackedOrder.orderStatus === "completed" ? "text-neutral-950" : "text-neutral-300"}>
                          <h4 className="font-bold">In Transit</h4>
                          <p className="text-[11px] mt-0.5 text-neutral-400 leading-normal font-sans">Departed Sorting Center, Lagos Mainland</p>
                          <span className="text-[9px] text-[#B35412] block mt-1 font-mono">Oct 23, 10:45 AM</span>
                        </div>
                      </div>

                      {/* Processing update */}
                      <div className="relative">
                        <div className="absolute -left-[30px] top-0.5 w-4 h-4 rounded-full border-2 border-[#B35412] bg-[#B35412]" />
                        <div className="text-neutral-950">
                          <h4 className="font-bold">Processing</h4>
                          <p className="text-[11px] mt-0.5 text-neutral-400 leading-normal font-sans">Quality check completed at Warehouse</p>
                          <span className="text-[9px] text-[#B35412] block mt-1 font-mono">Oct 22, 02:15 PM</span>
                        </div>
                      </div>

                      {/* Order Placed update */}
                      <div className="relative">
                        <div className="absolute -left-[30px] top-0.5 w-4 h-4 rounded-full border-2 border-[#B35412] bg-[#B35412]" />
                        <div className="text-neutral-950">
                          <h4 className="font-bold">Order Placed</h4>
                          <p className="text-[11px] mt-0.5 text-neutral-400 leading-normal font-sans">Order successfully received</p>
                          <span className="text-[9px] text-[#B35412] block mt-1 font-mono">{activeTrackedOrder.createdAt || "Oct 22, 09:00 AM"}</span>
                        </div>
                      </div>

                    </div>
                  </div>
                </div>

                {/* RHS Columns for Package Content and Address Logs */}
                <div className="lg:col-span-7 space-y-6">
                  
                  {/* Package items grid matches center items stack in Image 1 */}
                  <div className="bg-white border border-neutral-200/60 rounded-3xl p-6 shadow-xs space-y-5">
                    <h3 className="text-lg font-bold text-neutral-950 tracking-tight font-sans uppercase">
                      Package Contents
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {activeTrackedOrder.items.map((item: any, itemIdx: number) => (
                        <div key={itemIdx} className="bg-[#FAF9F5]/40 border rounded-2xl p-4 flex gap-4">
                          <div className="w-16 h-20 rounded-xl bg-neutral-100 border overflow-hidden shrink-0">
                            {item.product.image && (item.product.image.startsWith("http") || item.product.image.startsWith("/") || item.product.image.startsWith("data:")) ? (
                              <img src={item.product.image} className="w-full h-full object-cover" alt="" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-2xl">{item.product.image || "👜"}</div>
                            )}
                          </div>
                          <div>
                            <h4 className="font-bold text-neutral-950 text-xs font-sans mt-0.5">{item.product.name}</h4>
                            <span className="text-[10px] font-mono text-neutral-400 block mt-1">
                              Size: {item.size || "42"} | Color: {item.color || "Obsidian"}
                            </span>
                            <span className="text-xs font-bold text-[#B35412] font-mono block mt-2">
                              ₦{item.product.price.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Delivery details matches bottom block from Image 1 */}
                  <div className="bg-white border border-neutral-200/60 rounded-3xl p-6 shadow-xs space-y-4">
                    <h3 className="text-lg font-bold text-neutral-950 tracking-tight font-sans uppercase">
                      Delivery Details
                    </h3>

                    <div className="space-y-4 text-xs font-mono">
                      <div className="flex gap-3">
                        <MapPin size={16} className="text-[#B35412] shrink-0 mt-0.5" />
                        <div>
                          <span className="text-[10px] text-neutral-400 font-bold block">Shipping Destination</span>
                          <span className="font-bold text-neutral-950 font-sans mt-0.5 block">{activeTrackedOrder.deliveryAddress}</span>
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <Phone size={16} className="text-[#B35412] shrink-0 mt-0.5" />
                        <div>
                          <span className="text-[10px] text-neutral-400 font-bold block">Recipient Mobile</span>
                          <span className="font-bold text-neutral-950 tracking-wide mt-0.5 block">{activeTrackedOrder.customerPhone || "+234 812 345 6789"}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>

              </div>
            ) : (
              // Empty selection page layout helper
              <div className="bg-white border rounded-[2rem] p-12 text-center text-neutral-400 shadow-xs max-w-4xl">
                <Search size={36} className="mx-auto mb-2 text-neutral-300" />
                <p className="text-sm font-semibold mb-2 font-mono uppercase tracking-widest text-[#111]">No Current Tracking selection selected</p>
                <div className="text-xs text-neutral-400 max-w-xs mx-auto leading-relaxed">
                  Enter order number like <span className="font-mono text-[#B35412] font-bold select-all">#LLX-99283-NG</span> or <span className="font-mono text-[#B35412] font-bold select-all">#LL-92834-X02</span> to view interactive delivery logs instantly.
                </div>
              </div>
            )}
          </div>
        )}

      </main>

      {/* RETAIL FOOTER BRAND DETAILS - MATCHES IMAGE OUTLINE */}
      <footer className="bg-white border-t border-[#EDECE7] p-8 text-xs font-mono text-neutral-500 text-center uppercase tracking-wide">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="space-y-1 text-center md:text-left">
            <h4 className="font-extrabold text-[#111] text-sm">{storeConfig.name || "GT Store360"}</h4>
            <p className="text-[9px] text-[#888] tracking-widest leading-relaxed mt-0.5">© {new Date().getFullYear()} {storeConfig.name || "GT Store360"}. Securely processed by GTCO & Squad.</p>
          </div>
          
          <div className="flex flex-wrap justify-center gap-6 text-[9px] font-extrabold text-neutral-500 uppercase tracking-widest mt-2 md:mt-0">
            <button className="hover:text-neutral-950 transition-colors">Privacy Policy</button>
            <span>•</span>
            <button className="hover:text-neutral-950 transition-colors">Terms of Service</button>
            <span>•</span>
            <button className="hover:text-neutral-950 transition-colors">Shipping & Returns</button>
            <span>•</span>
            <button className="hover:text-neutral-950 transition-colors">Contact Us</button>
          </div>
        </div>
      </footer>

    </div>
  );
}
