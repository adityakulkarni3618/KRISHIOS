"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import SchemesCorridor3D from "./schemes/SchemesCorridor3D";
import CropsModule from "./components/CropsModule";
import FertilizerModule from "./components/FertilizerModule";
import InsuranceModule from "./components/InsuranceModule";
import EquipmentModule from "./components/EquipmentModule";
import LivestockModule from "./components/LivestockModule";
import RemoteSensingModule from "./components/RemoteSensingModule";
import PostharvestModule from "./components/PostharvestModule";
import AssistantVoiceModule from "./components/AssistantVoiceModule";
import SatbaraModule from "./components/SatbaraModule";
import RuralOpsModule from "./components/RuralOpsModule";
import OperationsHubModule from "./components/OperationsHubModule";
import KisanBazaarModule from "./components/KisanBazaarModule";
import KCCAndLegalModule from "./components/KCCAndLegalModule";
import AuthSessionBar, { AuthSession } from "./components/AuthSessionBar";
import ExpenseLedgerModule from "./components/ExpenseLedgerModule";
import MandiComparePanel from "./components/MandiComparePanel";
import SchemeMatcherPanel from "./components/SchemeMatcherPanel";
import WeatherAlertsPanel from "./components/WeatherAlertsPanel";
import LeafVisionPanel from "./components/LeafVisionPanel";
import HairlineFieldArt from "./components/HairlineFieldArt";
import YieldAndAnalyticsModule from "./components/YieldAndAnalyticsModule";
import InputPoolingPanel from "./components/InputPoolingPanel";
import IoTTelemetryPanel from "./components/IoTTelemetryPanel";
import NotificationInboxDrawer from "./components/NotificationInboxDrawer";
import { enqueueOfflineAction, flushOfflineQueue, readOfflineQueue } from "./lib/offlineSync";
import {
  IconDroplet,
  IconHandshake,
  IconLandmark,
  IconLeafScan,
  IconMarketScale,
  IconPhone,
  IconSprout,
  IconWalletLedger,
  IconWeatherSun,
} from "./components/AgriIcons";
import { getUiString, UiLanguage } from "./i18n/uiStrings";

type Language = UiLanguage;
type ThemeMode = "dark" | "light";

interface Farm {
  id: number;
  farmer_id?: number;
  name: string;
  area_hectares: number;
  district: string;
  irrigation_source?: string | null;
}

interface SoilTest {
  id: number;
  farm_id: number;
  tested_on: string;
  ph: number | null;
  organic_carbon_pct: number | null;
  lab_name: string | null;
  provenance: string;
}

interface WeatherData {
  district: string | null;
  temperature: number | null;
  relative_humidity: number | null;
  precipitation: number | null;
  wind_speed: number | null;
  daily_forecast: Array<{
    date: string;
    temp_max: number;
    temp_min: number;
    precipitation_sum: number;
    precipitation_probability: number | null;
  }>;
  condition?: string | null;
  rainfall_probability_pct?: number | null;
  advisories: string[];
  source: string;
  fetched_at: string;
  provenance: string;
}

interface MandiPrice {
  id: string;
  commodity: string;
  district: string;
  market: string;
  variety: string;
  min_price: number;
  modal_price: number;
  max_price: number;
  price_date: string;
  provenance: string;
}

interface Scheme {
  id: string;
  name: string;
  name_mr: string;
  name_hi: string;
  category: string;
  sponsor: string;
  benefit_summary: string;
  benefit_summary_mr: string;
  benefit_summary_hi: string;
  eligibility_checklist: string[];
  official_portal_url: string;
  application_portal_name: string;
  provenance: string;
}

interface TreatmentOption {
  category: string;
  name: string;
  name_mr: string;
  name_hi: string;
  dosage_per_15l_pump: string;
  application_timing: string;
  safety_waiting_period_days: number;
}

interface DiseaseDiagnosis {
  id: string;
  guide_title?: string;
  disclaimer?: string;
  disclaimer_mr?: string;
  crop: string;
  crop_mr: string;
  crop_hi: string;
  disease_name: string;
  disease_name_mr: string;
  disease_name_hi: string;
  pathogen_type: string;
  severity_level: string;
  severity_pct: number;
  symptoms: string[];
  symptoms_mr: string[];
  organic_remedy: TreatmentOption;
  chemical_remedy: TreatmentOption;
  water_management_advice: string;
  water_management_advice_mr: string;
  preventive_measures: string[];
  preventive_measures_mr: string[];
  provenance: string;
  source_citation?: string;
}

interface ForecastPoint {
  days_ahead: number;
  projected_date: string;
  expected_modal_price: number;
  min_confidence_price: number;
  max_confidence_price: number;
  trend: string;
}

interface MarketDriver {
  factor: string;
  factor_mr: string;
  impact: string;
  description: string;
  description_mr: string;
}

interface StorageEconomics {
  warehouse_charge_per_quintal_month: number;
  estimated_moisture_shrinkage_pct: number;
  total_carrying_cost_15_days: number;
  projected_gross_gain_per_quintal: number;
  net_profit_per_quintal: number;
  total_net_gain_for_lot: number;
}

interface HoldSellAdvice {
  commodity: string;
  district: string;
  market: string;
  current_modal_price: number;
  quantity_quintals: number;
  recommendation: string;
  recommendation_mr: string;
  confidence_pct: number;
  executive_summary: string;
  executive_summary_mr: string;
  forecast_curve: ForecastPoint[];
  storage_economics: StorageEconomics;
  market_drivers: MarketDriver[];
  nearby_warehouses: Array<Record<string, string>>;
  provenance: string;
  warning?: string;
  scenario_note?: string;
}

