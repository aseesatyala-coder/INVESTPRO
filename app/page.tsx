"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";

type Status = "Pending" | "Approved" | "Rejected";

interface User {
  id: string;
  name: string;
  password: string;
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

  const fetchData = async () => {
    try {
      const { data: bankData } = await supabase.from("admin_settings").select("*").eq("id", 1).single();
      if (bankData) setAdminBank(bankData);

      const { data: usersData } = await supabase.from("users").select("*").order("created_at", { ascending: false });
      if (usersData) setUsers(usersData);

      const { data: ordersData } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
      if (ordersData) setOrders(ordersData);
    } catch (err) {
      console.error("Database connection pending setup:", err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMessage("");

    if (!isRegistering && userIdInput === "admin" && passwordInput === "admin123") {
      await fetchData();
      setView("admin");
      return;
    }

    if (isRegistering) {
      if (!userIdInput || !passwordInput || !nameInput) {
        setAuthMessage("దయచేసి అన్ని వివరాలు నింపండి.");
        return;
      }
      const { error } = await supabase.from("users").insert([
        { id: userIdInput.trim(), name: nameInput, password: passwordInput, status: "Pending" },
      ]);
      if (error) {
        setAuthMessage("ఈ User ID ఇప్పటికే ఉంది లేదా డేటాబేస్ కనెక్ట్ కాలేదు.");
      } else {
        setAuthMessage("రిజిస్ట్రేషన్ పూర్తయింది! అడ్మిన్ అప్రూవ్ చేసిన తర్వాత లాగిన్ అవ్వగలరు.");
        setIsRegistering(false);
        fetchData();
      }
    } else {
      const { data: foundUser } = await supabase
        .from("users")
        .select("*")
        .eq("id", userIdInput.trim())
        .eq("password", passwordInput)
        .single();

      if (!foundUser) {
        setAuthMessage("తప్పు User ID లేదా Password.");
      } else if (foundUser.status === "Pending") {
        setAuthMessage("మీ అకౌంట్ ఇంకా Pending లో ఉంది. అడ్మిన్ అప్రూవల్ కోసం వేచి ఉండండి.");
      } else if (foundUser.status === "Rejected") {
        setAuthMessage("మీ అకౌంట్ అభ్యర్థన తిరస్కరించబడింది (Rejected).");
      } else {
        setCurrentUser(foundUser);
        await fetchData();
        setView("customer");
      }
    }
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !utrNumber || !currentUser) return;

    const newOrder = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: currentUser.id,
      type: "Deposit",
      plan: selectedPlan.name,
      amount: selectedPlan.amount,
      details: `UTR: ${utrNumber}`,
      status: "Pending",
    };

    await supabase.from("orders").insert([newOrder]);
    setSelectedPlan(null);
    setUtrNumber("");
    fetchData();
    alert("డిపాజిట్ రిక్వెస్ట్ పంపబడింది!");
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawAmount || !custBankDetails || !currentUser) return;

