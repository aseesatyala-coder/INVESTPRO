"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";

type Status = "Pending" | "Approved" | "Rejected" | "Blocked";

interface User {
  id: string;
  name: string;
  password?: string;
  status: Status;
}

interface BankInfo {
  holderName: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  upi: string;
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

  const [calcAmount, setCalcAmount] = useState<string>("10000");
  const [depositAmount, setDepositAmount] = useState<string>("10000");
  const [utrNumber, setUtrNumber] = useState("");
  const [screenshotData, setScreenshotData] = useState<string>("");

  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [custBank, setCustBank] = useState<BankInfo>({
    holderName: "",
    bankName: "",
    accountNumber: "",
    ifsc: "",
    upi: "",
  });

  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fetchAllData = async () => {
    const { data: bankData } = await supabase.from("admin_settings").select("*").eq("id", 1).single();
    if (bankData) setAdminBank(bankData);

    const { data: usersData } = await supabase.from("users").select("*").order("created_at", { ascending: false });
    if (usersData) setUsers(usersData as User[]);

    const { data: ordersData } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    if (ordersData) setOrders(ordersData as Order[]);
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxWidth = 700;
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setScreenshotData(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMessage("");
    setLoading(true);

    if (!isRegistering && userIdInput.trim() === "20081998" && passwordInput === "Aseervadam123") {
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

      const { error } = await supabase.from("users").insert([
        {
          id: userIdInput.trim(),
          name: nameInput.trim(),
          password: passwordInput,
          status: "Pending",
        },
      ]);

      if (error) {
        setAuthMessage("ఈ User ID ఇప్పటికే ఉంది. దయచేసి వేరే ID ఎంచుకోండి.");
      } else {
        setAuthMessage("రిజిస్ట్రేషన్ పూర్తయింది! అడ్మిన్ అప్రూవ్ చేసిన తర్వాత లాగిన్ అవ్వగలరు.");
        setIsRegistering(false);
        setUserIdInput("");
        setPasswordInput("");
        setNameInput("");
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
        setCurrentUser(foundUser as User);
        await fetchAllData();
        setView("customer");
      }
    }
    setLoading(false);
  };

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
      plan: `5% Monthly (₹${(amt * 0.05).toLocaleString()}/mo)`,
      amount: amt,
      details: `UTR: ${utrNumber}`,
      screenshot_url: screenshotData,
      status: "Pending",
    };