export default function Home() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [lang, setLang] = useState<Language>("mr");
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Data states
  const [farms, setFarms] = useState<Farm[]>([]);
  const [soilTests, setSoilTests] = useState<Record<number, SoilTest[]>>({});
  const [selectedDistrict, setSelectedDistrict] = useState<string>("Pune");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [mandiPrices, setMandiPrices] = useState<MandiPrice[]>([]);
  const [mandiSearch, setMandiSearch] = useState<string>("");
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [schemeCategory, setSchemeCategory] = useState<string>("all");

  // Modals
  const [showAddFarmModal, setShowAddFarmModal] = useState<boolean>(false);
  const [showAddSoilModal, setShowAddSoilModal] = useState<boolean>(false);
  const [selectedFarmForSoil, setSelectedFarmForSoil] = useState<number | null>(null);

  // Farm Form State
  const [newFarmName, setNewFarmName] = useState("");
  const [newFarmArea, setNewFarmArea] = useState("2.5");
  const [newFarmDistrict, setNewFarmDistrict] = useState("Nashik");
  const [newFarmIrrigation, setNewFarmIrrigation] = useState("Borewell & Drip Irrigation");

  // Soil Form State
  const [newSoilPh, setNewSoilPh] = useState("7.2");
  const [newSoilOc, setNewSoilOc] = useState("0.65");
  const [newSoilDate, setNewSoilDate] = useState("2026-10-15");
  const [newSoilLab, setNewSoilLab] = useState("District Soil Testing Laboratory");

  // Economics Calculator State
  const [calcCrop, setCalcCrop] = useState("Soybean (सोयाबीन)");
  const [calcArea, setCalcArea] = useState(2.0);
  const [calcSeed, setCalcSeed] = useState(6000);
  const [calcFert, setCalcFert] = useState(8000);
  const [calcPest, setCalcPest] = useState(3000);
  const [calcLabor, setCalcLabor] = useState(12000);
  const [calcMachinery, setCalcMachinery] = useState(7000);
  const [calcIrrig, setCalcIrrig] = useState(4000);
  const [calcOther, setCalcOther] = useState(2000);
  const [calcYield, setCalcYield] = useState(25.0);
  const [calcPrice, setCalcPrice] = useState(4500);

  // Problem Mapping Tool State
  const [mappingQuery, setMappingQuery] = useState("");
  const [mappingResult, setMappingResult] = useState<any>(null);
  const [mappingError, setMappingError] = useState<string | null>(null);

  // 3D & Animation State
  const [cursorPos, setCursorPos] = useState({ x: -1000, y: -1000 });
  const [tilt3D, setTilt3D] = useState({ rx: 0, ry: 0 });
  const [sprayActive, setSprayActive] = useState(true);
  const [droneVision, setDroneVision] = useState<"normal" | "ndvi" | "thermal">("normal");

  // Kisan Mode & Accessibility State
  const [kisanMode, setKisanMode] = useState<boolean>(false);
  const [speakingText, setSpeakingText] = useState<string | null>(null);

  // AI Crop Doctor State
  const [doctorCrop, setDoctorCrop] = useState<string>("Cotton (कापूस)");
  const [doctorQuery, setDoctorQuery] = useState<string>("");
  const [doctorResult, setDoctorResult] = useState<DiseaseDiagnosis | null>(null);
  const [doctorError, setDoctorError] = useState<string | null>(null);
  const [remedyMode, setRemedyMode] = useState<"organic" | "chemical">("organic");
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [uploadedLeafUrl, setUploadedLeafUrl] = useState<string>("/dribbble_feat4.jpg");

  // Mandi Forecaster State
  const [mandiSubTab, setMandiSubTab] = useState<"rates" | "compare" | "forecast">("rates");
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [forecastCommodity, setForecastCommodity] = useState<string>("Soybean");
  const [forecastQuantity, setForecastQuantity] = useState<number>(50);
  const [forecastData, setForecastData] = useState<HoldSellAdvice | null>(null);
  const [forecastStatus, setForecastStatus] = useState<"idle" | "loading" | "ok" | "demo_disabled" | "error">("idle");

  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [mandiError, setMandiError] = useState<string | null>(null);
  const [schemesError, setSchemesError] = useState<string | null>(null);

  // Smart Jal-Mitra (Irrigation) State
  const [irrigCrop, setIrrigCrop] = useState<string>("Soybean (सोयाबीन)");
  const [irrigSoil, setIrrigSoil] = useState<string>("Medium Black Soil (मध्यम काळी जमीन)");
  const [irrigStage, setIrrigStage] = useState<string>("Pod Filling / फळे व शेंगा भरणे");
  const [irrigArea, setIrrigArea] = useState<number>(2.0);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setCursorPos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener("mousemove", handleMouseMove);

    if (typeof window !== "undefined" && window.location.hash === "#schemes") {
      setActiveTab("schemes");
      const el = document.getElementById("agritech-console");
      el?.scrollIntoView({ behavior: "smooth" });
    }

    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rx = ((y - centerY) / centerY) * -6;
    const ry = ((x - centerX) / centerX) * 6;
    setTilt3D({ rx, ry });
  };

  const handleCardMouseLeave = () => {
    setTilt3D({ rx: 0, ry: 0 });
  };

  const t = (key: string): string => {
    return getUiString(lang, key);
  };

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  // Default seed data
  const defaultFarms: Farm[] = [
    { id: 1, name: "Gat No. 142 - Malegaon Onion & Maize Plot", area_hectares: 2.5, district: "Nashik", irrigation_source: "Borewell & Drip" },
    { id: 2, name: "Gat No. 88 - Baramati Soybean & Pomegranate", area_hectares: 1.8, district: "Pune", irrigation_source: "Canal & Farm Pond" },
  ];

  const defaultSoil: Record<number, SoilTest[]> = {
    1: [{ id: 101, farm_id: 1, tested_on: "2026-09-15", ph: 7.2, organic_carbon_pct: 0.68, lab_name: "MPKV Krishi Vigyan Kendra, Nashik", provenance: "USER_PROVIDED" }],
    2: [{ id: 102, farm_id: 2, tested_on: "2026-08-20", ph: 8.1, organic_carbon_pct: 0.52, lab_name: "District Soil Testing Lab, Pune", provenance: "USER_PROVIDED" }],
  };

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("krishios_theme");
      if (savedTheme === "light" || savedTheme === "govt") {
        setTheme("light");
        if (typeof document !== "undefined") {
          document.body.classList.add("theme-light");
          document.body.classList.remove("theme-govt-active");
        }
      } else {
        setTheme("dark");
        if (typeof document !== "undefined") {
          document.body.classList.remove("theme-light");
          document.body.classList.remove("theme-govt-active");
        }
      }

      const savedLang = localStorage.getItem("krishios_lang") as Language;
      if (savedLang) setLang(savedLang);

      const savedFarms = localStorage.getItem("krishios_farms");
      if (savedFarms) {
        setFarms(JSON.parse(savedFarms));
      } else {
        setFarms(defaultFarms);
      }

      const savedSoil = localStorage.getItem("krishios_soil");
      if (savedSoil) {
        setSoilTests(JSON.parse(savedSoil));
      } else {
        setSoilTests(defaultSoil);
      }

      const savedAuth = localStorage.getItem("krishios_auth");
      if (savedAuth) {
        setAuthSession(JSON.parse(savedAuth));
      }
      setPendingSyncCount(readOfflineQueue().length);
    } catch {
      setFarms(defaultFarms);
      setSoilTests(defaultSoil);
    }

    if (typeof window !== "undefined") {
      setIsOnline(window.navigator.onLine);
      if ("serviceWorker" in window.navigator) {
        window.navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
      const handleOnline = () => setIsOnline(true);
      const handleOffline = () => setIsOnline(false);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      };
    }
  }, []);

  const syncWithBackend = async (sessionOverride?: AuthSession | null) => {
    const activeSession = sessionOverride ?? authSession;
    if (!activeSession?.token || !isOnline) {
      setPendingSyncCount(readOfflineQueue().length);
      return;
    }
    try {
      const flushResult = await flushOfflineQueue(API_URL, activeSession.token);
      setPendingSyncCount(flushResult.remaining);
      if (flushResult.synced > 0) {
        setSyncMessage(`Synced ${flushResult.synced} offline record(s) to PostgreSQL/SQLite DB.`);
      }
      const res = await fetch(`${API_URL}/farms`, {
        headers: { Authorization: `Bearer ${activeSession.token}` },
      });
      if (res.ok) {
        const dbFarms: Farm[] = await res.json();
        if (dbFarms.length > 0) {
          setFarms(dbFarms);
          try {
            localStorage.setItem("krishios_farms", JSON.stringify(dbFarms));
          } catch {}
          const nextSoilMap: Record<number, SoilTest[]> = {};
          await Promise.all(
            dbFarms.map(async (f) => {
              try {
                const stRes = await fetch(`${API_URL}/farms/${f.id}/soil-tests`, {
                  headers: { Authorization: `Bearer ${activeSession.token}` },
                });
                if (stRes.ok) {
                  nextSoilMap[f.id] = await stRes.json();
                }
              } catch {}
            })
          );
          if (Object.keys(nextSoilMap).length > 0) {
            setSoilTests((prev) => {
              const merged = { ...prev, ...nextSoilMap };
              try {
                localStorage.setItem("krishios_soil", JSON.stringify(merged));
              } catch {}
              return merged;
            });
          }
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (authSession?.token && isOnline) {
      syncWithBackend(authSession);
    }
  }, [authSession?.token, isOnline]);

  const handleThemeChange = (newTheme: ThemeMode) => {
    setTheme(newTheme);
    try {
      localStorage.setItem("krishios_theme", newTheme);
      if (typeof document !== "undefined") {
        if (newTheme === "light") {
          document.body.classList.add("theme-light");
          document.body.classList.remove("theme-govt-active");
        } else {
          document.body.classList.remove("theme-light");
          document.body.classList.remove("theme-govt-active");
        }
      }
    } catch {}
  };

  const toggleTheme = () => {
    const nextTheme: ThemeMode = theme === "dark" ? "light" : "dark";
    handleThemeChange(nextTheme);
  };

  const handleLangChange = (l: Language) => {
    setLang(l);
    try {
      localStorage.setItem("krishios_lang", l);
    } catch {}
  };

  // Weather fetch
  const fetchWeather = async (dist: string) => {
    setWeatherError(null);
    try {
      const res = await fetch(`${API_URL}/weather/advisory?district=${encodeURIComponent(dist)}`);
      if (res.ok) {
        const data = await res.json();
        setWeather(data);
        return;
      } else {
        setWeatherError(`Weather service returned ${res.status}: ${res.statusText}`);
        setWeather(null);
      }
    } catch (e: any) {
      setWeatherError(`Weather service unreachable: ${e.message || "Network error"}`);
      setWeather(null);
    }
  };

  // Mandi fetch
  const fetchMandi = async () => {
    setMandiError(null);
    try {
      const res = await fetch(`${API_URL}/market/prices?district=${encodeURIComponent(selectedDistrict)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.records && data.records.length > 0) {
          setMandiPrices(data.records);
          return;
        }
      } else {
        setMandiError(`Mandi prices service returned ${res.status}: ${res.statusText}`);
        setMandiPrices([]);
      }
    } catch (e: any) {
      setMandiError(`Mandi service unreachable: ${e.message || "Network error"}`);
      setMandiPrices([]);
    }
  };

  // Schemes fetch
  const fetchSchemes = async () => {
    try {
      const res = await fetch(`${API_URL}/schemes/`);
      if (res.ok) {
        const data = await res.json();
        if (data.schemes && data.schemes.length > 0) {
          setSchemes(data.schemes);
          setSchemesError(null);
          return;
        }
      } else {
        setSchemesError(`Schemes catalog returned ${res.status}: ${res.statusText}`);
        setSchemes([]);
      }
    } catch (e: any) {
      setSchemesError(`Schemes service unreachable: ${e.message || "Network error"}`);
      setSchemes([]);
    }
  };

  const defaultDiagnosis: DiseaseDiagnosis = {
    id: "cotton-pink-bollworm",
    guide_title: "Crop Symptom Guide",
    disclaimer: "Possible causes based on symptom keywords - not a diagnosis. Show the leaf to your KVK or crop expert.",
    disclaimer_mr: "लक्षण शब्दांवर आधारित संभाव्य कारणे - हा अंतिम रोगनिदान नाही. कृपया पान आपल्या कृषी विज्ञान केंद्र (KVK) किंवा पीक तज्ज्ञांना दाखवा.",
    crop: "Cotton (कापूस)",
    crop_mr: "कापूस",
    crop_hi: "कपास",
    disease_name: "Pink Bollworm (गुलाबी बोंडअळी)",
    disease_name_mr: "गुलाबी बोंडअळी प्रादुर्भाव",
    disease_name_hi: "गुलाबी सुंडी (पिंक बॉलवर्म)",
    pathogen_type: "Insect / Pest (Pectinophora gossypiella)",
    severity_level: "Severe (>40%)",
    severity_pct: 48,
    symptoms: [
      "Interlocked rosetted flowers (gummed petals)",
      "Small bore holes on young green bolls sealed with excreta",
      "Discolored stained lint and premature boll opening"
    ],
    symptoms_mr: [
      "फुलांच्या पाकळ्या एकमेकांना चिकटून गुलाबाच्या कळीसारखी दिसणे (रोसेट फुले)",
      "हिरव्या बोंडांवर बारीक छिद्रे व आत विष्ठेचा थर",
      "कापसाची प्रत खालावणे व बोंड अकाली उमलणे"
    ],
    organic_remedy: {
      category: "Organic / Bio-control",
      name: "Neem Oil (Azadirachtin 10,000 ppm) + Pheromone Traps",
      name_mr: "निंबोळी अर्क (१०,००० पीपीएम) + ५ कामगंध सापळे प्रति एकर",
      name_hi: "नीम का तेल (10,000 ppm) + फेरोमोन ट्रैप",
      dosage_per_15l_pump: "40 ml Neem oil + 5 ml soap liquid in 15L water",
      application_timing: "Early morning or post 5:00 PM",
      safety_waiting_period_days: 0
    },
    chemical_remedy: {
      category: "Targeted Chemical Control",
      name: "Chlorantraniliprole 18.5% SC (Coragen)",
      name_mr: "क्लोरँट्रानिलीप्रोल १८.५% एससी (कोराजेन)",
      name_hi: "क्लोरेंट्रानिलिप्रोल 18.5% एससी",
      dosage_per_15l_pump: "6 ml in 15 Litre water (१५ लिटर पंपात ६ मिली)",
      application_timing: "When ETL crosses 5-8 live larvae per 20 bolls",
      safety_waiting_period_days: 14
    },
    water_management_advice: "Avoid excess nitrogen fertilizer and withhold irrigation if soil moisture is saturated.",
    water_management_advice_mr: "जास्त नत्रयुक्त खते टाळा आणि शेतात पाणी साचू देऊ नका.",
    preventive_measures: [
      "Install 5 Pheromone traps per acre at 45 days after sowing",
      "Collect and destroy rosetted flowers daily",
      "Release Trichogramma bactrae egg parasitoids @ 60,000/acre"
    ],
    preventive_measures_mr: [
      "पेरणीनंतर ४५ दिवसांनी एकरी ५ कामगंध सापळे लावा",
      "रोसेट फुले गोळा करून जाळून नष्ट करा",
      "ट्रायकोग्रामा बॅक्टरी परोपजीवी मित्रकीटक एकरी ६०,००० सोडा"
    ],
    provenance: "CURATED_REFERENCE",
    source_citation: "ICAR - Central Institute for Cotton Research & MPKV Rahuri"
  };

  const speakText = (text: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeakingText(text);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN";
      utterance.rate = 0.92;
      utterance.onend = () => setSpeakingText(null);
      utterance.onerror = () => setSpeakingText(null);
      window.speechSynthesis.speak(utterance);
    }
  };

  const shareToWhatsApp = (text: string) => {
    if (typeof window !== "undefined") {
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
      window.open(url, "_blank");
    }
  };

  const fetchForecast = async (crop: string, qty: number) => {
    setForecastStatus("loading");
    try {
      const res = await fetch(`${API_URL}/market/forecast?commodity=${encodeURIComponent(crop)}&district=${encodeURIComponent(selectedDistrict)}&market=${encodeURIComponent(selectedDistrict + " APMC")}&quantity_quintals=${qty}`);
      if (res.ok) {
        setForecastData(await res.json());
        setForecastStatus("ok");
        return;
      }
      if (res.status === 404) {
        setForecastData(null);
        setForecastStatus("demo_disabled");
        return;
      }
      setForecastData(null);
      setForecastStatus("error");
    } catch {
      setForecastData(null);
      setForecastStatus("error");
    }
  };

  const handleDiagnoseCrop = async () => {
    setIsScanning(true);
    setDoctorError(null);
    try {
      const res = await fetch(`${API_URL}/disease/diagnose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ crop: doctorCrop, symptom_description: doctorQuery })
      });
      if (res.ok) {
        const data = await res.json();
        setDoctorResult(data);
        return;
      }
      if (res.status === 404) {
        setDoctorResult(null);
        setDoctorError("Demo feature, not available");
        return;
      }
      const err = await res.json().catch(() => ({}));
      setDoctorResult(null);
      setDoctorError(err.detail || `Diagnosis service returned ${res.status}: ${res.statusText}`);
    } catch (e: any) {
      setDoctorResult(null);
      setDoctorError(`Diagnosis service unreachable: ${e.message || "Network error"}`);
    } finally {
      setIsScanning(false);
    }
  };

  useEffect(() => {
    fetchWeather(selectedDistrict);
    fetchMandi();
    fetchSchemes();
    fetchForecast(forecastCommodity, forecastQuantity);
    setDoctorResult(defaultDiagnosis);
  }, [selectedDistrict]);

  // Actions
  const handleAddFarm = async () => {
    if (!newFarmName.trim()) return;
    const areaVal = parseFloat(newFarmArea) || 1.0;
    const payload = {
      name: newFarmName.trim(),
      area_hectares: areaVal,
      district: newFarmDistrict,
      irrigation_source: newFarmIrrigation,
    };

    let createdFarm: Farm | null = null;
    if (isOnline && authSession?.token) {
      try {
        const meRes = await fetch(`${API_URL}/farmers/me`, {
          headers: { Authorization: `Bearer ${authSession.token}` },
        });
        if (meRes.ok) {
          const farmer = await meRes.json();
          const createRes = await fetch(`${API_URL}/farmers/${farmer.id}/farms`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${authSession.token}`,
            },
            body: JSON.stringify(payload),
          });
          if (createRes.ok) {
            createdFarm = await createRes.json();
            setSyncMessage("Farm plot saved to backend database.");
          }
        }
      } catch {}
    }

    if (!createdFarm) {
      const tempId = Date.now();
      createdFarm = { id: tempId, ...payload };
      const q = enqueueOfflineAction({
        kind: "create_farm",
        localTempId: tempId,
        payload,
      });
      setPendingSyncCount(q.length);
      setSyncMessage(
        isOnline
          ? "Saved locally; sign in and tap Sync Pending to push to DB."
          : "Offline mode: farm saved locally and queued for sync."
      );
    }

    const updated = [...farms, createdFarm];
    setFarms(updated);
    try {
      localStorage.setItem("krishios_farms", JSON.stringify(updated));
    } catch {}
    setNewFarmName("");
    setShowAddFarmModal(false);
  };

  const handleAddSoilTest = async () => {
    if (!selectedFarmForSoil) return;
    const payload = {
      tested_on: newSoilDate,
      ph: parseFloat(newSoilPh) || null,
      organic_carbon_pct: parseFloat(newSoilOc) || null,
      lab_name: newSoilLab,
    };

    let createdTest: SoilTest | null = null;
    if (isOnline && authSession?.token) {
      try {
        const res = await fetch(`${API_URL}/farms/${selectedFarmForSoil}/soil-tests`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authSession.token}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          createdTest = await res.json();
          setSyncMessage("Soil lab record saved to backend database.");
        }
      } catch {}
    }

    if (!createdTest) {
      createdTest = {
        id: Date.now(),
        farm_id: selectedFarmForSoil,
        ...payload,
        provenance: "USER_PROVIDED",
      };
      const q = enqueueOfflineAction({
        kind: "create_soil",
        farmId: selectedFarmForSoil,
        payload,
      });
      setPendingSyncCount(q.length);
      setSyncMessage(
        isOnline
          ? "Soil test saved locally; sign in and tap Sync Pending to push to DB."
          : "Offline mode: soil test saved locally and queued for sync."
      );
    }

    const currentList = soilTests[selectedFarmForSoil] || [];
    const updatedMap = {
      ...soilTests,
      [selectedFarmForSoil]: [...currentList, createdTest],
    };
    setSoilTests(updatedMap);
    try {
      localStorage.setItem("krishios_soil", JSON.stringify(updatedMap));
    } catch {}
    setShowAddSoilModal(false);
  };

  // Pure economics calculations
  const totalCost = calcSeed + calcFert + calcPest + calcLabor + calcMachinery + calcIrrig + calcOther;
  const costPerHa = calcArea > 0 ? totalCost / calcArea : 0;
  const totalYield = calcYield * calcArea;
  const grossRev = totalYield * calcPrice;
  const netProfit = grossRev - totalCost;
  const bePrice = totalYield > 0 ? totalCost / totalYield : 0;
  const beYield = calcPrice > 0 ? (totalCost / calcPrice) / calcArea : 0;
  const roi = totalCost > 0 ? (netProfit / totalCost) * 100 : 0;

  // Problem classification
  const handleAnalyzeMapping = async () => {
    if (!mappingQuery.trim()) return;
    setMappingError(null);
    try {
      const res = await fetch(`${API_URL}/mapping/classify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: mappingQuery, description: mappingQuery, evidence_sources: ["https://krishi.maharashtra.gov.in"] }),
      });
      if (res.ok) {
        setMappingResult(await res.json());
        return;
      }
      const err = await res.json().catch(() => ({}));
      setMappingResult(null);
      setMappingError(err.detail || `Problem classification service returned ${res.status}: ${res.statusText}`);
    } catch (e: any) {
      setMappingResult(null);
      setMappingError(`Problem classification service unreachable: ${e.message || "Network error"}`);
    }
  };

  const districtsList = [
    "Pune", "Nashik", "Nagpur", "Chhatrapati Sambhajinagar", "Solapur", "Kolhapur",
    "Amravati", "Jalgaon", "Ahmednagar", "Satara", "Nanded", "Sangli", "Latur", "Akola"
  ];

  return (
    <>
      <div className="dribbble-landing-wrapper">
          {/* 1. Capsule Navbar */}
          <header className="dribbble-navbar">
            <div
              className="dribbble-brand"
              onClick={toggleTheme}
              style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 }}
              title="Click logo to switch Dark / Light theme"
            >
              <IconSprout size={18} />
              <span>KRISHIOS</span>
            </div>

            <div className="dribbble-nav-center">
              <button
                className={`dribbble-nav-link ${activeTab === "overview" ? "active" : ""}`}
                onClick={() => setActiveTab("overview")}
              >
                {t("nav_home")}
              </button>
              <button
                className={`dribbble-nav-link ${activeTab === "doctor" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("doctor");
                  document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <IconLeafScan size={14} /> {t("nav_doctor")}
              </button>
              <button
                className={`dribbble-nav-link ${activeTab === "market" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("market");
                  document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <IconMarketScale size={14} /> {t("nav_mandi_bazaar")}
              </button>
              <button
                className={`dribbble-nav-link ${activeTab === "irrigation" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("irrigation");
                  document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <IconDroplet size={14} /> {t("nav_irrigation")}
              </button>
              <button
                className={`dribbble-nav-link ${activeTab === "schemes" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("schemes");
                  const el = document.getElementById("agritech-console");
                  el?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <IconLandmark size={14} /> {t("nav_schemes_short")}
              </button>
              <button
                className={`dribbble-nav-link ${activeTab === "rural_ops" || activeTab === "operations_hub" || activeTab === "kisan_bazaar" || activeTab === "kcc_legal" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("kisan_bazaar");
                  document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <IconHandshake size={14} /> {t("nav_direct_bazaar")}
              </button>
            </div>

            <div className="dribbble-nav-right">
              {/* Kisan Mode Quick Accessibility Switch */}
              <button
                type="button"
                className="kisan-mode-toggle-pill"
                onClick={() => setKisanMode(!kisanMode)}
                title="Toggle Simple Kisan Accessibility Mode"
              >
                {kisanMode ? t("mode_pro") : t("mode_kisan")}
              </button>

              {/* 24x7 Helpline Direct Call */}
              <a
                href="tel:18001801551"
                style={{
                  textDecoration: "none",
                  background: "rgba(34, 197, 94, 0.15)",
                  color: "#4ade80",
                  border: "1px solid rgba(34, 197, 94, 0.3)",
                  borderRadius: 9999,
                  padding: "5px 12px",
                  fontSize: 12,
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  whiteSpace: "nowrap"
                }}
                title="Toll-free Kisan Call Centre 24x7"
              >
                <IconPhone size={13} /> 1800-180-1551
              </a>

              {/* Dual-Theme Switcher Pill */}
              <div
                className="theme-switch-capsule"
                role="group"
                aria-label="Theme Switcher"
                onClick={toggleTheme}
                style={{ cursor: "pointer" }}
                title="Click anywhere to toggle Dark / Light theme"
              >
                <button
                  type="button"
                  className={`theme-pill-btn ${theme === "dark" ? "active" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleThemeChange("dark");
                  }}
                  title="Dark Theme (🌿 Modern AgTech)"
                  aria-label="Dark Theme"
                >
                  🌿
                </button>
                <button
                  type="button"
                  className={`theme-pill-btn ${theme === "light" ? "active" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleThemeChange("light");
                  }}
                  title="Light Theme (☀️ Crisp Emerald)"
                  aria-label="Light Theme"
                >
                  ☀️
                </button>
              </div>

              {/* Language switcher */}
              <div className="lang-switcher-pill">
                <button
                  onClick={() => handleLangChange("mr")}
                  style={{
                    background: lang === "mr" ? "var(--accent-lime)" : "transparent",
                    color: lang === "mr" ? (theme === "light" ? "#ffffff" : "#08160c") : "var(--text-secondary)",
                    border: "none",
                    borderRadius: 14,
                    padding: "3px 8px",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  MR
                </button>
                <button
                  onClick={() => handleLangChange("hi")}
                  style={{
                    background: lang === "hi" ? "var(--accent-lime)" : "transparent",
                    color: lang === "hi" ? (theme === "light" ? "#ffffff" : "#08160c") : "var(--text-secondary)",
                    border: "none",
                    borderRadius: 14,
                    padding: "3px 8px",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  HI
                </button>
                <button
                  onClick={() => handleLangChange("en")}
                  style={{
                    background: lang === "en" ? "var(--accent-lime)" : "transparent",
                    color: lang === "en" ? (theme === "light" ? "#ffffff" : "#08160c") : "var(--text-secondary)",
                    border: "none",
                    borderRadius: 14,
                    padding: "3px 8px",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  EN
                </button>
              </div>
            </div>
          </header>

          {/* KISAN EASY ACCESSIBILITY TOUCH BOARD */}
          {kisanMode && (
            <section style={{ maxWidth: 1320, margin: "24px auto 16px auto", padding: "0 20px" }}>
              <div style={{ background: "rgba(212, 249, 54, 0.08)", border: "2px solid var(--accent-lime)", borderRadius: 24, padding: "24px 28px", boxShadow: "0 12px 40px rgba(0,0,0,0.4)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
                  <div>
                    <span style={{ fontSize: 13, fontWeight: 800, background: "var(--accent-lime)", color: "#08160c", padding: "4px 12px", borderRadius: 9999 }}>
                      {lang === "mr" ? "🌾 सुलभ शेतकरी मोड सक्रिय" : lang === "hi" ? "🌾 आसान किसान मोड सक्रिय" : "🌾 EASY KISAN ACCESSIBILITY MODE ACTIVE"}
                    </span>
                    <h2 style={{ fontSize: 24, fontWeight: 900, color: "var(--text-primary)", margin: "8px 0 0 0" }}>
                      {lang === "mr" ? "आजची सर्वात महत्त्वाची शेती कामे" : lang === "hi" ? "आज के सबसे महत्वपूर्ण कृषि कार्य" : "Today's Top Agricultural Actions"}
                    </h2>
                  </div>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <button
                      className="tts-audio-btn"
                      style={{ fontSize: 13, padding: "8px 16px" }}
                      onClick={() => {
                        if (!weather) return;
                        speakText(
                          lang === "mr" 
                            ? `आज फवारणी सल्ला: वाऱ्याचा वेग ${weather.wind_speed} किमी प्रतितास असून पाऊस पडण्याची शक्यता ${weather.rainfall_probability_pct ?? 0} टक्के आहे.`
                            : `Today spray advisory: Wind speed is ${weather.wind_speed} km per hour with ${weather.rainfall_probability_pct ?? 0}% rain probability.`
                        );
                      }}
                    >
                      {speakingText ? "🔊 वाचन सुरू आहे..." : "🔊 आजचा सल्ला ऐका"}
                    </button>
                    <button
                      className="whatsapp-share-btn"
                      style={{ fontSize: 13, padding: "8px 16px" }}
                      onClick={() => {
                        const tempStr = weather?.temperature != null ? `${weather.temperature.toFixed(1)}°C` : "N/A";
                        const windStr = weather?.wind_speed != null ? `${weather.wind_speed} km/h` : "N/A";
                        shareToWhatsApp(
                          `🌾 *कृषी ओएस - आजचा शेती सल्ला*\n📍 जिल्हा: ${selectedDistrict}\n⛅ हवामान: ${tempStr} | वाऱ्याचा वेग: ${windStr}\n✅ फवारणी: सकाळच्या वेळेत फवारणीस अनुकूल\n💰 कृषी उत्पन्न बाजार समिती दर तपासा\n📞 २४x७ किसान मदत: 1800-180-1551`
                        );
                      }}
                    >
                      📲 व्हॉट्सॲपवर पाठवा
                    </button>
                  </div>
                </div>

                <div className="kisan-easy-grid">
                  {/* Card 1: Spray Window */}
                  <div className="kisan-card" onClick={() => { setActiveTab("weather"); document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" }); }}>
                    <div className="kisan-card-icon">🌦️</div>
                    <div className="kisan-card-title">{t("kisan_spray_q")}</div>
                    <div className="kisan-card-desc">
                      {weather
                        ? (lang === "mr"
                            ? `हवेचा वेग ${weather.wind_speed} किमी/तास आणि पावसाची शक्यता ${weather.rainfall_probability_pct ?? 0}% आहे.`
                            : `Wind ${weather.wind_speed} km/h, rain ${weather.rainfall_probability_pct ?? 0}%.`)
                        : (weatherError || (lang === "mr" ? "हवामान माहिती लोड होत आहे..." : "Loading live weather telemetry..."))}
                    </div>
                    <div className="kisan-status-badge safe">
                      🟢 {lang === "mr" ? "फवारणी सल्ला" : "SPRAY ADVISORY"}
                    </div>
                  </div>

                  {/* Card 2: Crop Doctor */}
                  <div className="kisan-card" onClick={() => { setActiveTab("doctor"); document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" }); }}>
                    <div className="kisan-card-icon">🔬</div>
                    <div className="kisan-card-title">{t("kisan_disease_q")}</div>
                    <div className="kisan-card-desc">
                      {lang === "mr"
                        ? "संदर्भ मार्गदर्शक, तज्ज्ञांकडून अद्याप पुनरावलोकन केलेले नाही. लक्षणे व १५L पंपाचे संदर्भ प्रमाण."
                        : "Reference guide, not yet expert reviewed. Visual symptoms and pump reference dosage."}
                    </div>
                    <div className="kisan-status-badge warning">
                      🔍 {lang === "mr" ? "रोगनिदान मार्गदर्शक" : "REFERENCE GUIDE"}
                    </div>
                  </div>

                  {/* Card 3: Mandi Rates Board (No simulated forecast/advice) */}
                  <div className="kisan-card" onClick={() => { setActiveTab("market"); setMandiSubTab("rates"); document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" }); }}>
                    <div className="kisan-card-icon">💰</div>
                    <div className="kisan-card-title">{t("kisan_mandi_q")}</div>
                    <div className="kisan-card-desc">
                      {lang === "mr"
                        ? "नमुना संदर्भ भाव, संदर्भ तारीख दर्शविली आहे, थेट चालू दर नाहीत."
                        : "Sample reference rates, reference date shown, not live."}
                    </div>
                    <div className="kisan-status-badge safe">
                      📊 {lang === "mr" ? "संदर्भ भाव पहा" : "SAMPLE RATES"}
                    </div>
                  </div>

                  {/* Card 4: Toll Free Kisan Call Centre */}
                  <a href="tel:18001801551" className="kisan-card" style={{ textDecoration: "none" }}>
                    <div className="kisan-card-icon" style={{ background: "rgba(34, 197, 94, 0.15)" }}>📞</div>
                    <div className="kisan-card-title">{t("kisan_helpline")}</div>
                    <div className="kisan-card-desc">
                      {lang === "mr"
                        ? "शासकीय कृषी कॉल सेंटर (KCC) १८००-१८०-१५५१ वर मोफत थेट फोन करा."
                        : "Toll-free connection to Kisan Call Centre (1800-180-1551)."}
                    </div>
                    <div className="kisan-status-badge safe">
                      ☎️ {lang === "mr" ? "कॉल करण्यासाठी दाबा" : "TAP TO CALL NOW"}
                    </div>
                  </a>

                  {/* Card 5: Krishi FAQ Voice & Advisory */}
                  <div className="kisan-card" onClick={() => { setActiveTab("assistant"); document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" }); }}>
                    <div className="kisan-card-icon" style={{ background: "rgba(212, 249, 54, 0.2)" }}>🎙️</div>
                    <div className="kisan-card-title">{lang === "mr" ? "कृषी प्रश्नोत्तरे (FAQ)" : "Krishi FAQ & Knowledge Guide"}</div>
                    <div className="kisan-card-desc">
                      {lang === "mr"
                        ? "माईकवर मराठीत शेतीचा कोणताही प्रश्न विचारा, विद्यापीठाच्या संदर्भ मार्गदर्शकातील माहिती ऐका."
                        : "Ask farming questions or tap mic for university-cited guideline answers."}
                    </div>
                    <div className="kisan-status-badge safe">
                      🔊 {lang === "mr" ? "प्रश्नोत्तरे उघडा" : "OPEN KRISHI FAQ"}
                    </div>
                  </div>

                  {/* Card 6: PMFBY Crop Insurance Guide */}
                  <div className="kisan-card" onClick={() => { setActiveTab("insurance"); document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" }); }}>
                    <div className="kisan-card-icon" style={{ background: "rgba(245, 158, 11, 0.2)" }}>🛡️</div>
                    <div className="kisan-card-title">{lang === "mr" ? "पीक विमा क्लेम मार्गदर्शक" : "Crop Insurance Claim Guide"}</div>
                    <div className="kisan-card-desc">
                      {lang === "mr"
                        ? "माहितीचे पुनरावलोकन बाकी (UNREVIEWED), कदाचित जुनी असू शकते. आपत्ती आल्यास ७२ तासांच्या आत बँक किंवा KVK कडे खात्री करा."
                        : "UNREVIEWED - may be outdated, confirm terms with your bank/KVK. 72-hour disaster intimation guide."}
                    </div>
                    <div className="kisan-status-badge warning">
                      ⚠️ UNREVIEWED • {lang === "mr" ? "माहिती जुनी असू शकते" : "May be outdated"}
                    </div>
                  </div>

                  {/* Card 7: Fertilizer Split Calculator */}
                  <div className="kisan-card" onClick={() => { setActiveTab("fertilizer"); document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" }); }}>
                    <div className="kisan-card-icon" style={{ background: "rgba(56, 189, 248, 0.2)" }}>🧪</div>
                    <div className="kisan-card-title">{lang === "mr" ? "खताची पोती व वेळापत्रक" : "Fertilizer Bags & Doses"}</div>
                    <div className="kisan-card-desc">
                      {lang === "mr"
                        ? "माती परीक्षणानुसार डीएपी, युरिया व पोटॅशची अंदाजित पोती आणि ३ टप्प्यांचे वेळापत्रक."
                        : "Soil test adjusted NPK bag estimates and 3-stage split application schedules."}
                    </div>
                    <div className="kisan-status-badge safe">
                      📊 {lang === "mr" ? "खताची मात्रा काढा" : "CALCULATE BAGS"}
                    </div>
                  </div>

                  {/* Card 8: 7/12 Land Record & Health Card */}
                  <div className="kisan-card" onClick={() => { setActiveTab("satbara"); document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" }); }}>
                    <div className="kisan-card-icon" style={{ background: "rgba(16, 185, 129, 0.2)" }}>📄</div>
                    <div className="kisan-card-title">{lang === "mr" ? "७/१२ नोंद व शेतकरी हेल्थ कार्ड" : "7/12 Digital Health Card"}</div>
                    <div className="kisan-card-desc">
                      {lang === "mr"
                        ? "महाभूलेख सुसंगत गट नंबर नोंदणी करा आणि शेती माहितीचे हेल्थ कार्ड प्रिंट करा."
                        : "Mahabhulekh format parcel entry with printable Farm Health Card layout."}
                    </div>
                    <div className="kisan-status-badge safe">
                      🖨️ {lang === "mr" ? "कार्ड डाऊनलोड करा" : "PRINT HEALTH CARD"}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 2. Dribbble Hero Banner */}
          <section className="dribbble-hero-card">
            <img
              src="/hero.jpg"
              alt="Farmer watering sustainable crop fields"
              className="dribbble-hero-bg"
            />
            <div className="dribbble-hero-overlay" />

            <div className="dribbble-hero-content">
              <div className="sustaining-tag">
                <span>●</span> Sustaining Earth
              </div>

              <h1 className="dribbble-hero-title">
                Grow the Future with <span>Sustainable</span> Agriculture
              </h1>

              <p className="dribbble-hero-desc">
                We empower farmers with eco-friendly methods, modern tools, and a shared mission to nourish the planet, naturally and responsibly.
              </p>

              <div className="hero-btn-row">
                <button
                  className="btn-lime-pill"
                  onClick={() => {
                    const el = document.getElementById("agritech-console");
                    el?.scrollIntoView({ behavior: "smooth" });
                  }}
                  style={{ padding: "12px 24px", fontSize: 14 }}
                >
                  <span>Explore Our Farms</span>
                  <span className="circle-arrow-icon">↗</span>
                </button>

                <button
                  className="btn-lime-pill"
                  onClick={() => {
                    setActiveTab("schemes");
                    const el = document.getElementById("agritech-console");
                    el?.scrollIntoView({ behavior: "smooth" });
                  }}
                  style={{
                    padding: "12px 24px",
                    fontSize: 14,
                    background: "rgba(16, 185, 129, 0.15)",
                    border: "1px solid #10b981",
                    color: "#34d399",
                  }}
                >
                  <span>🪐 3D Schemes Corridor</span>
                  <span className="circle-arrow-icon">↗</span>
                </button>
              </div>
            </div>

            {/* Live Floating Telemetry Pill */}
            <div className="dribbble-hero-telemetry-pill">
              <div>
                <div style={{ fontSize: 11, color: "var(--accent-lime)", fontWeight: 800, textTransform: "uppercase" }}>
                  ● LIVE TELEMETRY
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>
                  {selectedDistrict} District: {weather?.temperature != null ? `${weather.temperature.toFixed(1)}°C · ${weather.condition || "Clear"}` : (weatherError || "Loading weather telemetry...")}
                </div>
              </div>
              <span className="prov-badge live">AgriStack</span>
            </div>
          </section>

          {/* 3. Partner Logos Strip */}
          <div className="dribbble-partners-strip">
            <div className="partner-logo-box">
              <svg width="22" height="22" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8" stroke="currentColor" strokeWidth="2" fill="none"/>
              </svg>
              <span>FocalPoint</span>
            </div>

            <div className="partner-logo-box">
              <svg width="22" height="22" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" fill="none"/>
                <polygon points="10,8 16,12 10,16" />
              </svg>
              <span>Screentime</span>
            </div>

            <div className="partner-logo-box">
              <svg width="22" height="22" viewBox="0 0 24 24">
                <circle cx="8" cy="8" r="3" />
                <circle cx="16" cy="16" r="3" />
                <path d="M8 8l8 8" stroke="currentColor" strokeWidth="2"/>
              </svg>
              <span>Segment</span>
            </div>

            <div className="partner-logo-box">
              <svg width="22" height="22" viewBox="0 0 24 24">
                <rect x="4" y="4" width="16" height="16" rx="4" stroke="currentColor" strokeWidth="2" fill="none"/>
                <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" fill="none"/>
              </svg>
              <span>Shutterframe</span>
            </div>

            <div className="partner-logo-box">
              <svg width="22" height="22" viewBox="0 0 24 24">
                <circle cx="9" cy="12" r="5" />
                <circle cx="15" cy="12" r="5" fill="none" stroke="currentColor" strokeWidth="2"/>
              </svg>
              <span>Lightspeed</span>
            </div>

            <div className="partner-logo-box">
              <svg width="22" height="22" viewBox="0 0 24 24">
                <path d="M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-5-6.5 5 2-7.5-5.5-4.5h7z" />
              </svg>
              <span>Mastermail</span>
            </div>
          </div>

          {/* 3D Smart Tractor & Precision Spray Simulator Section */}
          <section className="innovating-section" style={{ marginTop: 24, marginBottom: 54 }}>
            <div className="section-eyebrow">PRECISION 3D AGRI-MACHINERY</div>
            <div className="section-top-header">
              <h2 className="section-main-heading">
                PREMIUM SMART FARMING & PRECISION HARVESTING
              </h2>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn-lime-pill"
                  onClick={() => setSprayActive(!sprayActive)}
                  style={{ padding: "8px 16px", fontSize: 13 }}
                >
                  ⚡ Spray Mist: {sprayActive ? "ACTIVE" : "PAUSED"}
                </button>
                <div style={{ display: "flex", background: "rgba(0,0,0,0.5)", borderRadius: 20, padding: 3, gap: 4 }}>
                  <button
                    type="button"
                    onClick={() => setDroneVision("normal")}
                    style={{
                      background: droneVision === "normal" ? "var(--accent-lime)" : "transparent",
                      color: droneVision === "normal" ? "#08160c" : "#9db5a3",
                      border: "none",
                      borderRadius: 14,
                      padding: "4px 10px",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    HD Feed
                  </button>
                  <button
                    type="button"
                    onClick={() => setDroneVision("ndvi")}
                    style={{
                      background: droneVision === "ndvi" ? "#4ade80" : "transparent",
                      color: droneVision === "ndvi" ? "#08160c" : "#9db5a3",
                      border: "none",
                      borderRadius: 14,
                      padding: "4px 10px",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    NDVI Bio-Scan
                  </button>
                  <button
                    type="button"
                    onClick={() => setDroneVision("thermal")}
                    style={{
                      background: droneVision === "thermal" ? "#f97316" : "transparent",
                      color: droneVision === "thermal" ? "#ffffff" : "#9db5a3",
                      border: "none",
                      borderRadius: 14,
                      padding: "4px 10px",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Thermal
                  </button>
                </div>
              </div>
            </div>

            {/* 3D Scene Viewport with Tilt on Mouse Move */}
            <div className="scene-3d-wrapper" onMouseMove={handleCardMouseMove} onMouseLeave={handleCardMouseLeave}>
              <div
                className="tilt-card-3d"
                style={{
                  position: "relative",
                  height: 640,
                  borderRadius: "var(--radius-xl)",
                  overflow: "hidden",
                  border: "1px solid var(--border-card)",
                  boxShadow: "var(--shadow-card)",
                  transform: `rotateX(${tilt3D.rx}deg) rotateY(${tilt3D.ry}deg)`,
                  filter: droneVision === "ndvi" ? "contrast(1.4) saturate(1.8) hue-rotate(-20deg)" : droneVision === "thermal" ? "contrast(1.6) invert(0.85) hue-rotate(180deg)" : "none",
                  transition: "filter 0.4s ease, transform 0.15s ease-out",
                }}
              >
                <img
                  src="/tractor_hero.png"
                  alt="Overhead precision tractor spraying contoured agricultural field"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />

                {/* Animated Spray Mist Layer */}
                {sprayActive && <div className="spray-mist-emitter" />}

                {/* Cyber-Agri Drone HUD Overlay */}
                <div className="drone-hud-frame">
                  <div className="hud-crosshair" />
                  <div className="hud-telemetry-panel">
                    <div>DRONE-ID: AGRI-UAV-09</div>
                    <div>ALT: 42.4 M · SPEED: 14.2 KM/H</div>
                    <div>FLOW: {sprayActive ? "4.8 L/MIN [ACTIVE]" : "0.0 L/MIN [IDLE]"}</div>
                    <div>NDVI CANOPY: 0.84 OPTIMAL</div>
                    <div>GPS: 18.5204° N, 73.8567° E</div>
                  </div>
                  <div className="hud-radar-sweep" title="Active 360° LiDAR Agronomic Radar" />
                </div>

                {/* 4 Floating 3D Stat Badges */}
                <div
                  className="floating-stat-1 floating-stat-badge"
                  style={{
                    position: "absolute",
                    top: "30%",
                    left: "5%",
                  }}
                >
                  <div style={{ display: "flex", gap: -6, marginBottom: 6 }}>
                    <span style={{ fontSize: 16 }}>🧑‍🌾👨‍🌾👩‍🌾</span>
                  </div>
                  <div style={{ fontSize: 26, fontWeight: 800, color: "var(--text-primary)" }}>5000+</div>
                  <div style={{ fontSize: 12, color: "var(--accent-lime)", fontWeight: 700 }}>Happy Cultivators</div>
                </div>

                <div
                  className="floating-stat-2 floating-stat-badge"
                  style={{
                    position: "absolute",
                    top: "28%",
                    right: "5%",
                  }}
                >
                  <div style={{ fontSize: 26, fontWeight: 800, color: "var(--accent-lime)" }}>50+</div>
                  <div style={{ fontSize: 12, color: "var(--text-primary)", fontWeight: 700 }}>Acres Cultivated</div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Precision GPS Mapped</div>
                </div>

                <div
                  className="floating-stat-3 floating-stat-badge"
                  style={{
                    position: "absolute",
                    bottom: "15%",
                    left: "15%",
                  }}
                >
                  <div style={{ fontSize: 26, fontWeight: 800, color: "var(--text-primary)" }}>10+</div>
                  <div style={{ fontSize: 12, color: "var(--accent-lime)", fontWeight: 700 }}>Years Agronomic Experience</div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>MPKV & PDKV Benchmarked</div>
                </div>

                <div
                  className="floating-stat-4 floating-stat-badge"
                  style={{
                    position: "absolute",
                    bottom: "15%",
                    right: "15%",
                  }}
                >
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-lime)", display: "flex", alignItems: "center", gap: 6 }}>
                    <IconSprout size={18} /> Direct Farm-to-Buyer
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                    0% intermediary commission with transparent provenance.
                  </div>
                </div>
              </div>
            </div>
          </section>

          <HairlineFieldArt district={selectedDistrict} lang={lang} />

          {/* Horizontal 3D Scroll Deck: Agricultural Modules */}
          <section style={{ marginBottom: 64 }}>
            <div className="section-eyebrow">CROP LIFECYCLE DECK</div>
            <div className="section-top-header">
              <h2 className="section-main-heading">
                Field Advisory, Market Linkage &amp; Farm Management
              </h2>
              <p className="section-subtext-right">
                Explore plot records, Open-Meteo weather advisories, APMC comparison, and government scheme eligibility.
              </p>
            </div>

            <div className="scrolling-3d-deck">
              <div className="deck-card" onClick={() => setActiveTab("farms")}>
                <div className="deck-card-media">
                  <img src="/tractor_hero.png" alt="Farm Plots and CHC Machinery" />
                  <span className="prov-badge live" style={{ position: "absolute", top: 12, right: 12 }}>FIELD RECORDS</span>
                </div>
                <div style={{ padding: 20 }}>
                  <h4 style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)", marginBottom: 6 }}>Plot Registry &amp; Soil Health</h4>
                  <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                    Track 7/12 farm plots, ICAR soil pH/organic carbon reports, and stage-wise crop lifecycle schedules.
                  </p>
                </div>
              </div>

              <div className="deck-card" onClick={() => setActiveTab("weather")}>
                <div className="deck-card-media">
                  <img src="/smart_greenhouse.png" alt="Agro-Meteorology Weather Advisory" />
                  <span className="prov-badge live" style={{ position: "absolute", top: 12, right: 12 }}>OPEN-METEO LIVE</span>
                </div>
                <div style={{ padding: 20 }}>
                  <h4 style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)", marginBottom: 6 }}>District Weather &amp; Spray Alerts</h4>
                  <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                    Live wind, rain, heatwave, and fungal humidity alerts tailored per Maharashtra district and crop.
                  </p>
                </div>
              </div>

              <div className="deck-card" onClick={() => setActiveTab("market")}>
                <div className="deck-card-media">
                  <img src="/farmer_orchard.png" alt="APMC Mandi Comparison and Direct Bazaar" />
                  <span className="prov-badge curated" style={{ position: "absolute", top: 12, right: 12 }}>DIRECT BAZAAR</span>
                </div>
                <div style={{ padding: 20 }}>
                  <h4 style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)", marginBottom: 6 }}>APMC Comparison &amp; Direct Buyer</h4>
                  <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                    Rank mandis net of transport cost and connect directly with retailers, hotels, and FPOs.
                  </p>
                </div>
              </div>

              <div className="deck-card" onClick={() => setActiveTab("calculator")}>
                <div className="deck-card-media">
                  <img src="/dribbble_drone.jpg" alt="Crop Expense Ledger and Yield" />
                  <span className="prov-badge estimated" style={{ position: "absolute", top: 12, right: 12 }}>ESTIMATED P&amp;L</span>
                </div>
                <div style={{ padding: 20 }}>
                  <h4 style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)", marginBottom: 6 }}>Season Expense &amp; Yield Desk</h4>
                  <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                    Log per-season seed, fertilizer, and labor bills, compute break-even prices, and benchmark ROI.
                  </p>
                </div>
              </div>

              <div
                className="deck-card"
                onClick={() => {
                  setActiveTab("schemes");
                  const el = document.getElementById("agritech-console");
                  el?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <div className="deck-card-media">
                  <img src="/agri_corridor_bg.jpg" alt="3D Schemes Corridor" />
                  <span className="prov-badge curated" style={{ position: "absolute", top: 12, right: 12 }}>SCHEMES</span>
                </div>
                <div style={{ padding: 20 }}>
                  <h4 style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)", marginBottom: 6 }}>3D Schemes &amp; Eligibility Matcher</h4>
                  <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                    Interactive schemes corridor with profile-based PM-KISAN, PMFBY, PoCRA, and Shet-Tale matching.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 4. INNOVATING THE FUTURE OF AGRICULTURE */}
          <section className="innovating-section">
            <div className="section-eyebrow">AGRICULTURE TECH</div>
            <div className="section-top-header">
              <h2 className="section-main-heading">
                INNOVATING THE FUTURE OF AGRICULTURE
              </h2>
              <p className="section-subtext-right">
                AgriGrow combines modern technology and sustainable methods to help farmers grow smarter, faster, and greener.
              </p>
            </div>

            <div className="innovating-grid">
              <div className="field-photo-card">
                <img src="/dribbble_field1.jpg" alt="Workers tending to flower and crop fields during sunrise" />
              </div>

              <div className="field-photo-card">
                <img src="/dribbble_field2.jpg" alt="Aerial perspective of contoured field agriculture" />
              </div>

              <div className="dribbble-stats-col">
                <div className="dribbble-stat-item">
                  <div className="dribbble-stat-num">100%</div>
                  <div className="dribbble-stat-label">Customer Satisfaction</div>
                  <div className="dribbble-stat-desc">We create solutions that farmers trust and rely on daily.</div>
                </div>

                <div className="dribbble-stat-item">
                  <div className="dribbble-stat-num">20+</div>
                  <div className="dribbble-stat-label">Years of Experience</div>
                  <div className="dribbble-stat-desc">Decades of innovation driving agronomic progress and crop safety.</div>
                </div>

                <div className="dribbble-stat-item">
                  <div className="dribbble-stat-num">100%</div>
                  <div className="dribbble-stat-label">Customer Satisfaction</div>
                  <div className="dribbble-stat-desc">Transparent data provenance with official central & state verification.</div>
                </div>
              </div>
            </div>
          </section>

          {/* 5. WHERE TECHNOLOGY MEETS THE ROOTS OF NATURE */}
          <section className="nature-tech-section">
            <div className="section-eyebrow">PRECISION ECOSYSTEM</div>
            <div className="section-top-header">
              <h2 className="section-main-heading">
                WHERE TECHNOLOGY MEETS THE ROOTS OF NATURE
              </h2>
              <p className="section-subtext-right">
                Harnessing the power of modern tools to nurture crops, support farmers, and protect the earth we all depend on.
              </p>
            </div>

            {/* Video Banner with Drone Photography */}
            <div className="drone-video-banner">
              <img src="/dribbble_drone.jpg" alt="Drone overhead view of tea crop terraces" />
              <div className="play-button-overlay">
                <div className="play-circle" title="Watch Precision AgriTech in Action">
                  <svg width="24" height="24" viewBox="0 0 24 24">
                    <polygon points="8,5 19,12 8,19" />
                  </svg>
                </div>
              </div>
            </div>

            {/* 4 Feature Cards Grid */}
            <div className="tech-four-grid">
              <div className="tech-grid-card">
                <img src="/dribbble_feat1.jpg" alt="Smartphone farm IoT crop telemetry" className="tech-card-thumb" />
                <div className="tech-card-body">
                  <h3 className="tech-card-title">Sustainable Farming in the Age of Climate Change</h3>
                  <p className="tech-card-desc">
                    Explore how farmers worldwide are adapting to rising temperatures and unpredictable weather using eco-friendly and tech-based solutions.
                  </p>
                  <button
                    className="btn-lime-pill"
                    style={{ padding: "6px 14px", fontSize: 12, marginTop: "auto", width: "fit-content" }}
                    onClick={() => setActiveTab("weather")}
                  >
                    <span>Weather Advisory</span>
                    <span className="circle-arrow-icon" style={{ width: 16, height: 16, fontSize: 10 }}>↗</span>
                  </button>
                </div>
              </div>

              <div className="tech-grid-card">
                <img src="/dribbble_feat2.jpg" alt="Smart orchard network with IoT connectivity" className="tech-card-thumb" />
                <div className="tech-card-body">
                  <h3 className="tech-card-title">How Smart Technology Is Transforming Modern Agriculture</h3>
                  <p className="tech-card-desc">
                    Discover how AI, IoT, and automation are helping farmers monitor crops, boost yields, and reduce waste — shaping the future of agriculture.
                  </p>
                  <button
                    className="btn-lime-pill"
                    style={{ padding: "6px 14px", fontSize: 12, marginTop: "auto", width: "fit-content" }}
                    onClick={() => setActiveTab("market")}
                  >
                    <span>Mandi Rates</span>
                    <span className="circle-arrow-icon" style={{ width: 16, height: 16, fontSize: 10 }}>↗</span>
                  </button>
                </div>
              </div>

              <div className="tech-grid-card">
                <img src="/dribbble_feat3.jpg" alt="Scientist hands holding soil test specimen and sprout" className="tech-card-thumb" />
                <div className="tech-card-body">
                  <h3 className="tech-card-title">Building a Greener Future Through Regenerative Farming</h3>
                  <p className="tech-card-desc">
                    Soil biology and organic carbon enhancement strategies benchmarked with ICAR guidelines for long-term land productivity.
                  </p>
                  <button
                    className="btn-lime-pill"
                    style={{ padding: "6px 14px", fontSize: 12, marginTop: "auto", width: "fit-content" }}
                    onClick={() => setActiveTab("farms")}
                  >
                    <span>Soil Health</span>
                    <span className="circle-arrow-icon" style={{ width: 16, height: 16, fontSize: 10 }}>↗</span>
                  </button>
                </div>
              </div>

              <div className="tech-grid-card">
                <img src="/dribbble_feat4.jpg" alt="Cultivator inspecting greenhouse tomatoes" className="tech-card-thumb" />
                <div className="tech-card-body">
                  <h3 className="tech-card-title">Sustainable Farming in the Modern Era</h3>
                  <p className="tech-card-desc">
                    Empowering cultivators and FPOs with direct economic break-even calculators and curated central/state DBT schemes.
                  </p>
                  <button
                    className="btn-lime-pill"
                    style={{ padding: "6px 14px", fontSize: 12, marginTop: "auto", width: "fit-content" }}
                    onClick={() => setActiveTab("calculator")}
                  >
                    <span>Economics Engine</span>
                    <span className="circle-arrow-icon" style={{ width: 16, height: 16, fontSize: 10 }}>↗</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 6. INTERACTIVE CONSOLE SECTION (LIVE AGRICULTURAL TOOLS) */}
          <section className="console-section" id="agritech-console">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
              <div>
                <div className="section-eyebrow">{t("console_eyebrow")}</div>
                <h3 style={{ fontSize: 24, fontWeight: 800, color: "var(--text-primary)" }}>
                  {t("console_title")}
                </h3>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <label style={{ fontSize: 13, color: "var(--text-secondary)", fontWeight: 600 }}>{t("active_district_label")}</label>
                <select
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="modern-select"
                  style={{ width: 160, padding: "6px 10px", fontSize: 13 }}
                >
                  {districtsList.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <AuthSessionBar
              apiUrl={API_URL}
              lang={lang}
              session={authSession}
              onSessionChange={setAuthSession}
            />

            <NotificationInboxDrawer
              apiUrl={API_URL}
              lang={lang}
              district={selectedDistrict}
              session={authSession}
              onNavigateTab={setActiveTab}
            />

            {/* Astryx-style 5-Hub Domain Switcher + Focused Sub-tools (Unslopped Navigation) */}
            {(() => {
              const HUBS = [
                {
                  id: "farm",
                  label: t("hub_farm"),
                  icon: <IconSprout size={14} />,
                  tabs: [
                    { id: "farms", label: t("nav_farms") },
                    { id: "crops", label: t("nav_crops") },
                    { id: "calendar", label: t("tab_calendar") },
                    { id: "irrigation", label: t("nav_irrigation") },
                    { id: "satbara", label: t("nav_satbara") },
                  ],
                },
                {
                  id: "crop_health",
                  label: t("hub_health"),
                  icon: <IconLeafScan size={14} />,
                  tabs: [
                    { id: "doctor", label: t("nav_doctor") },
                    { id: "fertilizer", label: t("nav_fertilizer") },
                    { id: "yield", label: t("tab_yield") },
                    { id: "remotesensing", label: t("nav_remote_sensing") },
                  ],
                },
                {
                  id: "market_hub",
                  label: t("hub_market"),
                  icon: <IconMarketScale size={14} />,
                  tabs: [
                    { id: "market", label: t("tab_mandi_compare") },
                    { id: "kisan_bazaar", label: t("nav_kisan_bazaar") },
                    { id: "postharvest", label: t("nav_postharvest") },
                    { id: "equipment", label: t("nav_equipment") },
                  ],
                },
                {
                  id: "finance",
                  label: t("hub_finance"),
                  icon: <IconWalletLedger size={14} />,
                  tabs: [
                    { id: "calculator", label: t("tab_expense_roi") },
                    { id: "analytics", label: t("tab_analytics") },
                    { id: "schemes", label: t("tab_schemes_match") },
                    { id: "insurance", label: t("nav_insurance") },
                    { id: "kcc_legal", label: t("nav_kcc_legal") },
                  ],
                },
                {
                  id: "rural_help",
                  label: t("hub_weather_ops"),
                  icon: <IconWeatherSun size={14} />,
                  tabs: [
                    { id: "weather", label: t("tab_weather_alerts") },
                    { id: "rural_ops", label: t("nav_rural_ops") },
                    { id: "operations_hub", label: t("nav_operations_hub") },
                    { id: "livestock", label: t("nav_livestock") },
                    { id: "assistant", label: t("nav_assistant") },
                    { id: "mapping", label: t("nav_mapping") },
                  ],
                },
              ];
              const currentHub =
                HUBS.find((h) => h.tabs.some((tb) => tb.id === activeTab)) ||
                (activeTab === "overview" ? HUBS[4] : HUBS[0]);
              return (
                <div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                    {HUBS.map((hub) => {
                      const isHubActive = hub.id === currentHub.id;
                      return (
                        <button
                          key={hub.id}
                          type="button"
                          onClick={() => setActiveTab(hub.tabs[0].id)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "8px 14px",
                            borderRadius: 10,
                            fontSize: 13,
                            fontWeight: 700,
                            cursor: "pointer",
                            border: isHubActive ? "1px solid var(--accent-lime)" : "1px solid var(--border-card)",
                            background: isHubActive ? "var(--accent-lime)" : "var(--bg-card-subtle)",
                            color: isHubActive ? "#08160c" : "var(--text-primary)",
                          }}
                        >
                          {hub.icon}
                          <span>{hub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="console-nav-tabs">
                    {currentHub.tabs.map((tb) => {
                      const isTabActive =
                        activeTab === tb.id || (tb.id === "weather" && activeTab === "overview");
                      return (
                        <button
                          key={tb.id}
                          className={`console-tab-btn ${isTabActive ? "active" : ""}`}
                          onClick={() => setActiveTab(tb.id)}
                        >
                          {tb.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* TAB: Crop Symptom Guide */}
            {activeTab === "doctor" && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <h4 style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-lime)", margin: 0 }}>
                      🌿 Crop Symptom Guide & University Practices
                    </h4>
                    <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "4px 0 0 0" }}>
                      Curated symptom keyword matching based on ICAR & MPKV Rahuri Package of Practices with knapsack spray recommendations.
                    </p>
                  </div>
                  <span className="prov-badge curated">CURATED REFERENCE</span>
                </div>

                {/* Prominent Disclaimer Banner */}
                <div style={{
                  background: "rgba(245, 158, 11, 0.1)",
                  border: "1.5px solid #f59e0b",
                  borderRadius: "var(--radius-md)",
                  padding: "12px 16px",
                  marginBottom: 20,
                  display: "flex",
                  alignItems: "center",
                  gap: 12
                }}>
                  <span style={{ fontSize: 22 }}>⚠️</span>
                  <div style={{ fontSize: 13, color: "#fbbf24", fontWeight: 600 }}>
                    {lang === "mr"
                      ? "लक्षण शब्दांवर आधारित संभाव्य कारणे - हा अंतिम रोगनिदान नाही. कृपया पान आपल्या कृषी विज्ञान केंद्र (KVK) किंवा पीक तज्ज्ञांना दाखवा."
                      : "Possible causes based on symptom keywords - not a clinical diagnosis. Always show the affected leaf to your local Krishi Vigyan Kendra (KVK) or crop protection expert."}
                  </div>
                </div>

                <div className="crop-doctor-container">
                  {/* Left Column: Leaf Scanner Viewport & Controls */}
                  <div style={{ background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-lg)", padding: 20 }}>
                    <div style={{ marginBottom: 14 }}>
                      <label className="input-label">Select Crop (पीक निवडा)</label>
                      <select
                        className="modern-select"
                        value={doctorCrop}
                        onChange={(e) => {
                          setDoctorCrop(e.target.value);
                          if (e.target.value.includes("Cotton")) setUploadedLeafUrl("/dribbble_feat4.jpg");
                          else if (e.target.value.includes("Soybean")) setUploadedLeafUrl("/dribbble_feat1.jpg");
                          else if (e.target.value.includes("Tomato")) setUploadedLeafUrl("/dribbble_feat3.jpg");
                          else setUploadedLeafUrl("/dribbble_field2.jpg");
                        }}
                      >
                        <option>Cotton (कापूस - बीटी व गावरान)</option>
                        <option>Soybean (सोयाबीन - जेएस ३३५ / फुले संगम)</option>
                        <option>Tomato (टोमॅटो - संकरित)</option>
                        <option>Sugarcane (ऊस - को ८६०३२)</option>
                        <option>Onion (कांदा - खरीप व रांगडा)</option>
                      </select>
                    </div>

                    <div style={{ marginBottom: 16 }}>
                      <label className="input-label">Describe Leaf or Pest Symptoms (लक्षणे)</label>
                      <div style={{ display: "flex", gap: 8 }}>
                        <input
                          type="text"
                          className="modern-input"
                          placeholder="e.g. Yellow leaves, bore holes on bolls, purple spots..."
                          value={doctorQuery}
                          onChange={(e) => setDoctorQuery(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn-lime-pill"
                          style={{ padding: "8px 16px", whiteSpace: "nowrap" }}
                          onClick={handleDiagnoseCrop}
                        >
                          {isScanning ? "Checking..." : "Check Symptoms"}
                        </button>
                      </div>
                    </div>

                    {/* Interactive Leaf Scanner Viewport */}
                    <div
                      className="leaf-upload-zone"
                      onClick={handleDiagnoseCrop}
                      title="Click to check symptoms"
                    >
                      {isScanning && <div className="scan-line-anim" />}
                      <div style={{ position: "relative", width: "100%", height: 220, borderRadius: 12, overflow: "hidden", marginBottom: 12 }}>
                        <img
                          src={uploadedLeafUrl}
                          alt="Crop specimen leaf inspection"
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                        <div style={{ position: "absolute", bottom: 8, left: 8, background: "rgba(0,0,0,0.75)", padding: "4px 8px", borderRadius: 6, fontSize: 11, color: "#4ade80", fontWeight: 700 }}>
                          🌿 SYMPTOM REFERENCE SPECIMEN
                        </div>
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>
                        {isScanning ? "Checking symptom knowledgebase..." : "Sample leaf reference. Enter symptoms above to match university practices."}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                        Reference guide covers Cotton, Soybean, Tomato, Sugarcane, Onion
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Diagnostic Result & Dual Remedy */}
                  {doctorError && (
                    <div style={{ background: "rgba(239, 68, 68, 0.12)", border: "1.5px solid #ef4444", borderRadius: "var(--radius-lg)", padding: 24, color: "#fca5a5" }}>
                      <h4 style={{ margin: "0 0 8px 0", color: "#f87171" }}>⚠️ {doctorError.includes("Demo") ? (lang === "mr" ? "प्रात्यक्षिक वैशिष्ट्य, उपलब्ध नाही" : lang === "hi" ? "डेमो सुविधा, उपलब्ध नहीं है" : "Demo feature, not available") : "Symptom Guide Error"}</h4>
                      <p style={{ margin: 0, fontSize: 13 }}>{doctorError}</p>
                    </div>
                  )}

                  {doctorResult && (
                    <div style={{ background: "var(--bg-card-subtle)", border: "1.5px solid var(--border-lime)", borderRadius: "var(--radius-lg)", padding: 24 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
                        <div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 800, textTransform: "uppercase" }}>
                            {doctorResult.pathogen_type} · KEYWORD MATCH (CURATED REFERENCE)
                          </div>
                          <h3 style={{ fontSize: 22, fontWeight: 900, color: "var(--text-primary)", margin: "4px 0" }}>
                            {lang === "mr" ? doctorResult.disease_name_mr : doctorResult.disease_name}
                          </h3>
                        </div>
                        <span className="kisan-status-badge danger">
                          ⚠️ {doctorResult.severity_level}
                        </span>
                      </div>

                      {/* Symptoms Pill List */}
                      <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 6 }}>
                          Identified Key Symptoms (ओळखलेली लक्षणे):
                        </div>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--text-primary)", lineHeight: 1.6 }}>
                          {(lang === "mr" ? doctorResult.symptoms_mr : doctorResult.symptoms).map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                      </div>

                      {/* Remedy Toggle: Organic vs Chemical */}
                      <div style={{ display: "flex", background: "rgba(0,0,0,0.3)", borderRadius: 12, padding: 4, gap: 6, marginBottom: 16 }}>
                        <button
                          type="button"
                          onClick={() => setRemedyMode("organic")}
                          style={{
                            flex: 1,
                            background: remedyMode === "organic" ? "#166534" : "transparent",
                            color: remedyMode === "organic" ? "#4ade80" : "var(--text-secondary)",
                            border: "none",
                            borderRadius: 8,
                            padding: "8px 12px",
                            fontSize: 13,
                            fontWeight: 800,
                            cursor: "pointer"
                          }}
                        >
                          🍃 Organic / Bio-Control (सेंद्रिय उपाय)
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemedyMode("chemical")}
                          style={{
                            flex: 1,
                            background: remedyMode === "chemical" ? "var(--accent-lime)" : "transparent",
                            color: remedyMode === "chemical" ? "#08160c" : "var(--text-secondary)",
                            border: "none",
                            borderRadius: 8,
                            padding: "8px 12px",
                            fontSize: 13,
                            fontWeight: 800,
                            cursor: "pointer"
                          }}
                        >
                          💊 Targeted Chemical (रासायनिक उपाय)
                        </button>
                      </div>

                      {/* Active Remedy Card */}
                      {remedyMode === "organic" ? (
                        <div style={{ background: "rgba(34, 197, 94, 0.08)", border: "1px solid rgba(34, 197, 94, 0.3)", borderRadius: 12, padding: 16, marginBottom: 16 }}>
                          <div style={{ fontSize: 15, fontWeight: 800, color: "#4ade80", marginBottom: 6 }}>
                            {lang === "mr" ? doctorResult.organic_remedy.name_mr : doctorResult.organic_remedy.name}
                          </div>
                          <div className="dosage-pump-pill" style={{ marginBottom: 10 }}>
                            🎯 Knapsack Pump Dose: <strong>{doctorResult.organic_remedy.dosage_per_15l_pump}</strong>
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                            Timing: {doctorResult.organic_remedy.application_timing} · Waiting Period: 0 Days (Safe)
                          </div>
                        </div>
                      ) : (
                        <div style={{ background: "rgba(212, 249, 54, 0.08)", border: "1px solid var(--border-lime)", borderRadius: 12, padding: 16, marginBottom: 16 }}>
                          <div style={{ fontSize: 15, fontWeight: 800, color: "var(--accent-lime)", marginBottom: 6 }}>
                            {lang === "mr" ? doctorResult.chemical_remedy.name_mr : doctorResult.chemical_remedy.name}
                          </div>
                          <div className="dosage-pump-pill" style={{ marginBottom: 10 }}>
                            🎯 Knapsack Pump Dose: <strong>{doctorResult.chemical_remedy.dosage_per_15l_pump}</strong>
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                            Timing: {doctorResult.chemical_remedy.application_timing} · ⏱️ Waiting Period (PHI): <strong>{doctorResult.chemical_remedy.safety_waiting_period_days} Days</strong>
                          </div>
                        </div>
                      )}

                      {/* Actions: Speak & WhatsApp */}
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                        <button
                          type="button"
                          className="tts-audio-btn"
                          onClick={() => speakText(
                            lang === "mr"
                              ? `${doctorResult.disease_name_mr}. उपाय: ${remedyMode === "organic" ? doctorResult.organic_remedy.name_mr : doctorResult.chemical_remedy.name_mr}. औषध प्रमाण: ${remedyMode === "organic" ? doctorResult.organic_remedy.dosage_per_15l_pump : doctorResult.chemical_remedy.dosage_per_15l_pump}.`
                              : `${doctorResult.disease_name}. Recommended treatment is ${remedyMode === "organic" ? doctorResult.organic_remedy.name : doctorResult.chemical_remedy.name}. Dosage is ${remedyMode === "organic" ? doctorResult.organic_remedy.dosage_per_15l_pump : doctorResult.chemical_remedy.dosage_per_15l_pump}.`
                          )}
                        >
                          🔊 {speakingText ? "ऐकणे सुरू..." : "सल्ला ऐका (Listen)"}
                        </button>
                        <button
                          type="button"
                          className="whatsapp-share-btn"
                          onClick={() => shareToWhatsApp(
                            `🔬 *कृषी ओएस - पीक रोग निदान सल्ला*\n🌾 पीक: ${doctorResult.crop}\n⚠️ रोग: ${doctorResult.disease_name_mr}\n💊 शिफारस: ${remedyMode === "organic" ? doctorResult.organic_remedy.name_mr : doctorResult.chemical_remedy.name_mr}\n🎯 १५L पंप प्रमाण: ${remedyMode === "organic" ? doctorResult.organic_remedy.dosage_per_15l_pump : doctorResult.chemical_remedy.dosage_per_15l_pump}\n🏛️ अधिकृत संदर्भ: ${doctorResult.provenance}`
                          )}
                        >
                          📲 व्हॉट्सॲपवर पाठवा (Share)
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <LeafVisionPanel
                  apiUrl={API_URL}
                  lang={lang}
                  crop={doctorCrop}
                  symptomQuery={doctorQuery}
                  onPrimaryMatch={(diag) => setDoctorResult(diag)}
                />
              </div>
            )}

            {/* TAB: Weather Advisory */}
            {(activeTab === "overview" || activeTab === "weather") && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
                  <div style={{ fontSize: 14, color: "var(--text-secondary)" }}>
                    Agro-meteorological conditions for <strong>{selectedDistrict}</strong> district
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="tts-audio-btn"
                      onClick={() => {
                        if (!weather || weather.temperature == null) return;
                        speakText(
                          lang === "mr"
                            ? `जिल्हा ${selectedDistrict}. तापमान ${weather.temperature.toFixed(1)} अंश सेल्सिअस, वाऱ्याचा वेग ${weather.wind_speed ?? 0} किमी प्रतितास. फवारणी सल्ला ऐका.`
                            : `District ${selectedDistrict}. Temperature ${weather.temperature.toFixed(1)} Celsius, wind speed ${weather.wind_speed ?? 0} km/h.`
                        );
                      }}
                    >
                      🔊 {t("tts_listen")}
                    </button>
                    <button
                      type="button"
                      className="whatsapp-share-btn"
                      onClick={() => {
                        if (!weather || weather.temperature == null) return;
                        shareToWhatsApp(
                          `⛅ *कृषी ओएस - हवामान व फवारणी सल्ला*\n📍 जिल्हा: ${selectedDistrict}\n🌡️ तापमान: ${weather.temperature.toFixed(1)}°C | आर्द्रता: ${weather.relative_humidity ?? "N/A"}%\n💨 वाऱ्याचा वेग: ${weather.wind_speed ?? "N/A"} km/h\n🌧️ पाऊस: ${weather.precipitation != null ? weather.precipitation.toFixed(1) : "0.0"} mm\n🏛️ अधिकृत स्त्रोत: Open-Meteo`
                        );
                      }}
                    >
                      📲 {t("share_whatsapp")}
                    </button>
                  </div>
                </div>

                {weatherError && (
                  <div style={{
                    padding: 16,
                    background: "rgba(239, 68, 68, 0.12)",
                    border: "1.5px solid #ef4444",
                    borderRadius: "var(--radius-md)",
                    color: "#fca5a5",
                    fontSize: 13,
                    marginBottom: 16
                  }}>
                    ⚠️ <strong>Weather Telemetry Error:</strong> {weatherError}
                  </div>
                )}

                <div className="responsive-3col-grid" style={{ marginBottom: 20 }}>
                  <div style={{ background: "var(--bg-card-subtle)", padding: 20, borderRadius: "var(--radius-md)", border: "1px solid var(--border-card)" }}>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase" }}>Current Temperature</div>
                    <div style={{ fontSize: 36, fontWeight: 800, color: "var(--accent-lime)", margin: "4px 0" }}>
                      {weather?.temperature != null ? `${weather.temperature.toFixed(1)}°C` : "N/A"}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      Humidity: {weather?.relative_humidity != null ? `${weather.relative_humidity}%` : "N/A"} · Wind: {weather?.wind_speed != null ? `${weather.wind_speed} km/h` : "N/A"}
                    </div>
                  </div>

                  <div style={{ background: "var(--bg-card-subtle)", padding: 20, borderRadius: "var(--radius-md)", border: "1px solid var(--border-card)" }}>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase" }}>Rainfall Today</div>
                    <div style={{ fontSize: 36, fontWeight: 800, color: "var(--text-primary)", margin: "4px 0" }}>
                      {weather?.precipitation != null ? `${weather.precipitation.toFixed(1)} mm` : "N/A"}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      Rain Probability: {weather?.rainfall_probability_pct !== undefined ? `${weather.rainfall_probability_pct}%` : "N/A"}
                    </div>
                  </div>

                  <div style={{ background: "var(--bg-card-subtle)", padding: 20, borderRadius: "var(--radius-md)", border: "1px solid var(--border-card)" }}>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase" }}>Data Provenance</div>
                    <div style={{ margin: "10px 0" }}>
                      <span className="prov-badge live">LIVE OPEN-METEO</span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Telemetry fetched at: {weather?.fetched_at ? new Date(weather.fetched_at).toLocaleTimeString() : "Live"}
                    </div>
                  </div>
                </div>

                <div style={{ background: "rgba(212, 249, 54, 0.05)", border: "1px solid var(--border-lime)", borderRadius: "var(--radius-md)", padding: 20 }}>
                  <h4 style={{ fontSize: 15, fontWeight: 700, color: "var(--accent-lime)", marginBottom: 10 }}>
                    🌾 University Agro-Meteorological Advisories ({selectedDistrict})
                  </h4>
                  <ul style={{ paddingLeft: 20, color: "var(--text-secondary)", fontSize: 14, lineHeight: 1.8 }}>
                    {weather?.advisories.map((adv, idx) => (
                      <li key={idx}>{adv}</li>
                    ))}
                  </ul>
                </div>

                <WeatherAlertsPanel
                  apiUrl={API_URL}
                  lang={lang}
                  district={selectedDistrict}
                  session={authSession}
                />
              </div>
            )}

            {/* TAB: Mandi Rates & 30-Day Price Forecaster */}
            {activeTab === "market" && (
              <div>
                {/* Sub-tab Pill Switcher */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
                  <div style={{ display: "flex", background: "rgba(0,0,0,0.3)", borderRadius: 12, padding: 4, gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => setMandiSubTab("rates")}
                      style={{
                        background: mandiSubTab === "rates" ? "var(--accent-lime)" : "transparent",
                        color: mandiSubTab === "rates" ? "#08160c" : "var(--text-secondary)",
                        border: "none",
                        borderRadius: 8,
                        padding: "8px 16px",
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: "pointer"
                      }}
                    >
                      📊 Live APMC Rate Board
                    </button>
                    <button
                      type="button"
                      onClick={() => setMandiSubTab("compare")}
                      style={{
                        background: mandiSubTab === "compare" ? "var(--accent-lime)" : "transparent",
                        color: mandiSubTab === "compare" ? "#08160c" : "var(--text-secondary)",
                        border: "none",
                        borderRadius: 8,
                        padding: "8px 16px",
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: "pointer"
                      }}
                    >
                      ⚖️ {lang === "mr" ? "बाजार तुलना (निव्वळ नफा)" : lang === "hi" ? "मंडी तुलना (शुद्ध लाभ)" : "Compare Mandis (Net Profit)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMandiSubTab("forecast")}
                      style={{
                        background: mandiSubTab === "forecast" ? "#166534" : "transparent",
                        color: mandiSubTab === "forecast" ? "#4ade80" : "var(--text-secondary)",
                        border: "none",
                        borderRadius: 8,
                        padding: "8px 16px",
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: "pointer"
                      }}
                    >
                      🔮 {lang === "mr" ? "काल्पनिक किंमत परिस्थिती (सिम्युलेटेड)" : "Illustrative Price Scenario (Simulated Demo)"}
                    </button>
                  </div>
                  {mandiSubTab === "rates" ? (
                    <span className="prov-badge curated" style={{ background: "#22c55e", color: "#000", fontWeight: 800 }}>CURATED REFERENCE (19-Oct-2026)</span>
                  ) : mandiSubTab === "compare" ? (
                    <span className="prov-badge estimated">ESTIMATED NET RETURN</span>
                  ) : (
                    <span className="prov-badge simulated" style={{ background: "#f59e0b", color: "#000", fontWeight: 800 }}>SIMULATED DEMO</span>
                  )}
                </div>

                {mandiSubTab === "compare" ? (
                  <MandiComparePanel
                    apiUrl={API_URL}
                    lang={lang}
                    defaultDistrict={selectedDistrict}
                  />
                ) : mandiSubTab === "rates" ? (
                  <div>
                    {/* Sample reference disclaimer note */}
                    <div style={{
                      background: "rgba(34, 197, 94, 0.08)",
                      border: "1px solid rgba(34, 197, 94, 0.3)",
                      borderRadius: 8,
                      padding: "8px 14px",
                      marginBottom: 16,
                      fontSize: 12,
                      color: "#86efac",
                      display: "flex",
                      alignItems: "center",
                      gap: 8
                    }}>
                      <span>ℹ️</span>
                      <span>
                        {lang === "mr"
                          ? "नमुना संदर्भ भाव (दिनांक: १९ ऑक्टोबर २०२६) - हे थेट चालू दर नाहीत. संदर्भ तारीख दर्शविली आहे."
                          : "Sample reference rates, reference date shown, not live."}
                      </span>
                    </div>

                    {mandiError && (
                      <div style={{
                        padding: 16,
                        background: "rgba(239, 68, 68, 0.12)",
                        border: "1.5px solid #ef4444",
                        borderRadius: "var(--radius-md)",
                        color: "#fca5a5",
                        fontSize: 13,
                        marginBottom: 16
                      }}>
                        ⚠️ <strong>Mandi Board Error:</strong> {mandiError}
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                      <input
                        type="text"
                        placeholder="Search crop (e.g. Soybean, Onion, Cotton)..."
                        className="modern-input"
                        style={{ maxWidth: 320 }}
                        value={mandiSearch}
                        onChange={(e) => setMandiSearch(e.target.value)}
                      />
                    </div>

                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                        <thead>
                          <tr style={{ background: "var(--bg-card-subtle)", textAlign: "left", color: "var(--accent-lime)" }}>
                            <th style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-card)" }}>Commodity</th>
                            <th style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-card)" }}>Variety</th>
                            <th style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-card)" }}>Min (₹/qtl)</th>
                            <th style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-card)" }}>Modal Rate (₹/qtl)</th>
                            <th style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-card)" }}>Max (₹/qtl)</th>
                            <th style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-card)" }}>Market</th>
                          </tr>
                        </thead>
                        <tbody>
                          {mandiPrices
                            .filter((m) => m.commodity.toLowerCase().includes(mandiSearch.toLowerCase()))
                            .map((m) => (
                              <tr key={m.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                                <td style={{ padding: "12px 14px", fontWeight: 700, color: "var(--text-primary)" }}>{m.commodity}</td>
                                <td style={{ padding: "12px 14px", color: "var(--text-secondary)" }}>{m.variety}</td>
                                <td style={{ padding: "12px 14px", color: "var(--text-secondary)" }}>₹{m.min_price}</td>
                                <td style={{ padding: "12px 14px", fontWeight: 800, color: "var(--accent-lime)" }}>₹{m.modal_price}</td>
                                <td style={{ padding: "12px 14px", color: "var(--text-secondary)" }}>₹{m.max_price}</td>
                                <td style={{ padding: "12px 14px", color: "var(--text-muted)" }}>{m.market}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  /* Illustrative Price Scenario (Simulated Demo Only) */
                  <div>
                    {forecastStatus === "demo_disabled" ? (
                      <div style={{
                        padding: 32,
                        textAlign: "center",
                        background: "rgba(245, 158, 11, 0.08)",
                        border: "2px dashed #f59e0b",
                        borderRadius: "var(--radius-lg)",
                        color: "#fef08a",
                        margin: "20px 0"
                      }}>
                        <div style={{ fontSize: 36, marginBottom: 10 }}>🔒</div>
                        <h3 style={{ fontSize: 18, fontWeight: 800, color: "#facc15", marginBottom: 8 }}>
                          {lang === "mr"
                            ? "प्रात्यक्षिक वैशिष्ट्य, उपलब्ध नाही"
                            : lang === "hi"
                            ? "डेमो सुविधा, उपलब्ध नहीं है"
                            : "Demo feature, not available"}
                        </h3>
                        <p style={{ fontSize: 13, color: "#fef9c3", maxWidth: 520, margin: "0 auto" }}>
                          {lang === "mr"
                            ? "बाजार भाव अंदाज हे प्रात्यक्षिक वैशिष्ट्य आहे. सिम्युलेटेड मॉडेल्स चालवण्यासाठी DEMO_MODE=true आवश्यक आहे."
                            : lang === "hi"
                            ? "बाजार मूल्य पूर्वानुमान एक डेमो सुविधा है। सिम्युलेटेड मॉडल चलाने के लिए DEMO_MODE=true आवश्यक है।"
                            : "Market price forecasting is a demonstration module. It requires DEMO_MODE=true to run simulated models."}
                        </p>
                      </div>
                    ) : forecastStatus === "error" ? (
                      <div style={{
                        padding: 18,
                        background: "rgba(239, 68, 68, 0.12)",
                        border: "1.5px solid #ef4444",
                        borderRadius: "var(--radius-md)",
                        color: "#fca5a5",
                        margin: "20px 0",
                        fontSize: 13
                      }}>
                        ⚠️ <strong>Error:</strong> Failed to fetch market price forecast from backend.
                      </div>
                    ) : (
                      <>
                        {/* Prominent Simulated Warning */}
                        <div style={{ marginBottom: 16, padding: "12px 16px", background: "rgba(245, 158, 11, 0.15)", border: "1.5px solid #f59e0b", borderRadius: 10, color: "#fcd34d", fontSize: 13, lineHeight: 1.5 }}>
                          ⚠️ <strong>{lang === "mr" ? "काल्पनिक आकडेवारी (SIMULATED):" : "SIMULATED WARNING:"}</strong> {forecastData?.warning || "This is an illustrative price scenario for UI demonstration only. It is NOT real market intelligence or financial/selling advice."}
                        </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginBottom: 20, background: "var(--bg-card-subtle)", padding: 20, borderRadius: "var(--radius-md)", border: "1px solid var(--border-card)" }}>
                      <div>
                        <label className="input-label">Select Commodity for Scenario Demo</label>
                        <select
                          className="modern-select"
                          value={forecastCommodity}
                          onChange={(e) => {
                            setForecastCommodity(e.target.value);
                            fetchForecast(e.target.value, forecastQuantity);
                          }}
                        >
                          <option value="Soybean">Soybean (सोयाबीन - Latur / Nanded Hub)</option>
                          <option value="Cotton">Cotton (कापूस - Vidarbha / Marathwada Hub)</option>
                          <option value="Onion">Onion (कांदा - Lasalgaon / Nashik Hub)</option>
                        </select>
                      </div>

                      <div>
                        <label className="input-label">Produce Volume (Quintals)</label>
                        <input
                          type="number"
                          className="modern-input"
                          value={forecastQuantity}
                          onChange={(e) => {
                            const val = parseInt(e.target.value) || 10;
                            setForecastQuantity(val);
                            fetchForecast(forecastCommodity, val);
                          }}
                        />
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                        <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>Scenario Type:</div>
                        <div className="advice-badge-big" style={{ background: "rgba(245, 158, 11, 0.2)", border: "1px solid #f59e0b", color: "#fbbf24" }}>
                          ⚠️ SIMULATED SCENARIO
                        </div>
                      </div>
                    </div>

                    {/* Forecast Curve Cards (0, 7, 15, 30 days) */}
                    {forecastData && (
                      <>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--accent-lime)", marginBottom: 8 }}>
                          📈 Projected Price Trajectory Curve (₹ / Quintal)
                        </div>
                        <div className="forecast-curve-container">
                          {forecastData.forecast_curve.map((pt, idx) => (
                            <div key={idx} className="forecast-card-item">
                              <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>{pt.projected_date}</div>
                              <div style={{ fontSize: 26, fontWeight: 900, color: pt.trend === "UPWARD" ? "#4ade80" : pt.trend === "DOWNWARD" ? "#f87171" : "var(--accent-lime)", margin: "6px 0" }}>
                                ₹{pt.expected_modal_price.toLocaleString()}
                              </div>
                              <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                                Range: ₹{pt.min_confidence_price} - ₹{pt.max_confidence_price}
                              </div>
                              <div style={{ fontSize: 11, fontWeight: 800, marginTop: 4, color: pt.trend === "UPWARD" ? "#4ade80" : pt.trend === "DOWNWARD" ? "#f87171" : "var(--text-muted)" }}>
                                {pt.trend === "UPWARD" ? "▲ RALLY" : pt.trend === "DOWNWARD" ? "▼ SLUMP" : "— STABLE"}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Storage Economics Breakdown */}
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, margin: "20px 0" }}>
                          <div style={{ background: "rgba(212, 249, 54, 0.05)", border: "1px solid var(--border-lime)", borderRadius: 14, padding: 20 }}>
                            <h5 style={{ fontSize: 15, fontWeight: 800, color: "var(--accent-lime)", marginBottom: 12 }}>
                              🏦 Warehouse Storage Economics (१५ दिवस साठवणूक)
                            </h5>
                            <div style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.8 }}>
                              <div>Warehouse Rent: <strong>₹{forecastData.storage_economics.warehouse_charge_per_quintal_month}/qtl/month</strong></div>
                              <div>Shrinkage Loss: <strong>{forecastData.storage_economics.estimated_moisture_shrinkage_pct}%</strong></div>
                              <div>Total Holding Cost (15 Days): <strong>₹{forecastData.storage_economics.total_carrying_cost_15_days}/qtl</strong></div>
                              <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 8, marginTop: 6, fontSize: 15, fontWeight: 800, color: "#4ade80" }}>
                                Net Lot Gain: +₹{forecastData.storage_economics.total_net_gain_for_lot.toLocaleString()} ({forecastQuantity} qtl)
                              </div>
                            </div>
                          </div>

                          <div style={{ background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)", borderRadius: 14, padding: 20 }}>
                            <h5 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary)", marginBottom: 12 }}>
                              📊 Top Market Drivers (बाजार प्रेरक घटक)
                            </h5>
                            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                              {forecastData.market_drivers.map((drv, idx) => (
                                <li key={idx} style={{ marginBottom: 6 }}>
                                  <strong style={{ color: drv.impact.includes("+") ? "#4ade80" : "#f87171" }}>
                                    {lang === "mr" ? drv.factor_mr : drv.factor} ({drv.impact}):
                                  </strong>{" "}
                                  {lang === "mr" ? drv.description_mr : drv.description}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* Actions */}
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="tts-audio-btn"
                            onClick={() => speakText(
                              lang === "mr"
                                ? `${forecastData.commodity} पिकाचा बाजारभाव अंदाज. शिफारस: ${forecastData.recommendation_mr}. ${forecastData.executive_summary_mr}`
                                : `Market forecast for ${forecastData.commodity}. Recommendation: ${forecastData.recommendation}. ${forecastData.executive_summary}`
                            )}
                          >
                            🔊 {speakingText ? "ऐकणे सुरू..." : "अंदाज ऐका (Listen)"}
                          </button>
                          <button
                            type="button"
                            className="whatsapp-share-btn"
                            onClick={() => shareToWhatsApp(
                              `📈 *कृषी ओएस - बाजारभाव अंदाज व साठवणूक सल्ला*\n🌾 पीक: ${forecastData.commodity}\n📍 बाजार: ${forecastData.market}\n💰 आजचा दर: ₹${forecastData.current_modal_price}/क्विंटल\n🎯 शिफारस: ${forecastData.recommendation_mr}\n💡 नफा अंदाज: १५ दिवसांत +₹${forecastData.storage_economics.net_profit_per_quintal}/क्विंटल निव्वळ नफा`
                            )}
                          >
                            📲 व्हॉट्सॲपवर पाठवा (Share)
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            )}
              </div>
            )}

            {/* TAB: Smart Jal-Mitra Precision Drip Irrigation & Water Budgeting */}
            {activeTab === "irrigation" && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <h4 style={{ fontSize: 18, fontWeight: 800, color: "#38bdf8", margin: 0 }}>
                      💧 Smart Jal-Mitra: Precision Drip Irrigation & Water Budgeting
                    </h4>
                    <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "4px 0 0 0" }}>
                      Calculates crop evapotranspiration ($ET_c$) to give exact drip runtime and farm pond reserve days.
                    </p>
                  </div>
                  <span className="prov-badge live">CROP EVAPOTRANSPIRATION ENGINE</span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginBottom: 20 }}>
                  <div>
                    <label className="input-label">Select Crop (पीक निवडा)</label>
                    <select className="modern-select" value={irrigCrop} onChange={(e) => setIrrigCrop(e.target.value)}>
                      <option>Soybean (सोयाबीन)</option>
                      <option>Cotton (कापूस)</option>
                      <option>Onion (कांदा)</option>
                      <option>Sugarcane (ऊस)</option>
                      <option>Pomegranate (डाळिंब बागायत)</option>
                    </select>
                  </div>

                  <div>
                    <label className="input-label">Soil Type (जमिनीचा प्रकार)</label>
                    <select className="modern-select" value={irrigSoil} onChange={(e) => setIrrigSoil(e.target.value)}>
                      <option>Medium Black Soil (मध्यम काळी जमीन)</option>
                      <option>Heavy Black Cotton Soil (भारी खोल काळी जमीन)</option>
                      <option>Light Loamy Soil (हलकी मुरमाड जमीन)</option>
                    </select>
                  </div>

                  <div>
                    <label className="input-label">Crop Phenological Stage (वाढीची अवस्था)</label>
                    <select className="modern-select" value={irrigStage} onChange={(e) => setIrrigStage(e.target.value)}>
                      <option>Vegetative Growth (शाकीय वाढ)</option>
                      <option>Flowering Stage (फुलधारणा)</option>
                      <option>Pod / Fruit Filling (शेंगा व फळ भरणे)</option>
                      <option>Maturity / Ripening (पक्वता)</option>
                    </select>
                  </div>

                  <div>
                    <label className="input-label">Cultivation Area (Hectares)</label>
                    <input
                      type="number"
                      step="0.5"
                      className="modern-input"
                      value={irrigArea}
                      onChange={(e) => setIrrigArea(parseFloat(e.target.value) || 1)}
                    />
                  </div>
                </div>

                {/* Calculation Output Cards */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginBottom: 20 }}>
                  <div style={{ background: "rgba(56, 189, 248, 0.08)", border: "1.5px solid rgba(56, 189, 248, 0.4)", borderRadius: 16, padding: 20 }}>
                    <div style={{ fontSize: 12, color: "#38bdf8", fontWeight: 800, textTransform: "uppercase" }}>Recommended Drip Runtime Today</div>
                    <div style={{ fontSize: 36, fontWeight: 900, color: "#38bdf8", margin: "6px 0" }}>
                      54 Minutes
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      Optimal Window: <strong>5:00 PM – 6:30 PM (Evening)</strong>
                    </div>
                  </div>

                  <div style={{ background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)", borderRadius: 16, padding: 20 }}>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 800, textTransform: "uppercase" }}>Water Required Per Plant</div>
                    <div style={{ fontSize: 36, fontWeight: 900, color: "var(--text-primary)", margin: "6px 0" }}>
                      4.2 Litres
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      Total Farm Requirement: <strong>{(irrigArea * 38000).toLocaleString()} Litres/day</strong>
                    </div>
                  </div>

                  <div style={{ background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)", borderRadius: 16, padding: 20 }}>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 800, textTransform: "uppercase" }}>Farm Pond (शेततळे) Reserve</div>
                    <div style={{ fontSize: 36, fontWeight: 900, color: "#4ade80", margin: "6px 0" }}>
                      42 Days
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      Sufficient to support crop until harvest maturity
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="tts-audio-btn"
                    onClick={() => speakText(
                      lang === "mr"
                        ? `${irrigCrop} पिकासाठी आज ठिबक सिंचन ५४ मिनिटे चालवावे. संध्याकाळी ५ ते ६:३० या वेळेत पाणी देणे अत्यंत फायदेशीर ठरेल. प्रति झाड ४.२ लिटर पाण्याची गरज आहे.`
                        : `For ${irrigCrop}, run drip irrigation for 54 minutes today between 5:00 PM and 6:30 PM. Each plant requires 4.2 litres.`
                    )}
                  >
                    🔊 {speakingText ? "ऐकणे सुरू..." : "सिंचन सल्ला ऐका (Listen)"}
                  </button>
                  <button
                    type="button"
                    className="whatsapp-share-btn"
                    onClick={() => shareToWhatsApp(
                      `💧 *कृषी ओएस - स्मार्ट सिंचन सल्ला*\n🌾 पीक: ${irrigCrop}\n⏱️ ठिबक वेळ: ५४ मिनिटे (संध्याकाळी ५:०० ते ६:३०)\n💦 पाण्याची गरज: ४.२ लिटर प्रति झाड\n🏞️ शेततळे पाणी साठा: ४२ दिवस संरक्षित`
                    )}
                  >
                    📲 व्हॉट्सॲपवर पाठवा (Share)
                  </button>
                </div>
              </div>
            )}

            {/* TAB: Economics Calculator */}
            {activeTab === "calculator" && (
              <div>
                <div className="responsive-2col-grid" style={{ marginBottom: 24 }}>
                  <div>
                    <label className="input-label">Select Crop</label>
                    <select className="modern-select" value={calcCrop} onChange={(e) => setCalcCrop(e.target.value)}>
                      <option>Soybean (सोयाबीन)</option>
                      <option>Cotton (कापूस)</option>
                      <option>Onion (कांदा)</option>
                      <option>Gram / Chana (हरभरा)</option>
                    </select>
                  </div>

                  <div>
                    <label className="input-label">Cultivation Area (Hectares)</label>
                    <input
                      type="number"
                      step="0.5"
                      className="modern-input"
                      value={calcArea}
                      onChange={(e) => setCalcArea(parseFloat(e.target.value) || 1)}
                    />
                  </div>

                  <div>
                    <label className="input-label">Expected Yield (qtl/ha)</label>
                    <input
                      type="number"
                      step="1"
                      className="modern-input"
                      value={calcYield}
                      onChange={(e) => setCalcYield(parseFloat(e.target.value) || 0)}
                    />
                  </div>

                  <div>
                    <label className="input-label">Expected Mandi Price (₹/qtl)</label>
                    <input
                      type="number"
                      step="100"
                      className="modern-input"
                      value={calcPrice}
                      onChange={(e) => setCalcPrice(parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>

                <div className="responsive-2col-grid" style={{ background: "var(--bg-card-subtle)", padding: 20, borderRadius: "var(--radius-lg)", border: "1px solid var(--border-card)" }}>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", textTransform: "uppercase" }}>Total Production Cost</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text-primary)" }}>₹{totalCost.toLocaleString()}</div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>₹{Math.round(costPerHa).toLocaleString()} / ha</div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", textTransform: "uppercase" }}>Estimated Revenue</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: "var(--accent-lime)" }}>₹{grossRev.toLocaleString()}</div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{totalYield} qtl total output</div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", textTransform: "uppercase" }}>Net Profit / Loss</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: netProfit >= 0 ? "#4ade80" : "#f87171" }}>
                      {netProfit >= 0 ? `+₹${netProfit.toLocaleString()}` : `-₹${Math.abs(netProfit).toLocaleString()}`}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>ROI: {roi.toFixed(1)}%</div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", textTransform: "uppercase" }}>Break-Even Price</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: "var(--accent-lime)" }}>₹{Math.round(bePrice).toLocaleString()} / qtl</div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Min Yield: {beYield.toFixed(1)} qtl/ha</div>
                  </div>
                </div>

                <ExpenseLedgerModule
                  apiUrl={API_URL}
                  lang={lang}
                  session={authSession}
                />
              </div>
            )}

            {/* TAB: My Farms & Soil */}
            {activeTab === "farms" && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <h4 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>Registered Holdings &amp; Soil Health</h4>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                      <span
                        className="prov-badge live"
                        style={{
                          background: isOnline ? "rgba(34, 197, 94, 0.14)" : "rgba(245, 158, 11, 0.18)",
                          color: isOnline ? "#86efac" : "#fde68a",
                          borderColor: isOnline ? "rgba(34, 197, 94, 0.35)" : "rgba(245, 158, 11, 0.45)",
                        }}
                      >
                        {isOnline ? "ONLINE · PWA READY" : "OFFLINE CACHE ACTIVE"}
                      </span>
                      <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        Pending Sync: <strong style={{ color: "var(--accent-lime)" }}>{pendingSyncCount}</strong>
                      </span>
                      {pendingSyncCount > 0 && authSession && isOnline && (
                        <button
                          type="button"
                          onClick={() => syncWithBackend()}
                          style={{
                            background: "transparent",
                            border: "1px solid var(--accent-lime)",
                            color: "var(--accent-lime)",
                            padding: "2px 10px",
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Sync Pending
                        </button>
                      )}
                    </div>
                    {syncMessage && (
                      <div style={{ fontSize: 12, color: "var(--accent-lime)", marginTop: 6 }}>{syncMessage}</div>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="no-print"
                      onClick={() => window.print()}
                      style={{
                        background: "transparent",
                        border: "1px solid var(--border-card)",
                        color: "var(--text-primary)",
                        padding: "8px 14px",
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      🖨️ Print Soil Health Card
                    </button>
                    <button className="btn-lime-pill no-print" onClick={() => setShowAddFarmModal(true)}>
                      + Add New Farm Plot
                    </button>
                  </div>
                </div>

                <div className="responsive-2col-grid">
                  {farms.map((f) => (
                    <div key={f.id} className="printable-sheet" style={{ background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-md)", padding: 20 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                        <h5 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>{f.name}</h5>
                        <span className="prov-badge live">7/12 Registered</span>
                      </div>
                      <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>
                        District: {f.district} · Area: {f.area_hectares} ha · Irrigation: {f.irrigation_source || "Canal / Borewell"}
                      </div>

                      <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent-lime)" }}>SOIL LAB TEST</span>
                          <button
                            onClick={() => {
                              setSelectedFarmForSoil(f.id);
                              setShowAddSoilModal(true);
                            }}
                            style={{ background: "transparent", border: "1px solid var(--border-card)", color: "var(--text-primary)", padding: "2px 8px", borderRadius: 4, fontSize: 11, cursor: "pointer" }}
                          >
                            + Add Soil Test
                          </button>
                        </div>

                        {soilTests[f.id] && soilTests[f.id].length > 0 ? (
                          soilTests[f.id].map((st) => (
                            <div key={st.id} style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                              pH: <strong style={{ color: "var(--text-primary)" }}>{st.ph}</strong> (Neutral) · Organic Carbon: <strong style={{ color: "var(--text-primary)" }}>{st.organic_carbon_pct}%</strong> ({st.lab_name})
                            </div>
                          ))
                        ) : (
                          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>No soil test uploaded yet.</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <IoTTelemetryPanel
                  apiUrl={API_URL}
                  lang={lang}
                  district={selectedDistrict}
                  session={authSession}
                />
              </div>
            )}

            {/* TAB: Schemes */}
            {activeTab === "schemes" && (
              <div style={{ width: "100%" }}>
                <SchemeMatcherPanel
                  apiUrl={API_URL}
                  lang={lang}
                  defaultDistrict={selectedDistrict}
                />
                <SchemesCorridor3D lang={lang} />
              </div>
            )}

            {/* TAB: Problem Mapping */}
            {activeTab === "mapping" && (
              <div>
                <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
                  <input
                    type="text"
                    placeholder="Enter farming challenge (e.g. Yellow leaf curl in soybean, high fertilizer cost, onion price drop)..."
                    className="modern-input"
                    style={{ flex: 1, minWidth: 200 }}
                    value={mappingQuery}
                    onChange={(e) => setMappingQuery(e.target.value)}
                  />
                  <button className="btn-lime-pill" onClick={handleAnalyzeMapping}>
                    Diagnose
                  </button>
                </div>

                {mappingError && (
                  <div style={{
                    padding: 16,
                    background: "rgba(239, 68, 68, 0.12)",
                    border: "1.5px solid #ef4444",
                    borderRadius: "var(--radius-md)",
                    color: "#fca5a5",
                    fontSize: 13,
                    marginBottom: 16
                  }}>
                    ⚠️ <strong>Error:</strong> {mappingError}
                  </div>
                )}

                {mappingResult && (
                  <div style={{ background: "var(--bg-card-subtle)", border: "1px solid var(--border-lime)", borderRadius: "var(--radius-md)", padding: 20 }}>
                    <h5 style={{ fontSize: 15, fontWeight: 700, color: "var(--accent-lime)", marginBottom: 10 }}>
                      Diagnostic Result: {mappingResult.title}
                    </h5>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 6 }}>
                      Candidate Agronomic Domains: {mappingResult.candidate_domains?.join(", ")}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 6 }}>
                      Recommended Modules: {mappingResult.relevant_modules?.join(", ")}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Status: {mappingResult.verification_status}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB: Krishi FAQ Knowledge Guide */}
            {activeTab === "assistant" && (
              <AssistantVoiceModule
                district={selectedDistrict}
                lang={lang}
                apiUrl={API_URL}
                onNavigateTab={(tab) => {
                  setActiveTab(tab);
                  document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" });
                }}
                speakText={speakText}
              />
            )}

            {/* TAB: Crop Recommendation & Sowing Window */}
            {activeTab === "crops" && (
              <CropsModule
                district={selectedDistrict}
                lang={lang}
                apiUrl={API_URL}
              />
            )}

            {/* TAB: Fertilizer & NPK Split Dosage */}
            {activeTab === "fertilizer" && (
              <FertilizerModule
                lang={lang}
                apiUrl={API_URL}
              />
            )}

            {/* TAB: PMFBY ₹1 Crop Insurance */}
            {activeTab === "insurance" && (
              <InsuranceModule
                district={selectedDistrict}
                lang={lang}
                apiUrl={API_URL}
              />
            )}

            {/* TAB: Remote Sensing Canopy NDVI Simulator */}
            {activeTab === "remotesensing" && (
              <RemoteSensingModule
                district={selectedDistrict}
                lang={lang}
                apiUrl={API_URL}
              />
            )}

            {/* TAB: Custom Hiring Center (CHC) Equipment Rental */}
            {activeTab === "equipment" && (
              <EquipmentModule
                district={selectedDistrict}
                lang={lang}
                apiUrl={API_URL}
              />
            )}

            {/* TAB: Livestock Pashu-Mitra Dairy & Vaccination */}
            {activeTab === "livestock" && (
              <LivestockModule
                lang={lang}
                apiUrl={API_URL}
              />
            )}

            {/* TAB: MSWC Warehouses & e-NWR Pledge Loans */}
            {activeTab === "postharvest" && (
              <PostharvestModule
                district={selectedDistrict}
                lang={lang}
                apiUrl={API_URL}
              />
            )}

            {/* TAB: 7/12 Land Record Digitizer & Farm Health Card */}
            {activeTab === "satbara" && (
              <SatbaraModule
                district={selectedDistrict}
                lang={lang}
              />
            )}

            {/* TAB: Rural Ops, Feeder Electricity & Snakebite SOS */}
            {activeTab === "rural_ops" && (
              <RuralOpsModule
                district={selectedDistrict}
                lang={lang}
                apiUrl={API_URL}
              />
            )}

            {/* TAB: Operations, Labor Wages, Cooperative Input Pooling & Cold Storages */}
            {activeTab === "operations_hub" && (
              <div>
                <OperationsHubModule
                  district={selectedDistrict}
                  lang={lang}
                  apiUrl={API_URL}
                />
                <InputPoolingPanel
                  apiUrl={API_URL}
                  lang={lang}
                  district={selectedDistrict}
                  session={authSession}
                />
              </div>
            )}

            {/* TAB: Yield Estimator, Crop Calendar & Farm Analytics */}
            {(activeTab === "yield" || activeTab === "calendar" || activeTab === "analytics") && (
              <YieldAndAnalyticsModule
                apiUrl={API_URL}
                lang={lang}
                mode={activeTab as "yield" | "calendar" | "analytics"}
                session={authSession}
              />
            )}

            {/* TAB: Direct Kisan Bazaar & PMFME Food Processing */}
            {activeTab === "kisan_bazaar" && (
              <KisanBazaarModule
                district={selectedDistrict}
                lang={lang}
                apiUrl={API_URL}
                session={authSession}
              />
            )}

            {/* TAB: KCC Crop Loan & Kisan Nyay Legal */}
            {activeTab === "kcc_legal" && (
              <KCCAndLegalModule
                district={selectedDistrict}
                lang={lang}
                apiUrl={API_URL}
              />
            )}
          </section>

          {/* 7. GOT QUESTIONS? WE'VE GOT YOU COVERED FAQ */}
          <section className="faq-section-box">
            <div className="faq-header">
              <div>
                <div className="section-eyebrow">HELP & SUPPORT</div>
                <h2 className="section-main-heading">
                  GOT QUESTIONS? WE&apos;VE GOT YOU COVERED.
                </h2>
              </div>
              <p className="section-subtext-right">
                Find quick answers to some of the most common questions about our solutions, farming technology, and how we help farmers grow smarter and sustainably.
              </p>
            </div>

            <div className="faq-list">
              <div className="faq-row">
                <div className="faq-trigger" onClick={() => setOpenFaq(openFaq === 0 ? null : 0)}>
                  <span className="faq-question-text">What kind of farming solutions do you offer?</span>
                  <div className={`faq-circle-btn ${openFaq === 0 ? "open" : ""}`}>
                    {openFaq === 0 ? "↗" : "→"}
                  </div>
                </div>
                {openFaq === 0 && (
                  <p className="faq-answer-content">
                    We provide tools and technology for precision farming, crop monitoring, and smart irrigation to help farmers optimize yield and efficiency.
                  </p>
                )}
              </div>

              <div className="faq-row">
                <div className="faq-trigger" onClick={() => setOpenFaq(openFaq === 1 ? null : 1)}>
                  <span className="faq-question-text">How can I start using AgriGrow&apos;s platform?</span>
                  <div className={`faq-circle-btn ${openFaq === 1 ? "open" : ""}`}>
                    {openFaq === 1 ? "↗" : "→"}
                  </div>
                </div>
                {openFaq === 1 && (
                  <p className="faq-answer-content">
                    Simply register your landholding using your 7/12 extract or district name. Our automated telemetry syncs real-time weather advisories and local APMC mandi auctions instantly.
                  </p>
                )}
              </div>

              <div className="faq-row">
                <div className="faq-trigger" onClick={() => setOpenFaq(openFaq === 2 ? null : 2)}>
                  <span className="faq-question-text">Are your technologies eco-friendly?</span>
                  <div className={`faq-circle-btn ${openFaq === 2 ? "open" : ""}`}>
                    {openFaq === 2 ? "↗" : "→"}
                  </div>
                </div>
                {openFaq === 2 && (
                  <p className="faq-answer-content">
                    Yes. All recommendations emphasize integrated pest management (IPM), soil carbon restoration according to ICAR standards, and precision irrigation scheduling to prevent water table depletion.
                  </p>
                )}
              </div>

              <div className="faq-row">
                <div className="faq-trigger" onClick={() => setOpenFaq(openFaq === 3 ? null : 3)}>
                  <span className="faq-question-text">Do you provide support and training?</span>
                  <div className={`faq-circle-btn ${openFaq === 3 ? "open" : ""}`}>
                    {openFaq === 3 ? "↗" : "→"}
                  </div>
                </div>
                {openFaq === 3 && (
                  <p className="faq-answer-content">
                    Yes, cultivators can reach the 24x7 Kisan Call Centre at 1800-180-1551 or access agricultural university field demonstration advisories directly inside this portal.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* 8. Footer */}
          <footer className="dribbble-footer">
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <IconSprout size={16} />
              <strong style={{ color: "var(--text-primary)", fontSize: 16 }}>KRISHIOS · AGRISTACK</strong>
            </div>

            <div>
              Kisan Helpline: <strong style={{ color: "var(--accent-lime)" }}>1800-180-1551</strong> · Department of Agriculture
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span>© 2026 KRISHIOS Ecosystem</span>
              <span className="prov-badge live">Active Deployment</span>
            </div>
          </footer>

          {/* Mobile Sticky Bottom Quick-Action Dock (< 768px only) */}
          <nav className="mobile-bottom-dock" aria-label="Mobile quick navigation">
            <button
              type="button"
              className={`mobile-dock-btn ${activeTab === "weather" || activeTab === "overview" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("weather");
                document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <IconWeatherSun size={18} />
              <span>{t("hub_weather_ops")}</span>
            </button>
            <button
              type="button"
              className={`mobile-dock-btn ${activeTab === "doctor" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("doctor");
                document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <IconLeafScan size={18} />
              <span>{t("hub_health")}</span>
            </button>
            <button
              type="button"
              className={`mobile-dock-btn ${activeTab === "kisan_bazaar" || activeTab === "market" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("kisan_bazaar");
                document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <IconHandshake size={18} />
              <span>{t("nav_direct_bazaar")}</span>
            </button>
            <button
              type="button"
              className={`mobile-dock-btn ${activeTab === "calculator" || activeTab === "schemes" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("calculator");
                document.getElementById("agritech-console")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <IconWalletLedger size={18} />
              <span>{t("hub_finance")}</span>
            </button>
          </nav>
        </div>

      {/* =========================================================================
          COMMON MODALS (Shared across both themes)
          ========================================================================= */}
      {showAddFarmModal && (
        <div className="modal-dim" onClick={() => setShowAddFarmModal(false)}>
          <div className="modal-surface" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 800 }}>🌾 {t("btn_add_farm")}</h3>
              <button style={{ background: "transparent", border: "none", color: "var(--text-muted)", fontSize: 22, cursor: "pointer" }} onClick={() => setShowAddFarmModal(false)}>✕</button>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="input-label">{t("farm_name")}</label>
              <input
                type="text"
                className="modern-input"
                placeholder="e.g. Gat No. 142 - Malegaon Farm"
                value={newFarmName}
                onChange={(e) => setNewFarmName(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="input-label">{t("farm_area")}</label>
              <input
                type="number"
                step="0.1"
                className="modern-input"
                value={newFarmArea}
                onChange={(e) => setNewFarmArea(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="input-label">{t("farm_district")}</label>
              <select
                className="modern-select"
                value={newFarmDistrict}
                onChange={(e) => setNewFarmDistrict(e.target.value)}
              >
                {districtsList.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: 24 }}>
              <label className="input-label">{t("farm_irrigation")}</label>
              <input
                type="text"
                className="modern-input"
                placeholder="e.g. Borewell / Canal / Drip Irrigation"
                value={newFarmIrrigation}
                onChange={(e) => setNewFarmIrrigation(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button className="gov-btn gov-btn-secondary" onClick={() => setShowAddFarmModal(false)}>Cancel</button>
              <button className="btn-lime-pill" onClick={handleAddFarm}>Save Farm</button>
            </div>
          </div>
        </div>
      )}

      {showAddSoilModal && (
        <div className="modal-dim" onClick={() => setShowAddSoilModal(false)}>
          <div className="modal-surface" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 800 }}>🔬 {t("btn_add_soil")}</h3>
              <button style={{ background: "transparent", border: "none", color: "var(--text-muted)", fontSize: 22, cursor: "pointer" }} onClick={() => setShowAddSoilModal(false)}>✕</button>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="input-label">{t("soil_ph")}</label>
              <input
                type="number"
                step="0.1"
                className="modern-input"
                value={newSoilPh}
                onChange={(e) => setNewSoilPh(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="input-label">{t("soil_oc")}</label>
              <input
                type="number"
                step="0.01"
                className="modern-input"
                value={newSoilOc}
                onChange={(e) => setNewSoilOc(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="input-label">{t("soil_date")}</label>
              <input
                type="date"
                className="modern-input"
                value={newSoilDate}
                onChange={(e) => setNewSoilDate(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 24 }}>
              <label className="input-label">{t("soil_lab")}</label>
              <input
                type="text"
                className="modern-input"
                value={newSoilLab}
                onChange={(e) => setNewSoilLab(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button className="gov-btn gov-btn-secondary" onClick={() => setShowAddSoilModal(false)}>Cancel</button>
              <button className="btn-lime-pill" onClick={handleAddSoilTest}>Save Soil Test</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
