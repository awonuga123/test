import React, { useState } from "react";
import { 
  Plus, Share2, Pause, Play, AlertTriangle, ArrowRight, ShoppingBag, 
  BarChart3, LayoutDashboard, Copy, MoreVertical, Sparkles, Edit3, 
  TrendingUp, Check, ExternalLink, Calendar, RefreshCw, Bot
} from "lucide-react";
import { StoreConfig, Product, Order } from "../types";

interface DashboardViewProps {
  storeConfig: StoreConfig;
  setStoreConfig: React.Dispatch<React.SetStateAction<StoreConfig>>;
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  setActiveTab: (tab: "dashboard" | "chat" | "inventory" | "analytics" | "settings") => void;
  onGoToStorefront: () => void;
  onAddProduct: () => void;
  showFeedback: (msg: string, type: "success" | "info") => void;
}

export default function DashboardView({
  storeConfig,
  setStoreConfig,
  orders,
  setOrders,
  setActiveTab,
  onGoToStorefront,
  onAddProduct,
  showFeedback
}: DashboardViewProps) {
  // Store status
  const [isStorePaused, setIsStorePaused] = useState(false);
  const [tasksHandled, setTasksHandled] = useState(() => orders.length > 0 ? 156 : 0);

  // Derived state: is this a brand new store with no real activity?
  const isNewStore = orders.length === 0;
  const totalRevenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
  const completedOrders = orders.filter(o => o.orderStatus === "completed").length;

  // Copy direct link action
  const handleCopyLink = () => {
    const slug = storeConfig.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const testUrl = `https://store360.gtco.com/${slug}`;
    navigator.clipboard.writeText(testUrl);
    showFeedback("Copied direct shop link to clipboard!", "success");
  };

  const handlePauseToggle = () => {
    setIsStorePaused(!isStorePaused);
    setTasksHandled(prev => prev + 1);
    showFeedback(
      isStorePaused ? "Your storefront is now LIVE and receiving orders!" : "Your storefront was paused. Guests will see an offline notice.",
      isStorePaused ? "success" : "info"
    );
  };

  // Show the user's actual products. Empty array if they haven't added any yet.
  const displayProducts = storeConfig.products;

  // Restock calculation (items below 15 units)
  const lowStockItems = displayProducts.filter(p => p.stock <= 15);

  return (
    <div className="space-y-6">
      
      {/* --- HERO GREETING CARD WITH INTEGRATED ILLUS --- */}
      <div className="bg-white border border-[#EAEAE6] rounded-[32px] p-6 lg:p-8 flex flex-col md:flex-row justify-between items-center gap-6 relative overflow-hidden shadow-sm">
        
        {/* Texts side */}
        <div className="max-w-xl text-left space-y-4">
          <h2 className="text-2xl lg:text-3.5xl font-black text-slate-900 font-display tracking-tight leading-none">
            Welcome, {storeConfig.name || "Kaffi Fashion"}!
          </h2>
          <p className="text-slate-500 text-sm leading-relaxed font-sans font-medium">
            Your AI-powered storefront is ready for the world. Let's get your sales rolling with smart automation and real-time insights.
          </p>
          
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={handleCopyLink}
              className="inline-flex items-center gap-2 bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs font-bold px-5 py-3 rounded-full transition-all cursor-pointer shadow-md active:scale-98"
            >
              <Share2 size={13} className="stroke-[2.5]" />
              <span>Share store</span>
            </button>
            
            <button
              onClick={onGoToStorefront}
              className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-705 text-xs font-bold px-5 py-3 rounded-full transition-all cursor-pointer shadow-sm active:scale-98"
            >
              <ExternalLink size={13} />
              <span>View Storefront</span>
            </button>
          </div>
        </div>

        {/* Golden Concentric Art Illustration (vinyl design from screenshot) */}
        <div className="relative shrink-0 w-36 h-36 lg:w-44 lg:h-44 flex items-center justify-center p-3">
          <div className="absolute inset-0 bg-gradient-to-tr from-orange-100/30 to-rose-150/20 rounded-full blur-xl animate-pulse" />
          
          {/* Framed rotating art container */}
          <div className="relative w-full h-full rounded-full border border-slate-100 shadow-xl bg-white p-2.5 flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-radial from-orange-50 to-orange-100/50 flex items-center justify-center relative overflow-hidden">
              
              {/* Concentric rings lines drawing */}
              <div className="absolute w-[90%] h-[90%] rounded-full border border-orange-550/25 flex items-center justify-center">
                <div className="absolute w-[80%] h-[80%] rounded-full border border-orange-500/30 flex items-center justify-center">
                  <div className="absolute w-[70%] h-[70%] rounded-full border border-orange-500/35 flex items-center justify-center">
                    <div className="absolute w-[50%] h-[50%] rounded-full border border-dashed border-orange-500/40 flex items-center justify-center">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-r from-[#D14D14] to-orange-400 flex items-center justify-center shadow-lg">
                        <div className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Golden dynamic pattern wrapper overlay */}
              <div className="w-[110%] h-[110%] rotate-45 transform bg-linear-to-b from-[#D14D14]/10 via-transparent to-transparent pointer-events-none" />
            </div>
          </div>
        </div>

      </div>

      {/* --- SECOND SECTION: GRID WITH LEFT COLUMN (AI ASSISTANT & WARNINGS) AND RIGHT COLUMN (PRODUCTS) --- */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COMPACT COLUMN - SPANS 4 UNITS */}
        <div className="lg:col-span-4 space-y-6 flex flex-col justify-between">
          
          {/* A. GT STORE360 AI BOT CONTROL SCREEN CARD */}
          <div className="bg-[#1E2022] text-white rounded-3xl p-5 border border-slate-800 shadow-md text-left flex-1 flex flex-col justify-between min-h-[290px]">
            <div>
              <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-orange-600 flex items-center justify-center">
                    <Bot size={13} className="text-white" />
                  </div>
                  <span className="text-[11px] uppercase font-black tracking-widest text-[#EAEAE6]">Store360 AI Bot</span>
                </div>
                <div className="flex items-center gap-1 bg-emerald-500/10 text-emerald-405 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[9px] font-bold uppercase tracking-wider">online</span>
                </div>
              </div>

              {/* Bot Activity Stats */}
              <div className="space-y-1.5 mt-2 mb-4">
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-[#FAF8F5]/50 block">Tasks Handled Today</span>
                <div className="text-4xl lg:text-5xl font-black tracking-tight text-[#EAEAE6] font-mono leading-none">
                  {tasksHandled}
                </div>
              </div>
            </div>

            {/* Quick Commands Widget */}
            <div className="space-y-2 mt-4">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-400 block mb-1">Quick Commands</span>
              
              {/* Command 1: Add product */}
              <button 
                onClick={() => {
                  setActiveTab("inventory");
                  onAddProduct();
                }}
                className="w-full bg-white/5 hover:bg-white/10 active:bg-white/15 border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-205 font-semibold transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <span className="text-orange-400">⊕</span>
                  <span>Add Product</span>
                </div>
                <ArrowRight size={12} className="text-slate-500 group-hover:translate-x-1 transition-transform" />
              </button>

              {/* Command 2: Share store */}
              <button 
                onClick={handleCopyLink}
                className="w-full bg-white/5 hover:bg-white/10 active:bg-white/15 border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-205 font-semibold transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <span className="text-orange-400">🔗</span>
                  <span>Share Store</span>
                </div>
                <ArrowRight size={12} className="text-slate-500 group-hover:translate-x-1 transition-transform" />
              </button>

              {/* Command 3: Pause store */}
              <button 
                onClick={handlePauseToggle}
                className="w-full bg-white/5 hover:bg-white/10 active:bg-white/15 border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-205 font-semibold transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <span className="text-orange-400">{isStorePaused ? "▶" : "⏸"}</span>
                  <span>{isStorePaused ? "Resume Store" : "Pause Store"}</span>
                </div>
                <ArrowRight size={12} className="text-slate-400 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>

          {/* B. RESTOCK NOTIFICATION WARNING BOX CARD */}
          <div className="bg-white border border-[#EAEAE6] rounded-[24px] p-5 shadow-sm text-left flex flex-col justify-between space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-100/60 flex items-center justify-center shrink-0">
                <AlertTriangle size={18} className="text-[#D14D14]" />
              </div>
              <div className="font-sans space-y-1">
                <h4 className="text-sm font-extrabold text-[#D14D14] uppercase tracking-wide">
                  {lowStockItems.length} items low
                </h4>
                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Restock Inventory Soon</p>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Your best-sellers are running out. Restock now to avoid missed sales opportunities and keep customers happy.
            </p>

            <button
              onClick={() => setActiveTab("inventory")}
              className="w-full py-3 border border-[#EAEAE6] hover:border-orange-550/40 text-[#D14D14] hover:bg-orange-50/20 text-xs font-bold rounded-xl transition-all cursor-pointer text-center active:scale-98 capitalize"
            >
              Manage Inventory
            </button>
          </div>

        </div>

        {/* RIGHT METRICS COLUMN - PRODUCTS SUMMARY TABLE - SPANS 8 UNITS */}
        <div className="lg:col-span-8 bg-white border border-[#EAEAE6] rounded-[32px] p-6 shadow-sm flex flex-col justify-between text-left min-h-[460px]">
          <div>
            <div className="flex items-center justify-between mb-5 select-none pb-2 border-b border-slate-100">
              <h3 className="text-base lg:text-lg font-black text-slate-905 font-display flex items-center gap-2">
                <span>Your Product</span>
              </h3>
              
              <button
                onClick={() => {
                  setActiveTab("inventory");
                  onAddProduct();
                }}
                className="text-xs font-black text-[#D14D14] hover:text-[#B73D0C] flex items-center gap-1 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <Plus size={14} className="stroke-[3]" />
                <span>Add More</span>
              </button>
            </div>

            {/* List Rows */}
            <div className="divide-y divide-slate-100">
              {displayProducts.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-3 select-none">
                  <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center">
                    <ShoppingBag size={20} className="text-orange-400" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-700">No products yet</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">Add your first product to get started.</p>
                  </div>
                  <button
                    onClick={() => { setActiveTab("inventory"); onAddProduct(); }}
                    className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
                  >
                    Add Product
                  </button>
                </div>
              ) : (
              displayProducts.slice(0, 4).map((product, idx) => {
                const isLow = product.stock <= 15;
                
                return (
                  <div key={product.id || idx} className="py-4 flex items-center justify-between gap-4 font-sans group">
                    <div className="flex items-center gap-3.5 min-w-0">
                      
                      {/* Image Frame */}
                      <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-xl overflow-hidden shrink-0 group-hover:scale-105 transition-transform duration-200">
                        {typeof product.image === "string" && product.image.startsWith("http") ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span>{product.image || "📦"}</span>
                        )}
                      </div>
                      
                      {/* Title & Category info */}
                      <div className="min-w-0 text-left space-y-0.5">
                        <span className="text-[9px] font-black tracking-widest text-slate-400 uppercase bg-slate-100 px-1.5 py-0.5 rounded">
                          {product.category || "FASHION"}
                        </span>
                        
                        <h4 className="text-xs font-extrabold text-slate-800 truncate block">
                          {product.name}
                        </h4>
                        
                        <span className="font-mono text-xs font-bold text-[#D14D14] block">
                          ₦{(product.price || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Stock indicator stats count */}
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-bold text-slate-400 block">STOCK</span>
                      <span className="text-xs font-mono font-bold text-slate-800 block">
                        {product.stock} units
                      </span>
                    </div>

                    {/* Status badges matching exact visual format */}
                    <div className="shrink-0 text-right w-24">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 bg-red-50 text-red-700 border border-red-100 rounded-full px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider">
                          <span className="w-1 h-1 rounded-full bg-red-500" />
                          <span>Low Stock</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-850 border border-emerald-100 rounded-full px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider">
                          <span className="w-1 h-1 rounded-full bg-emerald-500" />
                          <span>Active</span>
                        </span>
                      )}
                    </div>

                  </div>
                );
              })
            )
          }
            </div>

          </div>

          <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">
              Showing top {Math.min(displayProducts.length, 4)} of {displayProducts.length} items stocked
            </span>
            <button
              onClick={() => setActiveTab("inventory")}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Verify list in Inventory</span>
              <ArrowRight size={12} />
            </button>
          </div>
        </div>

      </div>

      {/* --- THIRD SECTION: RECENT ACTIVITY CARD & MULTI-STATE SALES TRENDS SCREEN COVERS --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* A. RECENT TRANSACTION ACTIVITY STREAM */}
        <div className="bg-white border border-[#EAEAE6] rounded-[32px] p-6 shadow-sm flex flex-col justify-between text-left min-h-[350px]">
          <div>
            <div className="flex justify-between items-center mb-1 pb-1">
              <h3 className="text-sm lg:text-base font-extrabold text-slate-850 tracking-tight font-display">
                Recent Activity
              </h3>
              <button className="text-slate-400 hover:text-slate-600 p-1 rounded-md transition-colors">
                <MoreVertical size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-400 font-sans font-medium mb-4">
              Track your store's interactions and customer engagement.
            </p>

            {orders.length === 0 ? (
              /* Dotted border placeholder empty state matching screenshot exactly */
              <div className="border border-dashed border-[#EAEAE6] rounded-2xl p-8 flex flex-col items-center justify-center text-center space-y-3.5 my-3 h-48 select-none">
                <div className="w-11 h-11 bg-slate-100 rounded-full flex items-center justify-center text-slate-400">
                  <TrendingUp size={18} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                    Awaiting First Activity
                  </h4>
                  <p className="text-[11px] text-slate-450 leading-relaxed font-sans max-w-xs font-medium">
                    Once customers start visiting your store and placing orders, their activity will appear here in real-time.
                  </p>
                </div>
              </div>
            ) : (
              /* High-fidelity feed of active customer transactions dynamically populated! */
              <div className="space-y-3.5 max-h-52 overflow-y-auto pr-1 my-2">
                {orders.slice(0, 3).map((order) => {
                  const itemsCount = order.items.reduce((acc, it) => acc + it.quantity, 0);
                  return (
                    <div key={order.id} className="p-3 bg-slate-50 hover:bg-slate-100/70 border border-slate-200/40 rounded-xl flex items-center justify-between gap-3 text-xs transition-colors">
                      <div className="text-left space-y-0.5">
                        <span className="font-extrabold text-slate-800 block">
                          🛍️ Order by {order.customerName}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium block">
                          {itemsCount} {itemsCount === 1 ? "item" : "items"} • {order.createdAt}
                        </span>
                      </div>
                      
                      <div className="text-right flex flex-col items-end gap-1 shrink-0">
                        <span className="font-mono font-black text-slate-900">
                          ₦{(order.total || 0).toLocaleString()}
                        </span>
                        
                        <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider ${
                          order.orderStatus === "completed" 
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-100" 
                            : order.orderStatus === "paid"
                            ? "bg-blue-50 text-blue-700 border border-blue-100"
                            : "bg-orange-50 text-orange-750 border border-orange-100"
                        }`}>
                          {order.orderStatus}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-50 flex items-center justify-between mt-auto">
            <span className="text-xs text-slate-400 font-medium font-sans">
              Gateway Integration Online
            </span>
            <button
              onClick={() => setActiveTab("chat")}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors"
            >
              <span>Consult AI Assistant</span>
              <ArrowRight size={11} />
            </button>
          </div>
        </div>

        {/* B. SALES TREND DIAGRAM (reproduces screenshot dark capsule layout) */}
        <div className="bg-white border border-[#EAEAE6] rounded-[32px] p-6 shadow-sm flex flex-col justify-between text-left min-h-[350px]">
          <div>
            <div className="flex justify-between items-center mb-1 pb-1">
              <h3 className="text-sm lg:text-base font-extrabold text-slate-850 tracking-tight font-display">
                Sales Trends
              </h3>
              <button className="text-slate-400 hover:text-slate-605 p-1 rounded-md transition-colors">
                <MoreVertical size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-400 font-sans font-medium mb-5">
              Revenue overview for the last 30 days.
            </p>

            {/* Solid Dark Chart Capsule precisely duplicating the screenshot look */}
            <div className="bg-[#1E2022] rounded-2xl p-5 border border-[#2D3134] flex flex-col justify-between h-[190px] text-white">
              
              <div className="flex-1 flex items-end gap-3.5 px-2 relative">
                
                {/* Visual grid line overlays */}
                <div className="absolute inset-0 flex flex-col justify-between text-[8px] font-bold text-slate-500 font-mono select-none pointer-events-none pr-1">
                  <div className="border-b border-white/5 pb-1 flex justify-between"><span>25k</span><span className="w-full ml-6 border-b border-dashed border-white/5" /></div>
                  <div className="border-b border-white/5 pb-1 flex justify-between"><span>15k</span><span className="w-full ml-6 border-b border-dashed border-white/5" /></div>
                  <div className="border-b border-white/5 pb-1 flex justify-between"><span>5k</span><span className="w-full ml-6 border-b border-dashed border-white/5" /></div>
                </div>

                {/* Vertical columns representation */}
                <div className="w-full flex justify-between items-end gap-2.5 h-[80%] z-10 pl-6 relative">
                  
                  {/* MON bar */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer">
                    <div className="w-full bg-orange-950/40 hover:bg-orange-900/40 border-t-2 border-orange-800/10 rounded-t-sm h-[30%] transition-all duration-300" />
                    <span className="font-mono text-[8px] font-bold text-slate-500">MON</span>
                  </div>

                  {/* TUE bar */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer">
                    <div className="w-full bg-orange-950/40 hover:bg-orange-900/40 border-t-2 border-orange-800/10 rounded-t-sm h-[40%] transition-all duration-300" />
                    <span className="font-mono text-[8px] font-bold text-slate-500">TUE</span>
                  </div>

                  {/* WED bar */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer">
                    <div className="w-full bg-orange-950/40 hover:bg-orange-900/40 border-t-2 border-orange-800/10 rounded-t-sm h-[35%] transition-all duration-300" />
                    <span className="font-mono text-[8px] font-bold text-slate-500">WED</span>
                  </div>

                  {/* THU bar (DYNAMIC HIGHLIGHT WITH INTENTIONAL N4,509 TOOLTIP REPRODUCTION FROM SCREENSHOT) */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end relative select-none">
                    
                    {/* Tooltip on top of THU bar exactly as in screenshot! */}
                    <div className="absolute top-[-36px] bg-white text-[#111] border border-[#EAEAE6] shadow-xl rounded px-2 py-0.5 text-[8.5px] font-extrabold font-mono z-20 whitespace-nowrap animate-bounce">
                      ₦4,509
                      {/* Sub triangle */}
                      <span className="absolute bottom-[-4px] left-1/2 transform -translate-x-1/2 w-2 h-2 bg-white border-r border-b border-[#EAEAE6] rotate-45" />
                    </div>

                    <div className="w-full bg-[#D14D14] hover:bg-[#B73D0C] rounded-t scale-105 h-[72%] transition-all duration-300 shadow-lg shadow-orange-900/40 ring-1 ring-orange-400/40" />
                    <span className="font-mono text-[8.5px] font-black text-orange-400">THU</span>
                  </div>

                  {/* FRI bar */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer">
                    <div className="w-full bg-orange-950/40 hover:bg-orange-900/40 border-t-2 border-orange-800/10 rounded-t-sm h-[45%] transition-all duration-300" />
                    <span className="font-mono text-[8px] font-bold text-slate-500">FRI</span>
                  </div>

                  {/* SAT bar */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer">
                    <div className="w-full bg-orange-950/40 hover:bg-orange-900/40 border-t-2 border-orange-800/10 rounded-t-sm h-[40%] transition-all duration-300" />
                    <span className="font-mono text-[8px] font-bold text-slate-500">SAT</span>
                  </div>

                  {/* SUN bar */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer">
                    <div className="w-full bg-orange-950/40 hover:bg-orange-900/40 border-t-2 border-orange-800/10 rounded-t-sm h-[55%] transition-all duration-300" />
                    <span className="font-mono text-[8px] font-bold text-slate-500">SUN</span>
                  </div>

                </div>

              </div>
            </div>

          </div>

          <div className="pt-3 border-t border-slate-50 flex items-center justify-between font-sans text-xs text-slate-400">
            <span>Period: Last 7 Days</span>
            <span className="font-mono font-bold text-emerald-500">+14.2% Growth</span>
          </div>
        </div>

      </div>

    </div>
  );
}