    const newOrder = {
      id: `WDR-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: currentUser.id,
      type: "Withdrawal",
      amount: Number(withdrawAmount),
      details: custBankDetails,
      status: "Pending",
    };

    await supabase.from("orders").insert([newOrder]);
    setWithdrawAmount("");
    setCustBankDetails("");
    fetchData();
    alert("విత్‌డ్రా రిక్వెస్ట్ పంపబడింది!");
  };

  const handleSaveBankSettings = async () => {
    await supabase.from("admin_settings").update(adminBank).eq("id", 1);
    alert("బ్యాంక్ వివరాలు అప్‌డేట్ చేయబడ్డాయి!");
  };

  const handleUserStatus = async (id: string, status: Status) => {
    await supabase.from("users").update({ status }).eq("id", id);
    fetchData();
  };

  const handleOrderStatus = async (id: string, status: Status) => {
    await supabase.from("orders").update({ status }).eq("id", id);
    fetchData();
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
              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-sm transition"
            >
              {isRegistering ? "Create ID" : "Login"}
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
                { name: "Starter Plan - ₹10,000", amount: 10000, profit: 500 },
                { name: "Premium Plan - ₹1,00,000", amount: 100000, profit: 5000 },
              ].map((plan) => (
                <div
                  key={plan.amount}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-full">
                      5% Monthly Return
                    </span>
                    <h3 className="text-2xl font-bold mt-3">₹{plan.amount.toLocaleString()}</h3>
                    <p className="text-sm text-slate-400 mt-1">
                      1 నెల తర్వాత లాభం: <strong className="text-white">₹{plan.profit.toLocaleString()}</strong> (మొత్తం: ₹{(plan.amount + plan.profit).toLocaleString()})
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedPlan(plan)}
                    className="mt-5 w-full py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400"
                  >
                    Invest Now
                  </button>
                </div>
              ))}
            </div>
          </section>

          {selectedPlan && (
            <section className="bg-slate-900 border border-emerald-500/50 rounded-xl p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold text-emerald-400">
                  Deposit for {selectedPlan.name}
                </h3>
                <button onClick={() => setSelectedPlan(null)} className="text-xs text-slate-400">
                  Close ✕
                </button>
              </div>
              <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 text-sm space-y-1">
                <p className="text-slate-400 mb-2">కింది అడ్మిన్ బ్యాంక్ ఖాతాకు ₹{selectedPlan.amount.toLocaleString()} పంపండి:</p>
                <p><strong>Bank Name:</strong> {adminBank.bank_name}</p>
                <p><strong>Account Name:</strong> {adminBank.account_name}</p>
                <p><strong>Account Number:</strong> {adminBank.account_number}</p>
                <p><strong>IFSC Code:</strong> {adminBank.ifsc}</p>
                <p><strong>UPI ID:</strong> {adminBank.upi}</p>
              </div>
              <form onSubmit={handleDepositSubmit} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  required
                  placeholder="పేమెంట్ చేశాక UTR / Transaction ID ఎంటర్ చేయండి"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  className="flex-1 p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                />
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400"
                >
                  Submit Deposit
                </button>
              </form>
            </section>
          )}

          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h2 className="text-lg font-semibold mb-4">Withdraw Funds (బ్యాంక్ వివరాలు ఇచ్చి విత్‌డ్రా చేసుకోండి)</h2>
            <form onSubmit={handleWithdrawSubmit} className="grid sm:grid-cols-3 gap-3">
              <input
                type="number"
                required
                placeholder="Amount (₹)"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                type="text"
                required
                placeholder="మీ Bank A/C, IFSC లేదా UPI ID"
                value={custBankDetails}
                onChange={(e) => setCustBankDetails(e.target.value)}
                className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <button
                type="submit"
                className="py-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-semibold text-sm"
              >
                Request Withdrawal
              </button>
            </form>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 overflow-x-auto">
            <h2 className="text-lg font-semibold mb-4">My Order Status (డిపాజిట్ & విత్‌డ్రా స్టేటస్)</h2>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2">Order ID</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Amount</th>
                  <th className="py-2">Details</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {myOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="py-3">{order.id}</td>
                    <td className="py-3">{order.type}</td>
                    <td className="py-3">₹{order.amount.toLocaleString()}</td>
                    <td className="py-3 text-slate-400">{order.details}</td>
                    <td className="py-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs ${
                          order.status === "Approved"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : order.status === "Rejected"
                            ? "bg-red-500/20 text-red-400"
                            : "bg-amber-500/20 text-amber-400"
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex justify-between items-center">
        <h1 className="font-bold text-lg text-amber-400">Admin Control Panel</h1>
        <button
          onClick={() => setView("auth")}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs"
        >
          Logout
        </button>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-8">
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-emerald-400">
              Admin Bank Account Settings
            </h2>
            <button
              onClick={handleSaveBankSettings}
              className="px-4 py-1.5 rounded bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
            >
              Save Bank Details
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-4 text-sm">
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

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 overflow-x-auto">
          <h2 className="text-lg font-semibold mb-4">Customer ID Approvals</h2>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2">User ID</th>
                <th className="py-2">Name</th>
                <th className="py-2">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3">{u.id}</td>
                  <td className="py-3">{u.name}</td>
                  <td className="py-3">{u.status}</td>
                  <td className="py-3 space-x-2">
                    <button
                      onClick={() => handleUserStatus(u.id, "Approved")}
                      className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-xs"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleUserStatus(u.id, "Rejected")}
                      className="px-3 py-1 rounded bg-red-600 hover:bg-red-500 text-xs"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 overflow-x-auto">
          <h2 className="text-lg font-semibold mb-4">Deposits & Withdrawals Management</h2>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2">Order ID</th>
                <th className="py-2">Customer</th>
                <th className="py-2">Type</th>
                <th className="py-2">Amount</th>
                <th className="py-2">UTR / Bank Details</th>
                <th className="py-2">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {orders.map((ord) => (
                <tr key={ord.id}>
                  <td className="py-3">{ord.id}</td>
                  <td className="py-3">{ord.user_id}</td>
                  <td className="py-3">{ord.type}</td>
                  <td className="py-3">₹{ord.amount.toLocaleString()}</td>
                  <td className="py-3 text-slate-400">{ord.details}</td>
                  <td className="py-3">{ord.status}</td>
                  <td className="py-3 space-x-2">
                    <button
                      onClick={() => handleOrderStatus(ord.id, "Approved")}
                      className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-xs"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleOrderStatus(ord.id, "Rejected")}
                      className="px-3 py-1 rounded bg-red-600 hover:bg-red-500 text-xs"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}
