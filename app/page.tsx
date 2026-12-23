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
  withdraw_mode?: string;
}

export default function InvestmentPlatform() {
  const [view, setView] = useState<"auth" | "customer" | "admin">("auth");
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);

  const [userIdInput, setUserIdInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [adminBank, setAdminBank] = useState({
    bank_name: "INDUSLND BANK",
    account_name: "InvestPro Solutions",
    account_number: "100239543306",
    ifsc: "INDB0001418",
    upi: "rockybhai5432@ibl",
    whatsapp_number: "919876543210",
  });

  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [calcAmount, setCalcAmount] = useState("10000");
  const [depositAmount, setDepositAmount] = useState("10000");
  const [utrNumber, setUtrNumber] = useState("");
  const [screenshotData, setScreenshotData] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custBank, setCustBank] = useState<BankInfo>({
    holderName: "",
    bankName: "",
    accountNumber: "",
    ifsc: "",
    upi: "",
  });

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [loadingImage, setLoadingImage] = useState(false);

  useEffect(() => {
    supabase.from("admin_settings").select("*").eq("id", 1).single().then(({ data }) => {
      if (data) setAdminBank((prev) => ({ ...prev, ...data }));
    });
  }, []);

  const fetchCustomerOrders = async (uid: string) => {
    const { data } = await supabase
      .from("orders")
      .select("id, user_id, type, plan, amount, details, bank_info, status, created_at, approved_at, cycle_start_at, is_closed, withdraw_mode")
      .eq("user_id", uid)
      .order("created_at", { ascending: false });
    if (data) setOrders(data as Order[]);
  };

  const fetchAdminData = async () => {
    const { data: uData } = await supabase.from("users").select("*").order("created_at", { ascending: false });
    if (uData) setUsers(uData as User[]);

    const { data: oData } = await supabase
      .from("orders")
      .select("id, user_id, type, plan, amount, details, bank_info, status, created_at, approved_at, cycle_start_at, is_closed, withdraw_mode")
      .order("created_at", { ascending: false })
      .limit(100);
    if (oData) setOrders(oData as Order[]);
  };

  const handleViewScreenshot = async (orderId: string) => {
    setLoadingImage(true);
    const { data } = await supabase.from("orders").select("screenshot_url").eq("id", orderId).single();
    setLoadingImage(false);
    if (data?.screenshot_url) setPreviewImage(data.screenshot_url);
    else alert("స్క్రీన్‌షాట్ అందుబాటులో లేదు.");
  };

  const handleScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 600 / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setScreenshotData(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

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
      const { error } = await supabase.from("users").insert([
        { id: userIdInput.trim(), name: nameInput.trim(), phone: phoneInput.trim(), password: passwordInput, status: "Pending" },
      ]);
      if (error) setAuthMessage("ఈ User ID ఇప్పటికే ఉంది.");
      else {
        setAuthMessage("రిజిస్ట్రేషన్ పూర్తయింది! అడ్మిన్ అప్రూవ్ చేసిన తర్వాత లాగిన్ అవ్వగలరు.");
        setIsRegistering(false);
      }
    } else {
      const { data: u, error } = await supabase
        .from("users")
        .select("*")
        .eq("id", userIdInput.trim())
        .eq("password", passwordInput)
        .single();

      if (error || !u) setAuthMessage("తప్పు User ID లేదా Password.");
      else if (u.status !== "Approved") setAuthMessage(`మీ అకౌంట్ ${u.status} లో ఉంది.`);
      else {
        setCurrentUser(u as User);
        setCustPhone(u.phone || "");
        if (u.saved_bank) setCustBank(u.saved_bank);
        await fetchCustomerOrders(u.id);
        setView("customer");
      }
    }
    setLoading(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setLoading(true);
    const { error } = await supabase.from("users").update({ phone: custPhone, saved_bank: custBank }).eq("id", currentUser.id);
    if (!error) alert("మీ ఫోన్ & బ్యాంక్ వివరాలు సేవ్ చేయబడ్డాయి!");
    setLoading(false);
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(depositAmount);
    if (!amt || !utrNumber || !screenshotData || !currentUser) return alert("అన్ని వివరాలు నింపండి.");
    setLoading(true);
    const { error } = await supabase.from("orders").insert([{
      id: `DEP-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: currentUser.id,
      type: "Deposit",
      plan: `5% Monthly (₹${(amt * 0.05).toLocaleString("en-IN")}/mo)`,
      amount: amt,
      details: `UTR: ${utrNumber}`,
      screenshot_url: screenshotData,
      status: "Pending",
      is_closed: false,
    }]);
    if (!error) {
      await fetchCustomerOrders(currentUser.id);
      setDepositAmount("");
      setUtrNumber("");
      setScreenshotData("");
      alert("డిపాజిట్ పంపబడింది!");
    }
    setLoading(false);
  };

  const handlePlanWithdraw = async (dep: Order, mode: "Interest Only" | "Full Amount") => {
    if (!currentUser) return;
    if (!custBank.holderName || !custBank.accountNumber || !custBank.ifsc || !custPhone) {
      return alert("ముందుగా మీ Bank & Phone వివరాలు సేవ్ చేయండి.");
    }
    const startMs = new Date(dep.cycle_start_at || dep.approved_at || dep.created_at).getTime();
    if ((Date.now() - startMs) / 86400000 < 30 || dep.is_closed) {
      return alert("ఇంకా 30 రోజులు పూర్తి కాలేదు.");
    }
    const interest = Math.round(Number(dep.amount) * 0.05);
    const wAmt = mode === "Interest Only" ? interest : Number(dep.amount) + interest;

    if (!window.confirm(`₹${wAmt.toLocaleString("en-IN")} (${mode}) విత్‌డ్రా చేయాలా?`)) return;
    setLoading(true);

    const upd = mode === "Interest Only" ? { cycle_start_at: new Date().toISOString() } : { is_closed: true };
    await supabase.from("orders").update(upd).eq("id", dep.id);

    await supabase.from("orders").insert([{
      id: `WDR-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: currentUser.id,
      type: "Withdrawal",
      plan: `Ref: ${dep.id} (${mode})`,
      amount: wAmt,
      details: `[${mode}] ${custBank.holderName} | Ph:${custPhone} | ${custBank.bankName} | A/C:${custBank.accountNumber} | IFSC:${custBank.ifsc} | UPI:${custBank.upi}`,
      bank_info: custBank,
      status: "Pending",
      withdraw_mode: mode,
    }]);

    await fetchCustomerOrders(currentUser.id);
    setLoading(false);
    alert("విత్‌డ్రా రిక్వెస్ట్ పంపబడింది!");
  };

  const activeDeposits = orders.filter((o) => o.type === "Deposit" && o.status === "Approved" && !o.is_closed);
  const totalPrincipal = activeDeposits.reduce((s, o) => s + Number(o.amount), 0);
  const matured = activeDeposits.filter((d) => (Date.now() - new Date(d.cycle_start_at || d.approved_at || d.created_at).getTime()) / 86400000 >= 30);
  const readyInterest = matured.reduce((s, d) => s + Math.round(Number(d.amount) * 0.05), 0);

  if (view === "auth") {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="max-w-4xl w-full grid md:grid-cols-2 gap-6 items-center">
          <div className="bg-gradient-to-br from-emerald-950 to-slate-900 border border-emerald-500/30 rounded-2xl p-6">
            <span className="bg-emerald-500/20 text-emerald-400 text-xs font-bold px-3 py-1 rounded-full">★ TRUSTED PLATFORM</span>
            <h1 className="text-3xl font-extrabold mt-4 mb-3">Grow Your Wealth with <span className="text-emerald-400">5% Monthly Returns</span></h1>
            <p className="text-slate-300 text-sm mb-5">ప్రతి 30 రోజులకు ఖచ్చితమైన 5% రాబడి. 30 రోజుల తర్వాత కేవలం వడ్డీ మాత్రమే విత్‌డ్రా చేసుకోవచ్చు లేదా అసలు + వడ్డీ మొత్తం తీసుకోవచ్చు.</p>
            <div className="grid grid-cols-2 gap-3 text-xs">
