"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";

type Status = "Pending" | "Approved" | "Rejected";

interface User {
  id: string;
  name: string;
  password?: string;
  status: Status;
}

interface Order {
  id: string;
  user_id: string;
  type: "Deposit" | "Withdrawal";
  plan?: string;
  amount: number;
  details: string;
  status: Status;
}

export default function InvestmentPlatform() {
  const [view, setView] = useState<"auth" | "customer" | "admin">("auth");
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);

  const [userIdInput, setUserIdInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [adminBank, setAdminBank] = useState({
    bank_name: "HDFC Bank",
    account_name: "InvestPro Solutions",
    account_number: "50200012345678",
    ifsc: "HDFC0001234",
    upi: "invest@okhdfc",
  });

  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const [selectedPlan, setSelectedPlan] = useState<{ name: string; amount: number } | null>(null);
  const [utrNumber, setUtrNumber] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [custBankDetails, setCustBankDetails] = useState("");

  const fetchAllData = async () => {
    const { data: bankData } = await supabase.from("admin_settings").select("*").eq("id", 1).single();
    if (bankData) setAdminBank(bankData);

    const { data: usersData } = await supabase.from("app_users").select("*").order("created_at", { ascending: false });
    if (usersData) setUsers(usersData as User[]);

    const { data: ordersData } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    if (ordersData) setOrders(ordersData as Order[]);
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMessage("");
    setLoading(true);

    if (!isRegistering && userIdInput === "admin" && passwordInput === "admin123") {
      await fetchAllData();
      setView("admin");
      setLoading(false);
      return;
    }

    if (isRegistering) {
      if (!userIdInput || !passwordInput || !nameInput) {
        setAuthMessage("దయచేసి అన్ని వివరాలు నింపండి.");
        setLoading(false);
        return;
      }

      const { error } = await supabase.from("app_users").insert([
        {
          id: userIdInput.trim(),
          name: nameInput.trim(),
          password: passwordInput,
          status: "Pending",
        },
      ]);

      if (error) {
        setAuthMessage(`ఎర్రర్: ${error.message}`);
      } else {
        setAuthMessage("రిజిస్ట్రేషన్ పూర్తయింది! అడ్మిన్ అప్రూవ్ చేసిన తర్వాత లాగిన్ అవ్వగలరు.");
        setIsRegistering(false);
        setUserIdInput("");
        setPasswordInput("");
        setNameInput("");
      }
    } else {
      const { data: foundUser, error } = await supabase
        .from("app_users")
        .select("*")
        .eq("id", userIdInput.trim())
        .eq("password", passwordInput)
        .single();

      if (error || !foundUser) {
        setAuthMessage("తప్పు User ID లేదా Password.");
      } else if (foundUser.status === "Pending") {
        setAuthMessage("మీ అకౌంట్ ఇంకా Pending లో ఉంది. అడ్మిన్ అప్రూవల్ కోసం వేచి ఉండండి.");
      } else if (foundUser.status === "Rejected") {
        setAuthMessage("మీ అకౌంట్ అభ్యర్థన తిరస్కరించబడింది (Rejected).");
      } else {
        setCurrentUser(foundUser as User);
        await fetchAllData();
        setView("customer");
      }
    }
    setLoading(false);
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !utrNumber || !currentUser) return;
    setLoading(true);

    const newOrder = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: currentUser.id,
      type: "Deposit",
      plan: selectedPlan.name,
      amount: selectedPlan.amount,
      details: `UTR: ${utrNumber}`,
      status: "Pending",
    };

    const { error } = await supabase.from("orders").insert([newOrder]);
    if (!error) {
      await fetchAllData();
      setSelectedPlan(null);
      setUtrNumber("");
      alert("డిపాజిట్ రిక్వెస్ట్ పంపబడింది! అడ్మిన్ అప్రూవ్ చేశాక మీ ప్లాన్ యాక్టివ్ అవుతుంది.");
    }
    setLoading(false);
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawAmount || !custBankDetails || !currentUser) return;
    setLoading(true);

    const newOrder = {
      id: `WDR-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: currentUser.id,
      type: "Withdrawal",
      amount: Number(withdrawAmount),
      details: custBankDetails,
      status: "Pending",
    };

    const { error } = await supabase.from("orders").insert([newOrder]);
    if (!error) {
      await fetchAllData();
      setWithdrawAmount("");
      setCustBankDetails("");
      alert("విత్‌డ్రా రిక్వెస్ట్ పంపబడింది!");
    }
    setLoading(false);
  };

  const updateUserStatus = async (id: string, status: Status) => {
    await supabase.from("app_users").update({ status }).eq("id", id);
    await fetchAllData();
  };

  const updateOrderStatus = async (id: string, status: Status) => {
    await supabase.from("orders").update({ status }).eq("id", id);
    await fetchAllData();
  };

  const saveBankDetails = async () => {
    await supabase.from("admin_settings").update(adminBank).eq("id", 1);
    alert("అడ్మిన్ బ్యాంక్ వివరాలు సేవ్ చేయబడ్డాయి!");
  };

  if (view === "auth") {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-emerald-400">InvestPro Portal</h1>
            <p className="text-sm text-slate-400 mt-1">
              {isRegistering ? "కొత్త కస్టమర్ ID క్రియేట్ చేసుకోండి" : "మీ అకౌంట్‌లోకి లాగిన్ అవ్వండి"}
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {isRegistering && (
              <div>
                <label className="text-xs text-slate-400">పూర్తి పేరు (Full Name)</label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                  placeholder="మీ పేరు"
                />
              </div>
            )}

            <div>
              <label className="text-xs text-slate-400">User ID</label>
              <input
                type="text"
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                className="w-full mt-1 p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                placeholder="ఉదా: cust1 లేదా admin"
              />
            </div>

            <div>
              <label className="text-xs text-slate-400">Password</label>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full mt-1 p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-sm transition disabled:opacity-50"
            >
              {loading ? "దయచేసి వేచి ఉండండి..." : isRegistering ? "Create ID" : "Login"}
            </button>
          </form>

          {authMessage && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs text-center">
              {authMessage}
            </div>
          )}

          <div className="text-center text-xs text-slate-400">
            {isRegistering ? "ఇప్పటికే ID ఉందా? " : "కొత్త కస్టమరా? "}
            <button
              onClick={() => {
                setIsRegistering(!isRegistering);
                setAuthMessage("");
              }}
              className="text-emerald-400 underline"
            >
              {isRegistering ? "Login అవ్వండి" : "ID క్రియేట్ చేసుకోండి"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === "customer" && currentUser) {
    const myOrders = orders.filter((o) => o.user_id === currentUser.id);

    return (
      <div className="min-h-screen bg-slate-950 text-white">
        <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex justify-between items-center">
          <div>
            <h1 className="font-bold text-lg text-emerald-400">InvestPro</h1>
            <p className="text-xs text-slate-400">స్వాగతం, {currentUser.name} ({currentUser.id})</p>
          </div>
          <button
            onClick={() => {
              setCurrentUser(null);
              setView("auth");
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs"
          >
            Logout
          </button>
        </header>

        <main className="max-w-5xl mx-auto p-6 space-y-8">
          <section>
            <h2 className="text-xl font-semibold mb-4">Investment Plans (1 Month = 5% Returns)</h2>
            <div className="grid md:grid-cols-2 gap-4">
              {[
