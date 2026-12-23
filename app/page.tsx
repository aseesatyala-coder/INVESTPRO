"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";

type Status = "Pending" | "Approved" | "Rejected" | "Blocked";

interface BankInfo {
  holderName: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  upi: string;
}

interface User {
  id: string;
  name: string;
  phone?: string;
  password?: string;
  status: Status;
  saved_bank?: BankInfo;
}

interface Order {
  id: string;
  user_id: string;
  type: "Deposit" | "Withdrawal";
  plan?: string;
  amount: number;
  details: string;
  screenshot_url?: string;
  bank_info?: BankInfo;
  status: Status;
  created_at: string;
  approved_at?: string;
  cycle_start_at?: string;
  is_closed?: boolean;
  withdraw_mode?: "Interest Only" | "Full Amount";
}

export default function InvestmentPlatform() {
  const [view, setView] = useState<"auth" | "customer" | "admin">("auth");
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);

  // Auth Inputs
  const [userIdInput, setUserIdInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Admin Settings & WhatsApp
  const [adminBank, setAdminBank] = useState({
    bank_name: "INDUSLND BANK",
    account_name: "InvestPro Solutions",
    account_number: "100239543306",
    ifsc: "INDB0001418",
    upi: "rockybhai5432@ibl",
    whatsapp_number: "919876543210",
  });

  // Data States
  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  // Customer States
  const [calcAmount, setCalcAmount] = useState<string>("10000");
  const [depositAmount, setDepositAmount] = useState<string>("10000");
  const [utrNumber, setUtrNumber] = useState("");
  const [screenshotData, setScreenshotData] = useState<string>("");

  // Customer Saved Profile & Bank
  const [custPhone, setCustPhone] = useState("");
  const [custBank, setCustBank] = useState<BankInfo>({
    holderName: "",
    bankName: "",
    accountNumber: "",
    ifsc: "",
    upi: "",
  });

  // Screenshot Modal
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [loadingImage, setLoadingImage] = useState(false);

  // Load Admin Bank & WhatsApp initially (Super Fast)
  useEffect(() => {
    const loadSettings = async () => {
      const { data } = await supabase.from("admin_settings").select("*").eq("id", 1).single();
      if (data) setAdminBank((prev) => ({ ...prev, ...data }));
    };
    loadSettings();
  }, []);

  // Fast Fetch for Customer
  const fetchCustomerOrders = async (uid: string) => {
    const { data } = await supabase
      .from("orders")
      .select("id, user_id, type, plan, amount, details, bank_info, status, created_at, approved_at, cycle_start_at, is_closed, withdraw_mode")
      .eq("user_id", uid)
      .order("created_at", { ascending: false });
    if (data) setOrders(data as Order[]);
  };

  // Fast Fetch for Admin
  const fetchAdminData = async () => {
    const { data: usersData } = await supabase.from("users").select("*").order("created_at", { ascending: false });
    if (usersData) setUsers(usersData as User[]);

    const { data: ordersData } = await supabase
      .from("orders")
      .select("id, user_id, type, plan, amount, details, bank_info, status, created_at, approved_at, cycle_start_at, is_closed, withdraw_mode")
      .order("created_at", { ascending: false })
      .limit(100);
    if (ordersData) setOrders(ordersData as Order[]);
  };

  // Load Single Screenshot on Demand
  const handleViewScreenshot = async (orderId: string) => {
    setLoadingImage(true);
    const { data } = await supabase.from("orders").select("screenshot_url").eq("id", orderId).single();
    setLoadingImage(false);
    if (data?.screenshot_url) {
      setPreviewImage(data.screenshot_url);
    } else {
      alert("ఈ ఆర్డర్‌కు స్క్రీన్‌షాట్ అందుబాటులో లేదు.");
    }
  };

  // Compress Image before upload
  const handleScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxWidth = 600;
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setScreenshotData(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Auth Handler
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMessage("");
    setLoading(true);

    if (!isRegistering && userIdInput.trim() === "20081998" && passwordInput === "Aseervadam123") {
      await fetchAdminData();
      setView("admin");
      setLoading(false);
      return;
    }

    if (isRegistering) {
      if (!userIdInput || !passwordInput || !nameInput || !phoneInput) {
        setAuthMessage("దయచేసి పేరు, ఫోన్ నంబర్, User ID మరియు పాస్‌వర్డ్ నింపండి.");
        setLoading(false);
        return;
      }

      const { error } = await supabase.from("users").insert([
        {
          id: userIdInput.trim(),
          name: nameInput.trim(),
          phone: phoneInput.trim(),
          password: passwordInput,
          status: "Pending",
        },
      ]);

      if (error) {
        setAuthMessage("ఈ User ID ఇప్పటికే ఉంది. వేరే ID ఎంచుకోండి.");
      } else {
        setAuthMessage("రిజిస్ట్రేషన్ పూర్తయింది! అడ్మిన్ అప్రూవ్ చేసిన తర్వాత లాగిన్ అవ్వగలరు.");
        setIsRegistering(false);
        setUserIdInput("");
        setPasswordInput("");
        setNameInput("");
        setPhoneInput("");
      }
    } else {
      const { data: foundUser, error } = await supabase
        .from("users")
        .select("*")
        .eq("id", userIdInput.trim())
        .eq("password", passwordInput)
        .single();

      if (error || !foundUser) {
        setAuthMessage("తప్పు User ID లేదా Password.");
      } else if (foundUser.status === "Blocked") {
        setAuthMessage("మీ అకౌంట్ బ్లాక్ (Blocked) చేయబడింది. అడ్మిన్‌ను సంప్రదించండి.");
      } else if (foundUser.status === "Pending") {
        setAuthMessage("మీ అకౌంట్ ఇంకా Pending లో ఉంది. అడ్మిన్ అప్రూవల్ కోసం వేచి ఉండండి.");
      } else if (foundUser.status === "Rejected") {
        setAuthMessage("మీ అకౌంట్ అభ్యర్థన తిరస్కరించబడింది (Rejected).");
      } else {
        const u = foundUser as User;
        setCurrentUser(u);
        setCustPhone(u.phone || "");
        if (u.saved_bank) setCustBank(u.saved_bank);
        await fetchCustomerOrders(u.id);
        setView("customer");
      }
    }
    setLoading(false);
  };

  // Save Customer Phone & Bank Details
  const handleSaveCustomerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!custPhone || !custBank.holderName || !custBank.accountNumber || !custBank.ifsc) {
      alert("దయచేసి ఫోన్ నంబర్ మరియు పూర్తి బ్యాంక్ వివరాలు నింపండి.");
      return;
    }
    setLoading(true);
    const { error } = await supabase
      .from("users")
      .update({ phone: custPhone, saved_bank: custBank })
      .eq("id", currentUser.id);

    if (!error) {
      setCurrentUser({ ...currentUser, phone: custPhone, saved_bank: custBank });
      alert("మీ ఫోన్ నంబర్ మరియు బ్యాంక్ వివరాలు సురక్షితంగా సేవ్ చేయబడ్డాయి!");
    } else {
      alert("సేవ్ చేయడంలో లోపం జరిగింది: " + error.message);
    }
    setLoading(false);
  };

  // Deposit Submit
  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(depositAmount);
    if (!amt || amt <= 0 || !utrNumber || !screenshotData || !currentUser) {
      alert("దయచేసి అమౌంట్, UTR నంబర్ మరియు పేమెంట్ స్క్రీన్‌షాట్ తప్పనిసరిగా ఇవ్వండి.");
      return;
    }
    setLoading(true);

    const newOrder = {
      id: `DEP-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: currentUser.id,
      type: "Deposit",
      plan: `5% Monthly (₹${(amt * 0.05).toLocaleString("en-IN")}/mo)`,
      amount: amt,
      details: `UTR: ${utrNumber}`,
      screenshot_url: screenshotData,
      status: "Pending",
      is_closed: false,
    };

    const { error } = await supabase.from("orders").insert([newOrder]);
    if (!error) {
      await fetchCustomerOrders(currentUser.id);
      setDepositAmount("");
      setUtrNumber("");
      setScreenshotData("");
      alert("డిపాజిట్ పంపబడింది! అడ్మిన్ అప్రూవ్ చేసిన తేదీ నుండి 30 రోజుల సైకిల్ మొదలవుతుంది.");
    } else {
      alert("ఎర్రర్: " + error.message);
    }
    setLoading(false);
  };

  // STRICT 30-DAY WITHDRAWAL HANDLER
  const handlePlanWithdraw = async (deposit: Order, mode: "Interest Only" | "Full Amount") => {
    if (!currentUser) return;

    if (!custBank.holderName || !custBank.accountNumber || !custBank.ifsc || !custPhone) {
      alert("విత్‌డ్రా చేసే ముందు దయచేసి పైన ఉన్న 'My Bank & Phone Details' సెక్షన్‌లో మీ వివరాలు సేవ్ చేయండి.");
      return;
    }

    const startMs = new Date(deposit.cycle_start_at || deposit.approved_at || deposit.created_at).getTime();
    const daysPassed = (Date.now() - startMs) / (1000 * 60 * 60 * 24);

    if (daysPassed < 30 || deposit.is_closed || deposit.status !== "Approved") {
      alert("ఈ డిపాజిట్‌కు ఇంకా 30 రోజులు పూర్తి కాలేదు. 30 రోజుల తర్వాతే విత్‌డ్రా అవుతుంది.");
      return;
    }

    const interestAmt = Math.round(Number(deposit.amount) * 0.05);
