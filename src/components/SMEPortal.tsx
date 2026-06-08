import React, { useState, useEffect, useRef } from "react";
import { 
  Bot, Sparkles, ShoppingBag, Store, Plus, Trash2, Edit3, Save, Copy, 
  FileCheck, Truck, Settings, MessageSquare, Phone, MapPin, User, Lock, 
  Send, Share2, LogOut, CheckCircle2, ArrowRight, Play, RefreshCw, Eye,
  LayoutDashboard, BarChart3, AlertTriangle, TrendingUp, ArrowLeft, MoreVertical,
  SlidersHorizontal, Search, Bell, HelpCircle, CreditCard, Check,
  Star, ThumbsUp, ChevronLeft, ChevronRight, Zap, Clock
} from "lucide-react";
import { StoreConfig, Product, Order, ChatMessage, OnboardingWizardState, OnboardingStep } from "../types";
import gtlogo from "../assets/gtlogo.png";
import { themes, STOREFRONT_TEMPLATES, getStorefrontAesthetic } from "../utils/themeHelper";
import { defaultStoreConfig, storeTemplates } from "../data/stubStores";
import DashboardView from "./DashboardView";
import CommandCenterView from "./CommandCenterView";
import {
  ONBOARDING_STEPS,
  TOTAL_ONBOARDING_STEPS,
  STEP_LABELS,
  getRequiredFieldsForStep,
  isStepComplete,
  calculateProgress,
  createEmptyOnboardingData,
  buildWizardSystemPrompt,
  buildCommandCentreSystemPrompt
} from "../utils/onboardingWizard";
import { supabase } from "../utils/supabaseClient";

interface SMEPortalProps {
  storeConfig: StoreConfig;
  setStoreConfig: React.Dispatch<React.SetStateAction<StoreConfig>>;
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  onGoToStorefront: () => void;
  onLogout: () => void;
}

