import React, { useState, useEffect, useRef } from "react";
import SMEPortal from "./components/SMEPortal";
import CustomerStorefront from "./components/CustomerStorefront";
import { StoreConfig, Order } from "./types";
import { defaultStoreConfig } from "./data/stubStores";
import { supabase } from "./utils/supabaseClient";

// Blank store config for brand new users — no demo data
const blankStoreConfig: StoreConfig = {
  name: "",
  tagline: "",
  theme: "gtbrand",
  about: "",
  category: "",
  location: "",
  contactPhone: "",
  whatsappEnabled: false,
  products: [],
  templateId: undefined,
  customColor: undefined,
  brandLogoUrl: undefined,
  storeBannerUrl: undefined,
};

export default function App() {
  // Restore store config if a session exists — prevents blank flash on reload
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => {
    const sessionUser = sessionStorage.getItem("sme_current_user");
    const persistedBrandLogo = localStorage.getItem("sme_brand_logo_url") || undefined;
    const persistedStoreBanner = localStorage.getItem("sme_store_banner_url") || undefined;

    const mergeLegacyMedia = (config: StoreConfig): StoreConfig => ({
      ...config,
      brandLogoUrl: config.brandLogoUrl || persistedBrandLogo,
      storeBannerUrl: config.storeBannerUrl || persistedStoreBanner
    });

    if (sessionUser) {
      // Try user-specific store first
      const userStore = localStorage.getItem(`sme_store_${sessionUser}`);
      if (userStore) {
        try {
          const parsed = JSON.parse(userStore);
          if (parsed?.name) return mergeLegacyMedia(parsed as StoreConfig);
        } catch (_) {}
      }
      // Fall back to shared store config
      const shared = localStorage.getItem("my_store_config");
      if (shared) {
        try {
          const parsed = JSON.parse(shared);
          if (parsed?.name) return mergeLegacyMedia(parsed as StoreConfig);
        } catch (_) {}
      }
    }

    if (persistedBrandLogo || persistedStoreBanner) {
      return mergeLegacyMedia(blankStoreConfig);
    }

    return blankStoreConfig;
  });

  // Received Orders (placed by customer track, synced to merchant tab)
  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem("received_orders");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (err) {
        console.error("Failed to parse incoming orders form local cache", err);
      }
    }
    return [];
  });

  // Always start in sme role — restoring "customer" from localStorage would
  // show the storefront before the user has logged in
  const [currentRole, setCurrentRole] = useState<"sme" | "customer">("sme");
  const historyRestoringRef = useRef(false);
  const historyInitializedRef = useRef(false);
  const historyRoleFirstPushRef = useRef(false);

  // Supabase Syncing
  const [sessionUser, setSessionUser] = useState<string | null>(null);
  const [isStoreLoaded, setIsStoreLoaded] = useState(false);
  const [isOrdersLoaded, setIsOrdersLoaded] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSessionUser(session?.user?.id || null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionUser(session?.user?.id || null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (sessionUser) {
      // Fetch store config from Supabase
      supabase.from('stores').select('config').eq('merchant_id', sessionUser).single().then(({ data, error }) => {
        if (data && data.config) {
          setStoreConfig(data.config);
          localStorage.setItem("my_store_config", JSON.stringify(data.config));
        }
        setIsStoreLoaded(true);
      });
      // Fetch orders from Supabase
      supabase.from('orders').select('*').eq('merchant_id', sessionUser).then(({ data, error }) => {
        if (data) {
          const parsedOrders = data.map((row: any) => ({
             id: row.id,
             customerName: row.customer_name,
             customerPhone: row.customer_phone,
             deliveryAddress: row.delivery_address,
             items: typeof row.items === 'string' ? JSON.parse(row.items) : row.items,
             totalAmount: Number(row.total_amount),
             orderStatus: row.status,
             date: row.created_at,
             paymentStatus: row.status === 'pending' ? 'pending' : 'success'
          }));
          setOrders(parsedOrders as Order[]);
          localStorage.setItem("received_orders", JSON.stringify(parsedOrders));
        }
        setIsOrdersLoaded(true);
      });
    } else {
      setIsStoreLoaded(true);
      setIsOrdersLoaded(true);
    }
  }, [sessionUser]);

  // Sync states to local storage and Supabase on changes
  useEffect(() => {
    if (!isStoreLoaded) return;
    localStorage.setItem("my_store_config", JSON.stringify(storeConfig));
    if (sessionUser) {
      supabase.from('stores').upsert({ merchant_id: sessionUser, config: storeConfig }, { onConflict: 'merchant_id' }).then();
    }
  }, [storeConfig, sessionUser, isStoreLoaded]);

  useEffect(() => {
    if (!isOrdersLoaded) return;
    localStorage.setItem("received_orders", JSON.stringify(orders));
  }, [orders, isOrdersLoaded]);

  useEffect(() => {
    localStorage.setItem("simulator_active_role", currentRole);
  }, [currentRole]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const initialState = window.history.state || {};
    window.history.replaceState({ ...initialState, currentRole }, "", window.location.href);
    historyInitializedRef.current = true;

    const onPopState = (event: PopStateEvent) => {
      const state = event.state || {};
      if (state.currentRole && state.currentRole !== currentRole) {
        historyRestoringRef.current = true;
        setCurrentRole(state.currentRole as "sme" | "customer");
        window.setTimeout(() => {
          historyRestoringRef.current = false;
        }, 0);
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !historyInitializedRef.current || historyRestoringRef.current) return;
    if (!historyRoleFirstPushRef.current) {
      historyRoleFirstPushRef.current = true;
      return;
    }

    const currentState = window.history.state || {};
    window.history.pushState({ ...currentState, currentRole }, "", window.location.href);
  }, [currentRole]);

  const handleRoleToggle = (target: "sme" | "customer") => {
    setCurrentRole(target);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    // Clear session data only — NOT per-user onboarding progress or passwords
    // (those are keyed by account number and must survive logout so returning users can resume)
    sessionStorage.removeItem("sme_current_user");
    sessionStorage.removeItem("sme_routing_settled");
    localStorage.removeItem("sme_logged_in");
    localStorage.removeItem("sme_current_user");
    localStorage.removeItem("store_chat_history");
    localStorage.removeItem("received_orders");
    localStorage.removeItem("my_store_config");
    setStoreConfig(blankStoreConfig);
    setOrders([]);
    setCurrentRole("sme");
    // No reload needed — SMEPortal.triggerReset already handles state reset
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col font-sans select-none overflow-x-hidden">
      
      {/* Both components stay mounted — visibility toggled so SMEPortal never remounts mid-session */}
      <div className="flex-1 flex flex-col">
        
        <div style={{ display: currentRole === "sme" ? "flex" : "none" }} className="flex-1 flex flex-col">
          <SMEPortal
            storeConfig={storeConfig}
            setStoreConfig={setStoreConfig}
            orders={orders}
            setOrders={setOrders}
            onGoToStorefront={() => handleRoleToggle("customer")}
            onLogout={handleLogout}
          />
        </div>

        <div style={{ display: currentRole === "customer" ? "flex" : "none" }} className="flex-1 flex flex-col">
          <CustomerStorefront
            storeConfig={storeConfig}
            setStoreConfig={setStoreConfig}
            orders={orders}
            setOrders={setOrders}
            onGoToDashboard={() => handleRoleToggle("sme")}
            merchantId={sessionUser}
          />
        </div>

      </div>

    </div>
  );
}