    const { error } = await supabase.from("orders").insert([newOrder]);
    if (!error) {
      await fetchAllData();
      setDepositAmount("");
      setUtrNumber("");
      setScreenshotData("");
      alert("డిపాజిట్ & స్క్రీన్‌షాట్ పంపబడ్డాయి! అడ్మిన్ అప్రూవ్ చేసిన తర్వాత 30 రోజుల సైకిల్ మొదలవుతుంది.");
    } else {
      alert("ఎర్రర్: " + error.message);
    }
    setLoading(false);
  };

  const getCustomerStats = (userId: string) => {
    const userOrders = orders.filter((o) => o.user_id === userId);
    const approvedDeposits = userOrders.filter((o) => o.type === "Deposit" && o.status === "Approved");
    const nonRejectedWithdrawals = userOrders.filter(
      (o) => o.type === "Withdrawal" && (o.status === "Approved" || o.status === "Pending")
    );

    const totalDeposited = approvedDeposits.reduce((sum, o) => sum + Number(o.amount), 0);
    const monthlyInterest = totalDeposited * 0.05;

    let maturedTotal = 0;
    approvedDeposits.forEach((dep) => {
      const startDate = new Date(dep.approved_at || dep.created_at).getTime();
      const daysPassed = (Date.now() - startDate) / (1000 * 60 * 60 * 24);
      if (daysPassed >= 30) {
        maturedTotal += Number(dep.amount) * 1.05;
      }
    });

    const totalWithdrawnOrPending = nonRejectedWithdrawals.reduce((sum, o) => sum + Number(o.amount), 0);
    const withdrawableBalance = Math.max(0, maturedTotal - totalWithdrawnOrPending);

    return { totalDeposited, monthlyInterest, withdrawableBalance };
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const stats = getCustomerStats(currentUser.id);
    const reqAmt = Number(withdrawAmount);

    if (stats.withdrawableBalance <= 0) {
      alert("మీ అకౌంట్‌లో విత్‌డ్రా చేయడానికి ఫండ్స్ లేవు (డిపాజిట్ చేసిన 30 రోజుల తర్వాతే విత్‌డ్రా అవుతుంది).");
      return;
    }
    if (reqAmt <= 0 || reqAmt > stats.withdrawableBalance) {
      alert(`మీరు గరిష్టంగా ₹${stats.withdrawableBalance.toLocaleString()} మాత్రమే విత్‌డ్రా చేయగలరు.`);
      return;
    }
    if (!custBank.holderName || !custBank.accountNumber || !custBank.ifsc) {
      alert("దయచేసి మీ పూర్తి బ్యాంక్ వివరాలు (Name, A/C No, IFSC) నింపండి.");
      return;
    }

    setLoading(true);
    const summaryText = `${custBank.holderName} | ${custBank.bankName} | A/C: ${custBank.accountNumber} | IFSC: ${custBank.ifsc} | UPI: ${custBank.upi || "N/A"}`;

    const newOrder = {
      id: `WDR-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: currentUser.id,
      type: "Withdrawal",
      amount: reqAmt,
      details: summaryText,
      bank_info: custBank,
      status: "Pending",
    };

    const { error } = await supabase.from("orders").insert([newOrder]);
    if (!error) {
      await fetchAllData();
      setWithdrawAmount("");
      alert("విత్‌డ్రా రిక్వెస్ట్ పంపబడింది!");
    }
    setLoading(false);
  };

  const updateUserStatus = async (id: string, status: Status) => {
    await supabase.from("users").update({ status }).eq("id", id);
    await fetchAllData();
  };

  const updateOrderStatus = async (id: string, status: Status) => {
    const payload: { status: Status; approved_at?: string } = { status };
    if (status === "Approved") {
      payload.approved_at = new Date().toISOString();
    }
    await supabase.from("orders").update(payload).eq("id", id);
    await fetchAllData();
  };

  const saveBankDetails = async () => {
    await supabase.from("admin_settings").update(adminBank).eq("id", 1);
    alert("అడ్మిన్ బ్యాంక్ వివరాలు సేవ్ చేయబడ్డాయి!");
  };

  const copyJoiningLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.origin);
      alert(`Joining Link కాపీ చేయబడింది:\n${window.location.origin}`);
    }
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
                <label className="block text-xs text-slate-400 mb-1">పూర్తి పేరు (Full Name)</label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                  placeholder="మీ పేరు"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">User ID</label>
              <input
                type="text"
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                placeholder="మీ User ID"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Password</label>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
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
              type="button"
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
    const stats = getCustomerStats(currentUser.id);
    const numericCalc = Math.max(0, Number(calcAmount) || 0);
    const calcInterest = numericCalc * 0.05;
    const calcTotal = numericCalc + calcInterest;

    return (
      <div className="min-h-screen bg-slate-950 text-white">
        <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex justify-between items-center">
          <div>
            <h1 className="font-bold text-lg text-emerald-400">InvestPro Customer Panel</h1>
            <p className="text-xs text-slate-400">
              స్వాగతం, {currentUser.name} (ID: {currentUser.id})
            </p>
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
          <section className="grid sm:grid-cols-3 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-400">మొత్తం డిపాజిట్ (Total Deposited)</p>
              <p className="text-2xl font-bold text-white mt-1">₹{stats.totalDeposited.toLocaleString()}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-400">నెలవారీ వడ్డీ (5% Monthly Interest)</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">+₹{stats.monthlyInterest.toLocaleString()}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-400">విత్‌డ్రా బ్యాలెన్స్ (After 30 Days)</p>
              <p className="text-2xl font-bold text-blue-400 mt-1">₹{stats.withdrawableBalance.toLocaleString()}</p>
            </div>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-lg font-semibold text-emerald-400">
                5% Monthly Returns Calculator (ఎంత పెడితే ఎంత వస్తుందో చూడండి)
              </h2>
              <div className="flex gap-2">
                {[10000, 50000, 100000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setCalcAmount(String(preset));
                      setDepositAmount(String(preset));
                    }}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-emerald-300"
                  >
                    ₹{preset.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 items-center">
              <div>
                <label className="block text-xs text-slate-400 mb-1">మీరు పెట్టే అమౌంట్ (₹)</label>
                <input
                  type="number"
                  value={calcAmount}
                  onChange={(e) => {
                    setCalcAmount(e.target.value);
                    setDepositAmount(e.target.value);
                  }}
                  placeholder="ఉదా: 10000"
                  className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm font-bold"
                />
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                <p className="text-xs text-slate-400">30 రోజులకు 5% వడ్డీ</p>
                <p className="text-lg font-bold text-emerald-400">+₹{calcInterest.toLocaleString()}</p>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                <p className="text-xs text-slate-400">30 రోజుల తర్వాత మొత్తం</p>
                <p className="text-lg font-bold text-white">₹{calcTotal.toLocaleString()}</p>
              </div>
            </div>
          </section>

          <section className="bg-slate-900 border border-emerald-500/40 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-emerald-400">
              Deposit Funds & Upload Payment Screenshot
            </h2>
            <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 grid sm:grid-cols-2 gap-2 text-sm">
              <p className="sm:col-span-2 text-amber-400 text-xs font-semibold mb-1">
                కింది అడ్మిన్ బ్యాంక్ ఖాతాకు డబ్బు పంపి స్క్రీన్‌షాట్ అప్‌లోడ్ చేయండి:
              </p>
              <p><span className="text-slate-400">Bank Name:</span> {adminBank.bank_name}</p>
              <p><span className="text-slate-400">Account Name:</span> {adminBank.account_name}</p>
              <p><span className="text-slate-400">Account Number:</span> {adminBank.account_number}</p>
              <p><span className="text-slate-400">IFSC Code:</span> {adminBank.ifsc}</p>
              <p className="sm:col-span-2">
                <span className="text-slate-400">UPI ID:</span>{" "}
                <strong className="text-emerald-400">{adminBank.upi}</strong>
              </p>
            </div>

            <form onSubmit={handleDepositSubmit} className="grid sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs text-slate-400 mb-1">డిపాజిట్ చేసిన అమౌంట్ (₹)</label>
                <input
                  type="number"
                  required
                  min={100}
                  placeholder="ఉదా: 10000"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">UTR / Transaction ID</label>
                <input
                  type="text"
                  required
                  placeholder="12-అంకెల UTR నంబర్"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Upload Payment Screenshot</label>
                <input
                  type="file"
                  accept="image/*"
                  required
                  onChange={handleScreenshotUpload}
                  className="w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-xs"
                />
              </div>
              {screenshotData && (
                <div className="sm:col-span-3">
                  <img src={screenshotData} alt="Preview" className="h-24 rounded border border-slate-700" />
                </div>
              )}
              <button
                type="submit"
                disabled={loading}
                className="sm:col-span-3 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm"
              >
                {loading ? "అప్‌లోడ్ అవుతోంది..." : "Submit Deposit & Screenshot"}
              </button>
            </form>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">Withdraw Funds (30 రోజుల తర్వాత విత్‌డ్రా)</h2>
              <span className="text-xs px-2.5 py-1 rounded bg-blue-500/20 text-blue-300">
                Available: ₹{stats.withdrawableBalance.toLocaleString()}
              </span>
            </div>

            {stats.withdrawableBalance <= 0 ? (
              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400">
                ప్రస్తుతం మీ అకౌంట్‌లో విత్‌డ్రా చేయడానికి ఫండ్స్ లేవు. మీరు డిపాజిట్ అప్రూవ్ అయిన తేదీ నుండి{" "}
                <strong className="text-white">30 రోజులు</strong> పూర్తయిన తర్వాత ప్రిన్సిపల్ + 5% వడ్డీ ఇక్కడ విత్‌డ్రా చేసుకోవచ్చు.
              </div>
            ) : (
              <form onSubmit={handleWithdrawSubmit} className="grid sm:grid-cols-3 gap-3">
                <input
                  type="number"
                  required
                  max={stats.withdrawableBalance}
                  placeholder={`Amount (Max ₹${stats.withdrawableBalance})`}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Account Holder Name"
                  value={custBank.holderName}
                  onChange={(e) => setCustBank({ ...custBank, holderName: e.target.value })}
                  className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Bank Name"
                  value={custBank.bankName}
                  onChange={(e) => setCustBank({ ...custBank, bankName: e.target.value })}
                  className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Account Number"
                  value={custBank.accountNumber}
                  onChange={(e) => setCustBank({ ...custBank, accountNumber: e.target.value })}
                  className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="IFSC Code"
                  value={custBank.ifsc}
                  onChange={(e) => setCustBank({ ...custBank, ifsc: e.target.value })}
                  className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                />
                <input
                  type="text"
                  placeholder="UPI ID (Optional)"
                  value={custBank.upi}
                  onChange={(e) => setCustBank({ ...custBank, upi: e.target.value })}
                  className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="sm:col-span-3 py-2.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white font-semibold text-sm"
                >
                  Request Withdrawal
                </button>
              </form>
            )}
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-semibold mb-2">My Deposits & Withdrawals Status</h2>
            {myOrders.length === 0 ? (
              <p className="text-xs text-slate-400">ఇంకా ఎటువంటి డిపాజిట్ లేదా విత్‌డ్రా ఆర్డర్లు లేవు.</p>
            ) : (
              <div className="space-y-3">
                {myOrders.map((order) => {
                  let maturityNote = order.details;
                  if (order.type === "Deposit" && order.status === "Approved") {
                    const start = new Date(order.approved_at || order.created_at).getTime();
                    const daysPassed = Math.floor((Date.now() - start) / (1000 * 60 * 60 * 24));
                    const daysLeft = Math.max(0, 30 - daysPassed);
                    const returnAmt = Number(order.amount) * 1.05;
                    maturityNote =
                      daysLeft === 0
                        ? `Ready to Withdraw: ₹${returnAmt.toLocaleString()}`
                        : `${daysLeft} రోజుల్లో ₹${returnAmt.toLocaleString()} విత్‌డ్రా అవుతుంది`;
                  }
                  return (
                    <div
                      key={order.id}
                      className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-wrap justify-between items-center gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold">
                          {order.type} — ₹{Number(order.amount).toLocaleString()}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            ({new Date(order.created_at).toLocaleDateString("en-IN")})
                          </span>
                        </p>
                        <p className="text-xs text-slate-300">{maturityNote}</p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded text-xs font-medium ${
                          order.status === "Approved"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : order.status === "Rejected"
                            ? "bg-red-500/20 text-red-400"
                            : "bg-amber-500/20 text-amber-400"
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex flex-wrap justify-between items-center gap-3">
        <h1 className="font-bold text-lg text-amber-400">Admin Control Panel</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={copyJoiningLink}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 text-xs font-medium"
          >
            Copy Joining Link
          </button>
          <button
            onClick={() => setView("auth")}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-8">
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-emerald-400">Admin Bank Account Settings</h2>
            <button
              onClick={saveBankDetails}
              className="px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs"
            >
              Save Bank Details
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            <input
              value={adminBank.bank_name}
              onChange={(e) => setAdminBank({ ...adminBank, bank_name: e.target.value })}
              placeholder="Bank Name"
              className="p-2.5 rounded bg-slate-800 border border-slate-700"
            />
            <input
              value={adminBank.account_name}
              onChange={(e) => setAdminBank({ ...adminBank, account_name: e.target.value })}
              placeholder="Account Holder Name"
              className="p-2.5 rounded bg-slate-800 border border-slate-700"
            />
            <input
              value={adminBank.account_number}
              onChange={(e) => setAdminBank({ ...adminBank, account_number: e.target.value })}
              placeholder="Account Number"
              className="p-2.5 rounded bg-slate-800 border border-slate-700"
            />
            <input
              value={adminBank.ifsc}
              onChange={(e) => setAdminBank({ ...adminBank, ifsc: e.target.value })}
              placeholder="IFSC Code"
              className="p-2.5 rounded bg-slate-800 border border-slate-700"
            />
            <input
              value={adminBank.upi}
              onChange={(e) => setAdminBank({ ...adminBank, upi: e.target.value })}
              placeholder="UPI ID"
              className="p-2.5 rounded bg-slate-800 border border-slate-700"
            />
          </div>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
          <h2 className="text-lg font-semibold mb-2">Customer ID Management (Approve / Reject / Block Fake IDs)</h2>
          <div className="space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-wrap justify-between items-center gap-3"
              >
                <div>
                  <span className="font-mono text-sm font-semibold">{u.id}</span> —{" "}
                  <span className="text-sm">{u.name}</span>
                  <span
                    className={`ml-2 px-2 py-0.5 rounded text-xs ${
                      u.status === "Blocked"
                        ? "bg-red-500/20 text-red-400 font-bold"
                        : u.status === "Approved"
                        ? "bg-emerald-500/20 text-emerald-400"
                        : "bg-amber-500/20 text-amber-400"
                    }`}
                  >
                    {u.status}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => updateUserStatus(u.id, "Approved")}
                    className="px-2.5 py-1 rounded bg-emerald-600 text-xs"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => updateUserStatus(u.id, "Rejected")}
                    className="px-2.5 py-1 rounded bg-slate-700 text-xs"
                  >
                    Reject
                  </button>
                  <button
                    onClick={() => updateUserStatus(u.id, "Blocked")}
                    className="px-2.5 py-1 rounded bg-red-600 font-semibold text-xs"
                  >
                    Block ID
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
          <h2 className="text-lg font-semibold mb-2">Deposits & Withdrawals (Date, Screenshot & Bank Info)</h2>
          {orders.length === 0 ? (
            <p className="text-xs text-slate-400">ఇంకా ఎటువంటి డిపాజిట్ లేదా విత్‌డ్రా రిక్వెస్ట్‌లు రాలేదు.</p>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-wrap justify-between items-start gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <p className="text-sm font-semibold">
                      Customer: <span className="font-mono text-emerald-400">{ord.user_id}</span> | {ord.type} — ₹
                      {Number(ord.amount).toLocaleString()}
                    </p>
                    <p className="text-slate-400">
                      Date: {new Date(ord.created_at).toLocaleString("en-IN")} | Status: <strong>{ord.status}</strong>
                    </p>
                    {ord.type === "Withdrawal" && ord.bank_info ? (
                      <div className="mt-2 p-2.5 rounded bg-slate-900 border border-slate-800 space-y-0.5 text-slate-200">
                        <p>Name: <strong>{ord.bank_info.holderName}</strong> | Bank: <strong>{ord.bank_info.bankName}</strong></p>
                        <p>A/C No: <strong>{ord.bank_info.accountNumber}</strong> | IFSC: <strong>{ord.bank_info.ifsc}</strong></p>
                        {ord.bank_info.upi && <p>UPI: <strong>{ord.bank_info.upi}</strong></p>}
                      </div>
                    ) : (
                      <p className="text-slate-300 mt-1">{ord.details}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ord.screenshot_url && (
                      <button
                        onClick={() => setPreviewImage(ord.screenshot_url || null)}
                        className="px-2.5 py-1.5 rounded bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs"
                      >
                        View Screenshot
                      </button>
                    )}
                    <button
                      onClick={() => updateOrderStatus(ord.id, "Approved")}
                      className="px-2.5 py-1.5 rounded bg-emerald-600 text-xs"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => updateOrderStatus(ord.id, "Rejected")}
                      className="px-2.5 py-1.5 rounded bg-slate-700 text-xs"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => updateUserStatus(ord.user_id, "Blocked")}
                      className="px-2.5 py-1.5 rounded bg-red-600 text-xs"
                    >
                      Block User
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"
        >
          <div
            className="bg-slate-900 p-4 rounded-xl border border-slate-700 max-w-lg w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-semibold">Payment Screenshot</h3>
              <button onClick={() => setPreviewImage(null)} className="text-xs text-slate-400">
                Close ✕
              </button>
            </div>
            <img src={previewImage} alt="Payment Proof" className="w-full rounded-lg max-h-[70vh] object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