export default function SMEPortal({
  storeConfig,
  setStoreConfig,
  orders,
  setOrders,
  onGoToStorefront,
  onLogout
}: SMEPortalProps) {
  type OnboardingStatus = "not_started" | "in_progress" | "complete";
  interface OnboardingProgress {
    onboardingStatus: OnboardingStatus;
    onboardingStep: number;
  }

  const onboardingStorageKey = (account: string) => `sme_onboarding_${account}`;
  const defaultOnboardingProgress: OnboardingProgress = {
    onboardingStatus: "not_started",
    onboardingStep: 1
  };

  const [currentUserId, setCurrentUserId] = useState<string>(() =>
    sessionStorage.getItem("sme_current_user") || ""
  );
  const [loginStep, setLoginStep] = useState<"account" | "otp" | "password" | "done">(() =>
    sessionStorage.getItem("sme_current_user") ? "done" : "account"
  );
  const [onboardingStep, setOnboardingStep] = useState<"login" | "register" | "otp" | "password" | "resume">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isResetFlow, setIsResetFlow] = useState(false);
  const [countdown, setCountdown] = useState(119); // 1:59 remaining
  const [accountNo, setAccountNo] = useState<string>("");
  const [otpVal, setOtpVal] = useState("");
  const [passwordVal, setPasswordVal] = useState("");
  const [confirmPasswordVal, setConfirmPasswordVal] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState("");
  const [generatedOtp, setGeneratedOtp] = useState("");
  const [accountError, setAccountError] = useState("");
  const [otpError, setOtpError] = useState("");
  const [userOnboardingProgress, setUserOnboardingProgress] = useState<OnboardingProgress>(defaultOnboardingProgress);
  const [showResumeScreen, setShowResumeScreen] = useState<boolean>(false);
  const [showLogoutModal, setShowLogoutModal] = useState<boolean>(false);

  // Use sessionStorage for login session — survives page reload but clears when tab is closed
  useEffect(() => {
    // Always force-set Kafayat's demo account — overwrite whatever was there before
    const DEMO_ACCOUNT = "0123456789";
    const DEMO_PASSWORD = "Kafayat@1";
    localStorage.setItem(`sme_password_${DEMO_ACCOUNT}`, DEMO_PASSWORD);
    localStorage.setItem(`sme_onboarding_${DEMO_ACCOUNT}`, JSON.stringify({
      onboardingStatus: "complete",
      onboardingStep: 7
    }));
    if (!localStorage.getItem(`sme_store_${DEMO_ACCOUNT}`)) {
      localStorage.setItem(`sme_store_${DEMO_ACCOUNT}`, JSON.stringify(defaultStoreConfig));
    }
  }, []);

  const getStoredPassword = (account: string) => {
    return account ? localStorage.getItem(`sme_password_${account}`) : null;
  };

  const saveStoredPassword = (account: string, password: string) => {
    if (!account) return;
    localStorage.setItem(`sme_password_${account}`, password);
  };

  const getUserOnboardingState = (account: string): OnboardingProgress => {
    if (!account) return defaultOnboardingProgress;
    const saved = localStorage.getItem(onboardingStorageKey(account));
    if (!saved) return defaultOnboardingProgress;
    try {
      const parsed = JSON.parse(saved);
      if (
        parsed &&
        (parsed.onboardingStatus === "not_started" || parsed.onboardingStatus === "in_progress" || parsed.onboardingStatus === "complete") &&
        typeof parsed.onboardingStep === "number"
      ) {
        // Defensive fix: in_progress at step 0/1 means wizard never actually started
        if (parsed.onboardingStatus === "in_progress" && parsed.onboardingStep <= 1) {
          return defaultOnboardingProgress;
        }
        return parsed;
      }
    } catch (error) {
      // ignore parse errors and return default state
    }
    return defaultOnboardingProgress;
  };

  const saveUserOnboardingState = (account: string, state: OnboardingProgress) => {
    if (!account) return;
    localStorage.setItem(onboardingStorageKey(account), JSON.stringify(state));
    setUserOnboardingProgress(state);
  };

  const clearUserOnboardingState = (account: string) => {
    if (!account) return;
    localStorage.removeItem(onboardingStorageKey(account));
    setUserOnboardingProgress(defaultOnboardingProgress);
  };

  const mapProgressToWizardState = (step: number) => {
    if (step >= 7) {
      return { chatActive: false, wizard: "completed" as const };
    }
    if (step >= 6) {
      return { chatActive: true, wizard: "choose_template" as const };
    }
    return { chatActive: true, wizard: "add_product" as const };
  };

  const deriveProgressFromWizardState = (
    done: boolean,
    chatActive: boolean,
    wizard: "add_product" | "choose_template" | "completed"
  ): OnboardingProgress => {
    if (done || wizard === "completed") {
      return { onboardingStatus: "complete", onboardingStep: totalOnboardingSteps };
    }
    // Only mark as in_progress if the wizard has actually been started
    if (chatActive || wizardState.hasStarted) {
      if (wizard === "choose_template") {
        return { onboardingStatus: "in_progress", onboardingStep: 5 };
      }
      return { onboardingStatus: "in_progress", onboardingStep: wizardState.currentStep };
    }
    // Neither complete nor started — truly new user
    return { onboardingStatus: "not_started", onboardingStep: 0 };
  };

  const resumeOnboardingFromState = (progress: OnboardingProgress) => {
    const step = progress.onboardingStep || 1;
    const nextState = mapProgressToWizardState(step);
    setSetupWizardDone(progress.onboardingStatus === "complete");
    setChatWizardActive(nextState.chatActive);
    setWizardStep(nextState.wizard);
    setActiveTab(progress.onboardingStatus === "complete" ? "dashboard" : "chat");
    setLoginStep("done");
    setShowResumeScreen(false);
  };

  // Password strength derived checks
  const passwordChecks = {
    minLength: passwordVal.length >= 8,
    hasNumber: /\d/.test(passwordVal),
    hasSpecial: /[!@#$%^&*(),.?":{}|<>]/.test(passwordVal),
    mixedCase: /[a-z]/.test(passwordVal) && /[A-Z]/.test(passwordVal)
  };

  const strengthScore = Object.values(passwordChecks).filter(Boolean).length; // 0-4
  const strengthLabel = ["Very Weak", "Weak", "Medium", "Strong", "Very Strong"][strengthScore] || "Very Weak";
  const strengthColorClass = strengthScore >= 3 ? "text-emerald-600" : (strengthScore === 2 ? "text-orange-600" : "text-rose-600");

  // OTP Timer countdown
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (onboardingStep === "otp" && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [onboardingStep, countdown]);

  const formatTimer = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `0${min}:${sec < 10 ? "0" : ""}${sec}`;
  };

  const totalOnboardingSteps = TOTAL_ONBOARDING_STEPS; // 7
  const resumeStep = userOnboardingProgress.onboardingStatus === "not_started" ? 1 : Math.max(1, Math.min(userOnboardingProgress.onboardingStep, totalOnboardingSteps));
  const resumePercent = Math.round((resumeStep / totalOnboardingSteps) * 100);
  const resumeLabel = userOnboardingProgress.onboardingStatus === "not_started"
    ? "Welcome to GT Store360 onboarding. Let’s get started."
    : `You paused setup at Step ${resumeStep} of ${totalOnboardingSteps}.`;
  const resumeButtonLabel = userOnboardingProgress.onboardingStatus === "not_started" ? "Begin Onboarding" : "Resume";
  
  // Dashboard states
  const [activeTab, setActiveTab] = useState<"dashboard" | "chat" | "inventory" | "orders" | "analytics" | "settings">("dashboard");
  const [chatWizardActive, setChatWizardActive] = useState<boolean>(false);
  const [setupWizardDone, setSetupWizardDone] = useState<boolean>(false);
  const [wizardStep, setWizardStep] = useState<"add_product" | "choose_template" | "completed">("add_product");

  const [settingsSubTab, setSettingsSubTab] = useState<"settings" | "reminder" | "subscription">("settings");
  const [analyticsSubTab, setAnalyticsSubTab] = useState<"overview" | "products" | "reviews">("overview");
  const [reviewFilter, setReviewFilter] = useState<"all" | "5" | "4" | "images">("all");

  // NEW: Onboarding Wizard State Machine (Steps 1-6)
  interface AppRouteState {
    loginStep: "account" | "otp" | "password" | "done";
    onboardingStep: "login" | "register" | "otp" | "password" | "resume";
    activeTab: "dashboard" | "chat" | "inventory" | "orders" | "analytics" | "settings";
    chatWizardActive: boolean;
    setupWizardDone: boolean;
    wizardStep: "add_product" | "choose_template" | "completed";
    showResumeScreen: boolean;
  }

  const [wizardState, setWizardState] = useState<OnboardingWizardState>(() => {
    // On reload, restore hasStarted from sessionStorage so the init effect
    // doesn't fire again and restart the chat from scratch
    const sessionUser = sessionStorage.getItem("sme_current_user");
    const routingSettled = sessionStorage.getItem("sme_routing_settled");
    if (sessionUser && routingSettled) {
      const savedProgress = (() => {
        const saved = localStorage.getItem(`sme_onboarding_${sessionUser}`);
        if (!saved) return null;
        try { return JSON.parse(saved); } catch (_) { return null; }
      })();
      if (savedProgress?.onboardingStatus === "in_progress" && savedProgress.onboardingStep > 1) {
        return {
          currentStep: savedProgress.onboardingStep as OnboardingStep,
          data: createEmptyOnboardingData(),
          isLoadingResponse: false,
          hasStarted: true // prevent init effect from restarting the chat
        };
      }
    }
    return {
      currentStep: 1 as OnboardingStep,
      data: createEmptyOnboardingData(),
      isLoadingResponse: false,
      hasStarted: false
    };
  });

  const historyRestoringRef = useRef(false);
  const historyInitializedRef = useRef(false);
  const historyFirstPushRef = useRef(false);

  const getAppRouteState = (): AppRouteState => ({
    loginStep,
    onboardingStep,
    activeTab,
    chatWizardActive,
    setupWizardDone,
    wizardStep,
    showResumeScreen
  });

  const restoreAppRouteState = (route: AppRouteState) => {
    historyRestoringRef.current = true;
    setLoginStep(route.loginStep);
    setOnboardingStep(route.onboardingStep);
    setActiveTab(route.activeTab);
    setChatWizardActive(route.chatWizardActive);
    setSetupWizardDone(route.setupWizardDone);
    setWizardStep(route.wizardStep);
    setShowResumeScreen(route.showResumeScreen);
    window.setTimeout(() => {
      historyRestoringRef.current = false;
    }, 0);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const initRoute = getAppRouteState();
    const existingState = window.history.state || {};
    window.history.replaceState({ ...existingState, appRoute: initRoute, source: "app" }, "", window.location.href);
    historyInitializedRef.current = true;

    const onPopState = (event: PopStateEvent) => {
      const state = event.state || {};
      if (state.appRoute && state.source === "app") {
        restoreAppRouteState(state.appRoute as AppRouteState);
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!historyInitializedRef.current || historyRestoringRef.current || typeof window === "undefined") return;
    if (!historyFirstPushRef.current) {
      historyFirstPushRef.current = true;
      return;
    }

    const route = getAppRouteState();
    const currentState = window.history.state || {};
    window.history.pushState({ ...currentState, appRoute: route, source: "app" }, "", window.location.href);
  }, [activeTab, chatWizardActive, setupWizardDone, onboardingStep, loginStep, showResumeScreen, wizardStep]);

  // Derive current progress percentage
  const wizardProgress = calculateProgress(wizardState.currentStep);

  const [reviewsList, setReviewsList] = useState<any[]>([
    {
      id: "rev_1",
      customer: "Cust. ****4921",
      rating: 5,
      date: "Oct 24, 2023",
      avatar: "C",
      product: "Premium Leather Handbag - Terracotta",
      text: `"The quality is unmatched! Fast delivery to Lekki. The stitching is absolutely perfect and the leather smells wonderful. This is my third purchase from GT Store and won't be my last."`,
      helpfulCount: 12,
      isLiked: false,
      hasImage: true
    },
    {
      id: "rev_2",
      customer: "Cust. ****1088",
      rating: 4,
      date: "Oct 21, 2023",
      avatar: "M",
      product: "Ceramic Coffee Set (6pcs)",
      text: `"Very happy with the design. One of the saucers had a tiny chip but the customer service was excellent and replaced it within 2 days. Great experience overall."`,
      helpfulCount: 4,
      isLiked: false,
      hasImage: false
    },
    {
      id: "rev_3",
      customer: "Cust. ****1024",
      rating: 5,
      date: "Oct 19, 2023",
      avatar: "M",
      product: "Minimalist Smart Watch",
      text: `"Fits my wrist perfectly! The battery life is spectacular, stretching easily for five days without needing a single charge o!. Love the display."`,
      helpfulCount: 9,
      isLiked: false,
      hasImage: true
    }
  ]);
  const [customAlertText, setCustomAlertText] = useState("");
  const [editedInstagram, setEditedInstagram] = useState<string>(() => {
    return localStorage.getItem("sme_instagram") || "@urbanheritage";
  });
  const [editedPhone, setEditedPhone] = useState<string>(() => {
    return localStorage.getItem("sme_phone") || "+234 802 345 6789";
  });
  
  const [reminders, setReminders] = useState<any[]>(() => {
    const saved = localStorage.getItem("merchant_reminders_list");
    if (saved) return JSON.parse(saved);
    return [
      {
        id: "rem_1",
        type: "stock",
        tag: "CRITICAL STOCK",
        dueDate: "Today, 2:00 PM",
        title: "Restock Minimalist Watch - Gold Edition",
        description: "Current inventory: 3 units. Automatic reorder threshold reached.",
        status: "active",
        stockUnits: 3
      },
      {
        id: "rem_2",
        type: "support",
        tag: "CUSTOMER SUPPORT",
        dueDate: "Due: Tomorrow",
        title: "Respond to Amara's Review",
        description: "A 5-star review was left on the Silk Scarf collection. Personalized response recommended.",
        status: "active"
      },
      {
        id: "rem_3",
        type: "finance",
        tag: "FINANCE",
        dueDate: "Due: Fri, 24th Oct",
        title: "Check Weekly Payout Reconciliation",
        description: "Summary for Oct 17 - Oct 23 is ready for your verification.",
        status: "active"
      }
    ];
  });

  const [onboardingProductName, setOnboardingProductName] = useState("");
  const [onboardingProductPrice, setOnboardingProductPrice] = useState("");
  const [onboardingProductStock, setOnboardingProductStock] = useState("0");
  const [onboardingUploadPreview, setOnboardingUploadPreview] = useState("");
  const [onboardingProductCardVisible, setOnboardingProductCardVisible] = useState(true);
  const [awaitingAddAnotherResponse, setAwaitingAddAnotherResponse] = useState(false);

  const handleOnboardingFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setOnboardingUploadPreview(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
    showFeedback(`Uploaded onboarding product image: ${file.name}`, "success");
  };

  const handleOnboardingAddProduct = () => {
    if (!onboardingProductName.trim()) {
      return showFeedback("Please enter a product name.", "info");
    }

    const price = Number(onboardingProductPrice.replace(/,/g, ""));
    if (!price || isNaN(price)) {
      return showFeedback("Please enter a valid product price.", "info");
    }

    const stock = Number(onboardingProductStock) || 0;

    const newProduct: Product = {
      id: `prod_${Date.now()}`,
      name: onboardingProductName.trim(),
      price,
      description: "Auto-generated onboarding product entry.",
      category: "General",
      image: onboardingUploadPreview || "📦",
      stock,
      isActive: true
    };

    setStoreConfig(prev => ({ ...prev, products: [newProduct, ...prev.products] }));
    setWizardState(prev => ({
      ...prev,
      data: {
        ...prev.data,
        products: [...prev.data.products, newProduct]
      }
    }));

    setOnboardingProductName("");
    setOnboardingProductPrice("");
    setOnboardingProductStock("0");
    setOnboardingUploadPreview("");
    setOnboardingProductCardVisible(false);
    setAwaitingAddAnotherResponse(true);

    setChatHistory(prev => [
      ...prev,
      {
        id: `model_onboarding_add_${Date.now()}`,
        role: "model",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        content: `Great! ${newProduct.name} has been added. Would you like to add another product? Reply "Yes" to add another one, or "No" to continue to review and publish your store.`
      }
    ]);

    showFeedback(`${newProduct.name} added successfully during onboarding.`, "success");
  };

  useEffect(() => {
    localStorage.setItem("merchant_reminders_list", JSON.stringify(reminders));
  }, [reminders]);

  const [chatInput, setChatInput] = useState("");
  // Restore chat history from localStorage on reload, scoped to current user
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(() => {
    const sessionUser = sessionStorage.getItem("sme_current_user");
    if (!sessionUser) return [];
    const saved = localStorage.getItem(`store_chat_history_${sessionUser}`);
    if (!saved) return [];
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) { return []; }
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: "success" | "info" } | null>(null);

  const [actionScreen, setActionScreen] = useState<"updated" | "deleted" | "added" | null>(null);
  const [actionProductDetails, setActionProductDetails] = useState<any>(null);

  // Manual Product edit state
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);

  const [isRouted, setIsRouted] = useState<boolean>(false);

  // Scroll to bottom of chat
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loginStep !== "done" || !currentUserId) return;

    sessionStorage.setItem("sme_current_user", currentUserId);

    // Load this user's store config if available
    const savedStore = localStorage.getItem(`sme_store_${currentUserId}`);
    if (savedStore) {
      try {
        const parsed = JSON.parse(savedStore);
        if (parsed && parsed.name) setStoreConfig(parsed);
      } catch (_) {}
    }

    // Route based on onboarding status
    const savedProgress = getUserOnboardingState(currentUserId);
    setUserOnboardingProgress(savedProgress);

    // isReload = true when sessionStorage already had the user before this effect ran.
    // On a page reload, the session is still alive so we silently resume without
    // showing the resume/start-over screen. The resume screen only appears when the
    // user logs in fresh (new tab/session) after leaving onboarding incomplete.
    const isReload = !!sessionStorage.getItem("sme_routing_settled");

    if (savedProgress.onboardingStatus === "complete") {
      setSetupWizardDone(true);
      setChatWizardActive(false);
      setWizardStep("completed");
      setActiveTab("dashboard");
      setShowResumeScreen(false);
    } else if (savedProgress.onboardingStatus === "in_progress") {
      if (isReload) {
        // Same session reload — go straight back to chat, no resume screen
        setSetupWizardDone(false);
        setChatWizardActive(true);
        setActiveTab("chat");
        setShowResumeScreen(false);
        // Restore wizard to the saved step
        setWizardState(prev => ({
          ...prev,
          currentStep: Math.max(1, savedProgress.onboardingStep) as any,
          hasStarted: true
        }));
      } else {
        // Fresh login after incomplete onboarding — show resume screen
        setShowResumeScreen(true);
        setOnboardingStep("resume");
      }
    } else {
      // not_started — fresh onboarding
      setSetupWizardDone(false);
      setChatWizardActive(false);
      setWizardStep("add_product");
      setActiveTab("chat");
      setShowResumeScreen(false);
    }

    // Mark that routing has settled so reloads are detected correctly
    sessionStorage.setItem("sme_routing_settled", "1");
    setIsRouted(true);
  }, [loginStep, currentUserId]);

  useEffect(() => {
    if (!currentUserId || loginStep !== "done") return;
    const progress = deriveProgressFromWizardState(setupWizardDone, chatWizardActive, wizardStep);
    // Only save progress after routing is settled to avoid overwriting correct status
    if (isRouted) {
      saveUserOnboardingState(currentUserId, progress);
    }
  }, [currentUserId, loginStep, setupWizardDone, chatWizardActive, wizardStep, isRouted]);

  // Use the new wizard state for progress display
  const currentWizardStep = wizardState.hasStarted ? wizardState.currentStep : 1;
  const currentWizardPercent = wizardProgress;

  // Product card is now injected by Claude during onboarding Step 6, not pre-loaded

  useEffect(() => {
    if (currentUserId) {
      supabase.from('chat_history').select('messages').eq('merchant_id', currentUserId).single().then(({ data }) => {
        if (data && data.messages) {
          setChatHistory(data.messages);
        }
      });
    }
  }, [currentUserId]);

  useEffect(() => {
    // Save chat history scoped to current user so different users don't share history
    if (currentUserId) {
      localStorage.setItem(`store_chat_history_${currentUserId}`, JSON.stringify(chatHistory));
      if (chatHistory.length > 0) {
        supabase.from('chat_history').upsert({ merchant_id: currentUserId, messages: chatHistory }, { onConflict: 'merchant_id' }).then();
      }
    }
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, currentUserId]);

  const showFeedback = (text: string, type: "success" | "info" = "success") => {
    setFeedbackMsg({ text, type });
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const compressAndStoreImage = (
    file: File,
    maxWidth: number,
    maxHeight: number,
    quality: number,
    storageKey: string,
    onSuccess: (base64: string) => void
  ) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL("image/jpeg", quality);
          try {
            localStorage.setItem(storageKey, compressedBase64);
            onSuccess(compressedBase64);
          } catch (error) {
            console.error("Storage write failed, trying higher compression:", error);
            try {
              const smallerCanvas = document.createElement("canvas");
              const smWidth = Math.min(width, 200);
              const smHeight = Math.round((height * smWidth) / width);
              smallerCanvas.width = smWidth;
              smallerCanvas.height = smHeight;
              const smCtx = smallerCanvas.getContext("2d");
              if (smCtx) {
                smCtx.drawImage(img, 0, 0, smWidth, smHeight);
                const highCompressed = smallerCanvas.toDataURL("image/jpeg", 0.3);
                localStorage.setItem(storageKey, highCompressed);
                onSuccess(highCompressed);
                showFeedback("Image compressed significantly to fit within storage quota! ✓", "success");
              }
            } catch (innerError) {
              console.error("Storage quota completely exceeded", innerError);
              showFeedback("Storage quota exceeded! Please upload a smaller image file.", "info");
            }
          }
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Step 1: Account Login

  const triggerReset = () => {
    // Save current store config under the user's account key before clearing session
    // This way Kafayat's store is preserved when she logs back in
    if (currentUserId) {
      const currentStore = localStorage.getItem("my_store_config");
      if (currentStore) {
        localStorage.setItem(`sme_store_${currentUserId}`, currentStore);
      }
    }
    // Clear scoped chat history and session flags on logout
    if (currentUserId) {
      localStorage.removeItem(`store_chat_history_${currentUserId}`);
    }
    sessionStorage.removeItem("sme_routing_settled");
    sessionStorage.removeItem("sme_current_user");
    localStorage.removeItem("sme_logged_in");
    localStorage.removeItem("sme_current_user");
    setCurrentUserId("");
    setChatWizardActive(false);
    setSetupWizardDone(false);
    setWizardStep("add_product");
    setLoginStep("account");
    setOnboardingStep("login"); // <-- Critical: reset to login screen, not resume
    setAccountNo("");
    setOtpVal("");
    setPasswordVal("");
    setConfirmPasswordVal("");
    setShowConfirmPassword(false);
    setChatHistory([]);
    setShowResumeScreen(false);
    setShowLogoutModal(false);
    // Reset wizard state
    setWizardState({
      currentStep: 1,
      data: createEmptyOnboardingData(),
      isLoadingResponse: false,
      hasStarted: false
    });
    onLogout(); // sync App.tsx state (resets storeConfig and orders)
  };

  // NEW: Step-by-step onboarding wizard chat handler
  // ─────────────────────────────────────────────────────────────────
  // LOCAL MOCK MODE FOR AI RESPONSES
  // Toggle with VITE_USE_LOCAL_AI_MOCK=true in your environment.
  const useLocalAiMock = (import.meta as any).env?.VITE_USE_LOCAL_AI_MOCK === "true";

  const mockGTAssistant = async (
    messages: { role: string; content: string }[],
    systemPrompt: string
  ): Promise<string> => {
    await new Promise(resolve => setTimeout(resolve, 650));
    const lastUser = [...messages].reverse().find(m => m.role === "user");
    const userText = lastUser?.content.trim() || "";
    const normalized = userText.toLowerCase();
    const stepMatch = systemPrompt.match(/CURRENT STEP: (\d+) of 7/);
    const currentStep = stepMatch ? Number(stepMatch[1]) : 1;

    const categoryMap = [
      { key: "fashion", value: "Fashion & Apparel" },
      { key: "food", value: "Food & Beverages" },
      { key: "electronics", value: "Electronics" },
      { key: "beauty", value: "Beauty & Wellness" },
      { key: "home", value: "Home & Lifestyle" },
      { key: "services", value: "Services" },
      { key: "other", value: "Other" }
    ];

    const themeMap = [
      { key: "earth & clay", templateId: "slow_living", label: "Earth & Clay" },
      { key: "minimalist noir", templateId: "noir", label: "Minimalist Noir" },
      { key: "oceanic chic", templateId: "ocean_depth", label: "Oceanic Chic" },
      { key: "naija beats & threads", templateId: "festival_vibe", label: "Naija Beats & Threads" },
      { key: "classic slate", templateId: "classic", label: "Classic Slate" }
    ];

    const getCategory = () => categoryMap.find(c => normalized.includes(c.key));
    const getTheme = () => themeMap.find(t => normalized.includes(t.key) || normalized.includes(t.label.toLowerCase()));

    if (currentStep === 1) {
      if (/\b(yes|correct|confirm|sure|looks good|ok|okay)\b/i.test(normalized)) {
        return `Thank you. I have confirmed your account details and can proceed to the next step. <store_update>{"accountVerified": true}</store_update><step_complete>\n\nWhat is the name of your business?`;
      }
      return `Please confirm your GTCO account details so we can proceed with your store setup.`;
    }

    if (currentStep === 2) {
      const nameMatch = userText.match(/(?:business name|store name|my store is|my business is|called)\s*(?:is\s*)?(.*)/i);
      const businessName = (nameMatch?.[1] || userText).trim() || "My Business";
      return `Great. I have recorded your business name as "${businessName}". Next, what category best describes your business? Options: Fashion & Apparel, Food & Beverages, Electronics, Beauty & Wellness, Home & Lifestyle, Services, or Other. <store_update>{"businessName":"${businessName.replace(/"/g, '\\"')}"}</store_update><step_complete>`;
    }

    if (currentStep === 3) {
      const category = getCategory();
      if (category) {
        return `Excellent. ${category.value} is a good fit. Now please tell me your preferred brand colors or a short tagline. <store_update>{"category":"${category.value}"}</store_update><step_complete>`;
      }
      return `Please choose one of the category options above or describe your business category in a few words.`;
    }

    if (currentStep === 4) {
      const brandText = userText || "modern, elegant";
      const tagline = userText.length > 0 ? userText : "Minimalist elegance for modern shoppers.";
      return `Nice. I have captured your branding direction. Next, please choose a storefront theme: Earth & Clay, Minimalist Noir, Oceanic Chic, Naija Beats & Threads, or Classic Slate. <store_update>{"brandTagline":"${tagline.replace(/"/g, '\\"')}","brandColors":"${brandText.replace(/"/g, '\\"')}"}</store_update><step_complete>`;
    }

    if (currentStep === 5) {
      const theme = getTheme();
      if (theme) {
        return `Great choice. I have selected the ${theme.label} theme for your storefront. Next, please tell me the first product you want to add, including name, price, and category. <store_update>{"templateId":"${theme.templateId}"}</store_update><step_complete>`;
      }
      return `Please choose one of the theme options: Earth & Clay, Minimalist Noir, Oceanic Chic, Naija Beats & Threads, or Classic Slate.`;
    }

    if (currentStep === 6) {
      const productNameMatch = userText.match(/(?:product name|named|called)\s*(.*)/i);
      const productName = (productNameMatch?.[1] || userText || "Sample Product").trim();
      const priceMatch = userText.match(/(?:₦|ngn|naira)?\s*([0-9,]+)/i);
      const price = priceMatch ? Number(priceMatch[1].replace(/,/g, "")) : 12000;
      const category = getCategory()?.value || "General";
      const product = {
        id: `prod_mock_${Date.now()}`,
        name: productName,
        price,
        description: "Generated product for your storefront.",
        category,
        image: "📦",
        stock: 10,
        isActive: true
      };
      return `Product added successfully. I have created a listing for "${product.name}" at ₦${product.price.toLocaleString()}. When you are ready, confirm to publish your store and make it live. <store_update>${JSON.stringify({ products: [product] }).replace(/</g, "\\u003c")}</store_update><step_complete>`;
    }

    if (currentStep === 7 || /publish|live|confirm/i.test(normalized)) {
      return `All set. Your storefront is ready to publish. I have marked your setup as complete. <step_complete>`;
    }

    return `Thank you. I am ready to continue with your storefront setup.`;
  };

  const callGTAssistant = async (
    messages: { role: string; content: string }[],
    systemPrompt: string
  ): Promise<string> => {
    if (useLocalAiMock) {
      return mockGTAssistant(messages, systemPrompt);
    }

    const apiKey = (import.meta as any).env?.VITE_GROQ_API_KEY || "";

    // BACKEND HANDOFF: Replace this URL with your server endpoint
    // e.g. const response = await fetch("https://yourbackend.com/api/chat", { ... })
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        max_tokens: 1024,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages
        ]
      })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `API error ${response.status}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || "";
  };

  // ─────────────────────────────────────────────────────────────────
  // TYPEWRITER EFFECT — smooth RAF-based, no stutter
  // Batches characters per animation frame so React re-renders stay
  // minimal. Feels like a real streaming AI response.
  // ─────────────────────────────────────────────────────────────────
  const typewriterRafRef = useRef<number | null>(null);

  const typewriterReveal = (
    fullText: string,
    msgId: string,
    onComplete?: () => void
  ) => {
    // Cancel any in-progress typewriter
    if (typewriterRafRef.current !== null) {
      cancelAnimationFrame(typewriterRafRef.current);
      typewriterRafRef.current = null;
    }

    const lines = fullText.split(/\r?\n/);
    let currentLine = 0;
    let elapsedSinceLast = 0;
    let lastTimestamp = performance.now();

    const getDelayForLine = (line: string) => {
      const base = 180;
      const perChar = 18;
      return Math.min(1200, base + line.length * perChar);
    };

    const tick = (timestamp: number) => {
      elapsedSinceLast += timestamp - lastTimestamp;
      lastTimestamp = timestamp;

      const delay = getDelayForLine(lines[currentLine] || "");
      if (elapsedSinceLast >= delay) {
        currentLine += 1;
        elapsedSinceLast = 0;
        setChatHistory(prev =>
          prev.map(m =>
            m.id === msgId
              ? { ...m, content: lines.slice(0, currentLine).join("\n") }
              : m
          )
        );
      }

      if (currentLine < lines.length) {
        typewriterRafRef.current = requestAnimationFrame(tick);
      } else {
        typewriterRafRef.current = null;
        onComplete?.();
      }
    };

    typewriterRafRef.current = requestAnimationFrame(tick);
  };

  // ─────────────────────────────────────────────────────────────────
  // PARSE STORE UPDATE from AI response
  // Extracts <store_update>{...}</store_update> and applies to storeConfig
  // ─────────────────────────────────────────────────────────────────
  const parseAndApplyStoreUpdate = (rawText: string): string => {
    const match = rawText.match(/<store_update>([\s\S]*?)<\/store_update>/);
    if (match) {
      try {
        const updates = JSON.parse(match[1]);
        // Map AI field names to storeConfig field names
        const configUpdates: Partial<typeof storeConfig> = {};
        if (updates.businessName) configUpdates.name = updates.businessName;
        if (updates.tagline) configUpdates.tagline = updates.tagline;
        if (updates.about) configUpdates.about = updates.about;
        if (updates.category) configUpdates.category = updates.category;
        if (updates.contactPhone) configUpdates.contactPhone = updates.contactPhone;
        if (updates.templateId) configUpdates.templateId = updates.templateId;
        if (updates.customColor) configUpdates.customColor = updates.customColor;
        if (updates.brandLogoUrl) configUpdates.brandLogoUrl = updates.brandLogoUrl;
        if (updates.logoUrl) configUpdates.brandLogoUrl = updates.logoUrl;
        if (updates.storeBannerUrl) configUpdates.storeBannerUrl = updates.storeBannerUrl;

        if (Object.keys(configUpdates).length > 0) {
          setStoreConfig(prev => ({ ...prev, ...configUpdates }));
        }

        // Update wizard data too
        setWizardState(prev => {
          const newData = { ...prev.data };
          if (updates.businessName) newData.businessName = updates.businessName;
          if (updates.tagline) newData.brandTagline = updates.tagline;
          if (updates.category) newData.businessCategory = updates.category;
          if (updates.contactPhone) newData.businessContact = updates.contactPhone;
          if (updates.templateId) newData.selectedTheme = updates.templateId;
          if (updates.accountVerified) newData.accountVerified = true;
          if (updates.published) newData.published = true;
          return { ...prev, data: newData };
        });
      } catch (_) {
        // Silently ignore malformed JSON
      }
    }
    // Return clean text with all tags stripped
    return rawText
      .replace(/<store_update>[\s\S]*?<\/store_update>/g, "")
      .replace(/<step_complete>/g, "")
      .trim();
  };

  // ─────────────────────────────────────────────────────────────────
  // MAIN CHAT MESSAGE HANDLER
  // Used by both Setup Wizard and Command Centre
  // ─────────────────────────────────────────────────────────────────
  const handleSendChatMessage = async (msgText: string) => {
    if (!msgText.trim() || wizardState.isLoadingResponse) return;

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: "user",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      content: msgText
    };

    // Intercept onboarding yes/no after a product add
    if (wizardState.currentStep === ONBOARDING_STEPS.PRODUCTS && awaitingAddAnotherResponse) {
      const normalized = msgText.trim().toLowerCase();
      const wantsMore = /\b(yes|yep|sure|add another|another|please)\b/.test(normalized);
      const wantsNo = /\b(no|not now|continue|done|finish|next)\b/.test(normalized);

      if (wantsMore || wantsNo) {
        setChatHistory(prev => [
          ...prev,
          userMsg,
          {
            id: `model_onboarding_add_response_${Date.now()}`,
            role: "model",
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            content: wantsMore
              ? "Great! The product form is back. Add another product using the same fields below."
              : "Perfect. Moving on to review and publish. You can confirm your store details in the chat now."
          }
        ]);

        setAwaitingAddAnotherResponse(false);
        if (wantsMore) {
          setOnboardingProductCardVisible(true);
        } else {
          setWizardState(prev => ({ ...prev, currentStep: ONBOARDING_STEPS.REVIEW_PUBLISH }));
        }
        return;
      }

      setChatHistory(prev => [
        ...prev,
        userMsg,
        {
          id: `model_onboarding_add_response_${Date.now()}`,
          role: "model",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          content: "I didn't quite catch that. Reply 'Yes' to add another product, or 'No' to continue to review and publish."
        }
      ]);
      setChatInput("");
      return;
    }

    setChatHistory(prev => [...prev, userMsg]);
    setChatInput("");
    setWizardState(prev => ({ ...prev, isLoadingResponse: true }));

    // Placeholder message with typing indicator — typewriter fills it in
    const assistantMsgId = `model_${Date.now()}`;
    const placeholderMsg: ChatMessage = {
      id: assistantMsgId,
      role: "model",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      content: "···" // typing indicator, replaced by typewriter
    };
    setChatHistory(prev => [...prev, placeholderMsg]);

    try {
      // Build the right system prompt based on context
      const isCommandCentre = setupWizardDone;

      const systemPrompt = isCommandCentre
        ? buildCommandCentreSystemPrompt(
            storeConfig.name,
            storeConfig.category,
            storeConfig.products.length,
            storeConfig.products.filter(p => p.isActive).length,
            orders.length,
            orders.reduce((sum, o) => sum + (o.total || 0), 0)
          )
        : buildWizardSystemPrompt(
            wizardState.currentStep,
            wizardState.data,
            {
              name: wizardState.data.ownerName || storeConfig.name || "there",
              accountNumber: currentUserId || "—",
              phone: storeConfig.contactPhone || "—",
              address: storeConfig.location || "—"
            }
          );

      // Build message history for API — exclude system messages and empty placeholders
      const apiMessages = chatHistory
        .filter(m => m.content.trim() && !m.isSystem)
        .map(m => ({
          role: m.role === "user" ? "user" : "assistant",
          content: m.content
        }));
      apiMessages.push({ role: "user", content: msgText });

      const rawResponse = await callGTAssistant(apiMessages, systemPrompt);

      // Parse and apply any store updates from the response
      const cleanText = parseAndApplyStoreUpdate(rawResponse);
      const stepComplete = rawResponse.includes("<step_complete>");

      // Start typewriter reveal
      typewriterReveal(cleanText, assistantMsgId, () => {
        // After typewriter finishes, advance step if needed
        if (!isCommandCentre && stepComplete) {
          setWizardState(prev => {
            const nextStep = Math.min(prev.currentStep + 1, TOTAL_ONBOARDING_STEPS) as any;
            const newData = { ...prev.data };
            newData.completedSteps = new Set([...prev.data.completedSteps, prev.currentStep]);

            // Save progress to localStorage
            if (currentUserId) {
              const progressPercent = Math.round((nextStep / TOTAL_ONBOARDING_STEPS) * 100);
              localStorage.setItem(`sme_onboarding_${currentUserId}`, JSON.stringify({
                onboardingStatus: nextStep > TOTAL_ONBOARDING_STEPS ? "complete" : "in_progress",
                onboardingStep: nextStep
              }));
            }

            // If final step, mark setup as done
            if (prev.currentStep >= TOTAL_ONBOARDING_STEPS) {
              setSetupWizardDone(true);
              setChatWizardActive(false);
              setActiveTab("dashboard");
              showFeedback("🎉 Your store is live! Welcome to GT Store360!", "success");
            }

            return { ...prev, currentStep: nextStep, data: newData, isLoadingResponse: false };
          });
        } else {
          setWizardState(prev => ({ ...prev, isLoadingResponse: false }));
        }
      });

    } catch (err: any) {
      console.error("GT Assistant error:", err);
      const errorText = "Ah, my friend — something went wrong with my connection. Please try again in a moment!";
      typewriterReveal(errorText, assistantMsgId, () => {
        setWizardState(prev => ({ ...prev, isLoadingResponse: false }));
      });
    }
  };

  // Initialize wizard on first chat open — Claude sends the opening message
  useEffect(() => {
    if (
      activeTab === "chat" &&
      chatWizardActive &&
      !setupWizardDone &&
      !showResumeScreen &&
      !wizardState.hasStarted &&
      loginStep === "done"
    ) {
      setWizardState(prev => ({ ...prev, hasStarted: true, isLoadingResponse: true }));

      const initMsgId = `wizard_init_${Date.now()}`;
      const placeholderMsg: ChatMessage = {
        id: initMsgId,
        role: "model",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        content: "···"
      };
      setChatHistory([placeholderMsg]);

      // Ask Claude to send the opening greeting
      const systemPrompt = buildWizardSystemPrompt(
        1,
        createEmptyOnboardingData(),
        {
          name: storeConfig.name || "there",
          accountNumber: currentUserId || "—",
          phone: storeConfig.contactPhone || "—",
          address: storeConfig.location || "—"
        }
      );

      callGTAssistant(
        [{ role: "user", content: "Hello, I want to set up my GT Store360." }],
        systemPrompt
      ).then(raw => {
        const clean = parseAndApplyStoreUpdate(raw);
        typewriterReveal(clean, initMsgId, () => {
          setWizardState(prev => ({ ...prev, isLoadingResponse: false }));
        });
      }).catch(() => {
        const fallback = "Welcome. I am GT Assistant, your AI guide for building your digital storefront. Let's get started — can you confirm your GTCO account details are correct?";
        typewriterReveal(fallback, initMsgId, () => {
          setWizardState(prev => ({ ...prev, isLoadingResponse: false }));
        });
      });
    }
  }, [activeTab, chatWizardActive, setupWizardDone, showResumeScreen, wizardState.hasStarted, loginStep]);

  // Helper template click
  const applyTemplate = (key: string) => {
    const template = storeTemplates[key];
    if (template) {
      setStoreConfig(template.config);
      showFeedback(`Applied the ${template.title} theme and inventory template!`, "success");
      
      // Post system status into chat
      setChatHistory(prev => [
        ...prev,
        {
          id: `sys_t_${Date.now()}`,
          role: "model",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          content: `Excellent choice! I have loaded your high-fidelity storefront for a premium **${template.config.category}** business on the **${template.config.theme}** theme! You can see it live in the preview on the right. Oya, ask me to add some custom items or change prices!`,
          isSystem: true
        }
      ]);
    }
  };

  // Manual actions
  const toggleProductActive = (id: string) => {
    const updated = storeConfig.products.map(p => p.id === id ? { ...p, isActive: !p.isActive } : p);
    setStoreConfig({ ...storeConfig, products: updated });
    showFeedback("Product status toggled successfully.");
  };

  const deleteProduct = (id: string) => {
    const original = storeConfig.products.find(p => p.id === id);
    const updated = storeConfig.products.filter(p => p.id !== id);
    setStoreConfig({ ...storeConfig, products: updated });
    showFeedback("Product deleted from storefront inventory.");

    if (original) {
      setActionProductDetails({
        id: original.id,
        name: original.name,
        price: original.price,
        sku: `MSW-${new Date().getFullYear()}-${original.id.substring(original.id.length - 3).toUpperCase()}`,
        image: original.image,
        category: original.category,
        originalProduct: original
      });
      setActionScreen("deleted");
    }
  };

  const handleUndoDelete = () => {
    if (actionProductDetails?.originalProduct) {
      setStoreConfig(prev => ({
        ...prev,
        products: [actionProductDetails.originalProduct, ...prev.products]
      }));
      showFeedback("Reinstated product successfully!", "success");
    }
    setActionScreen(null);
    setActionProductDetails(null);
  };

  const handleSaveProductEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    if (isAddingProduct) {
      const newProd: Product = {
        id: `prod_m_${Date.now()}`,
        name: editingProduct.name || "Unnamed Product",
        price: Number(editingProduct.price) || 0,
        description: editingProduct.description || "",
        category: editingProduct.category || "General",
        image: editingProduct.image || "📦",
        stock: Number(editingProduct.stock) || 10,
        isActive: true
      };
      setStoreConfig({ ...storeConfig, products: [newProd, ...storeConfig.products] });
      showFeedback("New product added successfully!", "success");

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
    } else {
      const original = storeConfig.products.find(p => p.id === editingProduct.id);
      const updated = storeConfig.products.map(p => 
        p.id === editingProduct.id ? { ...p, ...editingProduct } as Product : p
      );
      setStoreConfig({ ...storeConfig, products: updated });
      showFeedback("Product modified successfully!", "success");

      setActionProductDetails({
        id: editingProduct.id,
        name: editingProduct.name || "",
        price: Number(editingProduct.price) || 0,
        oldPrice: original ? original.price : (Number(editingProduct.price) * 0.9),
        newPrice: Number(editingProduct.price) || 0,
        sku: `GT-${(editingProduct.name || "PROD").substring(0, 3).toUpperCase()}-001`,
        image: editingProduct.image || "📦",
        category: editingProduct.category || "General"
      });
      setActionScreen("updated");
    }

    setEditingProduct(null);
    setIsAddingProduct(false);
  };

  const duplicateProduct = (prod: Product) => {
    const newProd: Product = {
      ...prod,
      id: `prod_d_${Date.now()}`,
      name: `${prod.name} (Copy)`,
      isActive: true
    };
    setStoreConfig({ ...storeConfig, products: [newProd, ...storeConfig.products] });
    showFeedback("Product duplicated successfully!", "success");
    setEditingProduct(null);
    setIsAddingProduct(false);
  };

  const handleDeleteProductFromDetail = (id: string) => {
    deleteProduct(id);
    setEditingProduct(null);
    setIsAddingProduct(false);
  };

  const updateManualSettings = (field: keyof StoreConfig, value: any) => {
    setStoreConfig({ ...storeConfig, [field]: value });
  };

  const updateOrderStatus = (orderId: string, nextStatus: "paid" | "dispatched" | "completed") => {
    const updated = orders.map(ord => {
      if (ord.id === orderId) {
        return {
          ...ord,
          orderStatus: nextStatus,
          paymentStatus: nextStatus === "paid" || nextStatus === "dispatched" || nextStatus === "completed" ? "success" : ord.paymentStatus
        } as Order;
      }
      return ord;
    });
    setOrders(updated);
    showFeedback(`Order #${orderId.substring(0, 6)} status updated to: ${nextStatus.toUpperCase()}`, "success");
  };

  const copyStorefrontLink = () => {
    navigator.clipboard.writeText(window.location.href);
    showFeedback("Copied mock storefront link to your clipboard! 🔗", "success");
  };

  // Guard: don't render anything until routing is settled — prevents flash of wrong view on reload
  if (loginStep === "done" && !isRouted) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-400 font-semibold tracking-wide">Loading your store...</p>
        </div>
      </div>
    );
  }

  // Track A Onboarding Steps
  if (loginStep !== "done" || showResumeScreen) {
    return (
      <div className="h-screen bg-[#FAF8F5] flex selection:bg-orange-600 selection:text-white relative font-sans overflow-hidden" id="sme-onboarding-split">
        
        {/* LEFT COLUMN: HERO VISUAL PORTRAIT AND METRICS */}
        <div className="hidden lg:flex lg:w-1/2 relative flex-col justify-between p-12 py-16 text-white h-screen">
          {/* Background Image of Amaka */}
          <div className="absolute inset-0 z-0">
            <img 
              src="/src/assets/images/amaka_portrait_1779555442257.png" 
              referrerPolicy="no-referrer" 
              className="w-full h-full object-cover scale-[1.02] transition-transform duration-700 hover:scale-105" 
              alt="GT Store360 Business Owner" 
            />
            <div className="absolute inset-0 bg-gradient-to-tr from-[#311105]/85 via-[#DF4B0C]/35 to-[#24120B]/20 mix-blend-multiply opacity-95"></div>
            <div className="absolute inset-0 bg-orange-600/15 mix-blend-color opacity-90"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-[#090706]/90 via-transparent to-transparent opacity-90"></div>
          </div>
          {/* Top spacer / placeholder */}
          <div className="relative z-10"></div>

          {/* Bottom branding detail */}
          <div className="relative z-10 space-y-4 max-w-lg mt-auto animate-fade-in text-left">
            {/* Store Icon Emblem */}
            <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center shadow-xl transform hover:scale-105 transition-transform duration-300 overflow-hidden">
              <img src={gtlogo} alt="GT Store360 logo" className="w-12 h-12 object-contain" />
            </div>

            <h2 className="text-4xl font-extrabold tracking-tight text-white leading-tight font-display">
              {onboardingStep === "register" ? "Empowering Nigerian Entrepreneurs" : "GT Store360"}
            </h2>
            
            <p className="text-orange-100/90 text-sm md:text-base leading-relaxed font-sans max-w-md">
              {onboardingStep === "login" && "Your digital commerce hub"}
              {onboardingStep === "register" && "Join the AI-driven commerce platform built specifically for your growth. Experience seamless transactions and intelligent business management."}
              {onboardingStep === "otp" && "Bank-grade security meets intelligent commerce. Enter your verification code to access your command center."}
              {onboardingStep === "password" && "Bank-grade security meets intelligent commerce. Secure your future storefront."}
              {onboardingStep === "resume" && "Welcome back to your business."}
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: INTERACTIVE HIGH-FIDELITY SETUP WORKSPACE */}
        <div className="w-full lg:w-1/2 flex flex-col justify-center items-center p-6 md:p-12 h-screen relative z-10">
          
          {/* DESIGN 1: WELCOME BACK (LOGIN) */}
          {onboardingStep === "login" && (
            <div className="w-full max-w-sm space-y-8 animate-fade-in text-left">
              <div className="space-y-1">
                <h2 className="text-3xl font-black text-slate-900 tracking-tight font-display">Welcome to GT Store360</h2>
                <p className="text-slate-500 text-sm">Sign in to manage your store and view insights.</p>
              </div>

              <form key={`${currentUserId}-${loginStep}`} onSubmit={async (e) => {
                e.preventDefault();
                if (accountNo.length !== 10 || !/^\d+$/.test(accountNo)) {
                  setAccountError("Please enter your valid 10-digit SME Account Number.");
                  return;
                }
                const email = `${accountNo}@sme.gtbank.com`;
                const { data, error } = await supabase.auth.signInWithPassword({
                  email,
                  password: passwordVal,
                });

                if (error) {
                  setAccountError(error.message);
                  return;
                }

                if (data.user) {
                  setAccountError("");
                  const savedProgress = getUserOnboardingState(accountNo);
                  setUserOnboardingProgress(savedProgress);
                  setCurrentUserId(data.user.id);

                  if (savedProgress.onboardingStatus === "complete") {
                    setSetupWizardDone(true);
                    setChatWizardActive(false);
                    setWizardStep("completed");
                    setActiveTab("dashboard");
                    setLoginStep("done");
                    return;
                  }

                  setSetupWizardDone(false);
                  setLoginStep("done");
                  setShowResumeScreen(true);
                  setOnboardingStep("resume");
                  return;
                }
              }} className="space-y-5">
                
                {/* Field: Account number */}
                <div className="space-y-1.5">
                  <label className="text-slate-800 text-xs font-semibold tracking-wide block">SME Account Number</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M3 21h18M3 10h18M5 10v11M19 10v11M9 10v11M15 10v11M12 2v4M12 10V6M3 10l9-8 9 8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <input
                      type="text"
                      name="sme-account"
                      autoComplete="off"
                      required
                      maxLength={10}
                      value={accountNo}
                      onChange={(e) => {
                        setAccountNo(e.target.value.replace(/\D/g, ""));
                        setAccountError("");
                      }}
                      placeholder="e.g. 0123456789"
                      className="w-full bg-white border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl py-3 pl-10 pr-4 text-sm text-slate-900 transition-all font-mono placeholder:font-sans placeholder-slate-400 shadow-sm"
                      id="account-input"
                    />
                  </div>
                  {accountError && <p className="text-red-500 text-xs font-medium">{accountError}</p>}
                </div>

                {/* Field: Password */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-slate-800 text-xs font-semibold tracking-wide block">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        if (accountNo.length !== 10 || !/^\d+$/.test(accountNo)) {
                          setAccountError("Enter your 10-digit SME Account Number to reset password.");
                          return;
                        }
                        const storedPassword = getStoredPassword(accountNo);
                        if (!storedPassword) {
                          setAccountError("You don't have an account yet. Please click \"Activate Your Account\" below to get started.");
                          return;
                        }
                        setAccountError("");
                        const token = Math.floor(100000 + Math.random() * 900000).toString();
                        setGeneratedOtp(token);
                        setCountdown(119);
                        setOtpVal("");
                        setIsResetFlow(true);
                        setOnboardingStep("otp");
                        alert(`A password reset code has been sent: ${token}`);
                      }}
                      className="text-xs text-orange-600 font-bold hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <input
                      type={showPassword ? "text" : "password"}
                      name="sme-password"
                      autoComplete="new-password"
                      required
                      value={passwordVal}
                      onChange={(e) => setPasswordVal(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full bg-white border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl py-3 pl-10 pr-10 text-sm text-slate-900 shadow-sm"
                      id="password-input"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round" strokeLinejoin="round" />
                          <circle cx="12" cy="12" r="3" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" strokeLinecap="round" strokeLinejoin="round" />
                          <line x1="1" y1="1" x2="23" y2="23" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {/* Checkbox */}
                <div className="flex items-center gap-2 pt-1 font-sans">
                  <input
                    type="checkbox"
                    id="remember-me"
                    className="rounded border-slate-350 text-orange-600 focus:ring-orange-500 w-4 h-4"
                    defaultChecked
                  />
                  <label htmlFor="remember-me" className="text-xs text-slate-500 font-medium select-none cursor-pointer">
                    Remember me on this device
                  </label>
                </div>

                {/* Sign In Button */}
                <button
                  type="submit"
                  className="w-full py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-black tracking-wide rounded-xl shadow-lg hover:shadow-orange-600/10 transition-all flex items-center justify-center gap-2 cursor-pointer text-sm border border-transparent"
                  id="login-btn-step1"
                >
                  <span>Sign In</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

              </form>

              {/* Link to Registration state */}
              <div className="pt-4 border-t border-slate-100 text-center">
                <p className="text-xs text-slate-500 font-semibold font-sans">
                  New to GT Store360?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountError("");
                      setAccountNo("");
                      setPasswordVal("");
                      setOtpVal("");
                      setOnboardingStep("register");
                    }}
                    className="text-orange-600 font-extrabold hover:underline"
                  >
                    Activate Your Account
                  </button>
                </p>
              </div>

            </div>
          )}

          {/* DESIGN 5: REGISTER YOUR BUSINESS (ACTIVATION) */}
          {onboardingStep === "register" && (
            <div className="w-full max-w-sm bg-white border border-slate-100/80 shadow-2xl rounded-2xl p-8 space-y-6 animate-fade-in text-left">
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight font-display">Register your Business</h2>
                <p className="text-slate-500 text-xs px-2 leading-relaxed">
                  Enter your GTCO SME Account Number to begin verification.
                </p>
              </div>

              <form onSubmit={(e) => {
                e.preventDefault();
                if (accountNo.length !== 10 || !/^\d+$/.test(accountNo)) {
                  setAccountError("Account number must be exactly 10 digits.");
                  return;
                }
                setAccountError("");
                const code = "123456";
                setGeneratedOtp(code);
                setCountdown(119);
                setIsResetFlow(false);
                setOnboardingStep("otp");
              }} className="space-y-4">
                
                <div className="space-y-1.5">
                  <label className="text-slate-700 text-xs font-semibold block">GTCO SME Account Number</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M3 21h18M3 10h18M5 10v11M19 10v11M9 10v11M15 10v11M12 2v4M12 10V6M3 10l9-8 9 8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <input
                      type="text"
                      maxLength={10}
                      required
                      value={accountNo}
                      onChange={(e) => {
                        setAccountNo(e.target.value.replace(/\D/g, ""));
                        setAccountError("");
                      }}
                      placeholder="0123456789"
                      className="w-full bg-[#FAF9F5] border border-slate-250/65 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl py-3.5 pl-10 pr-4 text-sm text-slate-900 transition-all font-mono placeholder:font-sans"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">10-digit NUBAN account number.</p>
                  {accountError && <p className="text-red-500 text-xs font-semibold">{accountError}</p>}
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-black tracking-wide rounded-xl shadow-lg transition-all flex items-center justify-center gap-1 text-sm cursor-pointer border border-transparent"
                >
                  Start Verification
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountError("");
                      setIsResetFlow(false);
                      setConfirmPasswordVal("");
                      setShowConfirmPassword(false);
                      setOnboardingStep("login");
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-orange-600 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>Back to Login</span>
                  </button>
                </div>

              </form>
            </div>
          )}

          {/* DESIGN 3: VERIFY YOUR IDENTITY (OTP) */}
          {onboardingStep === "otp" && (
            <div className="w-full max-w-sm bg-white border border-slate-100 shadow-2xl rounded-2xl p-8 space-y-6 animate-fade-in text-left relative" id="otp-card">
              
              {/* Shield Padlock badge floating in top center of card */}
              <div className="flex justify-center">
                <div className="w-12 h-12 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center border border-orange-100 shadow-sm">
                  <svg className="w-5 h-5 text-orange-650" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>

              <div className="text-center space-y-2">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight font-display">Verify your Identity</h2>
                <p className="text-slate-500 text-xs px-2 leading-relaxed">
                  {isResetFlow
                    ? "We've sent a 6-digit password reset code to your registered mobile number ending in ****89."
                    : "We've sent a 6-digit security code to your registered mobile number ending in ****89."}
                </p>
              </div>

              {/* Six Segment Row input elements */}
              <div className="relative pt-2">
                
                {/* Visual indicator cells */}
                <div className="flex items-center justify-center gap-2">
                  {Array.from({ length: 3 }).map((_, idx) => {
                    const char = otpVal[idx] || "";
                    const isFocused = idx === Math.min(otpVal.length, 5);
                    return (
                      <div 
                        key={idx} 
                        className={`w-10 h-12 rounded-xl bg-[#FAF9F6] border-2 text-center flex items-center justify-center font-bold text-lg text-slate-900 transition-all ${
                          isFocused ? "border-orange-500 ring-1 ring-orange-400 scale-[1.02]" : "border-slate-200"
                        }`}
                      >
                        {char}
                      </div>
                    );
                  })}
                  
                  <span className="text-slate-300 font-black text-sm mx-1">-</span>
                  
                  {Array.from({ length: 3 }).map((_, idx) => {
                    const realIdx = idx + 3;
                    const char = otpVal[realIdx] || "";
                    const isFocused = realIdx === Math.min(otpVal.length, 5);
                    return (
                      <div 
                        key={realIdx} 
                        className={`w-10 h-12 rounded-xl bg-[#FAF9F6] border-2 text-center flex items-center justify-center font-bold text-lg text-slate-900 transition-all ${
                          isFocused ? "border-orange-500 ring-1 ring-orange-400 scale-[1.02]" : "border-slate-200"
                        }`}
                      >
                        {char}
                      </div>
                    );
                  })}
                </div>

                {/* Actual functioning text field placed invisibly directly over slots */}
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otpVal}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "");
                    setOtpVal(val);
                    setOtpError("");
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-center font-mono text-lg tracking-widest"
                  autoFocus
                />
              </div>

              {otpError && <p className="text-red-500 text-xs text-center font-bold">{otpError}</p>}

              {/* Helpful sandbox clearance tips */}
              <div className="p-2.5 bg-[#FCF9F2] rounded-xl text-center border border-orange-100">
                <span className="text-[10px] text-orange-700 font-mono font-bold tracking-wider">
                  🔑 SYSTEM DIRECT MOCK CODE IS: <span className="font-black underline">{generatedOtp || "123456"}</span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (otpVal.length !== 6) {
                    setOtpError("Must be exactly 6 digits.");
                    return;
                  }
                  if (generatedOtp && otpVal !== "123456" && otpVal !== generatedOtp) {
                    setOtpError("Incorrect OTP verification code block.");
                    return;
                  }
                  setOtpError("");
                  setOnboardingStep("password");
                }}
                className="w-full py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-black tracking-wide rounded-xl shadow-lg transition-all flex items-center justify-center gap-1 text-sm cursor-pointer border border-transparent"
              >
                <span>Verify & Continue</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {/* Countdown metrics */}
              <div className="text-center space-y-2 pt-1">
                <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Didn't receive the code?</p>
                
                <div className="flex items-center justify-center gap-2 text-xs font-semibold">
                  <span className="font-mono text-slate-800">{formatTimer(countdown)}</span>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => {
                      const token = Math.floor(100000 + Math.random() * 900000).toString();
                      setGeneratedOtp(token);
                      setCountdown(119);
                      setOtpVal("");
                      alert(`A new verification SMS code has been generated: ${token}`);
                    }}
                    className="text-orange-600 font-bold hover:underline"
                  >
                    Resend Code
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOnboardingStep("login");
                    setAccountError("");
                    setOtpError("");
                    setOtpVal("");
                    setGeneratedOtp("");
                    setIsResetFlow(false);
                  }}
                  className="text-xs text-slate-500 hover:text-orange-600 font-bold"
                >
                  ← Back to Login
                </button>
              </div>

            </div>
          )}

          {/* DESIGN 4: SECURE YOUR STORE (PASSWORD CREATION) */}
          {onboardingStep === "password" && (
            <div className="w-full max-w-sm bg-white border border-slate-100 shadow-2xl rounded-2xl p-8 space-y-6 animate-fade-in text-left" id="password-setup-card">
              <div className="space-y-1">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight font-display">Secure your Store</h2>
                <p className="text-slate-500 text-xs leading-relaxed">
                  {isResetFlow
                    ? "Choose a new password for your GTStore360 account. You will be signed in after resetting."
                    : "Create a strong password to protect your GTStore360 account."}
                </p>
              </div>

              <div className="space-y-4">
                
                {/* Proposed password input */}
                <div className="space-y-1.5 font-sans">
                  <label className="text-slate-700 text-xs font-semibold block">New Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={passwordVal}
                      onChange={(e) => {
                        setPasswordVal(e.target.value);
                        if (confirmPasswordError) setConfirmPasswordError("");
                      }}
                      placeholder="Enter your new password"
                      className="w-full bg-white border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl py-3 pl-4 pr-10 text-sm font-mono tracking-wide"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round" strokeLinejoin="round" />
                          <circle cx="12" cy="12" r="3" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" strokeLinecap="round" strokeLinejoin="round" />
                          <line x1="1" y1="1" x2="23" y2="23" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {/* Password Strength Card Details (Exact copy of Design 4 visual) */}
                <div className="bg-[#FAF9F5] border border-slate-200/60 rounded-xl p-4 space-y-3.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Password Strength</span>
                    <span className={`${strengthColorClass} font-extrabold text-xs`}>{strengthLabel}</span>
                  </div>

                  {/* 4 strength visual blocks */}
                  <div className="grid grid-cols-4 gap-1.5 h-1.5">
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`rounded-full ${idx < strengthScore ? (strengthScore >= 3 ? 'bg-emerald-500' : 'bg-orange-600') : 'bg-slate-200'}`}
                      ></div>
                    ))}
                  </div>

                  {/* Interactive specifications checklist with bullets */}
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-2">
                      {passwordChecks.minLength ? (
                        <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-slate-300 bg-white shrink-0 block"></span>
                      )}
                      <span className={`font-medium ${passwordChecks.minLength ? 'text-slate-700' : 'text-slate-400'}`}>At least 8 characters</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {passwordChecks.hasNumber ? (
                        <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-slate-300 bg-white shrink-0 block"></span>
                      )}
                      <span className={`font-medium ${passwordChecks.hasNumber ? 'text-slate-700' : 'text-slate-400'}`}>Contains a number</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {passwordChecks.hasSpecial ? (
                        <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-slate-300 bg-white shrink-0 block"></span>
                      )}
                      <span className={`${passwordChecks.hasSpecial ? 'text-slate-700' : 'text-slate-400'}`}>Contains a special symbol</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {passwordChecks.mixedCase ? (
                        <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-slate-300 bg-white shrink-0 block"></span>
                      )}
                      <span className={`${passwordChecks.mixedCase ? 'text-slate-700' : 'text-slate-400'}`}>Contains both upper and lower case letters</span>
                    </div>
                  </div>
                </div>

                {/* Confirm Password input */}
                <div className="space-y-1.5 font-sans">
                  <label className="text-slate-700 text-xs font-semibold block">Confirm Password</label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      value={confirmPasswordVal}
                      onChange={(e) => {
                        setConfirmPasswordVal(e.target.value);
                        if (confirmPasswordError) setConfirmPasswordError("");
                      }}
                      placeholder="Re-enter your password to confirm"
                      className="w-full bg-white border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl py-3 pl-4 pr-10 text-sm font-mono tracking-wide"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showConfirmPassword ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round" strokeLinejoin="round" />
                          <circle cx="12" cy="12" r="3" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" strokeLinecap="round" strokeLinejoin="round" />
                          <line x1="1" y1="1" x2="23" y2="23" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  </div>
                  <div className="h-5">
                    {confirmPasswordError && (
                      <p className="text-red-500 text-xs font-medium mt-1">{confirmPasswordError}</p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOnboardingStep("login");
                    setAccountNo("");
                    setPasswordVal("");
                    setConfirmPasswordVal("");
                    setConfirmPasswordError("");
                    setOtpVal("");
                    setShowPassword(false);
                    setShowConfirmPassword(false);
                    setIsResetFlow(false);
                  }}
                  className="w-full py-3 bg-white text-slate-700 font-bold rounded-xl border border-slate-200 hover:bg-slate-50 transition-all text-sm cursor-pointer"
                >
                  Go back to login
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    if (passwordVal.length < 4) {
                      alert("Password must be at least 4 characters long.");
                      return;
                    }
                    if (passwordVal !== confirmPasswordVal) {
                      setConfirmPasswordError("Passwords do not match. Please confirm your password.");
                      return;
                    }
                    
                    const email = `${accountNo}@sme.gtbank.com`;
                    
                    if (isResetFlow) {
                      saveStoredPassword(accountNo, passwordVal);
                      setIsResetFlow(false);
                      setConfirmPasswordVal("");
                      setPasswordVal("");
                      setShowPassword(false);
                      setShowConfirmPassword(false);
                      setOnboardingStep("login");
                      setAccountError("Password reset complete. Please log in with your new password.");
                      showFeedback("Password reset complete. Use your new password to sign in.", "success");
                      return;
                    }

                    if (accountNo) {
                      const { data, error } = await supabase.auth.signUp({
                        email,
                        password: passwordVal,
                      });
                      
                      if (error) {
                        setConfirmPasswordError(error.message);
                        return;
                      }
                      if (data.user) {
                        setCurrentUserId(data.user.id);
                      }
                    }
                    setConfirmPasswordVal("");
                    setPasswordVal("");
                    // Go to dashboard with chatWizardActive false — shows the
                    // existing Welcome/Get Started page before the chat begins
                    setSetupWizardDone(false);
                    setChatWizardActive(false);
                    setWizardStep("add_product");
                    setActiveTab("chat");
                    setLoginStep("done");
                  }}
                  className="w-full py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-black tracking-wide rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 text-sm cursor-pointer border border-transparent"
                  id="complete-verification-step3"
                >
                  <span>Complete Registration</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

              </div>
            </div>
          )}

          {/* DESIGN 2: SETUP PROGRESS (WELCOME BACK AMAKA, 40%) */}
          {onboardingStep === "resume" && (
            <div className="w-full max-w-sm bg-white border border-slate-150 shadow-2xl rounded-2xl p-8 space-y-6 animate-fade-in text-left relative" id="resume-setup-card">
              
              {/* Card headers and Circular Progress */}
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-slate-900 leading-tight">
                    Welcome back{storeConfig.name ? `, ${storeConfig.name.split(" ")[0]}` : ""}! 👋
                  </h2>
                  <p className="text-slate-500 text-xs">{resumeLabel}</p>
                </div>

                {/* Progress indicator details */}
                <div className="relative w-14 h-14 shrink-0">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-slate-100"
                      strokeWidth="3.5"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-orange-600"
                      strokeDasharray={`${resumePercent}, 100`}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center font-bold text-xs font-mono text-slate-800">
                    {resumePercent}%
                  </span>
                </div>
              </div>

              {/* Steps progression lists — dynamic based on real progress */}
              <div className="bg-[#FCFAF7] border border-orange-100 rounded-xl p-4 space-y-3.5 max-h-[190px] overflow-y-auto">
                {[
                  "Business Profile",
                  "Legal Documents",
                  "Bank Details",
                  "Branding Assets",
                  "Product Categories",
                  "First Inventory Item"
                ].map((label, idx) => {
                  const stepNum = idx + 1;
                  const isCompleted = stepNum < resumeStep;
                  const isCurrent = stepNum === resumeStep;
                  const isPending = stepNum > resumeStep;
                  return (
                    <div key={stepNum} className={`flex items-center gap-3 text-xs ${isCurrent ? "font-extrabold text-[#E04F0F]" : isPending ? "text-slate-400" : "text-slate-600 font-medium"}`}>
                      {isCompleted && (
                        <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      )}
                      {isCurrent && (
                        <span className="w-4 h-4 rounded-full border-2 border-orange-600 bg-white flex items-center justify-center shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#E04F0F]"></span>
                        </span>
                      )}
                      {isPending && (
                        <span className="w-4 h-4 rounded-full border border-slate-300 bg-white shrink-0 block"></span>
                      )}
                      <span className="font-sans">Step {stepNum}: {label}</span>
                    </div>
                  );
                })}
              </div>

              {/* Respective Actions */}
              <div className="space-y-3 pt-2">
                <button
                  onClick={() => {
                    resumeOnboardingFromState(userOnboardingProgress);
                  }}
                  className="w-full py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-black tracking-wide rounded-xl shadow-lg transition-all text-sm cursor-pointer border border-transparent"
                >
                  {resumeButtonLabel}
                </button>

                <button
                  onClick={() => {
                    if (!window.confirm("Start over from the beginning? This will reset your onboarding progress.")) {
                      return;
                    }
                    if (accountNo) {
                      saveUserOnboardingState(accountNo, {
                        onboardingStatus: "in_progress",
                        onboardingStep: 2
                      });
                    }
                    setShowResumeScreen(false);
                    setSetupWizardDone(false);
                    setChatWizardActive(false);
                    setWizardStep("add_product");
                    setActiveTab("chat");
                    setLoginStep("done");
                  }}
                  className="w-full py-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Start Over
                </button>
              </div>

            </div>
          )}

          {/* Secure GT Compliance stamp */}
          <div className="absolute bottom-6 text-center w-full">
            <p className="text-slate-450 text-[10px] uppercase font-mono tracking-widest flex items-center justify-center gap-1.5 font-bold">
              <span>🛡️ GTCO PLC BANK-GRADE MICRO-COMMERCE END-TO-END SECURITY</span>
            </p>
          </div>

        </div>

      </div>
    );
  }

  // MAIN MAIN MERCHANDISE DASHBOARD WORKSPACE (DONE / STEP 4)
  return (
    <div className="min-h-screen bg-[#FAF8F5] flex font-sans text-slate-900 antialiased selection:bg-orange-500 selection:text-white" id="sme-dashboard">
      
      {/* LOGOUT CONFIRMATION MODAL */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl p-7 w-full max-w-sm text-center space-y-5 border border-slate-100">
            <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center mx-auto">
              <LogOut size={22} className="text-rose-500 stroke-[2]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-black text-slate-900">Log out of GT Store360?</h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">Your store data and progress will be saved. You can sign back in anytime.</p>
            </div>
            <div className="flex gap-3 pt-1">
              <button
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={triggerReset}
                className="flex-1 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-black rounded-xl text-xs transition-all cursor-pointer"
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* SUCCESS OVERLAY SCREENS FOR ADDED/UPDATED/DELETED ACTIONS */}
      {actionScreen && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 min-h-screen transition-all duration-500 animate-fade-in font-sans">
          
          {/* Blurred overlay background with image and deep gradients */}
          <div 
            className="absolute inset-0 z-0 bg-cover bg-center" 
            style={{ 
              backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.88), rgba(15, 23, 42, 0.94)), url('/src/assets/images/merchant_bg_1779603091_generated.png'), url('/src/assets/images/merchant_bg_1779564925046.png')`,
              filter: 'contrast(1.1) brightness(0.95)'
            }}
          ></div>

          {/* Glowing lighting effect */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-orange-500/10 rounded-full blur-[100px] pointer-events-none z-10"></div>

          {/* Content container */}
          <div className="relative z-20 w-full max-w-md mx-auto flex flex-col items-center justify-center text-center animate-scale-up">
            
            {/* Top Status Icon Circle */}
            <div className="w-16 h-16 rounded-full bg-orange-600 text-white flex items-center justify-center shadow-2xl border-4 border-slate-900/40 mb-3.5 transform hover:scale-105 transition-transform duration-300">
              <Check size={28} className="stroke-[3.5]" />
            </div>

            {/* Custom Screen Badges */}
            {actionScreen === "updated" && (
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-orange-200 px-3.5 py-1.5 bg-orange-950/40 border border-orange-500/25 rounded-full mb-6 font-mono">
                UPDATE CONFIRMED
              </span>
            )}
            {actionScreen === "deleted" && (
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-200 px-3.5 py-1.5 bg-rose-950/40 border border-rose-500/25 rounded-full mb-6 font-mono">
                DELETE CONFIRMED
              </span>
            )}
            {actionScreen === "added" && (
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-200 px-3.5 py-1.5 bg-emerald-950/40 border border-emerald-500/25 rounded-full mb-6 font-mono">
                PRODUCT ADDED
              </span>
            )}

            {/* CARD 1: PRIMARY SUCCESS STATUS & MESSAGING */}
            <div className="bg-white/95 backdrop-blur-md text-slate-900 border border-slate-200/50 rounded-3xl p-6.5 shadow-2xl w-full text-left font-sans mb-4 transform hover:translate-y-[-2px] transition-transform duration-300">
              {actionScreen === "updated" && (
                <div className="space-y-3">
                  <div className="flex gap-3 items-start">
                    <div className="w-7 h-7 rounded-lg bg-orange-50 flex items-center justify-center shrink-0 border border-orange-100">
                      <span className="text-orange-600 text-xs">✦</span>
                    </div>
                    <div>
                      <p className="text-[13px] leading-relaxed text-slate-800 font-bold font-sans">
                        Price updated successfully. The new price for <span className="text-slate-950 font-black">"{actionProductDetails?.name || "Product"}"</span> is now <span className="text-[#D14D14] font-extrabold font-mono font-black">NGN {Number(actionProductDetails?.price || actionProductDetails?.newPrice || 0).toLocaleString()}</span>.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2.5 items-center pl-1 text-[10.5px] text-slate-450 font-black tracking-wide uppercase font-mono">
                    <span className="inline-block w-4 h-4 bg-slate-100 rounded-full flex items-center justify-center text-[9px] shrink-0">⏰</span>
                    <span>Changes applied globally across all storefronts</span>
                  </div>
                </div>
              )}

              {actionScreen === "deleted" && (
                <div className="space-y-2">
                  <div className="flex gap-3 items-center">
                    <div className="w-8 h-8 rounded-lg bg-rose-50 flex items-center justify-center shrink-0 border border-rose-100">
                      <span className="text-rose-600 text-sm">🗑️</span>
                    </div>
                    <div>
                      <h4 className="text-base font-black text-slate-900 leading-none">Action Completed</h4>
                      <p className="text-[11.5px] font-bold text-slate-500 mt-1">
                        The item has been successfully removed from your storefront.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {actionScreen === "added" && (
                <div className="flex gap-3.5 items-start">
                  <div className="w-8 h-8 rounded-full bg-slate-950 text-white flex items-center justify-center shrink-0 border border-slate-800">
                    <Bot size={15} />
                  </div>
                  <p className="text-[12px] leading-relaxed text-slate-700 font-bold">
                    Success! <span className="text-slate-950 font-black font-extrabold">"{actionProductDetails?.name || "Product"}"</span> has been added to your inventory. I've optimized the SEO tags and synchronized the stock levels across your Nigerian storefronts. Your store is now live with the new entry.
                  </p>
                </div>
              )}
            </div>

            {/* CARD 2: DYNAMIC PREVIEW CARD (Only for ADDED / UPDATED) */}
            {(actionScreen === "updated" || actionScreen === "added") && actionProductDetails && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xl w-full flex items-center gap-4 text-left text-slate-900 mb-6 font-sans">
                {/* Product illustration image box */}
                <div className="w-16 h-16 bg-slate-100 rounded-xl border border-slate-200/60 flex items-center justify-center text-3xl shrink-0 overflow-hidden relative">
                  {typeof actionProductDetails.image === 'string' && actionProductDetails.image.startsWith('http') ? (
                    <img src={actionProductDetails.image} alt={actionProductDetails.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <span>{actionProductDetails.image || "📦"}</span>
                  )}
                </div>

                {/* Info and price */}
                <div className="flex-1 min-w-0 font-sans">
                  {actionScreen === "added" && (
                    <span className="inline-block px-2 py-0.5 rounded bg-orange-50 text-orange-655 text-[9px] font-black uppercase tracking-wider mb-1">
                      {actionProductDetails.category || "General"}
                    </span>
                  )}
                  {actionScreen === "updated" && (
                    <span className="text-[9.5px] text-slate-450 font-black tracking-wider uppercase font-mono block">
                      SKU: {actionProductDetails.sku || "GT-MSW-001"}
                    </span>
                  )}
                  <h5 className="font-extrabold text-xs text-slate-900 leading-tight truncate mb-1">
                    {actionProductDetails.name}
                  </h5>

                  {actionScreen === "updated" ? (
                    <div className="flex items-center gap-2 mt-1 font-sans">
                      <span className="text-[11px] font-extrabold text-slate-400 line-through">
                        NGN {(actionProductDetails.oldPrice || 45000).toLocaleString()}
                      </span>
                      <span className="text-slate-400 font-bold text-[10px]">➔</span>
                      <span className="text-xs font-black text-[#D14D14] font-mono font-extrabold font-black">
                        NGN {(actionProductDetails.newPrice || actionProductDetails.price || 50000).toLocaleString()}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span className="text-xs font-black text-slate-950 font-mono font-black">
                        NGN {Number(actionProductDetails.price || 0).toLocaleString()}
                      </span>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-bold font-sans">
                        <span>🛡️ Public</span>
                        <span>•</span>
                        <span>⚡ Instant</span>
                      </div>
                    </div>
                  )}

                  {actionScreen === "added" && (
                    <p className="text-[9.5px] text-slate-400 font-black tracking-wider uppercase font-mono mt-1">
                      SKU: {actionProductDetails.sku || "GT-MSW-001"} | Stock: {actionProductDetails.stock || 25} units
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ACTION FOOTER BUTTONS */}
            {actionScreen === "updated" && (
              <div className="flex flex-col sm:flex-row gap-3 w-full font-sans">
                <button
                  onClick={() => {
                    setActiveTab("inventory");
                    setActionScreen(null);
                    setActionProductDetails(null);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs font-black tracking-wide uppercase shadow-lg shadow-orange-950/20 active:scale-95 transition-all cursor-pointer font-sans"
                >
                  Return to Inventory
                </button>
                <button
                  onClick={() => {
                    setActiveTab("chat");
                    // Reset chat list to first item so that it goes back to welcome page
                    setChatHistory([
                      {
                        id: "sys_1",
                        role: "model",
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        content: "Ah, welcome! I am your GT Store360 AI Assistant. Let's build your dream digital store in just 15 minutes! 🚀\n\nI can help you name your store, write taglines, select a color theme, and add products with prices. Oya, write your name and what you sell, or click a helper template below to get started!",
                        isSystem: true
                      }
                    ]);
                    setActionScreen(null);
                    setActionProductDetails(null);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-black tracking-wide uppercase active:scale-95 transition-all cursor-pointer font-sans"
                >
                  Command Center
                </button>
              </div>
            )}

            {actionScreen === "deleted" && (
              <div className="space-y-4.5 w-full font-sans">
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setActiveTab("inventory");
                      setActionScreen(null);
                      setActionProductDetails(null);
                    }}
                    className="flex-1 inline-flex items-center justify-center py-3.5 px-5 rounded-2xl bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs font-black tracking-wide uppercase shadow-lg shadow-orange-950/20 active:scale-95 transition-all cursor-pointer font-sans"
                  >
                    View updated catalog
                  </button>
                  <button
                    onClick={handleUndoDelete}
                    className="flex-1 inline-flex items-center justify-center py-3.5 px-5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-black tracking-wide uppercase active:scale-95 transition-all cursor-pointer font-sans"
                  >
                    Undo Removal
                  </button>
                </div>
                
                <button
                  onClick={() => {
                    setActiveTab("chat");
                    // Reset chat list to first item so that it goes back to welcome page
                    setChatHistory([
                      {
                        id: "sys_1",
                        role: "model",
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        content: "Ah, welcome! I am your GT Store360 AI Assistant. Let's build your dream digital store in just 15 minutes! 🚀\n\nI can help you name your store, write taglines, select a color theme, and add products with prices. Oya, write your name and what you sell, or click a helper template below to get started!",
                        isSystem: true
                      }
                    ]);
                    setActionScreen(null);
                    setActionProductDetails(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-orange-200 hover:text-white font-extrabold transition-all cursor-pointer font-sans"
                >
                  <span>← Back to Command Center</span>
                </button>
              </div>
            )}

            {actionScreen === "added" && (
              <div className="flex gap-3 w-full font-sans">
                <button
                  onClick={() => {
                    setActionScreen(null);
                    setActionProductDetails(null);
                    setIsAddingProduct(true);
                    setEditingProduct({});
                  }}
                  className="flex-1 inline-flex items-center justify-center py-3 px-5 rounded-2xl bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs font-black tracking-wide uppercase shadow-lg shadow-orange-950/20 active:scale-95 transition-all cursor-pointer font-sans"
                >
                  Add another
                </button>
                <button
                  onClick={() => {
                    setActiveTab("inventory");
                    setActionScreen(null);
                    setActionProductDetails(null);
                  }}
                  className="flex-1 inline-flex items-center justify-center py-3 px-5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-black tracking-wide uppercase active:scale-95 transition-all cursor-pointer font-sans"
                >
                  View inventory
                </button>
              </div>
            )}

            {/* Copyright stamp */}
            <p className="text-[9.5px] text-slate-500 font-extrabold tracking-wider mt-10">
              © {new Date().getFullYear()} GTSTORE360. Product {actionScreen === "updated" ? "updates" : actionScreen === "deleted" ? "Deleted" : "added"} are real-time and synced with SME Hub.
            </p>

          </div>
        </div>
      )}

      {/* 1. PERSISTENT BRANDING & CONTROL SIDEBAR */}
      <aside className="hidden lg:flex w-64 xl:w-72 shrink-0 bg-white border-r border-[#EAEAE6] flex-col justify-between p-6 py-8 h-screen sticky top-0 text-slate-900 z-30" id="sme-sidebar">
        <div className="space-y-8">
          
          {/* Logo brand */}
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold tracking-tight text-[#D14D14] font-display">
              GT Store360
            </h1>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">AI-Powered Storefront</p>
          </div>

          {/* Navigation Menu Tabs */}
          <nav className="space-y-1">
            {!setupWizardDone ? (
              <button
                onClick={() => {
                  setActiveTab("chat");
                  setChatHistory([
                    {
                      id: "sys_1",
                      role: "model",
                      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      content: "Ah, welcome! I am your GT Store360 AI Assistant. Let's build your dream digital store in just 15 minutes! 🚀\n\nI can help you name your store, write taglines, select a color theme, and add products with prices. Oya, write your name and what you sell, or click a helper template below to get started!",
                      isSystem: true
                    }
                  ]);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all cursor-pointer text-left ${
                  activeTab === "chat"
                    ? "bg-orange-50 text-orange-600"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Bot size={16} className={activeTab === "chat" ? "text-orange-600 stroke-[2.5]" : "text-slate-400"} />
                <span>AI Setup Wizard</span>
              </button>
            ) : (
              <>
                <button
                  onClick={() => setActiveTab("dashboard")}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all cursor-pointer text-left ${
                    activeTab === "dashboard"
                      ? "bg-orange-50 text-orange-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <LayoutDashboard size={16} className={activeTab === "dashboard" ? "text-orange-600 stroke-[2]" : "text-slate-400"} />
                  <span>Dashboard</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("chat");
                    setChatHistory([
                      {
                        id: "sys_1",
                        role: "model",
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        content: "Ah, welcome! I am your GT Store360 AI Assistant. Let's build your dream digital store in just 15 minutes! 🚀\n\nI can help you name your store, write taglines, select a color theme, and add products with prices. Oya, write your name and what you sell, or click a helper template below to get started!",
                        isSystem: true
                      }
                    ]);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all cursor-pointer text-left ${
                    activeTab === "chat"
                      ? "bg-orange-50 text-orange-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Bot size={16} className={activeTab === "chat" ? "text-orange-600 stroke-[2.5]" : "text-slate-400"} />
                  <span>Command Center</span>
                </button>

                <button
                  onClick={() => setActiveTab("inventory")}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all cursor-pointer text-left ${
                    activeTab === "inventory"
                      ? "bg-orange-50 text-orange-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                  id="sidebar-inventory-btn"
                >
                  <ShoppingBag size={16} className={activeTab === "inventory" ? "text-orange-600 stroke-[2]" : "text-slate-400"} />
                  <span>Inventory</span>
                  <span className="ml-auto bg-slate-100 text-slate-650 text-[10px] px-2 py-0.5 rounded-full font-bold">
                    {storeConfig.products.length}
                  </span>
                </button>

                <button
                  onClick={() => setActiveTab("analytics")}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all cursor-pointer text-left ${
                    activeTab === "analytics"
                      ? "bg-orange-50 text-orange-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <BarChart3 size={16} className={activeTab === "analytics" ? "text-orange-600 stroke-[2]" : "text-slate-400"} />
                  <span>Analytics</span>
                </button>

                <button
                  onClick={() => setActiveTab("settings")}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all cursor-pointer text-left ${
                    activeTab === "settings"
                      ? "bg-orange-50 text-orange-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Settings size={16} className={activeTab === "settings" ? "text-orange-600 stroke-[2]" : "text-slate-400"} />
                  <span>Settings</span>
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Profile user info - dynamic, based on actual store data */}
        <div className="pt-6 border-t border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 shrink-0 bg-orange-50 flex items-center justify-center">
            {storeConfig.brandLogoUrl ? (
              <img
                src={storeConfig.brandLogoUrl}
                className="w-full h-full object-cover"
                alt="Store logo"
                referrerPolicy="no-referrer"
              />
            ) : storeConfig.name ? (
              <span className="text-sm font-black text-orange-600">
                {storeConfig.name.substring(0, 2).toUpperCase()}
              </span>
            ) : (
              <User size={16} className="text-orange-400" />
            )}
          </div>
          <div className="min-w-0 flex-1 text-left">
            <h4 className="text-sm font-bold text-slate-900 truncate">
              {storeConfig.name || "Your Store"}
            </h4>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {setupWizardDone ? "Active Store" : "Setting up..."}
            </p>
          </div>
          <button
            onClick={() => setShowLogoutModal(true)}
            className="text-slate-400 hover:text-red-650 p-1.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
            title="Log out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* 2. MAIN COCKPIT PANEL WITH COZY COLOR */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden bg-[#FAF8F5]">
        
        {/* DASHBOARD TOP BAR */}
        <header className="bg-white border-b border-[#EAEAE6] px-6 py-4 flex items-center justify-between shadow-xs relative z-40">
          {setupWizardDone ? (
            /* COMPLETED WIZARD HEADER (MATCHING SCREENSHOT LOOK) */
            <div className="flex-1 flex items-center justify-between font-sans">
              
              {/* Left Logo / Search block */}
              <div className="flex items-center gap-6 flex-1 max-w-lg">
                <div className="lg:hidden w-8 h-8 rounded-lg bg-[#D14D14] flex items-center justify-center font-black text-white text-md shadow-md">
                  GT
                </div>
                
                <div className="relative flex-1 hidden md:block">
                  <span className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none text-slate-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                    </svg>
                  </span>
                  <input 
                    type="text" 
                    placeholder="Search..." 
                    className="w-full bg-[#F1F3F4] text-slate-700 text-xs px-10 py-2.5 rounded-full outline-hidden border border-transparent focus:bg-white focus:border-slate-300 transition-all font-semibold"
                  />
                </div>
              </div>

              {/* Right indicators cluster */}
              <div className="flex items-center gap-4 ml-auto shrink-0">
                {/* Bell notification */}
                <button 
                  onClick={() => showFeedback("No new notifications", "info")}
                  className="text-slate-500 hover:text-slate-850 transition-colors p-2 rounded-full hover:bg-slate-100 relative cursor-pointer"
                >
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[#D14D14] rounded-full animate-pulse" />
                  <svg className="w-5 h-5 stroke-[2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                </button>

                {/* Help guide mark */}
                <button 
                  onClick={() => showFeedback("Showing documentation help center", "info")}
                  className="text-slate-500 hover:text-slate-850 transition-colors p-2 rounded-full hover:bg-slate-100 cursor-pointer"
                >
                  <svg className="w-5 h-5 stroke-[2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>

                {/* Owner profile card with image */}
                <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
                  <div className="text-right hidden sm:block leading-none">
                    <h5 className="text-xs font-black text-slate-900">Kafayat</h5>
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mt-0.5">Store Owner</span>
                  </div>
                  <div className="w-9 h-9 rounded-full overflow-hidden border border-[#EAEAE6] shrink-0">
                    <img 
                      src="/src/assets/images/amaka_portrait_1779555442257.png" 
                      className="w-full h-full object-cover" 
                      alt="Owner Avatar" 
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>

                {/* Mobile Reset Options */}
                <button
                  onClick={() => setShowLogoutModal(true)}
                  className="lg:hidden text-slate-400 hover:text-red-500 p-2 rounded-lg transition-colors cursor-pointer"
                  title="Log out"
                >
                  <LogOut size={16} />
                </button>
              </div>

            </div>
          ) : (
            /* DEFAULT HEADER WHEN ONBOARDING IS IN PROCESS */
            <>
              <div className="flex items-center gap-3">
                <div className="lg:hidden w-8 h-8 rounded-lg bg-[#D14D14] flex items-center justify-center font-black text-white text-md shadow-md shadow-orange-700/10">
                  GT
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-900 text-sm tracking-tight leading-none lg:text-base">
                      Store<span className="text-[#D14D14]">360</span>
                    </span>
                    <span className="text-[9px] font-bold tracking-wider bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-100 uppercase">
                      Active
                    </span>
                  </div>
                  <p className="text-slate-400 text-[10px] font-mono mt-1 hidden sm:block">Merchant Portal • Account {accountNo || "0123456789"}</p>
                </div>
              </div>

              {/* ACTION BUTTONS */}
              <div className="flex items-center gap-3">
                <button
                  onClick={copyStorefrontLink}
                  className="hidden sm:inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-xs px-3 py-2 rounded-xl transition-all text-slate-700 font-bold cursor-pointer"
                >
                  <Copy size={13} className="text-[#D14D14]" />
                  <span>Copy Direct Link</span>
                </button>

                <button
                  onClick={setupWizardDone ? onGoToStorefront : undefined}
                  disabled={!setupWizardDone}
                  title={setupWizardDone ? "View your storefront" : "Complete setup to unlock your storefront"}
                  className={`inline-flex items-center gap-1.5 text-xs px-3.5 py-2.5 rounded-xl font-bold shadow-md transition-all duration-200 ${
                    setupWizardDone
                      ? "bg-[#D14D14] hover:bg-[#B73D0C] text-white cursor-pointer hover:shadow-orange-700/10"
                      : "bg-slate-100 text-slate-400 cursor-not-allowed opacity-60"
                  }`}
                  id="test-customer-view-btn"
                >
                  <Eye size={13} />
                  <span>Customer Storefront</span>
                </button>

                <button
                  onClick={() => setShowLogoutModal(true)}
                  className="lg:hidden text-slate-400 hover:text-red-500 p-2 rounded-lg transition-colors cursor-pointer"
                  title="Reset Login Flow"
                >
                  <LogOut size={16} />
                </button>
              </div>
            </>
          )}
        </header>

        {/* FEEDBACK FIXED BADGE */}
        {feedbackMsg && (
          <div className="fixed top-20 right-6 z-50 animate-bounce">
            <div className={`px-4 py-3 rounded-xl border shadow-xl flex items-center gap-2 text-xs font-semibold ${
              feedbackMsg.type === "success" 
                ? "bg-slate-900 border-emerald-500/30 text-emerald-400" 
                : "bg-slate-900 border-orange-500/30 text-orange-400"
            }`}>
              <Sparkles size={14} className="animate-spin" />
              <span>{feedbackMsg.text}</span>
            </div>
          </div>
        )}

        {/* CORE WORKSPACE CONTENT PANEL */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          
          {/* VIEW DASHBOARD */}
          {activeTab === "dashboard" && (
            <DashboardView
              storeConfig={storeConfig}
              setStoreConfig={setStoreConfig}
              orders={orders}
              setOrders={setOrders}
              setActiveTab={setActiveTab}
              onGoToStorefront={onGoToStorefront}
              onAddProduct={() => {
                setIsAddingProduct(true);
                setEditingProduct({
                  id: "prod_" + Date.now(),
                  name: "",
                  price: 0,
                  description: "",
                  category: storeConfig.category || "Fashion",
                  image: "👚",
                  stock: 10,
                  isActive: true
                });
              }}
              showFeedback={showFeedback}
            />
          )}

          {/* VIEW ANALYTICS */}
          {activeTab === "analytics" && (() => {
            const filteredReviews = reviewsList.filter(rev => {
              if (reviewFilter === "5") return rev.rating === 5;
              if (reviewFilter === "4") return rev.rating === 4;
              if (reviewFilter === "images") return rev.hasImage === true;
              return true;
            });
            return (
              <div className="space-y-6 text-left">
              
              {/* SUB-TAB NAVIGATOR */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1 border-b border-[#EAEAE6]">
                <div className="space-y-0.5">
                  <h2 className="text-xl font-black text-slate-900 tracking-tight font-display">Analytics Dashboard</h2>
                  <p className="text-xs text-slate-400">Real-time indicators, dynamic reviews management, and predictive inventory velocity.</p>
                </div>
                
                <div className="bg-[#FAF8F5] p-1.5 rounded-2xl border border-slate-200/60 inline-flex items-center gap-1 self-start md:self-auto shadow-sm">
                  <button 
                    onClick={() => {
                      setAnalyticsSubTab("overview");
                      showFeedback("Showing Business Overview", "info");
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black tracking-wide uppercase transition-all duration-200 cursor-pointer ${
                      analyticsSubTab === "overview" 
                        ? "bg-[#D14D14] text-white shadow-md shadow-orange-700/10" 
                        : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
                    }`}
                  >
                    Overview
                  </button>
                  <button 
                    onClick={() => {
                      setAnalyticsSubTab("products");
                      showFeedback("Showing Product Performance", "info");
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black tracking-wide uppercase transition-all duration-200 cursor-pointer ${
                      analyticsSubTab === "products" 
                        ? "bg-[#D14D14] text-white shadow-md shadow-orange-700/10" 
                        : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
                    }`}
                  >
                    Products
                  </button>
                  <button 
                    onClick={() => {
                      setAnalyticsSubTab("reviews");
                      showFeedback("Showing Customer Feedback", "info");
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black tracking-wide uppercase transition-all duration-200 cursor-pointer ${
                      analyticsSubTab === "reviews" 
                        ? "bg-[#D14D14] text-white shadow-md shadow-orange-700/10" 
                        : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
                    }`}
                  >
                    Reviews
                  </button>
                </div>
              </div>

              {/* SECTION A: BUSINESS OVERVIEW */}
              {analyticsSubTab === "overview" && (
                <div className="space-y-6 animate-fade-in">
                  
                  {/* Title Bar & Date Filter */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#111] tracking-tight font-display">
                        Business Overview
                      </h3>
                      <p className="text-xs text-slate-400 font-sans">
                        A plain-English summary of your shop's performance.
                      </p>
                    </div>

                    <div className="relative">
                      <select 
                        className="appearance-none bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-2 pr-10 text-xs font-extrabold text-slate-700 shadow-sm focus:outline-none cursor-pointer"
                        defaultValue="this_week"
                        onChange={(e) => showFeedback(`Date range changed o!`, "info")}
                      >
                        <option value="this_week">Aug 1, 2024 - Aug 7, 2024</option>
                        <option value="last_30">Last 30 Days</option>
                        <option value="this_month">This Month</option>
                      </select>
                      <span className="absolute top-1/2 right-3.5 -translate-y-1/2 pointer-events-none text-slate-400 text-[10px]">▼</span>
                    </div>
                  </div>

                  {/* Bento Grid: Narrative Insight & What's Happening */}
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    
                    {/* Left Taller Bento Card: AI Narrative */}
                    <div className="lg:col-span-3 bg-white border border-[#EAEAE6] rounded-[28px] p-6.5 relative overflow-hidden flex flex-col justify-between shadow-2xl hover:shadow-3xl transition-all duration-300">
                      
                      {/* Terracotta Decorative Top/Left Tag */}
                      <div className="absolute top-0 left-0 w-1.5 h-full bg-[#D14D14]"></div>

                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-[#D14D14] font-black uppercase tracking-widest text-[10.5px]">
                          <Sparkles size={14} className="stroke-[2.5]" />
                          <span>AI Narrative Insight</span>
                        </div>

                        <blockquote className="text-lg sm:text-xl font-bold font-display text-slate-905 leading-relaxed tracking-tight">
                          "Your sales are up <span className="text-emerald-600 font-extrabold font-black">15%</span> this week, mostly driven by the <span className="text-slate-950 underline decoration-[#D04E15]/30 underline-offset-4">Minimalist Smart Watch</span>. You should consider increasing stock as it's currently at <span className="text-[#D14D14] font-black font-extrabold">12 units</span>."
                        </blockquote>
                      </div>

                      <div className="pt-6">
                        <button 
                          onClick={() => {
                            setAnalyticsSubTab("products");
                            showFeedback("Transitioning to Product Velocity analytics o!", "success");
                          }}
                          className="py-3 px-5 bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs font-black uppercase tracking-wide rounded-xl shadow-lg shadow-orange-700/10 active:scale-95 transition-all cursor-pointer font-sans"
                        >
                          View Product Performance
                        </button>
                      </div>
                    </div>

                    {/* Right Bento Card: What's Happening List */}
                    <div className="lg:col-span-2 bg-white border border-[#EAEAE6] rounded-[28px] p-6 flex flex-col justify-between shadow-2xl">
                      <div>
                        <h4 className="flex items-center gap-2 text-xs font-black uppercase text-slate-900 tracking-wider mb-5">
                          <MessageSquare size={14} className="text-[#D14D14]" />
                          <span>What's happening?</span>
                        </h4>

                        <div className="space-y-4.5 font-sans pb-4">
                          {/* Item 1 */}
                          <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-orange-50 flex items-center justify-center shrink-0 border border-orange-100 text-orange-600">
                              <CheckCircle2 size={16} className="stroke-[2.5]" />
                            </div>
                            <div>
                              <h5 className="font-bold text-[12.5px] text-slate-900 leading-tight">Stock is healthy for your top 3 items</h5>
                              <p className="text-[11.5px] text-slate-500 mt-0.5">No restock needed for Smart Watches or Earbuds.</p>
                            </div>
                          </div>

                          {/* Item 2 */}
                          <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-blue-50/70 flex items-center justify-center shrink-0 border border-blue-100/70 text-blue-600">
                              <MapPin size={15} className="stroke-[2.5]" />
                            </div>
                            <div>
                              <h5 className="font-bold text-[12.5px] text-slate-900 leading-tight">Most customers are visiting from Lagos</h5>
                              <p className="text-[11.5px] text-slate-500 mt-0.5">Mainland area accounts for 45% of orders today.</p>
                            </div>
                          </div>

                          {/* Item 3 */}
                          <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-amber-50 flex items-center justify-center shrink-0 border border-amber-100 text-amber-600">
                              <Zap size={14} className="fill-amber-600 stroke-none" />
                            </div>
                            <div>
                              <h5 className="font-bold text-[12.5px] text-slate-900 leading-tight">Quick processing time</h5>
                              <p className="text-[11.5px] text-slate-500 mt-0.5">Average order fulfilled in under 4 hours.</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* Rows of Stats Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Revenue Card */}
                    <div className="bg-white border border-[#EAEAE6] rounded-2xl p-5 shadow-sm text-left relative overflow-hidden group hover:border-[#D14D14]/25 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] font-black tracking-wider text-slate-400 uppercase block">Total Revenue</span>
                        <span className="px-2 py-0.5 text-[9.5px] font-black rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                          +12%
                        </span>
                      </div>
                      <span className="text-2xl font-black font-mono text-slate-900 block leading-none">NGN 250,000</span>
                      <p className="text-[11px] text-slate-410 font-bold mt-2 font-sans">
                        "You've earned this much this month."
                      </p>
                    </div>

                    {/* Orders Card */}
                    <div className="bg-white border border-[#EAEAE6] rounded-2xl p-5 shadow-sm text-left relative overflow-hidden group hover:border-[#D14D14]/25 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] font-black tracking-wider text-slate-400 uppercase block">Orders</span>
                        <span className="px-2 py-0.5 text-[9.5px] font-black rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                          +5%
                        </span>
                      </div>
                      <span className="text-2xl font-black font-mono text-slate-900 block leading-none">1,240</span>
                      <p className="text-[11px] text-slate-410 font-bold mt-2 font-sans">
                        "That's 60 more than last week."
                      </p>
                    </div>

                    {/* AOV Card */}
                    <div className="bg-white border border-[#EAEAE6] rounded-2xl p-5 shadow-sm text-left relative overflow-hidden group hover:border-[#D14D14]/25 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] font-black tracking-wider text-slate-400 uppercase block">Average Order Value</span>
                        <span className="px-2 py-0.5 text-[9.5px] font-black rounded bg-rose-50 text-rose-700 border border-rose-100">
                          -2%
                        </span>
                      </div>
                      <span className="text-2xl font-black font-mono text-slate-900 block leading-none">NGN 4,500</span>
                      <p className="text-[11px] text-slate-410 font-bold mt-2 font-sans">
                        "Average spend per customer."
                      </p>
                    </div>
                  </div>

                  {/* Curvy SVG Sales Trend Card */}
                  <div className="bg-white border border-[#EAEAE6] rounded-[28px] p-6 shadow-sm">
                    <div className="flex justify-between items-center pb-4 border-b border-[#F7F5F0]">
                      <div>
                        <h4 className="text-sm font-black text-slate-900 tracking-tight font-sans">Sales Trend</h4>
                        <p className="text-[11px] text-slate-400 mt-0.5 font-bold">Performance over the last 7 days</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#D14D14]" />
                        <span className="text-[10.5px] font-bold text-slate-550 uppercase tracking-wider font-sans">Current Week</span>
                      </div>
                    </div>

                    {/* Curvy SVG o! */}
                    <div className="relative pt-6 min-h-[140px] w-full">
                      <svg className="w-full h-32 overflow-visible" viewBox="0 0 700 120" preserveAspectRatio="none">
                        <line x1="0" y1="110" x2="700" y2="110" stroke="#F1EFEA" strokeWidth="1" strokeDasharray="4 4" />
                        <line x1="0" y1="60" x2="700" y2="60" stroke="#F1EFEA" strokeWidth="1" strokeDasharray="4 4" />
                        <line x1="0" y1="10" x2="700" y2="10" stroke="#F1EFEA" strokeWidth="1" strokeDasharray="4 4" />
                        
                        {/* Smooth curvy path o! */}
                        <path 
                          d="M 5 95 C 100 90, 150 70, 250 50 C 350 30, 450 110, 550 40 C 620 5, 680 15, 700 45" 
                          fill="none" 
                          stroke="#A3370F" 
                          strokeWidth="3.2" 
                          strokeLinecap="round"
                        />
                        
                        {/* Nodes matching points */}
                        <circle cx="5" cy="95" r="5" fill="#A3370F" stroke="#FFF" strokeWidth="1.5" />
                        <circle cx="150" cy="80" r="5" fill="#A3370F" stroke="#FFF" strokeWidth="1.5" />
                        <circle cx="300" cy="40" r="5" fill="#A3370F" stroke="#FFF" strokeWidth="1.5" />
                        <circle cx="450" cy="110" r="5" fill="#A3370F" stroke="#FFF" strokeWidth="1.5" />
                        <circle cx="580" cy="25" r="5" fill="#A3370F" stroke="#FFF" strokeWidth="1.5" />
                        <circle cx="700" cy="45" r="5" fill="#A3370F" stroke="#FFF" strokeWidth="1.5" />
                      </svg>
                      
                      <div className="flex justify-between text-[11px] font-sans font-bold text-slate-400 mt-3 pt-1 border-t border-[#F7F5F0]">
                        <span>Mon</span>
                        <span>Tue</span>
                        <span>Wed</span>
                        <span>Thu</span>
                        <span>Fri</span>
                        <span>Sat</span>
                        <span>Sun</span>
                      </div>
                    </div>

                    <div className="flex justify-end pt-5 mt-2 border-t border-[#F7F5F0]">
                      <button 
                        onClick={() => {
                          setAnalyticsSubTab("products");
                          showFeedback("Opening deep dive product velocity insights o!", "success");
                        }}
                        className="inline-flex items-center gap-1.5 text-xs text-[#D14D14] font-black uppercase tracking-wider hover:text-[#B73D0C] transition-all cursor-pointer font-sans"
                      >
                        <span>Deep Dive Analytics</span>
                        <ArrowRight size={13} className="stroke-[2.5]" />
                      </button>
                    </div>
                  </div>

                  {/* Hand helper details & bestseller row */}
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                    
                    {/* Bestseller Watch Card */}
                    <div className="md:col-span-3 rounded-[28px] overflow-hidden bg-gradient-to-br from-orange-400 to-amber-500 relative min-h-[220px] flex flex-col justify-end p-6 border border-amber-400/20 shadow-xl group">
                      
                      {/* background product image */}
                      <img 
                        src="/src/assets/images/merchant_bg_1779564925046.png" 
                        alt="Bestseller Smart Watch" 
                        className="absolute inset-0 w-full h-full object-cover mix-blend-multiply opacity-25 group-hover:scale-105 transition-all duration-500"
                        referrerPolicy="no-referrer"
                      />

                      {/* Content overlays */}
                      <div className="relative z-10 space-y-2">
                        <span className="inline-block px-3 py-1 bg-[#D14D14] text-white text-[9px] font-black uppercase tracking-widest rounded-full mb-1">
                          Bestseller
                        </span>
                        <h4 className="text-xl font-black text-slate-950 font-display">Minimalist Smart Watch</h4>
                        <p className="text-slate-900 text-xs font-bold leading-relaxed max-w-sm">
                          Driven 40% of this month's revenue increase. Extremely strong demand in Lagos Mainland axis o!
                        </p>
                      </div>
                    </div>

                    {/* Need a hand Optimizer Box */}
                    <div className="md:col-span-2 bg-white border border-[#EAEAE6] rounded-[28px] p-6.5 flex flex-col justify-between shadow-sm">
                      <div className="space-y-2 text-left">
                        <h4 className="text-base font-black text-slate-900 font-sans tracking-tight">Need a hand?</h4>
                        <p className="text-[12.5px] text-slate-550 leading-relaxed font-bold">
                          Our AI assistant noticed your conversion rate is slightly down for mobile users. Would you like to optimize your mobile storefront layout?
                        </p>
                      </div>

                      <div className="pt-5">
                        <button
                          onClick={() => showFeedback("Running mobile conversion diagnostics campaign o!", "success")}
                          className="w-full py-3 bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs font-black uppercase tracking-wide rounded-xl shadow-lg active:scale-95 transition-all cursor-pointer font-sans"
                        >
                          Optimize Now
                        </button>
                      </div>
                    </div>

                  </div>

                </div>
              )}

              {/* SECTION B: PRODUCT PERFORMANCE */}
              {analyticsSubTab === "products" && (
                <div className="space-y-6 animate-fade-in">
                  
                  {/* Top Header Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#111] tracking-tight font-display">
                        Product Performance
                      </h3>
                      <p className="text-xs text-slate-405 font-sans">
                        Real-time insights on your inventory velocity and customer sentiment.
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button 
                        onClick={() => showFeedback("Generating excel sheet download o!", "success")}
                        className="px-3.5 py-2 border border-slate-200 hover:border-slate-300 bg-white text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
                      >
                        Export Report
                      </button>
                      <button 
                        onClick={() => showFeedback("Re-indexed search signals checklist", "success")}
                        className="px-3.5 py-2 bg-[#D14D14] hover:bg-[#B73D0C] text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
                      >
                        Refresh Data
                      </button>
                    </div>
                  </div>

                  {/* Star Performer Row */}
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    
                    {/* Left Smartwatch Card */}
                    <div className="lg:col-span-3 bg-white border border-[#EAEAE6] rounded-[28px] p-4 flex flex-col sm:flex-row gap-5 shadow-sm transform hover:translate-y-[-1px] transition-all">
                      <div className="w-full sm:w-44 h-44 bg-slate-100 rounded-2xl relative overflow-hidden shrink-0 border border-slate-200/50">
                        <img 
                          src="/src/assets/images/merchant_bg_1779564925046.png" 
                          alt="Minimalist Smart Watch" 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-[#D14D14] text-white text-[9px] font-black uppercase tracking-widest rounded-md">
                          Star Performer
                        </span>
                      </div>

                      <div className="flex-1 flex flex-col justify-between py-1 text-left">
                        <div className="space-y-2">
                          <h4 className="text-base font-black text-slate-905 font-display hover:text-[#D14D14] transition-colors">Minimalist Smart Watch</h4>
                          <p className="text-[12px] text-slate-500 leading-relaxed font-bold">
                            The 'Minimalist Smart Watch' is your star this month, making up <span className="text-slate-950 font-black">40%</span> of your total revenue. Excellent engagement.
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 pt-4">
                          <div className="bg-[#FAF8F5] border border-slate-200/70 p-2 rounded-xl text-left flex-1">
                            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">Monthly Sales</span>
                            <span className="text-xs font-black text-slate-850 font-mono">₦4.2M</span>
                          </div>
                          <div className="bg-[#FAF8F5] border border-slate-200/70 p-2 rounded-xl text-left flex-1">
                            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">Growth</span>
                            <span className="text-xs font-black text-emerald-600 font-mono">+12.4%</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right AI Strategic Hint */}
                    <div className="lg:col-span-2 bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-[28px] p-6 flex flex-col justify-between shadow-2xl relative overflow-hidden">
                      <div className="absolute top-1/4 right-0 w-24 h-24 bg-orange-500/10 rounded-full blur-xl pointer-events-none" />
                      
                      <div className="space-y-3 text-left">
                        <div className="flex items-center gap-2 text-orange-400 uppercase font-black tracking-widest text-[10.5px]">
                          <Sparkles size={14} className="stroke-[2.5]" />
                          <span>AI Strategic Tip</span>
                        </div>
                        <h4 className="text-sm font-black tracking-tight text-white font-sans leading-snug">Optimize your inventory for the upcoming weekend rush.</h4>
                        <p className="text-[11.5px] text-slate-350 leading-relaxed font-bold">
                          Try running a flash sale on <span className="text-orange-300 font-extrabold">'Premium Earbuds'</span> to clear remaining stock. Data suggests a 15% discount could increase conversion by 2x based on current cart abandonment rates.
                        </p>
                      </div>

                      <div className="pt-5">
                        <button 
                          onClick={() => {
                            showFeedback("A 15% discount code has been applied o! Ready to sell.", "success");
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs font-black uppercase tracking-wide rounded-xl active:scale-95 transition-all cursor-pointer font-sans"
                        >
                          <span>Apply Strategy</span>
                          <ArrowRight size={13} className="stroke-[2.5]" />
                        </button>
                      </div>
                    </div>

                  </div>

                  {/* Velocity grid and statements review analysis */}
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    
                    {/* Left Grid: Inventory Velocity Bars */}
                    <div className="lg:col-span-3 bg-white border border-[#EAEAE6] rounded-[28px] p-6.5 shadow-sm">
                      <div className="flex justify-between items-center pb-4 mb-4 border-b border-[#F7F5F0]">
                        <h4 className="text-sm font-black text-slate-900 font-sans tracking-tight">Inventory Velocity</h4>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">Last 30 Days</span>
                      </div>

                      <div className="space-y-4 font-sans text-left">
                        {/* 1 */}
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                            <span>Minimalist Smart Watch</span>
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700">Selling fast</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-[#D14D14] rounded-full" style={{ width: "90%" }} />
                          </div>
                        </div>

                        {/* 2 */}
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                            <span>Leather Laptop Sleeve</span>
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider bg-slate-50 text-slate-600 border border-slate-100">Steady demand</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-slate-400 rounded-full" style={{ width: "60%" }} />
                          </div>
                        </div>

                        {/* 3 */}
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                            <span>Premium Earbuds</span>
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider bg-rose-50 text-rose-700">Oversupplied</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-rose-500 rounded-full" style={{ width: "25%" }} />
                          </div>
                        </div>

                        {/* 4 */}
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                            <span>USB-C Fast Charger</span>
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700">Selling fast</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-[#D14D14] rounded-full" style={{ width: "80%" }} />
                          </div>
                        </div>

                        {/* 5 */}
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                            <span>Wireless Keyboard</span>
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider bg-slate-50 text-slate-600 border border-slate-100">Steady demand</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-slate-400 rounded-full" style={{ width: "40%" }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Grid: What people are saying */}
                    <div className="lg:col-span-2 bg-white border border-[#EAEAE6] rounded-[28px] p-6.5 flex flex-col justify-between shadow-sm">
                      <div className="space-y-4">
                        <div className="pb-3 border-b border-[#F7F5F0]">
                          <h4 className="text-sm font-black text-slate-900 font-sans tracking-tight">What people are saying</h4>
                        </div>

                        {/* Speech card blockquote */}
                        <div className="bg-[#FAF8F5] border border-slate-200/50 p-4 rounded-2xl relative text-left">
                          <blockquote className="text-[12px] font-bold italic text-slate-700 leading-relaxed mb-3">
                            "The battery life is even better than advertised. Love the minimal design."
                          </blockquote>
                          
                          <div className="flex justify-between items-center text-[10px] font-black tracking-wider uppercase">
                            <div className="flex gap-0.5 text-amber-500">
                              <Star size={11} className="fill-amber-500 stroke-none" />
                              <Star size={11} className="fill-amber-500 stroke-none" />
                              <Star size={11} className="fill-amber-500 stroke-none" />
                              <Star size={11} className="fill-amber-500 stroke-none" />
                              <Star size={11} className="fill-amber-500 stroke-none" />
                            </div>
                            <span className="text-[#D14D14] font-bold">SENTIMENT: 98% POSITIVE</span>
                          </div>
                        </div>

                        {/* Synthesis */}
                        <div className="bg-[#FAF8F5] border border-slate-200/50 p-4 rounded-2xl text-left space-y-2">
                          <div className="flex items-center gap-1 text-[#D14D14] font-black uppercase text-[10px]">
                            <Sparkles size={11} />
                            <span>AI Review Synthesis</span>
                          </div>
                          <p className="text-[11.5px] leading-relaxed text-slate-600 font-bold">
                            Customers consistently praise the <span className="text-slate-900 font-bold">build quality</span> and <span className="text-slate-900 font-bold">ease of use</span>. 15% of negative feedback mentions late shipping in the Lagos region—consider switching to a Tier-1 logistics partner.
                          </p>
                        </div>
                      </div>

                      <div className="pt-5">
                        <button 
                          onClick={() => {
                            setAnalyticsSubTab("reviews");
                            showFeedback("Navigating to comprehensive review logs view", "info");
                          }}
                          className="w-full py-3 border border-slate-250 hover:border-slate-350 text-slate-805 text-xs font-black tracking-wide uppercase rounded-xl transition-all cursor-pointer font-sans text-center"
                        >
                          View All 1,248 Reviews
                        </button>
                      </div>
                    </div>

                  </div>

                </div>
              )}

              {/* SECTION C: CUSTOMER REVIEWS */}
              {analyticsSubTab === "reviews" && (
                <div className="space-y-6 animate-fade-in">
                  
                  {/* Reviews Title Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#111] tracking-tight font-display">
                        Customer Reviews
                      </h3>
                      <p className="text-xs text-slate-405 font-sans">
                        Manage your customer feedback and store reputation.
                      </p>
                    </div>

                    <div>
                      <button 
                        onClick={() => {
                          const url = `https://gtstore360.hub/${encodeURIComponent(storeConfig.name || "sme")}`;
                          navigator.clipboard.writeText(url);
                          showFeedback("Copied review portal invitation link! ✓", "success");
                        }}
                        className="inline-flex items-center gap-1.5 py-2.5 px-4 bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs font-black uppercase tracking-wide rounded-xl shadow-md cursor-pointer transition-all"
                      >
                        <Share2 size={13} />
                        <span>Share Store</span>
                      </button>
                    </div>
                  </div>

                  {/* Rating summary grid cards */}
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    
                    {/* Left: Score Card */}
                    <div className="lg:col-span-2 bg-white border border-[#EAEAE6] rounded-[28px] p-6.5 text-center flex flex-col justify-center items-center h-full shadow-sm">
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 font-mono mb-2 block">Average Rating</span>
                      <div className="flex items-baseline justify-center gap-1 mb-3">
                        <span className="text-6xl font-black text-slate-900 tracking-tight font-display">4.8</span>
                        <span className="text-base font-bold text-slate-450 font-sans">/ 5.0</span>
                      </div>
                      
                      {/* stars */}
                      <div className="flex gap-1.5 text-amber-500 mb-4 justify-center">
                        <Star size={18} className="fill-amber-500 stroke-none" />
                        <Star size={18} className="fill-amber-500 stroke-none" />
                        <Star size={18} className="fill-amber-500 stroke-none" />
                        <Star size={18} className="fill-amber-500 stroke-none" />
                        <Star size={18} className="fill-amber-500 stroke-none" />
                      </div>

                      <p className="text-xs text-slate-410 font-bold font-sans">
                        Based on <span className="text-slate-900 font-black">1,248</span> ratings o!
                      </p>
                    </div>

                    {/* Right: progress bars scale */}
                    <div className="lg:col-span-3 bg-white border border-[#EAEAE6] rounded-[28px] p-6 shadow-sm">
                      <h4 className="text-[11.5px] font-black text-slate-900 tracking-widest uppercase mb-4.5 font-sans text-left">Rating Distribution</h4>
                      
                      <div className="space-y-3 font-sans">
                        
                        {/* 5 stars */}
                        <div className="flex items-center gap-3.5">
                          <span className="w-10 text-[11px] font-bold text-slate-600 font-sans shrink-0 text-left">5 stars</span>
                          <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden relative">
                            <div className="h-full bg-[#D14D14] rounded-full" style={{ width: "85%" }} />
                          </div>
                          <span className="w-8 text-[11px] font-extrabold text-slate-450 text-right shrink-0">85%</span>
                        </div>

                        {/* 4 stars */}
                        <div className="flex items-center gap-3.5">
                          <span className="w-10 text-[11px] font-bold text-slate-600 font-sans shrink-0 text-left">4 stars</span>
                          <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden relative">
                            <div className="h-full bg-[#D14D14]/70 rounded-full" style={{ width: "10%" }} />
                          </div>
                          <span className="w-8 text-[11px] font-extrabold text-slate-450 text-right shrink-0">10%</span>
                        </div>

                        {/* 3 stars */}
                        <div className="flex items-center gap-3.5">
                          <span className="w-10 text-[11px] font-bold text-slate-600 font-sans shrink-0 text-left">3 stars</span>
                          <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden relative">
                            <div className="h-full bg-[#D14D14]/40 rounded-full" style={{ width: "3%" }} />
                          </div>
                          <span className="w-8 text-[11px] font-extrabold text-slate-450 text-right shrink-0">3%</span>
                        </div>

                        {/* 2 stars */}
                        <div className="flex items-center gap-3.5">
                          <span className="w-10 text-[11px] font-bold text-slate-600 font-sans shrink-0 text-left">2 stars</span>
                          <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden relative">
                            <div className="h-full bg-[#D14D14]/20 rounded-full" style={{ width: "1%" }} />
                          </div>
                          <span className="w-8 text-[11px] font-extrabold text-slate-450 text-right shrink-0">1%</span>
                        </div>

                        {/* 1 star */}
                        <div className="flex items-center gap-3.5">
                          <span className="w-10 text-[11px] font-bold text-slate-600 font-sans shrink-0 text-left">1 star</span>
                          <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden relative">
                            <div className="h-full bg-[#D14D14]/10 rounded-full" style={{ width: "1%" }} />
                          </div>
                          <span className="w-8 text-[11px] font-extrabold text-slate-450 text-right shrink-0">1%</span>
                        </div>

                      </div>
                    </div>

                  </div>

                  {/* Filter controls row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 pt-4">
                    
                    {/* Filter buttons left chips */}
                    <div className="flex flex-wrap gap-2">
                      <button 
                        onClick={() => setReviewFilter("all")}
                        className={`px-4 py-2 text-xs font-black tracking-wide uppercase rounded-xl transition-all cursor-pointer ${
                          reviewFilter === "all" ? "bg-[#D14D14] text-white shadow" : "bg-white border border-slate-200 text-slate-658 hover:bg-slate-50"
                        }`}
                      >
                        All Reviews
                      </button>
                      <button 
                        onClick={() => setReviewFilter("5")}
                        className={`px-4 py-2 text-xs font-black tracking-wide uppercase rounded-xl transition-all cursor-pointer ${
                          reviewFilter === "5" ? "bg-[#D14D14] text-white shadow" : "bg-white border border-slate-200 text-slate-658 hover:bg-slate-50"
                        }`}
                      >
                        5 Stars
                      </button>
                      <button 
                        onClick={() => setReviewFilter("4")}
                        className={`px-4 py-2 text-xs font-black tracking-wide uppercase rounded-xl transition-all cursor-pointer ${
                          reviewFilter === "4" ? "bg-[#D14D14] text-white shadow" : "bg-white border border-slate-200 text-slate-658 hover:bg-slate-50"
                        }`}
                      >
                        4 Stars
                      </button>
                      <button 
                        onClick={() => setReviewFilter("images")}
                        className={`px-4 py-2 text-xs font-black tracking-wide uppercase rounded-xl transition-all cursor-pointer ${
                          reviewFilter === "images" ? "bg-[#D14D14] text-white shadow" : "bg-white border border-slate-200 text-slate-658 hover:bg-slate-50"
                        }`}
                      >
                        With Images
                      </button>
                    </div>

                    {/* right Sort */}
                    <div className="relative">
                      <select 
                        className="appearance-none bg-white border border-slate-200 rounded-xl px-4 py-2.5 pr-10 text-xs font-semibold text-slate-700 shadow-sm focus:outline-none cursor-pointer"
                        onChange={(e) => showFeedback(`Reviews sorted o!`, "info")}
                      >
                        <option>Newest First</option>
                        <option>Highest Rated</option>
                        <option>Lowest Rated</option>
                      </select>
                      <span className="absolute top-1/2 right-3.5 -translate-y-1/2 pointer-events-none text-slate-400 text-[10px]">▼</span>
                    </div>

                  </div>

                  {/* Filtered Review List */}
                  <div className="space-y-4 pt-1 font-sans">
                    {filteredReviews.map((rev) => (
                      <div key={rev.id} className="bg-white border border-[#EAEAE6] rounded-2xl p-5 text-left relative shadow-sm group hover:border-orange-500/25 transition-all">
                        
                        {/* Top customer and date */}
                        <div className="flex items-center justify-between gap-2.5 mb-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-orange-50 text-[#D14D14] font-black text-sm flex items-center justify-center border border-orange-100">
                              {rev.avatar}
                            </div>
                            <div>
                              <h5 className="text-[13px] font-black text-slate-900">{rev.customer}</h5>
                              
                              {/* rating stars */}
                              <div className="flex gap-0.5 text-amber-500 mt-1">
                                {Array.from({ length: rev.rating }).map((_, i) => (
                                  <Star key={i} size={11} className="fill-amber-500 stroke-none" />
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-[11px] text-slate-400 font-medium">{rev.date}</span>
                            <button 
                              onClick={() => showFeedback("Flagged feedback for Hub audit checks.", "info")}
                              className="text-slate-400 hover:text-red-500 p-1.5 rounded transition-colors"
                              title="Flag review"
                            >
                              <svg className="w-4 h-4 stroke-[2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h1.5l1.5 12h11.5l1.5-12h1.5M6 18h12M9 21h6" />
                              </svg>
                            </button>
                          </div>
                        </div>

                        {/* Product Tag */}
                        <div className="mb-3.5">
                          <span className="inline-block px-3 py-1 bg-[#FAF8F5] border border-slate-200/50 rounded-lg text-[10.5px] font-extrabold text-slate-600">
                            💼 {rev.product}
                          </span>
                        </div>

                        {/* Main Comment */}
                        <p className="text-[12.5px] text-slate-800 leading-relaxed font-medium mb-4 italic">
                          {rev.text}
                        </p>

                        {/* Interactive Buttons */}
                        <div className="flex items-center gap-3 border-t border-[#F7F5F0] pt-3.5 mt-1.5">
                          <button 
                            onClick={() => {
                              setReviewsList(prev => prev.map(r => r.id === rev.id ? { ...r, helpfulCount: r.isLiked ? r.helpfulCount - 1 : r.helpfulCount + 1, isLiked: !r.isLiked } : r));
                              showFeedback(rev.isLiked ? "Removed vote o!" : "Marked review as helpful o!", "success");
                            }}
                            className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide uppercase px-3 py-1.5 rounded-lg transition-all ${
                              rev.isLiked 
                                ? "bg-orange-50 text-[#D14D14]" 
                                : "bg-white border border-slate-200 text-slate-500 hover:bg-slate-50"
                            }`}
                          >
                            <ThumbsUp size={12} className={rev.isLiked ? "fill-[#D14D14] stroke-none" : "stroke-[2]"} />
                            <span>Helpful ({rev.helpfulCount})</span>
                          </button>

                          <button 
                            onClick={() => showFeedback("Reply modal is active inside SME Center o!", "info")}
                            className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide uppercase px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all"
                          >
                            <MessageSquare size={12} className="stroke-[2.5]" />
                            <span>Reply</span>
                          </button>
                        </div>

                      </div>
                    ))}
                  </div>

                  {/* Pagination footer */}
                  <div className="flex justify-center items-center gap-2 pt-6 font-sans">
                    <button 
                      onClick={() => showFeedback("First page.", "info")}
                      className="p-2 border border-slate-200 rounded-lg text-slate-400 hover:text-slate-700 bg-white transition-all cursor-pointer"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button className="w-8 h-8 rounded-lg bg-[#D14D14] text-white flex items-center justify-center font-black text-xs">
                      1
                    </button>
                    <button 
                      onClick={() => showFeedback("Page 2 has been initialized.", "info")}
                      className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center font-black text-xs cursor-pointer"
                    >
                      2
                    </button>
                    <button 
                      onClick={() => showFeedback("Page 3 has been initialized.", "info")}
                      className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center font-black text-xs cursor-pointer"
                    >
                      3
                    </button>
                    <span className="text-slate-405 text-xs font-black">...</span>
                    <button 
                      onClick={() => showFeedback("Showing last page o!", "info")}
                      className="p-2 border border-slate-200 rounded-lg text-slate-400 hover:text-slate-700 bg-white transition-all cursor-pointer"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>

                </div>
              )}

              </div>
            );
          })()}
          
          {/* VIEW A: CHAT PANEL */}
          {activeTab === "chat" && (
            <div className="h-full flex flex-col">
              {setupWizardDone ? (
                <CommandCenterView
                  storeConfig={storeConfig}
                  setStoreConfig={setStoreConfig}
                  chatHistory={chatHistory}
                  setChatHistory={setChatHistory}
                  aiLoading={aiLoading}
                  setAiLoading={setAiLoading}
                  handleSendChatMessage={handleSendChatMessage}
                  setSettingsSubTab={setSettingsSubTab}
                  setActiveTab={setActiveTab}
                  setEditingProduct={setEditingProduct}
                  reminders={reminders}
                  setReminders={setReminders}
                  showFeedback={showFeedback}
                  setActionScreen={setActionScreen}
                  setActionProductDetails={setActionProductDetails}
                  setWizardStep={setWizardStep}
                  setChatWizardActive={setChatWizardActive}
                  setSetupWizardDone={setSetupWizardDone}
                />
              ) : (
                <>
                  {/* STEPPER STATUS HEADER BAR */}
                  <div className="bg-white border border-[#EAEAE6] rounded-2xl p-4 shadow-sm mb-5 font-sans">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">
                        STEP {currentWizardStep} OF {totalOnboardingSteps}
                    </span>
                    <span className="text-[11px] font-bold text-orange-650">
                        {currentWizardPercent}% Complete
                    </span>
                  </div>
                  
                  {chatWizardActive && setupWizardDone && (
                    <button
                      onClick={() => {
                        setActiveTab("inventory");
                        showFeedback("Switched to Manual Dashboard. All controls unlocked!", "success");
                      }}
                      className="inline-flex items-center gap-1.5 bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-all shadow-md cursor-pointer whitespace-nowrap self-start sm:self-auto"
                    >
                      <span>Proceed to Manual Dashboard</span>
                      <ArrowRight size={13} className="stroke-[2.5]" />
                    </button>
                  )}
                </div>
                
                {/* PROGRESS BAR */}
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-4">
                  <div 
                    className="h-full bg-[#D14D14] transition-all duration-500" 
                    style={{ width: `${currentWizardPercent}%` }}
                  />
                </div>

                {/* STEP NODES LINK ROW — dynamic, driven by wizardState.currentStep */}
                <div className="flex items-center justify-between w-full mt-1">
                  {Object.entries(STEP_LABELS).map(([stepNumStr, label], idx, arr) => {
                    const stepNum = parseInt(stepNumStr);
                    const isCompleted = stepNum < currentWizardStep;
                    const isCurrent = stepNum === currentWizardStep;
                    const isPending = stepNum > currentWizardStep;
                    const isLast = idx === arr.length - 1;
                    return (
                      <React.Fragment key={stepNum}>
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors ${
                            isCompleted
                              ? "bg-emerald-100 text-emerald-700"
                              : isCurrent
                              ? "bg-[#D14D14] text-white animate-pulse"
                              : "bg-slate-100 text-slate-400"
                          }`}>
                            {isCompleted ? "✓" : isCurrent ? "✏️" : stepNum}
                          </div>
                          <span className={`text-[10px] font-bold whitespace-nowrap ${
                            isCurrent ? "text-orange-600" : isCompleted ? "text-emerald-600" : "text-slate-400"
                          }`}>{label}</span>
                        </div>
                        {!isLast && <div className="flex-1 h-[1px] bg-slate-200 mx-1"></div>}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {!chatWizardActive ? (
                /* --- SCREEN 1: GT STORE360 WELCOME PAGE --- */
                <div className="space-y-6 flex-1 overflow-y-auto pr-1">
                  
                  {/* Large Rounded Hero bento card */}
                  <div className="bg-white border border-[#EAEAE6] rounded-3xl p-6 sm:p-8 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-8 items-center relative overflow-hidden">
                    <div className="absolute right-0 top-0 w-72 h-72 bg-orange-100/20 rounded-full blur-3xl -z-10 pointer-events-none" />
                    
                    <div className="md:col-span-12 lg:col-span-7 space-y-4 text-left">
                      <div className="inline-flex items-center gap-1.5 bg-orange-50 text-orange-700 text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider border border-orange-100/40">
                        <span className="text-[#D14D14] shrink-0 animate-pulse">✦</span>
                        <span>AI Assistant Live</span>
                      </div>
                      
                      <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight font-display">
                        Welcome to <br />
                        GT Store360
                      </h2>
                      
                      <p className="text-slate-500 text-sm md:text-base leading-relaxed max-w-sm font-sans">
                        Your AI-powered storefront is ready for the world. Let's get your business online in 10 simple steps with our expert guide.
                      </p>
                      
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          onClick={() => {
                            setChatWizardActive(true);
                            showFeedback("AI Assistant activated! Starting Step 4: Branding.", "info");
                          }}
                          className="inline-flex items-center gap-2 bg-[#D14D14] hover:bg-[#B73D0C] text-white text-sm font-black px-6 py-4 rounded-xl transition-all shadow-lg hover:shadow-orange-700/10 cursor-pointer transform hover:-translate-y-0.5"
                          id="get-started-landing"
                        >
                          <span>Get Started</span>
                          <ArrowRight size={16} className="stroke-[2.5]" />
                        </button>
                        
                        {setupWizardDone && (
                          <button
                            onClick={() => {
                              setActiveTab("inventory");
                              showFeedback("Unlocked full merchant controls manually.", "success");
                            }}
                            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-bold px-6 py-4 rounded-xl transition-all cursor-pointer shadow-sm"
                          >
                            <span>Go to Manual Dashboard</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="md:col-span-12 lg:col-span-5 relative">
                      <div className="aspect-[4/3] rounded-2xl overflow-hidden shadow-xl border border-slate-100 bg-[#FCFAF5]">
                        <img 
                          src="/src/assets/images/amaka_portrait_1779555442257.png" 
                          alt="GT Store360 Merchant Amaka" 
                          className="w-full h-full object-cover select-none"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Onboarding Steps Visual Grid */}
                  <div className="space-y-4 text-left">
                    <h3 className="text-base font-extrabold text-[#111827] flex items-center gap-2 font-display">
                      <span>Your Onboarding Journey</span>
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      
                      {/* Card 1: Business Info */}
                      <div className="bg-white border border-[#EAEAE6] rounded-2xl p-5 shadow-sm hover:border-orange-500/25 transition-all flex flex-col justify-between group">
                        <div className="space-y-3">
                          <div className="w-10 h-10 bg-orange-50 text-orange-600 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform">
                            <Store size={20} className="stroke-[2]" />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">Business Info</h4>
                            <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                              Official details for taxes and operations.
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => setChatWizardActive(true)}
                          className="text-xs font-bold text-orange-655 hover:text-orange-700 flex items-center gap-1.5 pt-4 transition-colors cursor-pointer text-left"
                        >
                          <span>Next Step</span>
                          <ArrowRight size={13} className="stroke-[2.5] transform group-hover:translate-x-0.5 transition-transform" />
                        </button>
                      </div>

                      {/* Card 2: Category */}
                      <div className="bg-white border border-[#EAEAE6] rounded-2xl p-5 shadow-sm hover:border-orange-500/20 transition-all flex flex-col justify-between">
                        <div className="space-y-3">
                          <div className="w-10 h-10 bg-orange-55/65 text-orange-600 rounded-xl flex items-center justify-center">
                            <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                            </svg>
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">Category</h4>
                            <p className="text-slate-500 text-xs mt-1 leading-relaxed font-sans">
                              Tell us what you sell so we can optimize your layout.
                            </p>
                          </div>
                        </div>
                        <div className="pt-4">
                          <span className="inline-block bg-slate-100 text-slate-500 text-[10px] font-bold px-2.5 py-1 rounded-lg">
                            Step 2
                          </span>
                        </div>
                      </div>

                      {/* Card 3: Branding */}
                      <div className="bg-white border border-[#EAEAE6] rounded-2xl p-5 shadow-sm hover:border-orange-500/20 transition-all flex flex-col justify-between">
                        <div className="space-y-3">
                          <div className="w-10 h-10 bg-orange-55/65 text-orange-600 rounded-xl flex items-center justify-center text-xl">
                            🎨
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">Branding</h4>
                            <p className="text-slate-500 text-xs mt-1 leading-relaxed font-sans">
                              Colors, logos, and the vibe of your store.
                            </p>
                          </div>
                        </div>
                        <div className="pt-4">
                          <span className="inline-block bg-slate-100 text-slate-500 text-[10px] font-bold px-2.5 py-1 rounded-lg">
                            Step 3
                          </span>
                        </div>
                      </div>

                    </div>
                  </div>

                  {/* AI Tip Box */}
                  <div className="bg-white border-l-4 border-orange-650 rounded-r-2xl p-5 shadow-sm flex gap-3 text-left items-start font-sans">
                    <span className="text-xl">💡</span>
                    <div className="space-y-1">
                      <h5 className="text-xs font-bold text-slate-900 uppercase tracking-wider">AI Tip</h5>
                      <p className="text-slate-600 text-xs leading-relaxed font-sans">
                        Business owners who complete setup within the first 24 hours see a 40% faster time-to-first-sale. We've pre-filled some data to speed things up!
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* --- SCREEN 2: GT STORE360 AI SETUP WIZARD-1 ACTIVE CHAT AREA --- */
                <div className="flex-1 flex flex-col justify-between overflow-hidden pr-1 font-sans">
                  
                  {/* CHAT MESSAGES LOG */}
                  <div className="flex-1 bg-white border border-[#EAEAE6] rounded-3xl p-6 overflow-y-auto flex flex-col space-y-6 mb-4 text-left shadow-sm">
                    {chatHistory.length === 0 ? (
                      <div className="text-slate-500 text-sm">Your AI onboarding assistant will appear here once you send your first message.</div>
                    ) : (
                      chatHistory.map((msg) => (
                        <div
                          key={msg.id}
                          className={`flex gap-3 max-w-[85%] ${msg.role === "user" ? "self-end flex-row-reverse" : "self-start"} font-sans`}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm ${msg.role === "user" ? "bg-slate-900 text-white" : "bg-orange-600 text-white"}`}>
                            {msg.role === "user" ? <User size={16} className="stroke-[2.5]" /> : <Bot size={16} className="stroke-[2.5]" />}
                          </div>

                          <div className={`max-w-[85%] ${msg.role === "user" ? "text-right" : ""}`}>
                            <div className={`rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-sm ${msg.role === "user" ? "bg-slate-900 text-white" : "bg-slate-50 border border-slate-100 text-slate-800"}`}>
                              {msg.content.trim() === "" || msg.content.trim() === "···" || msg.content.trim() === "..." ? (
                                <div className="flex items-center gap-1 text-lg font-black">
                                  <span className="animate-pulse" style={{ animationDelay: "0ms" }}>.</span>
                                  <span className="animate-pulse" style={{ animationDelay: "150ms" }}>.</span>
                                  <span className="animate-pulse" style={{ animationDelay: "300ms" }}>.</span>
                                </div>
                              ) : (
                                msg.content.split("\n").map((line, idx) => (
                                  <p key={idx} className={idx > 0 ? "mt-2" : undefined}>{line}</p>
                                ))
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400 block mt-2">{msg.timestamp}</span>
                          </div>
                        </div>
                      ))
                    )}

                    {aiLoading && (
                      <div className="flex gap-3 max-w-[85%] self-start flex-row font-sans">
                        <div className="w-8 h-8 rounded-full bg-orange-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                          <div className="flex items-center gap-1 text-lg font-black">
                            <span className="animate-pulse" style={{ animationDelay: "0ms" }}>.</span>
                            <span className="animate-pulse" style={{ animationDelay: "150ms" }}>.</span>
                            <span className="animate-pulse" style={{ animationDelay: "300ms" }}>.</span>
                          </div>
                        </div>
                        <div className="rounded-3xl bg-slate-50 border border-slate-100 px-4 py-3 text-sm text-slate-500 shadow-sm">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">GT Assistant is typing...</span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div ref={chatBottomRef} />
                    {wizardState.currentStep === ONBOARDING_STEPS.PRODUCTS && onboardingProductCardVisible && (
                      <div className="bg-white border border-[#EAEAE6] rounded-[28px] p-5 shadow-sm max-w-2xl mx-auto mt-4 mb-4">
                        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 mb-5">
                          <p className="text-[10px] uppercase tracking-[0.35em] font-black text-slate-400 mb-1">Add a new product</p>
                          <p className="text-sm text-slate-600 leading-relaxed">Sure! Let's get that added. Please provide the product name and price, or upload a photo to auto-fill details.</p>
                        </div>

                        <div className="grid grid-cols-[180px_1fr] gap-4 items-start">
                          <div
                            role="button"
                            onClick={() => document.getElementById("onboarding-add-file")?.click()}
                            className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col items-center justify-center text-center gap-3 h-full min-h-[150px] cursor-pointer"
                          >
                            <input
                              id="onboarding-add-file"
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleOnboardingFileChange}
                            />
                            {onboardingUploadPreview ? (
                              <div className="w-full h-28 rounded-md overflow-hidden">
                                <img src={onboardingUploadPreview} alt="preview" className="w-full h-full object-cover" />
                              </div>
                            ) : (
                              <div className="w-16 h-16 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M4 4h16v16H4z" />
                                  <path d="M12 7v10" />
                                  <path d="M7 12h10" />
                                </svg>
                              </div>
                            )}
                            <div>
                              <p className="text-[10px] uppercase tracking-[0.4em] font-black text-slate-400">Upload Photo</p>
                              <p className="text-[11px] text-slate-500 mt-0.5">Auto-extracts details</p>
                            </div>
                          </div>

                          <div className="space-y-4">
                            <label className="block">
                              <span className="text-[10px] uppercase tracking-[0.32em] text-slate-400 font-black mb-2 block">Product Name</span>
                              <input
                                type="text"
                                value={onboardingProductName}
                                onChange={(e) => setOnboardingProductName(e.target.value)}
                                placeholder="Minimalist Desk Lamp"
                                className="w-full bg-[#FBFBFA] border border-[#EAEAE6] rounded-full px-4 py-3 text-sm text-slate-900 font-semibold focus:outline-none focus:border-orange-500 transition-colors"
                              />
                            </label>

                            <div className="grid grid-cols-2 gap-3">
                              <label className="block">
                                <span className="text-[10px] uppercase tracking-[0.32em] text-slate-400 font-black mb-2 block">Price</span>
                                <div className="relative">
                                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold">₦</span>
                                  <input
                                    type="text"
                                    value={onboardingProductPrice}
                                    onChange={(e) => setOnboardingProductPrice(e.target.value)}
                                    placeholder="25,000"
                                    className="w-full bg-[#FBFBFA] border border-[#EAEAE6] rounded-full pl-8 pr-4 py-3 text-sm text-slate-900 font-semibold focus:outline-none focus:border-orange-500 transition-colors"
                                  />
                                </div>
                              </label>

                              <label className="block">
                                <span className="text-[10px] uppercase tracking-[0.32em] text-slate-400 font-black mb-2 block">Stock</span>
                                <input
                                  type="number"
                                  value={onboardingProductStock}
                                  onChange={(e) => setOnboardingProductStock(e.target.value)}
                                  placeholder="0"
                                  className="w-full bg-[#FBFBFA] border border-[#EAEAE6] rounded-full px-4 py-3 text-sm text-slate-900 font-semibold focus:outline-none focus:border-orange-500 transition-colors"
                                />
                              </label>
                            </div>

                            <button
                              type="button"
                              onClick={handleOnboardingAddProduct}
                              className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#D14D14] hover:bg-[#B73D0C] text-white font-black uppercase tracking-[0.16em] text-sm transition-all"
                            >
                              <Check size={16} className="stroke-[3]" />
                              Confirm Addition
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* INPUT BAR */}
                  <div className="space-y-2">
                    
                    <form 
                      onSubmit={(e) => { e.preventDefault(); handleSendChatMessage(chatInput); }}
                      className="relative flex items-center bg-white border border-[#EAEAE6] rounded-full p-1.5 px-4 shadow-sm focus-within:border-orange-500 transition-all font-sans"
                    >
                      {/* Attachment trigger */}
                      <label className="text-slate-400 hover:text-slate-600 px-2 cursor-pointer select-none">
                        <svg className="w-5 h-5 stroke-[2.2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              showFeedback(`Uploaded custom file: ${file.name}`, "success");
                              setChatHistory(prev => [
                                ...prev,
                                {
                                  id: `upload_${Date.now()}`,
                                  role: "user",
                                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                  content: `Uploaded file attachment: ${file.name}`
                                },
                                {
                                  id: `upload_reply_${Date.now()}`,
                                  role: "model",
                                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                  content: `Excellent! I have processed your attachment **${file.name}** successfully tags synced.`
                                }
                              ]);
                              setChatInput("");
                            }
                          }}
                        />
                      </label>

                      {/* Input core */}
                      <input
                        type="text"
                        required
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Type your response or upload a logo..."
                        className="flex-1 bg-transparent border-0 outline-none text-slate-800 text-sm py-2 px-2 font-sans placeholder-slate-400"
                        id="active-wizard-input"
                      />

                      {/* Voice microphone command */}
                      <span 
                        onClick={() => {
                          alert("Speak into your mic: standard sound wave input processing active...");
                        }}
                        className="text-slate-400 hover:text-slate-600 px-2 cursor-pointer select-none block shrink-0"
                        title="Voice Activation"
                      >
                        <svg className="w-5 h-5 stroke-[2.2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>

                      <button
                        type="submit"
                        className="w-10 h-10 rounded-full bg-[#D14D14] hover:bg-[#B73D0C] text-white flex items-center justify-center transition-all cursor-pointer shadow-lg hover:shadow-orange-700/10 shrink-0"
                      >
                        <svg className="w-4 h-4 text-white rotate-45 transform -translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                          <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </form>

                    {/* Notice disclaimer */}
                    <div className="text-center">
                      <p className="text-[10px] text-slate-450 font-medium">
                        GT Assistant can make mistakes. Please verify important information.
                      </p>
                    </div>

                  </div>

                </div>
              )}
                </>
              )}

            </div>
          )}

          {/* VIEW B: INVENTORY MANAGEMENT */}
            {activeTab === "inventory" && (
              <div className="space-y-6">
                
                {/* INLINE PRODUCT ADD OR EDIT FORM */}
                {(editingProduct || isAddingProduct) ? (
                  <div className="space-y-6">
                    {/* Header bar / Breadcrumbs */}
                    <div className="flex items-center justify-between mb-2 pb-4 border-b border-[#EAEAE6]">
                      <div className="flex items-center gap-3">
                        <button 
                          type="button"
                          onClick={() => { setEditingProduct(null); setIsAddingProduct(false); }}
                          className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-full text-slate-700 transition-colors cursor-pointer shadow-xs flex items-center justify-center font-bold"
                          id="detail-back-btn"
                        >
                          <ArrowLeft size={16} className="stroke-[2.5]" />
                        </button>
                        <h2 className="text-xl font-extrabold text-[#D14D14] tracking-tight font-display">
                          Product Details
                        </h2>
                      </div>
                      
                      {/* Sub search cluster */}
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="relative hidden md:block w-64">
                          <span className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none text-slate-400">
                            <Search size={14} className="stroke-[2.5]" />
                          </span>
                          <input 
                            type="text" 
                            placeholder="Search inventory..." 
                            className="w-full bg-[#F1F3F4] text-slate-700 text-xs px-10 py-2.5 rounded-full outline-hidden border border-transparent focus:bg-white focus:border-slate-300 transition-all font-semibold"
                          />
                        </div>
                        <button 
                          type="button"
                          className="text-slate-500 hover:text-slate-800 transition-colors p-2 rounded-full hover:bg-slate-100 relative cursor-pointer"
                          onClick={() => showFeedback("No new notifications", "info")}
                        >
                          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[#D14D14] rounded-full animate-pulse" />
                          <Bell size={18} className="stroke-[2]" />
                        </button>
                        <button 
                          type="button"
                          className="text-slate-500 hover:text-slate-800 transition-colors p-2 rounded-full hover:bg-slate-100 cursor-pointer"
                          onClick={() => showFeedback("Help Center", "info")}
                        >
                          <HelpCircle size={18} className="stroke-[2]" />
                        </button>
                      </div>
                    </div>

                    {/* Core grid structure */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-left">
                      {/* Left side: Images and form */}
                      <div className="lg:col-span-2 space-y-6">
                        
                        {/* Image collage card */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {/* Big featured media block */}
                          <div className="md:col-span-2 aspect-[4/3] rounded-3xl bg-[#FAF8F5] border border-[#EAEAE6] overflow-hidden relative group shadow-xs">
                            {editingProduct?.image && (editingProduct.image.startsWith("http") || editingProduct.image.startsWith("/") || editingProduct.image.startsWith("data:")) ? (
                              <img 
                                src={editingProduct.image} 
                                className="w-full h-full object-cover" 
                                alt={editingProduct.name || "Product"} 
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center bg-[#FAF8F5] text-6xl shadow-inner text-slate-300">
                                {editingProduct?.image || "👚"}
                                <span className="text-xs font-bold text-slate-400 mt-2 font-sans">Active Icon Representation</span>
                              </div>
                            )}
                            <div className="absolute top-3.5 left-3.5 bg-black/60 text-white text-[9px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest backdrop-blur-xs">
                              Primary Image
                            </div>
                          </div>

                          {/* Right hand side thumbnails */}
                          <div className="flex flex-col gap-4">
                            {/* Close-up weave texture thumbnail */}
                            <div className="flex-1 min-h-[140px] rounded-2xl bg-[#FAF8F5] border border-[#EAEAE6] overflow-hidden relative shadow-xs">
                              <img 
                                src="https://images.unsplash.com/photo-1597481499750-3e6b22637e12?w=400&auto=format&fit=crop&q=80" 
                                className="w-full h-full object-cover scale-150 transform hover:scale-175 transition-transform duration-300"
                                alt="Zoom Fabric Pattern"
                                referrerPolicy="no-referrer"
                              />
                              <div className="absolute bottom-2 left-2 bg-white/95 text-slate-900 text-[8px] font-black px-2 py-0.5 rounded-sm uppercase tracking-wider">
                                View Detail
                              </div>
                            </div>

                            {/* Add Media placeholder button */}
                            <button 
                              type="button"
                              onClick={() => {
                                const newUrl = prompt("Enter a luxury image URL to replace the current display picture:", editingProduct?.image || "");
                                if (newUrl !== null) {
                                  setEditingProduct({ ...editingProduct, image: newUrl });
                                  showFeedback("Photo reference updated successfully.", "success");
                                }
                              }}
                              className="flex-1 min-h-[100px] border border-dashed border-orange-300 hover:border-orange-500 bg-orange-50/10 rounded-2xl flex flex-col items-center justify-center p-4 transition-all hover:bg-orange-50/30 cursor-pointer group"
                            >
                              <div className="p-3 bg-white rounded-full text-[#D14D14] shadow-xs group-hover:scale-110 transition-transform duration-200 mb-1">
                                <svg className="w-5 h-5 stroke-[2.5]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                              </div>
                              <span className="text-[11px] font-black text-[#D14D14] tracking-tight">Add Media</span>
                              <span className="text-[8px] text-slate-400 mt-0.5 font-sans">Click to change URL</span>
                            </button>
                          </div>
                        </div>

                        {/* Form details block */}
                        <form onSubmit={handleSaveProductEdit} className="bg-white border border-[#EAEAE6] rounded-[32px] p-6 sm:p-8 shadow-xs space-y-6">
                          
                          <div className="space-y-4">
                            <div>
                              <span className="text-[9px] uppercase font-black tracking-widest text-slate-400">Product Identity</span>
                              <input
                                type="text"
                                required
                                value={editingProduct?.name || ""}
                                onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                                placeholder="Product Title"
                                className="w-full bg-transparent text-slate-900 font-black text-xl sm:text-2xl mt-1 py-1 px-2 border-b-2 border-slate-100 hover:border-slate-300 focus:border-[#D14D14] focus:outline-hidden transition-all placeholder-slate-300"
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                              <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-400 block uppercase tracking-wider">Retail Price (₦)</label>
                                <div className="relative">
                                  <span className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-700 font-extrabold font-mono text-sm">₦</span>
                                  <input
                                    type="text"
                                    required
                                    value={editingProduct?.price || ""}
                                    onChange={(e) => {
                                      const clean = e.target.value.replace(/,/g, '');
                                      setEditingProduct({ ...editingProduct, price: Number(clean) || 0 });
                                    }}
                                    className="w-full bg-[#FAF8F5]/80 border border-[#EAEAE6] rounded-xl pl-9 pr-4 py-3 text-sm text-slate-800 font-bold font-mono focus:bg-white focus:outline-hidden focus:border-[#D14D14] transition-all"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-400 block uppercase tracking-wider">Inventory SKU</label>
                                <input
                                  type="text"
                                  disabled
                                  value={editingProduct?.id ? `SKU-GT360-${editingProduct.id.toUpperCase()}` : "SKU-GT360-NEW-ITEM"}
                                  className="w-full bg-[#FAF8F5]/50 border border-[#EAEAE6] rounded-xl px-4 py-3 text-sm text-slate-500 font-bold font-mono outline-hidden cursor-not-allowed select-none"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-400 block uppercase tracking-wider">Stock Volume Ava.</label>
                                <input
                                  type="number"
                                  required
                                  value={editingProduct?.stock ?? 10}
                                  onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                                  className="w-full bg-[#FAF8F5]/80 border border-[#EAEAE6] rounded-xl px-4 py-3 text-sm text-slate-800 font-bold font-mono focus:bg-white focus:outline-hidden focus:border-[#D14D14] transition-all"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-400 block uppercase tracking-wider">Product Category Tag</label>
                                <select
                                  value={editingProduct?.category || "Apparel"}
                                  onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                                  className="w-full bg-[#FAF8F5]/80 border border-[#EAEAE6] rounded-xl px-4 py-3 text-sm text-slate-800 font-bold focus:bg-white focus:outline-hidden focus:border-[#D14D14] transition-all cursor-pointer"
                                >
                                  <option value="Apparel">Apparel</option>
                                  <option value="Luxury">Luxury</option>
                                  <option value="Tech">Tech</option>
                                  <option value="Footwear">Footwear</option>
                                  <option value="Leather">Leather</option>
                                  <option value="Urban">Urban</option>
                                  <option value="Woven">Woven</option>
                                  <option value="Health">Health & Skincare</option>
                                  <option value="Bakery">Bakery & Pastry</option>
                                </select>
                              </div>
                            </div>

                            <div className="space-y-1 pt-1">
                              <label className="text-[10px] font-black text-slate-400 block uppercase tracking-wider">Full Description</label>
                              <textarea
                                rows={5}
                                required
                                value={editingProduct?.description || ""}
                                onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                                className="w-full bg-[#FAF8F5]/80 border border-[#EAEAE6] rounded-2xl p-4 text-xs font-semibold text-slate-700 leading-relaxed focus:bg-white focus:outline-hidden focus:border-[#D14D14] transition-all"
                                placeholder="Give your product a sweet, compelling backstory..."
                              />
                            </div>
                          </div>

                          {/* Bottom Control Buttons Grid */}
                          <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 items-center justify-between font-sans">
                            <div className="flex items-center gap-3">
                              <button
                                type="submit"
                                className="inline-flex items-center gap-2 bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs px-6 py-3 rounded-xl font-bold transition-all shadow-md cursor-pointer shrink-0"
                              >
                                <Save size={14} />
                                <span>Save Changes</span>
                              </button>

                              {!isAddingProduct && editingProduct && (
                                <button
                                  type="button"
                                  onClick={() => duplicateProduct(editingProduct as Product)}
                                  className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-5 py-3 rounded-xl font-bold transition-all cursor-pointer shrink-0"
                                >
                                  <Copy size={13} />
                                  <span>Duplicate</span>
                                </button>
                              )}
                            </div>

                            {!isAddingProduct && editingProduct && (
                              <button
                                type="button"
                                onClick={() => handleDeleteProductFromDetail(editingProduct.id!)}
                                className="inline-flex items-center gap-1.5 text-red-500 hover:text-red-700 text-xs font-bold transition-all cursor-pointer py-2 px-3 hover:bg-red-50 rounded-xl"
                              >
                                <Trash2 size={13} />
                                <span>Delete Product</span>
                              </button>
                            )}
                          </div>
                        </form>
                      </div>

                      {/* Right side stats blocks column */}
                      <div className="space-y-6">
                        
                        {/* Performance Widget Box */}
                        <div className="bg-[#2D3136] text-white rounded-[32px] p-6 shadow-md border border-slate-700/60">
                          <h4 className="text-sm font-bold text-slate-300 font-sans tracking-tight mb-6 text-left">Performance</h4>
                          
                          <div className="space-y-5">
                            
                            {/* Units sold block */}
                            <div className="flex items-center justify-between border-b border-slate-700 pb-4">
                              <div className="text-left">
                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Total Units Sold</span>
                                <span className="text-3xl font-black font-mono tracking-tight text-white block">
                                  {isAddingProduct ? "0" : "482"}
                                </span>
                              </div>
                              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white shrink-0">
                                <svg className="w-4 h-4 stroke-[2.5]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                                </svg>
                              </div>
                            </div>

                            {/* Revenue generated block */}
                            <div className="flex items-center justify-between border-b border-slate-700 pb-4">
                              <div className="text-left">
                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Revenue Generated</span>
                                <span className="text-3xl font-black font-mono tracking-tight text-white block">
                                  {isAddingProduct ? "₦0.00" : "₦40.9M"}
                                </span>
                              </div>
                              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white shrink-0 font-bold">
                                ₦
                              </div>
                            </div>

                            {/* Customer Satisfaction rating row */}
                            <div className="text-left pt-1">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Customer Satisfaction</span>
                              <div className="flex items-center gap-1.5 mt-2">
                                <span className="text-sm font-bold text-yellow-500 flex gap-0.5">★ ★ ★ ★ ★</span>
                                <span className="text-xs font-black text-white ml-1">4.8</span>
                                <span className="text-[10px] text-slate-400 font-medium">(124 reviews)</span>
                              </div>
                            </div>

                          </div>
                        </div>

                        {/* Store360 AI Tip Block */}
                        <div className="bg-[#FAF8F5] border border-orange-100 rounded-[24px] p-5 text-left relative overflow-hidden">
                          <div className="absolute -top-3 -right-3 w-16 h-16 bg-orange-100/30 rounded-full blur-xl opacity-40" />
                          <div className="flex items-center gap-1.5 text-[#D14D14] mb-3">
                            <Sparkles size={14} className="stroke-[2.5]" />
                            <span className="text-[9px] uppercase font-black tracking-widest">Store360 AI Tip</span>
                          </div>
                          <p className="text-slate-700 text-xs tracking-tight font-semibold leading-relaxed italic md:max-w-xs pt-1">
                            "This product is currently trending in Lagos Mainland. Consider increasing your stock by 20% before the weekend rush to maximize potential revenue."
                          </p>
                          <button 
                            type="button"
                            onClick={() => {
                              setActiveTab("analytics");
                              showFeedback("Loading full-scale sales trend analysis reports...", "success");
                            }}
                            className="w-full mt-4 py-2 bg-white hover:bg-slate-100 border border-slate-250 text-slate-700 text-[11px] font-bold rounded-xl transition-all cursor-pointer shadow-xs"
                          >
                            View Trend Analysis
                          </button>
                        </div>

                        {/* Recent Modifications Block */}
                        <div className="bg-white border border-[#EAEAE6] rounded-[24px] p-5 text-left">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-4">Recent Modifications</span>
                          
                          <div className="relative border-l border-slate-100 pl-4.5 space-y-4">
                            {/* Marker 1 */}
                            <div className="relative">
                              <div className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-amber-700 border-2 border-white" />
                              <div className="text-xs">
                                <h5 className="font-extrabold text-slate-800">Price updated</h5>
                                <p className="text-[9px] text-slate-400 mt-0.5 font-bold">2 hours ago • by Kafayat O.</p>
                              </div>
                            </div>

                            {/* Marker 2 */}
                            <div className="relative">
                              <div className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-orange-500 border-2 border-white" />
                              <div className="text-xs">
                                <h5 className="font-extrabold text-slate-800">New images uploaded</h5>
                                <p className="text-[9px] text-slate-400 mt-0.5 font-bold">Yesterday • by System Bot</p>
                              </div>
                            </div>
                          </div>
                        </div>

                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    {/* Header bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2 text-left font-sans">
                      <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight font-display mb-1">
                          Product Inventory
                        </h2>
                        <p className="text-xs text-slate-400 font-sans font-medium">
                          Manage and track your 42 active listings across all channels.
                        </p>
                      </div>
                      
                      {/* Control buttons */}
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          onClick={() => showFeedback("Applying advanced catalog filters...", "info")}
                          className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs px-3.5 py-2.5 rounded-xl transition-all font-bold cursor-pointer"
                        >
                          <SlidersHorizontal size={13} className="text-slate-400 stroke-[2.5]" />
                          <span>Filters</span>
                        </button>
                        
                        <button
                          onClick={() => showFeedback("Sorting index update successfully.", "info")}
                          className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs px-3.5 py-2.5 rounded-xl transition-all font-bold cursor-pointer"
                        >
                          <span>Sort: Latest</span>
                        </button>

                        <button
                          onClick={() => {
                            setIsAddingProduct(true);
                            setEditingProduct({
                              id: "prod_" + Date.now(),
                              name: "",
                              price: 0,
                              description: "",
                              category: storeConfig.category || "Apparel",
                              image: "",
                              stock: 12,
                              isActive: true
                            });
                          }}
                          className="inline-flex items-center gap-1.5 bg-[#D14D14] hover:bg-[#B73D0C] text-white text-xs px-4 py-2.5 rounded-xl font-black shadow-md transition-all cursor-pointer"
                          id="add-product-btn"
                        >
                          <Plus size={14} />
                          <span>Add New Product</span>
                        </button>
                      </div>
                    </div>

                    {/* Search bar row */}
                    <div className="relative w-full max-w-lg mb-6 text-left shrink-0">
                      <span className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none text-slate-450 font-black">
                        <Search size={14} className="stroke-[2.5] text-slate-400" />
                      </span>
                      <input 
                        type="text" 
                        placeholder="Search inventory..." 
                        className="w-full bg-white text-slate-850 text-xs px-10 py-3 rounded-full outline-hidden border border-[#EAEAE6] focus:border-slate-350 transition-all font-bold shadow-xs"
                      />
                    </div>

                    {/* Responsive Grid of Product Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 text-left">
                      {storeConfig.products.map((p) => {
                        const isLowStock = p.stock > 0 && p.stock <= 5;
                        const isOutOfStock = p.stock === 0;
                        
                        return (
                          <div 
                            key={p.id}
                            onClick={() => setEditingProduct(p)}
                            className="bg-white border border-[#EAEAE6] rounded-3xl overflow-hidden hover:shadow-xl transition-all duration-300 flex flex-col justify-between group cursor-pointer relative"
                          >
                            
                            {/* Visual banner photo container block */}
                            <div className="aspect-[1.1] bg-slate-50 relative overflow-hidden shrink-0">
                              {p.image && (p.image.startsWith("http") || p.image.startsWith("/") || p.image.startsWith("data:")) ? (
                                <img 
                                  src={p.image} 
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                                  alt={p.name} 
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-5xl bg-slate-50 select-none">
                                  {p.image || "🧥"}
                                </div>
                              )}

                              {/* Translucent draft cover for inactive */}
                              {!p.isActive && (
                                <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center transition-opacity">
                                  <span className="bg-[#FAF8F5]/90 text-slate-900 border border-slate-200 text-[10px] font-black tracking-widest px-3 py-1.5 rounded-full uppercase font-sans">
                                    Draft
                                  </span>
                                </div>
                              )}

                              {/* Upper Category Tag bar */}
                              <span className="absolute top-3 right-3 bg-white/95 text-slate-850 text-[9px] font-black px-2.5 py-1 rounded-md uppercase tracking-wide shadow-xs pointer-events-none">
                                {p.category || "Apparel"}
                              </span>

                              {/* More Actions dots button */}
                              <div className="absolute bottom-2.5 right-2.5 z-20">
                                <button 
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const action = confirm(`Quick Status Toggle for: ${p.name}\n\nClick OK to toggle visible/hidden status.\nClick Cancel to do nothing.`);
                                    if (action) {
                                      toggleProductActive(p.id);
                                    }
                                  }}
                                  className="p-1.5 bg-white/90 hover:bg-white text-slate-550 hover:text-slate-900 rounded-lg shadow-sm cursor-pointer"
                                  title="Quick visibility toggle"
                                >
                                  <MoreVertical size={13} className="stroke-[2.5]" />
                                </button>
                              </div>
                            </div>

                            {/* Core Product Text Details block */}
                            <div className="p-4 flex-1 flex flex-col justify-between">
                              <div className="space-y-1">
                                <h4 className="font-extrabold text-[#111] text-xs leading-tight line-clamp-2 pr-2" title={p.name}>
                                  {p.name}
                                </h4>
                                <span className="text-sm font-black text-[#D14D14] font-mono block">
                                  ₦{p.price.toLocaleString()}
                                </span>
                              </div>

                              <div className="mt-3.5 pt-3 border-t border-[#FAF8F5] flex items-center justify-between">
                                <div className="text-left leading-none">
                                  <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400 block mb-1">Current Stock</span>
                                  <span className={`text-[10px] font-mono font-bold block ${isOutOfStock ? "text-red-500 animate-pulse" : isLowStock ? "text-amber-500" : "text-slate-600"}`}>
                                    {isOutOfStock ? "00 units" : p.stock < 10 ? `0${p.stock} units` : `${p.stock} units`}
                                  </span>
                                </div>

                                {/* Rounded indicator badge */}
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className={`w-1.5 h-1.5 rounded-full ${!p.isActive ? "bg-slate-400" : isLowStock ? "bg-amber-500 animate-pulse" : "bg-emerald-500"}`} />
                                  <span className={`text-[9px] font-mono uppercase tracking-wide font-black ${!p.isActive ? "text-slate-400" : isLowStock ? "text-amber-500" : "text-emerald-500"}`}>
                                    {!p.isActive ? "Inactive" : isLowStock ? "Low Stock" : "Active"}
                                  </span>
                                </div>
                              </div>
                            </div>

                          </div>
                        );
                      })}

                      {/* Add Product Placeholder Card */}
                      <div 
                        onClick={() => {
                          setIsAddingProduct(true);
                          setEditingProduct({
                            id: "prod_" + Date.now(),
                            name: "",
                            price: 0,
                            description: "",
                            category: storeConfig.category || "Apparel",
                            image: "",
                            stock: 12,
                            isActive: true
                          });
                        }}
                        className="border border-dashed border-[#DCDAD7] hover:border-orange-500 bg-[#FAFAFAF6] rounded-[24px] p-6 flex flex-col items-center justify-center text-center min-h-[220px] hover:bg-orange-50/20 group cursor-pointer transition-all duration-300 shadow-xs"
                      >
                        <div className="w-10 h-10 rounded-full border border-[#FAF8F5] bg-white flex items-center justify-center text-[#D14D14] shadow-xs mb-3 group-hover:scale-110 transition-transform duration-200">
                          <Plus size={16} className="stroke-[2.5]" />
                        </div>
                        <span className="text-[13px] font-black text-slate-900 block leading-none mb-1">Add Product</span>
                        <p className="text-[10px] text-slate-400 font-sans font-medium">Ready to scale your store?</p>
                      </div>
                    </div>

                    {/* Substats dashboard panel */}
                    <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 font-sans text-left pb-1">
                      <div className="bg-[#FAF8F5] border border-[#EAEAE6] rounded-2xl p-4 flex items-center gap-3 shadow-xs">
                        <div className="p-2.5 bg-orange-100/40 rounded-xl text-[#D14D14] shrink-0 font-bold">
                          ₦
                        </div>
                        <div>
                          <span className="text-[9px] uppercase tracking-wider font-extrabold text-slate-400 block font-sans mb-0.5">Total Inventory Value</span>
                          <span className="text-md font-black font-mono text-slate-800">
                            ₦{storeConfig.products.reduce((acc, p) => acc + (p.price * p.stock), 0).toLocaleString()}.00
                          </span>
                        </div>
                      </div>

                      <div className="bg-[#FAF8F5] border border-[#EAEAE6] rounded-2xl p-4 flex items-center gap-3 shadow-xs">
                        <div className="p-2.5 bg-amber-50 rounded-xl text-amber-600 shrink-0">
                          <svg className="w-5 h-5 stroke-[2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                          </svg>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase tracking-wider font-extrabold text-slate-400 block font-sans mb-0.5">Low Stock Alerts</span>
                          <span className="text-md font-black font-mono text-slate-800">
                            {String(storeConfig.products.filter(p => p.stock > 0 && p.stock <= 5).length).padStart(2, '0')} Items
                          </span>
                        </div>
                      </div>

                      <div className="bg-[#FAF8F5] border border-[#EAEAE6] rounded-2xl p-4 flex items-center gap-3 shadow-xs">
                        <div className="p-2.5 bg-emerald-50 rounded-xl text-emerald-600 shrink-0">
                          <svg className="w-5 h-5 stroke-[2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase tracking-wider font-extrabold text-slate-400 block font-sans mb-0.5">Active Channels</span>
                          <span className="text-md font-black font-mono text-slate-800 font-bold">04 Stores</span>
                        </div>
                      </div>
                    </div>

                  </div>
                )}
              </div>
            )}

            {/* VIEW C: ORDERS LOG DRAWER */}
            {activeTab === "orders" && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm uppercase tracking-widest font-mono text-slate-400">
                    Received Store Orders Archive ({orders.length})
                  </h3>
                  <div className="flex gap-2">
                    <span className="text-xs bg-orange-600/10 font-bold px-2.5 py-1 text-orange-400 border border-orange-500/10 rounded-full">
                      Pending: {orders.filter(o => o.orderStatus === "pending").length}
                    </span>
                    <span className="text-xs bg-emerald-600/10 font-bold px-2.5 py-1 text-emerald-400 border border-emerald-500/10 rounded-full">
                      Paid: {orders.filter(o => o.orderStatus === "paid").length}
                    </span>
                  </div>
                </div>

                {orders.length === 0 ? (
                  <div className="bg-slate-900/20 border border-slate-800 p-8 rounded-2xl text-center text-slate-500 text-sm">
                    <p className="mb-2">No retail orders received yet.</p>
                    <p className="text-xs text-slate-600">
                      Oya, switch to the <span className="text-slate-400">"Customer View"</span> in the top-right, place a mock order with Card or Bank Transfer, and return here to watch the system updates!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => (
                      <div key={order.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-md">
                        {/* Order Header */}
                        <div className="p-4 bg-slate-900 border-b border-slate-800 flex justify-between items-center flex-wrap gap-2">
                          <div>
                            <span className="font-mono text-slate-500">Order ID: #{order.id.substring(0, 8)}</span>
                            <span className="text-xs text-slate-400 block mt-0.5">{order.createdAt}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Payment State Display */}
                            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                              order.paymentStatus === "success" 
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                                : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                            }`}>
                              Payment: {order.paymentStatus.toUpperCase()}
                            </span>

                            {/* Order Work State Display */}
                            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                              order.orderStatus === "completed" 
                                ? "bg-slate-800 text-slate-400" 
                                : order.orderStatus === "dispatched" 
                                ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20" 
                                : "bg-orange-500/10 text-orange-400 border border-orange-500/20"
                            }`} id="order-status-badge">
                              Shipment: {order.orderStatus.toUpperCase()}
                            </span>
                          </div>
                        </div>

                        {/* Customer & Item details */}
                        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <h4 className="text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">Customer Shipping Profile</h4>
                            <div className="space-y-1.5 text-sm">
                              <p className="font-bold text-white flex items-center gap-1.5">
                                <User size={14} className="text-slate-500" /> {order.customerName}
                              </p>
                              <p className="text-slate-300 flex items-center gap-1.5">
                                <Phone size={14} className="text-slate-500" /> {order.customerPhone}
                              </p>
                              <p className="text-slate-300 flex items-start gap-1.5">
                                <MapPin size={14} className="text-slate-500 shrink-0 mt-0.5" /> 
                                <span className="line-clamp-2">{order.deliveryAddress}</span>
                              </p>
                            </div>
                          </div>

                          <div>
                            <h4 className="text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">Order Line Items</h4>
                            <div className="space-y-1.5">
                              {order.items.map((item, id) => (
                                <div key={id} className="flex justify-between items-center text-xs text-slate-300">
                                  <span>{item.product.image} {item.product.name} <span className="text-slate-500">x{item.quantity}</span></span>
                                  <span className="font-mono">₦{(item.product.price * item.quantity).toLocaleString()}</span>
                                </div>
                              ))}
                              
                              <div className="border-t border-slate-800/80 pt-2 flex justify-between text-xs text-slate-400 mt-2 font-mono">
                                <span>Delivery logistics</span>
                                <span>₦{order.deliveryFee.toLocaleString()}</span>
                              </div>

                              <div className="flex justify-between text-sm text-white font-extrabold mt-1 font-mono">
                                <span className="text-orange-400 font-bold">Payout Total</span>
                                <span className="text-orange-400">₦{order.total.toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Delivery Actions */}
                        <div className="px-5 py-3/5 bg-slate-900/60 border-t border-slate-800/60 flex items-center justify-between">
                          <span className="text-xs text-slate-500 font-mono">Reference: {order.paymentReference || "MOCK_REF"}</span>
                          
                          <div className="flex gap-2">
                            {order.orderStatus === "pending" && (
                              <button
                                onClick={() => updateOrderStatus(order.id, "paid")}
                                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-slate-950 font-extrabold text-xs rounded-lg transition-colors cursor-pointer"
                                id="mark-paid-orders-btn"
                              >
                                Mark Paid & Verify
                              </button>
                            )}

                            {(order.orderStatus === "pending" || order.orderStatus === "paid") && (
                              <button
                                onClick={() => updateOrderStatus(order.id, "dispatched")}
                                className="inline-flex items-center gap-1 bg-cyan-600 text-slate-950 px-3.5 py-1.5 font-extrabold text-xs rounded-lg hover:bg-cyan-700 transition-colors cursor-pointer"
                                id="mark-dispatched-btn"
                              >
                                <Truck size={12} />
                                <span>Dispatch Package</span>
                              </button>
                            )}

                            {order.orderStatus === "dispatched" && (
                              <button
                                onClick={() => updateOrderStatus(order.id, "completed")}
                                className="px-3.5 py-1.5 bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 font-bold text-xs rounded-lg transition-colors cursor-pointer"
                                id="complete-order-btn"
                              >
                                Mark Delivered
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* VIEW D: MANUAL SETTINGS */}
            {activeTab === "settings" && (
              <div className="space-y-6 text-left font-sans">
                {/* SETTINGS SUB-TABS */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => setSettingsSubTab("settings")}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all shadow-xs border cursor-pointer ${
                      settingsSubTab === "settings"
                        ? "bg-[#B73D0C] text-white border-[#B73D0C] shadow-md shadow-orange-950/20"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <Settings size={14} className={settingsSubTab === "settings" ? "text-white" : "text-slate-400"} />
                    <span>Settings</span>
                  </button>

                  <button
                    onClick={() => setSettingsSubTab("reminder")}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all shadow-xs border cursor-pointer ${
                      settingsSubTab === "reminder"
                        ? "bg-[#B73D0C] text-white border-[#B73D0C] shadow-md shadow-orange-950/20"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <Clock size={14} className={settingsSubTab === "reminder" ? "text-white" : "text-slate-400"} />
                    <span>Reminder</span>
                  </button>

                  <button
                    onClick={() => setSettingsSubTab("subscription")}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all shadow-xs border cursor-pointer ${
                      settingsSubTab === "subscription"
                        ? "bg-[#B73D0C] text-white border-[#B73D0C] shadow-md shadow-orange-950/20"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <CreditCard size={14} className={settingsSubTab === "subscription" ? "text-white" : "text-slate-400"} />
                    <span>Subscription</span>
                  </button>
                </div>

                {/* SUBTAB 1: GENERAL SETTINGS (BUSINESS PROFILE & CUSTOMIZATION) */}
                {settingsSubTab === "settings" && (
                  <div className="space-y-6">
                    {/* Business Profile Base block */}
                    <div className="bg-white border border-[#EAEAE6] rounded-2xl p-6 shadow-xs relative">
                      <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">🏬</span>
                          <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">Business Profile</h3>
                        </div>
                        <button 
                          onClick={() => {
                            showFeedback("Settings saved successfully! ✓", "success");
                          }}
                          className="text-xs font-bold text-[#D14D14] hover:text-[#B73D0C] flex items-center gap-1 transition-colors hover:underline cursor-pointer"
                        >
                          <Save size={13} />
                          <span>Edit Details</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Core Form Fields */}
                        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="md:col-span-2">
                            <label className="text-[10px] text-slate-400 font-extrabold block mb-1 uppercase tracking-wider">Business Name</label>
                            <input
                              type="text"
                              value={storeConfig.name}
                              onChange={(e) => updateManualSettings("name", e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl p-3 text-xs text-slate-800 font-bold focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D14D14]/20 transition-all"
                              placeholder="e.g. Urban Heritage Boutique"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] text-slate-400 font-extrabold block mb-1 uppercase tracking-wider">Instagram Handle</label>
                            <input
                              type="text"
                              value={editedInstagram}
                              onChange={(e) => {
                                setEditedInstagram(e.target.value);
                                localStorage.setItem("sme_instagram", e.target.value);
                              }}
                              className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl p-3 text-xs text-slate-800 font-bold focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D14D14]/20 transition-all"
                              placeholder="e.g. @urbanheritage"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] text-slate-400 font-extrabold block mb-1 uppercase tracking-wider">Phone Number</label>
                            <input
                              type="text"
                              value={editedPhone}
                              onChange={(e) => {
                                setEditedPhone(e.target.value);
                                localStorage.setItem("sme_phone", e.target.value);
                                updateManualSettings("contactPhone", e.target.value);
                              }}
                              className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl p-3 text-xs text-slate-800 font-bold focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D14D14]/20 transition-all"
                              placeholder="e.g. +234 802 345 6789"
                            />
                          </div>
                        </div>

                        {/* Interactive Logo Uplink card */}
                        <div className="lg:col-span-4 flex flex-col items-center justify-center p-4 border border-[#EAEAE6] bg-[#FAF9F6]/50 rounded-2xl relative text-center">
                          <label className="cursor-pointer group flex flex-col items-center justify-center">
                            <input 
                              type="file" 
                              accept="image/*" 
                              className="hidden" 
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  compressAndStoreImage(file, 400, 400, 0.75, "sme_brand_logo_url", (base64) => {
                                    setStoreConfig(prev => ({ ...prev, brandLogoUrl: base64 }));
                                    showFeedback("Brand logo updated successfully! ✓", "success");
                                  });
                                }
                              }}
                            />
                            
                            {/* Visual Box container */}
                            <div className="w-20 h-20 rounded-2xl bg-white border border-slate-200 shadow-md flex items-center justify-center overflow-hidden mb-3 relative group-hover:border-orange-500 transition-all group-hover:scale-105 duration-200">
                              {storeConfig.brandLogoUrl ? (
                                <img src={storeConfig.brandLogoUrl} className="w-full h-full object-cover" alt="Logo preview" referrerPolicy="no-referrer" />
                              ) : (
                                <div className="text-xl font-extrabold text-[#D14D14] font-display">
                                  {storeConfig.name ? storeConfig.name.substring(0, 2).toUpperCase() : "UH"}
                                </div>
                              )}
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <span className="text-[10px] text-white font-extrabold">Upload New</span>
                              </div>
                            </div>
                            
                            <span className="text-xs font-black text-slate-800 flex items-center gap-1.5 hover:text-[#D14D14] transition-colors">
                              <span className="text-lg">☁️</span> Update Brand Logo
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* Store banner and descriptions details row */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 pt-6 border-t border-slate-100">
                        {/* Store banner upload placeholder */}
                        <div className="border border-[#EAEAE6] rounded-2xl p-4 bg-[#FAF9F6]/40 flex flex-col justify-between min-h-[140px]">
                          <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block mb-2">Store Banner</span>
                          <label className="relative rounded-xl border border-dashed border-slate-300 bg-white grow flex flex-col items-center justify-center p-4 cursor-pointer group hover:border-[#D14D14] hover:bg-orange-50/10 transition-all overflow-hidden min-h-[100px]">
                            <input 
                              type="file" 
                              accept="image/*" 
                              className="hidden" 
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  compressAndStoreImage(file, 800, 400, 0.75, "sme_store_banner_url", (base64) => {
                                    setStoreConfig(prev => ({ ...prev, storeBannerUrl: base64 }));
                                    showFeedback("Store banner updated in real-time! ✓", "success");
                                  });
                                }
                              }}
                            />
                            {storeConfig.storeBannerUrl ? (
                              <>
                                <img src={storeConfig.storeBannerUrl} className="absolute inset-0 w-full h-full object-cover opacity-60" alt="Banner background" referrerPolicy="no-referrer" />
                                <div className="absolute inset-0 bg-black/30 backdrop-blur-[1px]"></div>
                              </>
                            ) : (
                              <div className="w-12 h-6 bg-slate-100 rounded-md border border-slate-200 mb-1 flex items-center justify-center text-xs">🏞️</div>
                            )}
                            <span className="relative z-10 text-[11px] font-extrabold text-slate-700 group-hover:text-[#D14D14] flex items-center gap-1 transition-colors">
                              <span>📸</span> Update Store Banner
                            </span>
                          </label>
                        </div>

                        {/* Store Description card component */}
                        <div className="border border-[#EAEAE6] bg-[#FAF9F6]/30 rounded-2xl p-4 flex flex-col justify-between min-h-[140px]">
                          <div>
                            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block mb-2">Store Description</span>
                            <p className="text-xs text-slate-700 italic font-medium leading-relaxed">
                              "{storeConfig.about || "Lagos-based apparel and lifestyle essentials for the modern city dweller. Worldwide shipping."}"
                            </p>
                          </div>
                          
                          <div className="mt-3 flex items-center justify-between border-t border-slate-100/60 pt-2 grid-cols-1">
                            <input 
                              type="text" 
                              value={storeConfig.about || ""} 
                              onChange={(e) => updateManualSettings("about", e.target.value)}
                              placeholder="Type store descriptor summary here..."
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-800 transition-all focus:outline-hidden"
                            />
                            <button 
                              onClick={() => {
                                showFeedback("Description saved to profile config! ✓", "success");
                              }}
                              className="text-[11px] font-black text-[#D14D14] hover:text-[#B73D0C] cursor-pointer pl-2 select-none"
                            >
                              Change
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Storefront Customization Palette cards row */}
                    <div className="bg-white border border-[#EAEAE6] rounded-2xl p-6 shadow-xs space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">🎨</span>
                          <div>
                            <h4 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">Storefront Templates & Accents</h4>
                            <p className="text-[11px] text-slate-500 mt-0.5 mt-0.5">Choose an exquisite design template theme, then customize your signature color brand marks.</p>
                          </div>
                        </div>
                        <span className="text-[9px] font-mono select-none px-2 py-0.5 bg-rose-50 border border-rose-100 text-rose-600 rounded-md font-extrabold uppercase shrink-0">
                          High Fidelity Live
                        </span>
                      </div>

                      {/* STAGE A: CHOOSE DESIGN TEMPLATE */}
                      <div className="space-y-3">
                        <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">1. Selected Design Template</span>
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                          {Object.values(STOREFRONT_TEMPLATES).map((template) => {
                            const isSelected = storeConfig.templateId === template.id || 
                              (!storeConfig.templateId && template.id === 'classic' && storeConfig.theme === 'gtbrand') ||
                              (!storeConfig.templateId && template.id === 'noir' && storeConfig.theme === 'luxury') ||
                              (!storeConfig.templateId && template.id === 'slow_living' && storeConfig.theme === 'warm') ||
                              (!storeConfig.templateId && template.id === 'ocean_depth' && (storeConfig.theme === 'modern' || storeConfig.theme === 'vibrant')) ||
                              (!storeConfig.templateId && template.id === 'festival_vibe' && storeConfig.theme === 'sunset');

                            return (
                              <button
                                key={template.id}
                                onClick={() => {
                                  // Set templateId and sync theme value to maintain backward compatibility in customer storefront fallbacks
                                  let legacyTheme: any = "gtbrand";
                                  if (template.id === 'noir') legacyTheme = "luxury";
                                  else if (template.id === 'slow_living') legacyTheme = "warm";
                                  else if (template.id === 'ocean_depth') legacyTheme = "modern";
                                  else if (template.id === 'festival_vibe') legacyTheme = "sunset";

                                  setStoreConfig(prev => ({
                                    ...prev,
                                    templateId: template.id,
                                    theme: legacyTheme,
                                    customColor: undefined // reset custom color to use template default initially
                                  }));
                                  showFeedback(`Applied the custom ${template.name} design layout! ✨`, "success");
                                }}
                                className={`p-4 rounded-xl border-2 text-left transition-all relative cursor-pointer select-none flex flex-col justify-between h-[155px] ${
                                  isSelected
                                    ? "border-[#B73D0C] bg-orange-50/10 shadow-md ring-1 ring-orange-500/20"
                                    : "border-slate-100 bg-slate-50/30 hover:border-slate-200"
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-1.5 mb-2">
                                    <span className="text-[11px] font-black text-slate-800 tracking-tight block truncate">{template.name}</span>
                                    {isSelected && (
                                      <span className="w-4 h-4 bg-orange-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center shrink-0">✓</span>
                                    )}
                                  </div>
                                  <p className="text-[10px] text-slate-500 leading-normal line-clamp-3 italic mb-3">
                                    "{template.tagline.replace(/^[^.]+\.\s*/, '')}"
                                  </p>
                                </div>

                                <div className="space-y-2">
                                  {/* Color dots preview */}
                                  <div className="flex items-center gap-1 border-t border-slate-100 pt-2 h-6">
                                    {template.accentColors.slice(0, 4).map((c, idx) => (
                                      <span 
                                        key={idx} 
                                        className="w-2.5 h-2.5 rounded-full border border-black/10 inline-block shrink-0"
                                        style={{ backgroundColor: c.hex }}
                                        title={c.name}
                                      />
                                    ))}
                                    <span className="text-[8px] font-mono text-slate-400 ml-1 block truncate">
                                      {template.layoutType}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* STAGE B: CUSTOMIZE COLOR ACCENTS */}
                      <div className="p-5 bg-slate-50/60 border border-slate-200/60 rounded-xl space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/50 pb-2">
                          <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">
                            2. Pick a Custom Color Accent
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            Current Color: <strong className="text-slate-700">{storeConfig.customColor || getStorefrontAesthetic(storeConfig).defaultAccent}</strong>
                          </span>
                        </div>

                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                          
                          {/* Curated template color list */}
                          <div className="space-y-1 bg-white border border-slate-200/60 p-3 rounded-lg flex-1 w-full">
                            <span className="text-[9px] font-sans text-slate-400 block mb-1.5 font-bold uppercase tracking-wider">Curated template palette</span>
                            <div className="flex flex-wrap items-center gap-2">
                              {getStorefrontAesthetic(storeConfig).accentColors.map((colorObj) => {
                                const activeColor = storeConfig.customColor || getStorefrontAesthetic(storeConfig).defaultAccent;
                                const isColorSelected = activeColor === colorObj.hex;

                                return (
                                  <button
                                    key={colorObj.hex}
                                    type="button"
                                    onClick={() => {
                                      updateManualSettings("customColor", colorObj.hex);
                                      showFeedback(`Accent color set to ${colorObj.name}! 🎨`, "success");
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg border-2 text-[10px] font-medium flex items-center gap-1.5 cursor-pointer selection:bg-none transition-all ${
                                      isColorSelected
                                        ? "border-slate-800 bg-slate-100 text-slate-900 shadow-xs font-semibold scale-102"
                                        : "border-slate-200 bg-white hover:border-slate-300 text-slate-600"
                                    }`}
                                  >
                                    <span 
                                      className="w-3 h-3 rounded-full border border-black/15 inline-block shrink-0"
                                      style={{ backgroundColor: colorObj.hex }}
                                    />
                                    <span>{colorObj.name}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Arbitrary Hex Code Input Finder / Color Picker */}
                          <div className="flex items-center gap-3 bg-white border border-slate-200/60 p-3 rounded-lg shrink-0 w-full md:w-auto">
                            <div className="flex flex-col text-left shrink-0">
                              <span className="text-[9px] font-sans text-slate-400 font-bold uppercase tracking-wider">Custom color picker</span>
                              <span className="text-[9.5px] text-slate-500">Pick any custom hex color</span>
                            </div>
                            
                            <div className="flex items-center gap-2">
                              {/* Color picker box button */}
                              <div className="w-10 h-10 rounded-lg relative overflow-hidden border border-slate-200 flex items-center justify-center shrink-0 shadow-xs">
                                <input 
                                  type="color" 
                                  value={storeConfig.customColor || getStorefrontAesthetic(storeConfig).defaultAccent} 
                                  onChange={(e) => {
                                    updateManualSettings("customColor", e.target.value);
                                  }}
                                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full scale-150"
                                />
                                <div 
                                  className="w-6 h-6 rounded-full border border-black/10 shadow-inner"
                                  style={{ backgroundColor: storeConfig.customColor || getStorefrontAesthetic(storeConfig).defaultAccent }}
                                />
                              </div>

                              {/* Manual Input string text box */}
                              <input 
                                type="text" 
                                maxLength={7}
                                value={storeConfig.customColor || getStorefrontAesthetic(storeConfig).defaultAccent} 
                                onChange={(e) => {
                                  updateManualSettings("customColor", e.target.value);
                                }}
                                className="w-20 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-700 font-mono focus:outline-hidden"
                                placeholder="#000000"
                              />
                            </div>
                          </div>

                        </div>
                      </div>

                      {/* Storefront theme Live preview summary footer block */}
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-4">
                        <div className="flex gap-3 items-center">
                          <span className="text-2xl pt-1">👁️</span>
                          <div className="text-left font-sans">
                            <h5 className="text-[11px] font-black text-slate-800 uppercase tracking-widest">Live Preview Configured</h5>
                            <p className="text-[11.5px] text-slate-500 mt-0.5 leading-relaxed">
                              Currently displaying <strong className="text-slate-800 font-black">{getStorefrontAesthetic(storeConfig).name}</strong> with accent color <strong className="font-bold uppercase text-slate-700" style={{ color: storeConfig.customColor }}>{storeConfig.customColor || getStorefrontAesthetic(storeConfig).defaultAccent}</strong> in the storefront preview.
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            showFeedback("Custom storefront layout config saved successfully! ✓", "success");
                          }}
                          className="px-5 py-2.5 bg-[#B73D0C] hover:bg-[#A3340A] text-white text-xs font-bold leading-none rounded-xl shadow-md transition-all cursor-pointer whitespace-nowrap uppercase tracking-wider select-none border-b border-orange-900/30"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* SUBTAB 2: REMINDER (MERCHANT ALERTS) */}
                {settingsSubTab === "reminder" && (
                  <div className="space-y-6">
                    {/* Header bar alerts */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
                      <div>
                        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight font-display">Merchant Alerts</h2>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">Manage your business pulse. Stay on top of stock, customers, and payouts.</p>
                      </div>
                      <button
                        onClick={() => {
                          const triggerInput = document.getElementById("alert-composer-input");
                          if (triggerInput) triggerInput.focus();
                          showFeedback("Use the composer input bar at the bottom o!", "info");
                        }}
                        className="py-2.5 px-4 bg-[#B73D0C] hover:bg-[#8F2F09] text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus size={14} />
                        <span>New Reminder</span>
                      </button>
                    </div>

                    {/* Double Metrics Overview grid row */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                      {/* Left metric: active alert count and clock icon and circle face style */}
                      <div className="md:col-span-8 bg-white border border-slate-250/80 rounded-2xl p-5 shadow-xs flex items-center justify-between">
                        <div className="space-y-1 text-left">
                          <span className="text-[10px] text-slate-400 font-extrabold tracking-wider uppercase block">Urgent Actions</span>
                          <div className="flex items-baseline gap-2">
                            <span className="text-4xl font-black text-[#B73D0C] leading-none">
                              {reminders.filter(r => r.status === "active").length.toString().padStart(2, "0")}
                            </span>
                            <span className="text-xs font-bold text-slate-800">Active Reminders</span>
                          </div>
                        </div>
                        
                        {/* Elegant analog visual representation mockup dial clock */}
                        <div className="w-16 h-16 rounded-full border-4 border-orange-500/10 bg-orange-50/20 relative flex items-center justify-center shrink-0">
                          {/* Hands */}
                          <div className="absolute w-1 h-5 bg-[#B73D0C]/80 rounded-full top-2 left-[30px] origin-bottom transform rotate-45"></div>
                          <div className="absolute w-1.5 h-3.5 bg-slate-800 rounded-full top-4 left-[30px] origin-bottom transform rotate-[130deg]"></div>
                          <div className="w-2.5 h-2.5 bg-[#B73D0C] rounded-full border-2 border-white relative z-10 shadow-xs"></div>
                        </div>
                      </div>

                      {/* Right metric: Weekly efficiency orange block with simple stats */}
                      <div className="md:col-span-4 bg-[#B73D0C]/95 backdrop-blur-md rounded-2xl p-5 text-white flex flex-col justify-between shadow-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-orange-250 font-extrabold tracking-widest uppercase">Weekly Efficiency</span>
                          <span className="text-lg">📈</span>
                        </div>
                        <div className="mt-4">
                          <span className="text-3xl font-black block leading-none">92%</span>
                          <span className="text-[10px] text-orange-100 font-bold block mt-1 tracking-wider">Top 5% of merchants in Lagos o!</span>
                        </div>
                      </div>
                    </div>

                    {/* Upcoming Alerts list layout section container */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-[#EAEAE6] pb-2">
                        <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-widest">Upcoming Alerts</h4>
                        <div className="flex gap-2">
                          <button onClick={() => showFeedback("List layout mode locked", "info")} className="p-1 px-1.5 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer text-xs font-bold text-slate-600" title="Toggle list hover">📰</button>
                          <button onClick={() => showFeedback("Calendar view triggered o!", "info")} className="p-1 px-1.5 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer text-xs font-bold text-slate-600" title="Calendar dashboard">🗓️</button>
                        </div>
                      </div>

                      {/* Alerts rows mapping rendering */}
                      <div className="space-y-3.5">
                        {reminders.map((alert) => {
                          // Get dynamic design accents based on category type
                          let barColor = "border-l-4 border-amber-500";
                          let badgeBg = "bg-amber-50 text-amber-700 border-amber-100";
                          let iconLabel = "🚨";
                          if (alert.type === "support") {
                            barColor = "border-l-4 border-indigo-500";
                            badgeBg = "bg-indigo-50 text-indigo-700 border-indigo-100";
                            iconLabel = "💬";
                          } else if (alert.type === "finance" || alert.tag?.includes("FINANCE")) {
                            barColor = "border-l-4 border-[#0F9D58]";
                            badgeBg = "bg-emerald-50 text-emerald-700 border-emerald-100";
                            iconLabel = "💳";
                          }

                          return (
                            <div key={alert.id} className={`bg-white border border-[#EAEAE6] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-3xs hover:shadow-xs transition-shadow ${barColor}`}>
                              <div className="flex gap-3.5 items-start">
                                <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-center shrink-0">
                                  <span className="text-lg">{iconLabel}</span>
                                </div>
                                
                                <div className="text-left font-sans">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border select-none ${badgeBg}`}>
                                      {alert.tag || "CRITICAL"}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-bold">{alert.dueDate}</span>
                                  </div>
                                  <h5 className="font-extrabold text-sm text-slate-900 mt-1">{alert.title}</h5>
                                  <p className="text-xs text-slate-500 mt-1 max-w-xl font-medium leading-relaxed">{alert.description}</p>
                                </div>
                              </div>

                              {/* Operations actions pills on right align */}
                              <div className="flex items-center gap-2.5 xl:ml-auto shrink-0 self-end sm:self-center">
                                <button
                                  onClick={() => {
                                    setReminders((prev) => prev.filter((r) => r.id !== alert.id));
                                    showFeedback("Reminder resolved o! ✓", "success");
                                  }}
                                  className="px-4 py-2 bg-slate-50 border border-slate-200 hover:border-slate-350 hover:bg-slate-100 text-slate-650 text-xs font-bold leading-none rounded-xl active:scale-95 transition-all cursor-pointer"
                                >
                                  Dismiss
                                </button>
                                {alert.type === "stock" && (
                                  <button
                                    onClick={() => {
                                      setActiveTab("inventory");
                                      showFeedback("Restock panel focused! Check items o.", "info");
                                    }}
                                    className="px-4 py-2 bg-[#B73D0C] hover:bg-[#962A08] text-white text-xs font-bold leading-none rounded-xl active:scale-95 transition-all shadow-xs cursor-pointer"
                                  >
                                    Restock Now
                                  </button>
                                )}
                                {alert.type === "support" && (
                                  <button
                                    onClick={() => {
                                      setActiveTab("analytics");
                                      showFeedback("Review responders focused! Write helpful replies o.", "info");
                                    }}
                                    className="px-4 py-2 bg-white border border-[#B73D0C] text-[#B73D0C] hover:bg-orange-50/10 text-xs font-bold leading-none rounded-xl active:scale-95 transition-all cursor-pointer"
                                  >
                                    Reply
                                  </button>
                                )}
                                {alert.type === "finance" && (
                                  <button
                                    onClick={() => {
                                      showFeedback("Weekly payout reconciled successfully verified o! ✓", "success");
                                      setReminders((prev) => prev.filter((r) => r.id !== alert.id));
                                    }}
                                    className="px-4 py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold leading-none rounded-xl active:scale-95 transition-all shadow-xs cursor-pointer"
                                  >
                                    Verify
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {reminders.length === 0 && (
                          <div className="text-center py-10 bg-white rounded-2xl border border-dashed border-slate-250 text-slate-400">
                            <span className="text-2xl mt-2 block">🔔</span>
                            <p className="text-xs font-black mt-2 text-slate-600">All notifications resolved! No pending alert thresholds.</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Bottom dashed card element for creating alarms dynamically */}
                    <div className="border-2 border-dashed border-slate-250 rounded-2xl p-6 bg-[#FAF9F6]/50 transition-all text-center space-y-4">
                      <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-lg mx-auto shadow-xs border border-slate-200">➕</div>
                      <div className="text-center max-w-lg mx-auto">
                        <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-widest">Create custom alert</h4>
                        <p className="text-[11px] text-slate-500 mt-1 font-medium leading-relaxed">
                          Need a nudge for a specific task? Set a custom reminder for any business activity.
                        </p>
                      </div>

                      <div className="flex gap-2.5 max-w-xl mx-auto">
                        <input
                          id="alert-composer-input"
                          type="text"
                          value={customAlertText}
                          onChange={(e) => setCustomAlertText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && customAlertText.trim()) {
                              const newAl = {
                                id: `rem_${Date.now()}`,
                                type: "finance",
                                tag: "CUSTOM REMINDER",
                                dueDate: "Due: Soon",
                                title: customAlertText,
                                description: "User specified alert, tracking active indicators o.",
                                status: "active"
                              };
                              setReminders([newAl, ...reminders]);
                              setCustomAlertText("");
                              showFeedback("Brand new reminder added successfully! ✓", "success");
                            }
                          }}
                          placeholder="I want to be reminded to..."
                          className="flex-1 bg-white border border-slate-200 hover:border-slate-350 focus:border-[#B73D0C] rounded-xl px-4 py-2.5 text-xs text-slate-800 focus:outline-hidden font-medium shadow-3xs transition-all"
                        />
                        <button
                          onClick={() => {
                            if (!customAlertText.trim()) return;
                            const newAl = {
                              id: `rem_${Date.now()}`,
                              type: "finance",
                              tag: "CUSTOM REMINDER",
                              dueDate: "Due: Soon",
                              title: customAlertText,
                              description: "User specified alert, tracking active indicators o.",
                              status: "active"
                            };
                            setReminders([newAl, ...reminders]);
                            setCustomAlertText("");
                            showFeedback("Reminder added successfully! ✓", "success");
                          }}
                          className="px-5 py-2.5 bg-[#B73D0C] hover:bg-[#8F2F09] text-white text-xs font-bold leading-none rounded-xl shadow-md transition-all cursor-pointer whitespace-nowrap"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* SUBTAB 3: SUBSCRIPTION (UPGRADE YOUR COMMAND CENTER) */}
                {settingsSubTab === "subscription" && (
                  <div className="space-y-6">
                    {/* Double info banners row */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                      {/* Left: active plan banner inside orange sleeve */}
                      <div className="md:col-span-7 bg-[#B73D0C] rounded-2xl p-6 text-white text-left flex flex-col justify-between shadow-sm relative overflow-hidden">
                        <div className="absolute top-0 right-0 translate-x-4 -translate-y-4 w-28 h-28 bg-white/5 rounded-full"></div>
                        
                        <div className="space-y-1 relative z-10">
                          <span className="text-[9px] text-orange-200 font-black uppercase tracking-widest block">Current Active Plan</span>
                          <h3 className="text-xl font-extrabold tracking-tight">Premium Growth</h3>
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className="text-2xl font-black">NGN 15,000</span>
                            <span className="text-[10px] text-orange-100 font-bold">/ month</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-6 border-t border-white/10 pt-4 relative z-10">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-orange-100">
                            <span>🔄</span>
                            <span>Renewal: Oct 24, 2023</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-orange-100">
                            <span>💳</span>
                            <span>Visa •••• 4242</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 mt-5 relative z-10">
                          <button
                            onClick={() => showFeedback("Change plan selections loaded!", "info")}
                            className="px-4 py-2 bg-white text-slate-900 border border-white hover:bg-orange-50/10 hover:text-white transition-colors text-[10px] uppercase tracking-wider font-extrabold rounded-lg cursor-pointer"
                          >
                            Change Plan
                          </button>
                          <button
                            onClick={() => showFeedback("Subscription cannot be cancelled during preview cycle o!", "info")}
                            className="px-4 py-2 bg-transparent border border-white/30 text-white/80 hover:text-white hover:border-white text-[10px] uppercase tracking-wider font-extrabold rounded-lg cursor-pointer"
                          >
                            Cancel Subscription
                          </button>
                        </div>
                      </div>

                      {/* Right: Payment details card */}
                      <div className="md:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between text-left">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                          <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest">Payment Method</h4>
                          <button onClick={() => showFeedback("Editable credit details trigger o!", "info")} className="text-sm cursor-pointer hover:scale-105 transition-transform" title="Edit method">✏️</button>
                        </div>

                        <div className="my-4 p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="text-2xl">💳</span>
                            <div>
                              <h5 className="text-xs font-black text-slate-800">Visa ending in 4242</h5>
                              <p className="text-[10px] text-slate-400 mt-0.5 font-bold">Expires 12/25</p>
                            </div>
                          </div>
                          <span className="text-[9px] bg-slate-200 text-slate-650 px-2 py-0.5 rounded-full font-bold">DEFAULT</span>
                        </div>

                        <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                          Your next billing date is October 24, 2023. We'll charge your card automatically.
                        </p>

                        <button
                          onClick={() => showFeedback("Update billing portal loaded", "info")}
                          className="w-full text-center py-2 bg-white border border-slate-200 hover:border-slate-350 text-slate-700 text-[10px] uppercase font-bold tracking-wider rounded-lg mt-3"
                        >
                          Update Card Details
                        </button>
                      </div>
                    </div>

                    {/* Centering headers for the plan overview bento grids */}
                    <div className="text-center space-y-2 py-8">
                      <h2 className="text-2xl font-black text-slate-900 tracking-tight font-display">Upgrade Your Command Center</h2>
                      <p className="text-xs text-slate-500 max-w-xl mx-auto font-medium leading-normal">
                        Scale your merchant operations with AI-powered insights and unlimited tools.
                      </p>
                    </div>

                    {/* Plan selection grid (Starter, Premium Growth, Enterprise) */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                      
                      {/* Card 1: Starter */}
                      <div className="bg-white border border-[#EAEAE6] rounded-2xl p-6 flex flex-col justify-between shadow-xs relative">
                        <div className="space-y-4">
                          <div>
                            <h4 className="text-base font-black text-slate-850">Starter</h4>
                            <p className="text-[11px] text-slate-400 mt-1 leading-normal font-semibold">For small vendors starting their digital journey.</p>
                          </div>
                          <div className="py-2">
                            <span className="text-2xl font-black text-slate-900">Free</span>
                            <span className="text-xs text-slate-450 font-bold"> / forever</span>
                          </div>
                          <ul className="space-y-3 pt-2 text-left text-xs font-semibold text-slate-700">
                            <li className="flex items-center gap-2 text-slate-650">
                              <span className="text-emerald-500 text-[13px]">✓</span> Up to 10 Products
                            </li>
                            <li className="flex items-center gap-2 text-slate-650">
                              <span className="text-emerald-500 text-[13px]">✓</span> Basic Storefront Analytics
                            </li>
                            <li className="flex items-center gap-2 text-slate-650">
                              <span className="text-emerald-500 text-[13px]">✓</span> Standard Support
                            </li>
                            <li className="flex items-center gap-2 text-slate-400 decoration-slate-300">
                              <span className="text-slate-400 text-[13px]">❌</span> No AI Assistant
                            </li>
                          </ul>
                        </div>
                        <button
                          onClick={() => showFeedback("Account is already at zero-cost baseline setup!", "info")}
                          className="w-full text-center py-3 border border-slate-200 hover:bg-slate-50 text-slate-650 text-xs font-black rounded-xl uppercase tracking-wider mt-8 cursor-pointer active:scale-95 transition-all"
                        >
                          Downgrade
                        </button>
                      </div>

                      {/* Card 2: Premium Growth (Active highlighted card) */}
                      <div className="bg-white border-2 border-[#B73D0C] rounded-2xl p-6 flex flex-col justify-between shadow-sm relative ring-4 ring-orange-500/5">
                        <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#B73D0C] text-white text-[9px] font-black uppercase tracking-widest px-4.5 py-1 rounded-full border border-orange-700/70 select-none">
                          RECOMMENDED
                        </span>
                        
                        <div className="space-y-4 pt-2">
                          <div>
                            <h4 className="text-base font-black text-slate-850">Premium Growth</h4>
                            <p className="text-[11px] text-slate-405 mt-1 leading-normal font-semibold">Scale your business with professional tools.</p>
                          </div>
                          <div className="py-2">
                            <span className="text-2xl font-black text-slate-900">NGN 15,000</span>
                            <span className="text-xs text-slate-450 font-bold"> / month</span>
                          </div>
                          <ul className="space-y-3 pt-2 text-left text-xs font-bold text-slate-750">
                            <li className="flex items-center gap-2 text-slate-800">
                              <span className="text-emerald-500 text-[13px]">✓</span> Unlimited Products
                            </li>
                            <li className="flex items-center gap-2 text-slate-800">
                              <span className="text-emerald-500 text-[13px]">✓</span> AI Merchant Assistant
                            </li>
                            <li className="flex items-center gap-2 text-slate-800">
                              <span className="text-emerald-500 text-[13px]">✓</span> Advanced Inventory Alerts
                            </li>
                            <li className="flex items-center gap-2 text-slate-800">
                              <span className="text-emerald-500 text-[13px]">✓</span> Priority Chat Support
                            </li>
                          </ul>
                        </div>
                        <button
                          disabled
                          className="w-full text-center py-3 bg-[#B73D0C] text-white text-xs font-black rounded-xl uppercase tracking-wider mt-8 select-none"
                        >
                          Current Plan
                        </button>
                      </div>

                      {/* Card 3: Enterprise */}
                      <div className="bg-white border border-[#EAEAE6] rounded-2xl p-6 flex flex-col justify-between shadow-xs relative">
                        <div className="space-y-4">
                          <div>
                            <h4 className="text-base font-black text-[#5C2E16]">Enterprise</h4>
                            <p className="text-[11px] text-slate-400 mt-1 leading-normal font-semibold">Bespoke solutions for high-volume retailers.</p>
                          </div>
                          <div className="py-2">
                            <span className="text-2xl font-black text-slate-900">NGN 45,000</span>
                            <span className="text-xs text-slate-450 font-bold"> / month</span>
                          </div>
                          <ul className="space-y-3 pt-2 text-left text-xs font-semibold text-slate-700">
                            <li className="flex items-center gap-2 text-slate-650">
                              <span className="text-emerald-500 text-[13px]">✓</span> Custom Data Analytics
                            </li>
                            <li className="flex items-center gap-2 text-slate-650">
                              <span className="text-emerald-500 text-[13px]">✓</span> Multi-user Account Access
                            </li>
                            <li className="flex items-center gap-2 text-slate-650">
                              <span className="text-emerald-500 text-[13px]">✓</span> Dedicated Account Manager
                            </li>
                            <li className="flex items-center gap-2 text-slate-650">
                              <span className="text-emerald-500 text-[13px]">✓</span> API Access for Integrations
                            </li>
                          </ul>
                        </div>
                        <button
                          onClick={() => showFeedback("Enterprise request submitted! sales agent will reply o.", "info")}
                          className="w-full text-center py-3 border border-[#B73D0C] hover:bg-orange-50/10 text-[#B73D0C] text-xs font-black rounded-xl uppercase tracking-wider mt-8 cursor-pointer active:scale-95 transition-all"
                        >
                          Contact Sales
                        </button>
                      </div>
                    </div>

                    {/* Subscription billing details list tables */}
                    <div className="bg-white border border-[#EAEAE6] rounded-2xl p-5 shadow-xs text-left">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">🧾</span>
                          <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">Billing History</h4>
                        </div>
                        <button
                          onClick={() => showFeedback("All invoice copies downloading o! ✓", "success")}
                          className="text-[10px] font-black text-[#D14D14] hover:text-[#B73D0C] hover:underline flex items-center gap-1 transition-all"
                        >
                          <span>📥</span> Download All
                        </button>
                      </div>

                      {/* Dense structured transaction list rows */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs text-slate-700 border-collapse">
                          <thead>
                            <tr className="border-b border-slate-100 text-slate-400 text-[9.5px] uppercase font-extrabold tracking-wider bg-slate-50/50">
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Description</th>
                              <th className="py-2.5 px-3">Amount</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-sans">
                            {[
                              { date: "Sep 24, 2023", desc: "Premium Growth Subscription (Monthly)", price: "NGN 15,000.00" },
                              { date: "Aug 24, 2023", desc: "Premium Growth Subscription (Monthly)", price: "NGN 15,000.00" },
                              { date: "Jul 24, 2023", desc: "Premium Growth Subscription (Monthly)", price: "NGN 15,000.00" }
                            ].map((txObj, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/30">
                                <td className="py-3 px-3 font-semibold text-slate-600">{txObj.date}</td>
                                <td className="py-3 px-3 font-semibold text-slate-800">{txObj.desc}</td>
                                <td className="py-3 px-3 font-bold text-slate-900">{txObj.price}</td>
                                <td className="py-3 px-3">
                                  <span className="inline-block px-2.5 py-0.5 text-[9px] font-black uppercase text-[#0F9D58] bg-[#E6F7F0] border border-[#D1EBE1] rounded-full">
                                    Paid
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-right">
                                  <button
                                    onClick={() => showFeedback(`Downloading copy for invoice matching receipt ${txObj.date} o!`, "success")}
                                    className="text-[11px] text-[#D14D14] hover:text-[#B73D0C] font-black cursor-pointer hover:underline"
                                  >
                                    Invoice
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <button
                        onClick={() => showFeedback("Loading older transactions...", "info")}
                        className="w-full text-center py-2.5 border-t border-slate-100/50 text-slate-500 hover:text-slate-800 text-[10px] font-extrabold uppercase mt-3 transition-colors select-none cursor-pointer"
                      >
                        View Older Transactions
                      </button>
                    </div>

                    {/* Floating smart assistant recommendation card widget bottom right */}
                    <div className="p-4 bg-orange-950 text-white rounded-2xl relative shadow-md flex items-start gap-3 border border-orange-800 text-left font-sans block animate-pulse">
                      <span className="text-xl pt-0.5 shrink-0">🤖</span>
                      <div className="space-y-1.5 grow font-sans">
                        <div className="flex items-center justify-between">
                          <h6 className="text-[10px] uppercase font-black tracking-widest text-orange-400">GT AI Insights</h6>
                          <div className="flex gap-1 items-center">
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-500"></span>
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-400/50"></span>
                          </div>
                        </div>
                        <p className="text-[11px] leading-relaxed text-slate-100 font-medium">
                          "Based on your sales volume in Lagos, the <span className="font-extrabold text-orange-300">Enterprise plan</span> could save you 12% in transaction fees monthly."
                        </p>
                        <button
                          onClick={() => showFeedback("Opening savings evaluation tool o!", "success")}
                          className="px-3.5 py-1.5 bg-orange-700/80 hover:bg-orange-600 text-[10px] font-black rounded-lg transition-colors border border-orange-600 cursor-pointer text-center uppercase tracking-wider"
                        >
                          Analyze My Savings
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

          </main>
        </div>
      </div>
    );
  }
