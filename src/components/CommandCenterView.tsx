import React, { useRef, useEffect, useState } from "react";
import { 
  Bot, ShoppingBag, Plus, Bell, Edit3, Send, Check, Camera
} from "lucide-react";
import { StoreConfig, Product, ChatMessage } from "../types";

interface CommandCenterViewProps {
  storeConfig: StoreConfig;
  setStoreConfig: React.Dispatch<React.SetStateAction<StoreConfig>>;
  chatHistory: ChatMessage[];
  setChatHistory: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  aiLoading: boolean;
  setAiLoading: React.Dispatch<React.SetStateAction<boolean>>;
  handleSendChatMessage: (msgText: string) => void;
  setSettingsSubTab: React.Dispatch<React.SetStateAction<"settings" | "reminder" | "subscription">>;
  setActiveTab: React.Dispatch<React.SetStateAction<any>>;
  setEditingProduct: React.Dispatch<React.SetStateAction<any>>;
  reminders: any[];
  setReminders: React.Dispatch<React.SetStateAction<any[]>>;
  showFeedback: (msg: string, type: "success" | "info") => void;
  setActionScreen: (screen: "updated" | "deleted" | "added" | null) => void;
  setActionProductDetails: (details: any) => void;
  setWizardStep?: React.Dispatch<React.SetStateAction<"add_product" | "choose_template" | "completed">>;
  setChatWizardActive?: React.Dispatch<React.SetStateAction<boolean>>;
  setSetupWizardDone?: React.Dispatch<React.SetStateAction<boolean>>;
}

export default function CommandCenterView({
  storeConfig,
  setStoreConfig,
  chatHistory,
  setChatHistory,
  aiLoading,
  setAiLoading,
  handleSendChatMessage,
  setSettingsSubTab,
  setActiveTab,
  setEditingProduct,
  reminders,
  setReminders,
  showFeedback,
  setActionScreen,
  setActionProductDetails
  ,
  setWizardStep,
  setChatWizardActive,
  setSetupWizardDone
}: CommandCenterViewProps) {
  const [chatInput, setChatInput] = useState("");
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const [uploadPreviews, setUploadPreviews] = useState<Record<string, string>>({});

  const inferNameFromFilename = (name: string) => {
    const withoutExt = name.replace(/\.[^/.]+$/, "");
    return withoutExt.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  };

  // Intent detection — handles known commands locally without calling the API
  const handleCommandMessage = (text: string) => {
    const lower = text.toLowerCase().trim();
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Add user message first
    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: "user",
      timestamp: now,
      content: text
    };

    // --- ADD PRODUCT ---
    if (lower.includes("add") && (lower.includes("product") || lower.includes("item") || lower.includes("new"))) {
      setChatHistory(prev => [...prev, userMsg, {
        id: `m_add_${Date.now()}`,
        role: "model",
        timestamp: now,
        content: "Sure! Let's get that added. Fill in the details below:",
        customType: "product_catalog",
        customData: { openAddForm: true }
      } as ChatMessage]);
      return;
    }

    // --- DELETE / REMOVE PRODUCT ---
    if (lower.includes("delete") || lower.includes("remove")) {
      // Try to find which product they mean
      const matchedProduct = storeConfig.products.find(p =>
        lower.includes(p.name.toLowerCase())
      ) || storeConfig.products[0];

      if (!matchedProduct) {
        setChatHistory(prev => [...prev, userMsg, {
          id: `m_noprod_${Date.now()}`,
          role: "model",
          timestamp: now,
          content: "I couldn't find that product in your inventory. Which product would you like to delete? You can type its name."
        }]);
        return;
      }

      setChatHistory(prev => [...prev, userMsg, {
        id: `m_del_${Date.now()}`,
        role: "model",
        timestamp: now,
        content: `I found **${matchedProduct.name}** in your inventory. Confirm deletion below:`,
        customType: "delete_product_confirm",
        customData: {
          productId: matchedProduct.id,
          name: matchedProduct.name,
          price: matchedProduct.price,
          stock: matchedProduct.stock,
          logo: matchedProduct.image?.startsWith("http") ? "📦" : matchedProduct.image || "📦",
          sku: `GT-${matchedProduct.name.substring(0, 3).toUpperCase()}-${matchedProduct.id.slice(-3).toUpperCase()}`,
          isDeleted: false
        }
      } as ChatMessage]);
      return;
    }

    // --- UPDATE / CHANGE PRICE ---
    if ((lower.includes("update") || lower.includes("change") || lower.includes("set")) && lower.includes("price")) {
      // Try to extract product name and new price from message
      const priceMatch = text.match(/(?:NGN|₦|N)?\s*([\d,]+)/);
      const newPrice = priceMatch ? parseFloat(priceMatch[1].replace(/,/g, "")) : null;

      const matchedProduct = storeConfig.products.find(p =>
        lower.includes(p.name.toLowerCase())
      ) || storeConfig.products[0];

      if (!matchedProduct) {
        setChatHistory(prev => [...prev, userMsg, {
          id: `m_noprod_${Date.now()}`,
          role: "model",
          timestamp: now,
          content: "Which product's price would you like to update? Type the product name and new price."
        }]);
        return;
      }

      setChatHistory(prev => [...prev, userMsg, {
        id: `m_price_${Date.now()}`,
        role: "model",
        timestamp: now,
        content: `Here's the price update for **${matchedProduct.name}**. Confirm below to apply it:`,
        customType: "price_update_confirm",
        customData: {
          productId: matchedProduct.id,
          name: matchedProduct.name,
          oldPrice: matchedProduct.price,
          newPrice: newPrice ?? matchedProduct.price,
          logo: matchedProduct.image?.startsWith("http") ? "📦" : matchedProduct.image || "📦",
          sku: `GT-${matchedProduct.name.substring(0, 3).toUpperCase()}-${matchedProduct.id.slice(-3).toUpperCase()}`,
          isConfirmed: false
        }
      } as ChatMessage]);
      return;
    }

    // --- LOW STOCK CHECK ---
    if (lower.includes("low stock") || lower.includes("reorder") || (lower.includes("check") && lower.includes("stock"))) {
      const lowStockProducts = storeConfig.products.filter(p => p.stock <= 5);
      const responseText = lowStockProducts.length > 0
        ? `You have ${lowStockProducts.length} product${lowStockProducts.length > 1 ? "s" : ""} running low:\n\n${lowStockProducts.map(p => `• **${p.name}** — ${p.stock} units left`).join("\n")}\n\nWould you like to set restock reminders for any of these?`
        : "Good news! All your products have healthy stock levels right now. No immediate reordering needed.";

      setChatHistory(prev => [...prev, userMsg, {
        id: `m_stock_${Date.now()}`,
        role: "model",
        timestamp: now,
        content: responseText
      }]);
      return;
    }

    // --- RESTOCK REMINDER ---
    if (lower.includes("remind") || lower.includes("restock reminder") || lower.includes("alert")) {
      const thresholdMatch = text.match(/(\d+)\s*units?/i);
      const threshold = thresholdMatch ? parseInt(thresholdMatch[1]) : 5;

      const matchedProduct = storeConfig.products.find(p =>
        lower.includes(p.name.toLowerCase())
      ) || storeConfig.products[0];

      if (!matchedProduct) {
        setChatHistory(prev => [...prev, userMsg, {
          id: `m_noremind_${Date.now()}`,
          role: "model",
          timestamp: now,
          content: "Which product would you like to set a restock reminder for? Type the product name."
        }]);
        return;
      }

      setChatHistory(prev => [...prev, userMsg, {
        id: `m_remind_${Date.now()}`,
        role: "model",
        timestamp: now,
        content: `Restock reminder set for **${matchedProduct.name}**!`,
        customType: "restock_reminder",
        customData: {
          productId: matchedProduct.id,
          name: matchedProduct.name,
          threshold,
          sku: `GT-${matchedProduct.name.substring(0, 3).toUpperCase()}-${matchedProduct.id.slice(-3).toUpperCase()}`
        }
      } as ChatMessage]);
      return;
    }

    // --- CHANGE THEME ---
    if (lower.includes("theme") || lower.includes("storefront look") || lower.includes("change design")) {
      setChatHistory(prev => [...prev, userMsg, {
        id: `m_theme_${Date.now()}`,
        role: "model",
        timestamp: now,
        content: "Pick a new theme for your storefront below. Your store will update instantly when you select one.",
        customType: "theme_picker" as any,
        customData: {}
      } as ChatMessage]);
      return;
    }

    // --- FALLBACK: send to API ---
    handleSendChatMessage(text);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, msgId: string | number) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setUploadPreviews(prev => ({ ...prev, [msgId]: result }));

      const nameEl = document.getElementById(`add-pn-${msgId}`) as HTMLInputElement | null;
      if (nameEl && !nameEl.value) nameEl.value = inferNameFromFilename(file.name);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, aiLoading]);

  const onSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    handleCommandMessage(chatInput);
    setChatInput("");
  };

  return (
    <div className="h-full flex flex-col">
      {/* COCKPIT HEADER BAR */}
      <div className="bg-white border border-[#EAEAE6] rounded-2xl p-4.5 shadow-sm mb-5 font-sans flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center border border-orange-200">
            <Bot size={20} className="stroke-[2.2]" />
          </div>
          <div className="text-left font-sans">
            <h3 className="text-sm font-black text-slate-900 tracking-tight">GT Assistant Command Cockpit</h3>
            <p className="text-[11px] text-slate-500 font-sans">Active AI business partner connection online • UTC live</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 font-mono">Connected</span>
        </div>
      </div>

      {/* MAIN VIEWPORT */}
      <div className="flex-1 bg-white border border-[#EAEAE6] rounded-2xl p-4.5 sm:p-5 overflow-y-auto space-y-5 shadow-inner mb-4 flex flex-col min-h-[400px]">
        {chatHistory.length <= 1 ? (
          /* SCREEN 4: GORGEOUS CENTER WELCOME PANEL */
          <div className="my-auto flex flex-col justify-center py-6 sm:py-8 animate-fade-in font-sans">
            <div className="flex flex-col items-center justify-center text-center select-none mb-8">
              <div className="w-16 h-16 rounded-full bg-orange-600/10 flex items-center justify-center text-orange-600 shadow-md border border-orange-500/25 relative mb-4">
                <Bot size={34} className="stroke-[2.5]" />
                <span className="absolute bottom-0 right-0 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 font-display">
                Hello! I'm your AI business partner.
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-sm font-semibold">
                How can I help you grow your store today? Oya, select or type an instruction below.
              </p>
            </div>

            {/* QUICK COMMANDS */}
            <div className="space-y-4 max-w-xl mx-auto w-full text-left px-2 mb-4">
              <h4 className="text-[10px] font-black text-slate-400 tracking-wider uppercase">Quick Commands</h4>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-fade-in font-sans">
                
                {/* ADD NEW PRODUCT */}
                <button 
                  onClick={() => handleCommandMessage("Add a new product")}
                  className="bg-white border border-[#EAEAE6] rounded-2xl p-4 hover:border-orange-500 hover:shadow-md hover:shadow-orange-100/30 transition-all text-left flex items-start gap-4 cursor-pointer group w-full"
                >
                  <div className="p-2 bg-orange-55/15 bg-orange-50 text-orange-600 group-hover:scale-105 transition-transform shrink-0 rounded-xl">
                    <Plus size={16} className="stroke-[2.5]" />
                  </div>
                  <div>
                    <h5 className="font-extrabold text-xs text-slate-900 leading-tight">Add a new product</h5>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">Quickly list a new item in your inventory.</p>
                  </div>
                </button>

                {/* CHECK LOW STOCK */}
                <button 
                  onClick={() => handleCommandMessage("Check low stock")}
                  className="bg-white border border-[#EAEAE6] rounded-2xl p-4 hover:border-orange-500 hover:shadow-md hover:shadow-orange-100/30 transition-all text-left flex items-start gap-4 cursor-pointer group w-full"
                >
                  <div className="p-2 bg-orange-55/15 bg-orange-50 text-orange-600 group-hover:scale-105 transition-transform shrink-0 rounded-xl">
                    <ShoppingBag size={16} className="stroke-[2.5]" />
                  </div>
                  <div>
                    <h5 className="font-extrabold text-xs text-slate-900 leading-tight">Check low stock</h5>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">Review items that need reordering soon.</p>
                  </div>
                </button>

                {/* UPDATE PRICES */}
                <button 
                  onClick={() => handleCommandMessage("Update the price of the Smart Watch to NGN 50,050")}
                  className="bg-white border border-[#EAEAE6] rounded-2xl p-4 hover:border-orange-500 hover:shadow-md hover:shadow-orange-100/30 transition-all text-left flex items-start gap-4 cursor-pointer group w-full"
                >
                  <div className="p-2 bg-orange-55/15 bg-orange-50 text-orange-600 group-hover:scale-105 transition-transform shrink-0 rounded-xl">
                    <Edit3 size={16} className="stroke-[2.5]" />
                  </div>
                  <div>
                    <h5 className="font-extrabold text-xs text-slate-900 leading-tight">Update prices</h5>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">Adjust pricing across your catalog.</p>
                  </div>
                </button>

                {/* SET A RESTOCK REMINDER */}
                <button 
                  onClick={() => handleCommandMessage("Remind me to restock Wireless Earbuds when they hit 5 units")}
                  className="bg-white border border-[#EAEAE6] rounded-2xl p-4 hover:border-orange-500 hover:shadow-md hover:shadow-orange-100/30 transition-all text-left flex items-start gap-4 cursor-pointer group w-full"
                >
                  <div className="p-2 bg-orange-55/15 bg-orange-50 text-orange-600 group-hover:scale-105 transition-transform shrink-0 rounded-xl">
                    <Bell size={16} className="stroke-[2.5]" />
                  </div>
                  <div>
                    <h5 className="font-extrabold text-xs text-slate-900 leading-tight">Set a restock reminder</h5>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">Schedule alerts for crucial inventory.</p>
                  </div>
                </button>

                {/* CHANGE STOREFRONT THEME */}
                <button
                  onClick={() => handleCommandMessage("I want to change my storefront theme")}
                  className="bg-white border border-[#EAEAE6] rounded-2xl p-4 hover:border-orange-500 hover:shadow-md hover:shadow-orange-100/30 transition-all text-left flex items-start gap-4 cursor-pointer group w-full"
                >
                  <div className="p-2 bg-orange-50 text-orange-600 group-hover:scale-105 transition-transform shrink-0 rounded-xl">
                    <svg className="w-4 h-4 stroke-[2.5]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div>
                    <h5 className="font-extrabold text-xs text-slate-900 leading-tight">Change storefront theme</h5>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">Pick a new look for your store page.</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* CHAT MESSAGE LOG SCROLLING LIST */
          <div className="space-y-4 font-sans max-w-3xl mx-auto w-full">
            {chatHistory.map((msg, idx) => {
              const isModel = msg.role === "model";
              return (
                <div key={msg.id || idx} className={`flex gap-3 max-w-[90%] font-sans ${isModel ? "self-start flex-row" : "ml-auto flex-row-reverse"}`}>
                  {isModel && (
                    <div className="w-8 h-8 rounded-full bg-slate-900 border border-slate-700 text-white flex items-center justify-center shrink-0 shadow-sm animate-fade-in relative">
                      <Bot size={14} className="stroke-[2]" />
                    </div>
                  )}
                  
                  <div className="space-y-1.5 flex-1">
                    <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs text-left ${
                      isModel 
                        ? "bg-[#F3F4F6] text-slate-850 rounded-tl-none border border-[#EAEAE6]" 
                        : "bg-[#111827] text-white rounded-tr-none ml-auto animate-fade-in"
                    }`}>
                      <p className="whitespace-pre-wrap font-sans font-semibold text-xs break-words">{msg.content}</p>
                      
                      {/* INTERACTIVE CUSTOM CARDS RENDER */}
                      {isModel && msg.customType === "product_catalog" && (
                        <div className="mt-4 space-y-4 font-sans">
                          {msg.customData?.openAddForm ? (
                            <div className="bg-white border border-[#EAEAE6] rounded-[28px] p-5 shadow-sm max-w-2xl mx-auto mt-4">
                              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 mb-5">
                                <p className="text-[10px] uppercase tracking-[0.35em] font-black text-slate-400 mb-1">Add a new product</p>
                                <p className="text-sm text-slate-600 leading-relaxed">Sure! Let's get that added. Please provide the product name and price, or upload a photo to auto-fill details.</p>
                              </div>

                              <div className="grid grid-cols-[180px_1fr] gap-4 items-start">
                                {/* LEFT: Upload Photo */}
                                <div
                                  role="button"
                                  onClick={() => document.getElementById(`add-file-${msg.id}`)?.click()}
                                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col items-center justify-center text-center gap-3 h-full min-h-[150px] cursor-pointer">
                                  <input id={`add-file-${msg.id}`} type="file" accept="image/*" className="hidden" onChange={(e) => handleFileChange(e, msg.id)} />
                                  {uploadPreviews[msg.id] ? (
                                    <div className="w-full h-28 rounded-md overflow-hidden">
                                      <img src={uploadPreviews[msg.id]} alt="preview" className="w-full h-full object-cover" />
                                    </div>
                                  ) : (
                                    <div className="w-16 h-16 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                                      <Camera size={24} className="stroke-[1.7]" />
                                    </div>
                                  )}
                                  <div>
                                    <p className="text-[10px] uppercase tracking-[0.4em] font-black text-slate-400">Upload Photo</p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">Auto-extracts details</p>
                                  </div>
                                </div>

                                {/* RIGHT: Fields */}
                                <div className="space-y-4">
                                  <label className="block">
                                    <span className="text-[10px] uppercase tracking-[0.32em] text-slate-400 font-black mb-2 block">Product Name</span>
                                    <input
                                      type="text"
                                      id={`add-pn-${msg.id}`}
                                      placeholder="Minimalist Desk Lamp"
                                      className="w-full bg-[#FBFBFA] border border-[#EAEAE6] rounded-full px-4 py-3 text-sm text-slate-900 font-semibold focus:outline-none focus:border-orange-500 transition-colors"
                                    />
                                  </label>

                                  <div className="grid grid-cols-2 gap-3">
                                    <label className="block">
                                      <span className="text-[10px] uppercase tracking-[0.32em] text-slate-400 font-black mb-2 block">Price</span>
                                      <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold">$</span>
                                        <input
                                          type="text"
                                          id={`add-pp-${msg.id}`}
                                          placeholder="25.00"
                                          className="w-full bg-[#FBFBFA] border border-[#EAEAE6] rounded-full pl-8 pr-4 py-3 text-sm text-slate-900 font-semibold focus:outline-none focus:border-orange-500 transition-colors"
                                        />
                                      </div>
                                    </label>

                                    <label className="block">
                                      <span className="text-[10px] uppercase tracking-[0.32em] text-slate-400 font-black mb-2 block">Stock</span>
                                      <input
                                        type="number"
                                        id={`add-ps-${msg.id}`}
                                        placeholder="0"
                                        className="w-full bg-[#FBFBFA] border border-[#EAEAE6] rounded-full px-4 py-3 text-sm text-slate-900 font-semibold focus:outline-none focus:border-orange-500 transition-colors"
                                      />
                                    </label>
                                  </div>

                                  <button
                                    onClick={() => {
                                      const titleEl = document.getElementById(`add-pn-${msg.id}`) as HTMLInputElement;
                                      const priceEl = document.getElementById(`add-pp-${msg.id}`) as HTMLInputElement;
                                      const stockEl = document.getElementById(`add-ps-${msg.id}`) as HTMLInputElement;
                                      const title = titleEl?.value;
                                      const price = parseFloat(priceEl?.value.replace(/,/g, "") || "0");
                                      const stock = parseInt(stockEl?.value || "0", 10);
                                      const preview = uploadPreviews[msg.id];
                                      if (!title) return showFeedback("Please enter a product name.", "info");

                                      const newProd: Product = {
                                        id: `prod_${Date.now()}`,
                                        name: title,
                                        price: isNaN(price) ? 0 : price,
                                        description: "Auto-generated product entry from command center.",
                                        category: "General",
                                        image: preview ? preview : "📦",
                                        stock: isNaN(stock) ? 0 : stock,
                                        isActive: true
                                      };
                                      setStoreConfig(prev => ({ ...prev, products: [newProd, ...prev.products] }));
                                      showFeedback(`${title} added to inventory successfully!`, "success");
                                      setActionProductDetails({
                                        id: newProd.id,
                                        name: newProd.name,
                                        price: newProd.price,
                                        description: newProd.description,
                                        category: newProd.category,
                                        image: newProd.image,
                                        stock: newProd.stock,
                                        sku: `GT-${(newProd.name || "PROD").substring(0, 3).toUpperCase()}-001`
                                      });
                                      setActionScreen("added");
                                      setChatHistory(prev => [
                                                                            ...prev.map(m => m.id === msg.id ? { ...m, customData: { ...m.customData, openAddForm: false } } : m),
                                                                            {
                                                                              id: `m_added_${Date.now()}`,
                                                                              role: "model",
                                                                              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                                                              content: `Product **${title}** ($${price.toLocaleString()}) has been saved and put onto your active storefront showcase! 🎉`
                                                                            },
                                                                            {
                                                                              id: `m_prod_actions_${Date.now()}`,
                                                                              role: "model",
                                                                              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                                                              content: `Would you like to add another product or continue to the next step?`,
                                                                              customType: "product_catalog",
                                                                              customData: { actions: true }
                                                                            }
                                                                          ]);
                                    }}
                                    className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#D14D14] hover:bg-[#B73D0C] text-white font-black uppercase tracking-[0.16em] text-sm transition-all"
                                  >
                                    <Check size={16} className="stroke-[3]" />
                                    Confirm Addition
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fade-in font-sans">
                              {storeConfig.products.map((p) => (
                                <div key={p.id} className="bg-white border border-[#EAEAE6] rounded-xl p-3 shadow-xs hover:border-orange-500/30 transition-all flex flex-col justify-between text-left shrink-0 font-sans">
                                  <div className="flex items-start gap-2.5 font-sans">
                                    <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center text-lg select-none overflow-hidden shrink-0 font-sans">
                                      {p.image?.startsWith("http") ? (
                                        <img src={p.image} referrerPolicy="no-referrer" alt={p.name} className="w-full h-full object-cover" />
                                      ) : (
                                        <span>🛍️</span>
                                      )}
                                    </div>
                                    <div>
                                      <h6 className="font-extrabold text-[11px] text-slate-900 line-clamp-1">{p.name}</h6>
                                      <p className="text-[10px] text-slate-500 font-sans mt-0.5 font-bold">₦{p.price.toLocaleString()} • {p.stock} in stock</p>
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-[#EAEAE6]/50">
                                    <button
                                      onClick={() => {
                                        setEditingProduct(p);
                                        setActiveTab("inventory");
                                        showFeedback(`Opening editor drawer for ${p.name}`, "info");
                                      }}
                                      className="py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-750 font-extrabold rounded-lg text-[10px] text-center transition-all cursor-pointer font-sans"
                                    >
                                      ✏️ Edit
                                    </button>
                                    <button
                                      onClick={() => {
                                        showFeedback(`Showing ${p.name} on storefront mockup!`, "success");
                                      }}
                                      className="py-1.5 bg-[#FFFFFF] hover:bg-slate-50 border border-slate-200 text-slate-800 font-extrabold rounded-lg text-[10px] text-center transition-all cursor-pointer font-sans"
                                    >
                                      ⇗ View
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {isModel && msg.customType === "price_update_confirm" && (
                        <div className="mt-3.5 bg-white border border-[#EAEAE6] rounded-2xl p-4 shadow-sm text-left font-sans animate-fade-in">
                          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#EAEAE6]/50 font-sans">
                            <span className="text-xl">{msg.customData?.logo}</span>
                            <div>
                              <h6 className="text-[11px] font-black uppercase tracking-widest text-[#D14D14]">PRICE CONFIRMATION</h6>
                              <h5 className="text-xs font-black text-slate-910 leading-none mt-0.5 font-sans font-black">{msg.customData?.name ?? "Product"}</h5>
                            </div>
                          </div>
                          
                          <p className="text-[10px] text-slate-500 font-bold font-sans">SKU: {msg.customData?.sku}</p>
                          
                          <div className="bg-orange-50/40 rounded-xl p-3 my-3 flex items-center justify-between text-left border border-orange-100/30 font-sans">
                            <div>
                              <span className="text-[9px] uppercase font-bold text-slate-400 block font-sans">OLD PRICE</span>
                              <span className="text-xs font-bold text-slate-500 line-through">₦{msg.customData?.oldPrice?.toLocaleString() ?? "0"}</span>
                            </div>
                            <span className="text-slate-400 font-bold text-xs">➔</span>
                            <div className="text-right font-sans">
                              <span className="text-[9px] uppercase font-bold text-orange-500 block font-sans">NEW PRICE</span>
                              <span className="text-sm font-black text-orange-655 font-black">₦{msg.customData?.newPrice?.toLocaleString() ?? "0"}</span>
                            </div>
                          </div>

                          {msg.customData?.isConfirmed ? (
                            <div className="py-2 px-3 bg-emerald-50 text-emerald-700 text-center text-xs font-extrabold rounded-xl border border-emerald-100 font-sans">
                              ✓ Price Confirmed & Live
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  setChatHistory(prev => prev.map(m => m.id === msg.id ? { ...m, customData: { ...m.customData, isConfirmed: false } } : m));
                                  showFeedback("Price change aborted.", "info");
                                }}
                                className="flex-1 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-black transition-all cursor-pointer font-sans"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => {
                                  setChatHistory(prev => prev.map(m => m.id === msg.id ? { ...m, customData: { ...m.customData, isConfirmed: true } } : m));
                                  
                                  const productId = msg.customData?.productId ?? "";
                                  const original = storeConfig.products.find(p => p.id === productId);
                                  const newPrice = msg.customData?.newPrice ?? 0;
                                  setStoreConfig(prev => ({
                                    ...prev,
                                    products: prev.products.map(p => p.id === productId ? { ...p, price: newPrice } : p)
                                  }));
                                  
                                  showFeedback(`Updated ${msg.customData?.name ?? "product"} price list ✓`, "success");
                                  
                                  setActionProductDetails({
                                    id: productId,
                                    name: msg.customData?.name ?? "Product",
                                    price: newPrice,
                                    oldPrice: msg.customData?.oldPrice ?? (original ? original.price : 45000),
                                    newPrice,
                                    sku: msg.customData?.sku || `MSW-${new Date().getFullYear()}-${productId.substring(productId.length - 3).toUpperCase()}`,
                                    image: original ? original.image : "⌚",
                                    category: original ? original.category : "Electronics"
                                  });
                                  setActionScreen("updated");

                                  setChatHistory(prev => [
                                    ...prev,
                                    {
                                      id: `m_resp_${Date.now()}`,
                                      role: "model",
                                      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                      content: `Okay o! Perfect. The live price of **${msg.customData?.name ?? "your product"}** has been successfully adjusted to **₦${msg.customData?.newPrice?.toLocaleString() ?? "0"}**! Your customers will now buy at this new rate. 🚀`
                                    }
                                  ]);
                                }}
                                className="flex-1 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black transition-all shadow-md cursor-pointer font-sans"
                              >
                                Confirm
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {isModel && (msg.customType as string) === "theme_picker" && (
                        <div className="mt-4 grid grid-cols-1 gap-3">
                          {[
                            { id: "slow_living", name: "Earth & Clay", desc: "Warm earthy oatmeal linen", color: "#B35412" },
                            { id: "noir", name: "Minimalist Noir", desc: "Dark luxury velvet black", color: "#C5A880" },
                            { id: "ocean_depth", name: "Oceanic Chic", desc: "Clean soft coastal", color: "#0D828A" },
                            { id: "festival_vibe", name: "Naija Beats & Threads", desc: "Vibrant energetic", color: "#D14D14" },
                            { id: "classic", name: "Classic Slate", desc: "Clean professional", color: "#FF7A00" }
                          ].filter(Boolean).map(theme => (
                            <button
                              key={theme.id}
                              onClick={() => {
                                setStoreConfig(prev => ({ ...prev, templateId: theme.id as any }));
                                showFeedback(`Theme changed to ${theme.name}!`, "success");
                                setChatHistory(prev => [...prev, {
                                  id: `m_theme_done_${Date.now()}`,
                                  role: "model",
                                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                  content: `Done! Your storefront is now using the **${theme.name}** theme. Visit Customer Storefront to see it live. 🎨`
                                }]);
                              }}
                              className="flex items-center gap-3 p-3 bg-white border border-[#EAEAE6] rounded-xl hover:border-orange-400 transition-all text-left cursor-pointer"
                            >
                              <div className="w-8 h-8 rounded-lg shrink-0" style={{ backgroundColor: theme.color }}></div>
                              <div>
                                <h6 className="text-xs font-black text-slate-900">{theme.name}</h6>
                                <p className="text-[10px] text-slate-500">{theme.desc}</p>
                              </div>
                              {storeConfig.templateId === theme.id && (
                                <span className="ml-auto text-[10px] font-black text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">Active</span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}

                      {isModel && msg.customType === "restock_reminder" && (
                        <div className="mt-3.5 bg-white border border-[#EAEAE6] rounded-2xl p-4 shadow-sm text-left font-sans animate-fade-in">
                          <div className="flex items-center justify-between gap-2 border-b border-[#EAEAE6]/50 pb-2 mb-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xl">⏰</span>
                              <h6 className="text-[11px] font-black uppercase tracking-widest text-[#D14D14]">STOCK ALERT</h6>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 font-extrabold text-[9px]">ACTIVE</span>
                          </div>
                          
                          <h5 className="text-xs font-black text-slate-900 leading-tight mb-0.5">{msg.customData?.name}</h5>
                          <p className="text-[10px] text-slate-450 font-semibold mb-3">REF CODE: {msg.customData?.sku}</p>
                          
                          <div className="bg-orange-50/20 border border-orange-100 rounded-xl p-3 text-center mb-4.5">
                            <span className="text-[9px] uppercase font-black text-slate-400 block mb-0.5">TRIGGER THRESHOLD</span>
                            <h4 className="text-lg font-black text-orange-655 font-display">{msg.customData?.threshold} UNITS</h4>
                            <p className="text-[10px] text-slate-500 font-medium font-sans mt-0.5">Notify when physical items match</p>
                          </div>

                          <button
                            onClick={() => {
                              setSettingsSubTab("reminder");
                              setActiveTab("settings");
                              showFeedback("Opened Merchant Alerts Dashboard Settings!", "info");
                            }}
                            className="w-full py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-755 text-xs font-black rounded-xl transition-all cursor-pointer font-sans"
                          >
                            Edit Parameters
                          </button>
                        </div>
                      )}

                      {isModel && msg.customType === "delete_product_confirm" && (
                        <div className="mt-3.5 bg-white border border-[#EAEAE6] rounded-2xl p-4 shadow-sm text-left font-sans animate-fade-in">
                          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#EAEAE6]/50">
                            <span className="text-xl">{msg.customData?.logo}</span>
                            <div>
                              <h6 className="text-[11px] font-black uppercase tracking-widest text-rose-600 font-sans">CONFIRM INVENTORY DELETION</h6>
                              <h5 className="text-xs font-black text-slate-900 mt-0.5 leading-none">{msg.customData?.name ?? "Product"}</h5>
                            </div>
                          </div>
                          
                          <div className="space-y-1 my-3 text-[11px] text-slate-500 font-bold font-sans">
                            <p>SKU: {msg.customData?.sku}</p>
                            <p>Current Inventory: {msg.customData?.stock ?? 0} units</p>
                            <p>Standard Value: ₦{msg.customData?.price?.toLocaleString()}</p>
                          </div>

                          <div className="bg-rose-50 border border-rose-100 text-rose-850 p-3 rounded-xl mb-4.5 flex gap-2.5 items-start font-sans">
                            <span className="text-rose-600 text-sm shrink-0">⚠️</span>
                            <p className="text-[10px] leading-relaxed font-semibold text-rose-800">
                              Are you sure? This will remove the item from your storefront. Existing orders containing this item will not be affected.
                            </p>
                          </div>

                          {msg.customData?.isDeleted ? (
                            <div className="py-2 bg-rose-100 text-rose-850 text-center font-extrabold text-xs rounded-xl border border-rose-200 font-sans">
                              ✓ Deleted Successfully
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  showFeedback("Deletions cancelled.", "info");
                                }}
                                className="flex-1 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-black transition-all cursor-pointer font-sans"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => {
                                  const prodId = msg.customData?.productId ?? "";
                                  setChatHistory(prev => prev.map(m => m.id === msg.id ? { ...m, customData: { ...m.customData, isDeleted: true } } : m));
                                  
                                  const original = storeConfig.products.find(p => {
                                    if (prodId === "prod_chair_temp") {
                                      return p.category.toLowerCase() === "chair" || p.name.toLowerCase().includes("chair");
                                    }
                                    return p.id === prodId;
                                  });

                                  // Actually filter out the product
                                  setStoreConfig(prev => ({
                                    ...prev,
                                    products: prev.products.filter(p => {
                                      if (prodId === "prod_chair_temp") {
                                        return p.category.toLowerCase() !== "chair" && !p.name.toLowerCase().includes("chair");
                                      }
                                      return p.id !== prodId;
                                    })
                                  }));
                                  
                                  showFeedback("Product removed from storefront inventory!", "success");

                                  if (original) {
                                    setActionProductDetails({
                                      id: original.id,
                                      name: original.name,
                                      price: original.price,
                                      sku: msg.customData?.sku || `MSW-${new Date().getFullYear()}-${original.id.substring(original.id.length - 3).toUpperCase()}`,
                                      image: original.image,
                                      category: original.category,
                                      originalProduct: original
                                    });
                                    setActionScreen("deleted");
                                  }

                                  setChatHistory(prev => [
                                    ...prev,
                                    {
                                      id: `m_del_resp_${Date.now()}`,
                                      role: "model",
                                      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                      content: `Product **${msg.customData?.name ?? "item"}** was successfully removed from your storefront inventory. The layout has updated instantly!`
                                    }
                                  ]);
                                }}
                                className="flex-1 py-1.5 rounded-xl bg-rose-650 hover:bg-rose-700 text-white text-xs font-black transition-all shadow-md cursor-pointer font-sans"
                              >
                                Delete Product
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="text-[9px] font-bold text-slate-400 block text-right px-1 font-sans mt-0.5">{msg.timestamp}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* MODEL TYPING INDICATOR */}
        {aiLoading && (
          <div className="flex gap-3 max-w-[85%] self-start animate-pulse font-sans max-w-3xl mx-auto w-full px-2">
            <div className="w-8 h-8 rounded-full bg-slate-900 border border-slate-700 text-white flex items-center justify-center shrink-0">
              <Bot size={14} />
            </div>
            <div className="bg-[#F3F4F6] rounded-2xl p-2.5 border border-[#EAEAE6]">
              <div className="flex space-x-1.5 py-1">
                <div className="h-2 w-2 bg-[#D14D14] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="h-2 w-2 bg-[#D14D14] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="h-2 w-2 bg-[#D14D14] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        {/* If there's a follow-up product action message, render action buttons once */}
        {chatHistory.find(m => m.role === "model" && m.customType === "product_catalog" && m.customData?.actions) && (
          <div className="mt-4 flex gap-3">
            <button
              onClick={() => {
                const newMsg = {
                  id: `m_prod_open_${Date.now()}`,
                  role: "model",
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  content: "Let's add another product. Fill in the details below:",
                  customType: "product_catalog",
                  customData: { openAddForm: true }
                } as any;
                setChatHistory(prev => [...prev, newMsg]);
              }}
              className="px-4 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 hover:bg-slate-50"
            >
              Add Another
            </button>

            <button
              onClick={() => {
                if (setWizardStep) setWizardStep("choose_template");
                if (setChatWizardActive) setChatWizardActive(true);
                if (setSetupWizardDone) setSetupWizardDone(false);
                setChatHistory(prev => [...prev, {
                  id: `m_prod_done_${Date.now()}`,
                  role: "model",
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  content: "Great — products saved. Next we'll pick a storefront template."
                }]);
              }}
              className="px-4 py-2 bg-[#D14D14] text-white rounded-xl font-black hover:bg-[#B73D0C]"
            >
              Continue
            </button>
          </div>
        )}

        <div ref={chatBottomRef} />
      </div>

      {/* INPUT CONTROLLER WRAPPER */}
      <div className="space-y-2">
        <form 
          onSubmit={onSend}
          className="relative flex items-center bg-white border border-[#EAEAE6] rounded-full p-1.5 px-4 shadow-sm focus-within:border-orange-500 transition-all font-sans"
        >
          <label className="text-slate-400 hover:text-slate-650 px-2 cursor-pointer select-none">
            <svg className="w-5 h-5 stroke-[2.2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <input
              type="file"
              className="hidden"
              accept="image/*"
              onChange={(e) => {
                  const files = e.target.files;
                  if (files && files[0]) {
                    showFeedback(`Uploaded custom image: ${files[0].name}`, "success");
                    setChatHistory(prev => [
                      ...prev,
                      {
                        id: `upload_${Date.now()}`,
                        role: "user",
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        content: `Uploaded file attachment: ${files[0].name}`
                      },
                      {
                        id: `upload_reply_${Date.now()}`,
                        role: "model",
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        content: `Excellent! I have processed your attachment **${files[0].name}** successfully tags synced.`
                      }
                    ]);
                  }
                }}
            />
          </label>

          <input
            type="text"
            required
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Ask me anything about your store..."
            className="flex-1 bg-transparent border-0 outline-none text-slate-850 text-xs py-2 px-2 font-sans placeholder-slate-400"
          />

          <button
            type="submit"
            className="p-2 bg-orange-600 hover:bg-orange-700 text-white rounded-full transition-all cursor-pointer shadow-sm ml-2 shrink-0 flex items-center justify-center w-8.5 h-8.5"
          >
            <Send size={13} className="stroke-[2.5]" />
          </button>
        </form>

        <div className="text-center font-sans">
          <p className="text-[10px] text-slate-400 font-semibold">
            GT Assistant can make mistakes. Please verify important information o!
          </p>
        </div>
      </div>
    </div>
  );
}
