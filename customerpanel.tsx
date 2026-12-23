"use client";
import React, { useState } from "react";
import { supabase } from "../lib/supabaseClient";

export default function CustomerPanel({ user, adminBank, orders, refreshOrders, onLogout }: any) {
  const [calcAmt, setCalcAmt] = useState("10000");
  const [depAmt, setDepAmt] = useState("10000");
  const [utr, setUtr] = useState("");
  const [imgData, setImgData] = useState("");
  const [loading, setLoading] = useState(false);

  const [phone, setPhone] = useState(user.phone || "");
  const [bank, setBank] = useState(
    user.saved_bank || { holderName: "", bankName: "", accountNumber: "", ifsc: "", upi: "" }
  );

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        setImgData(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.from("users").update({ phone, saved_bank: bank }).eq("id", user.id);
    setLoading(false);
    if (!error) alert("మీ ఫోన్ నంబర్ మరియు బ్యాంక్ వివరాలు సేవ్ చేయబడ్డాయి!");
  };

  const submitDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(depAmt);
    if (!amt || !utr || !imgData) return alert("అమౌంట్, UTR మరియు స్క్రీన్‌షాట్ తప్పనిసరి.");
    setLoading(true);
    const { error } = await supabase.from("orders").insert([
      {
        id: `DEP-${Math.floor(1000 + Math.random() * 9000)}`,
        user_id: user.id,
        type: "Deposit",
        plan: `5% Monthly (₹${(amt * 0.05).toLocaleString("en-IN")}/mo)`,
        amount: amt,
        details: `UTR: ${utr}`,
        screenshot_url: imgData,
        status: "Pending",
        is_closed: false,
      },
    ]);
    setLoading(false);
    if (!error) {
      setUtr("");
      setImgData("");
      await refreshOrders();
      alert("డిపాజిట్ పంపబడింది!");
    }
  };

  const handleWithdraw = async (dep: any, mode: "Interest Only" | "Full Amount") => {
    if (!bank.holderName || !bank.accountNumber || !bank.ifsc || !phone) {
      return alert("ముందుగా 'My Bank & Phone Details' లో మీ వివరాలు సేవ్ చేయండి.");
    }
    const startMs = new Date(dep.cycle_start_at || dep.approved_at || dep.created_at).getTime();
    if ((Date.now() - startMs) / 86400000 < 30 || dep.is_closed) {
      return alert("ఇంకా 30 రోజులు పూర్తి కాలేదు.");
    }

    const interest = Math.round(Number(dep.amount) * 0.05);
    const wAmt = mode === "Interest Only" ? interest : Number(dep.amount) + interest;

    if (!window.confirm(`₹${wAmt.toLocaleString("en-IN")} (${mode}) విత్‌డ్రా చేయాలా?`)) return;
    setLoading(true);

    const updateData = mode === "Interest Only" ? { cycle_start_at: new Date().toISOString() } : { is_closed: true };
    await supabase.from("orders").update(updateData).eq("id", dep.id);

    await supabase.from("orders").insert([
      {
        id: `WDR-${Math.floor(1000 + Math.random() * 9000)}`,
        user_id: user.id,
        type: "Withdrawal",
        plan: `Ref: ${dep.id} (${mode})`,
        amount: wAmt,
        details: `[${mode}] ${bank.holderName} | Ph:${phone} | ${bank.bankName} | A/C:${bank.accountNumber} | IFSC:${bank.ifsc} | UPI:${bank.upi}`,
        bank_info: bank,
        status: "Pending",
        withdraw_mode: mode,
      },
    ]);

    await refreshOrders();
    setLoading(false);
    alert("విత్‌డ్రా రిక్వెస్ట్ పంపబడింది!");
  };

  const activeDeps = orders.filter((o: any) => o.type === "Deposit" && o.status === "Approved" && !o.is_closed);
  const totalPrincipal = activeDeps.reduce((s: number, o: any) => s + Number(o.amount), 0);
  const maturedDeps = activeDeps.filter(
    (d: any) => (Date.now() - new Date(d.cycle_start_at || d.approved_at || d.created_at).getTime()) / 86400000 >= 30
  );
  const readyInterest = maturedDeps.reduce((s: number, d: any) => s + Math.round(Number(d.amount) * 0.05), 0);
  const waNum = (adminBank.whatsapp_number || "919876543210").replace(/\D/g, "");
  const waUrl = `https://wa.me{waNum}?text=${encodeURIComponent(`Hello InvestPro, User ID: ${user.id} (${user.name})`)}`;

  return (
    <div className="min-h-screen bg-slate-950 text-white p-4 pb-20">
      <div className="max-w-4xl mx-auto space-y-5">
        <header className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex justify-between items-center">
          <div>
            <h1 className="text-lg font-bold text-emerald-400">InvestPro Customer Panel</h1>
            <p className="text-xs text-slate-400">స్వాగతం, {user.name} (ID: {user.id})</p>
          </div>
          <div className="flex gap-2">
            <a href={waUrl} target="_blank" rel="noreferrer" className="bg-green-600 text-white text-xs font-bold px-3 py-2 rounded-lg">
              WhatsApp Support
            </a>
            <button onClick={onLogout} className="bg-slate-800 text-xs px-3 py-2 rounded-lg">Logout</button>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400">యాక్టివ్ డిపాజిట్ (Principal)</p>
            <p className="text-2xl font-bold mt-1">₹{totalPrincipal.toLocaleString("en-IN")}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400">5% నెలవారీ వడ్డీ</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">+₹{(totalPrincipal * 0.05).toLocaleString("en-IN")}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400">విత్‌డ్రాకు సిద్ధంగా ఉన్న వడ్డీ (30 Days)</p>
            <p className="text-2xl font-bold text-amber-400 mt-1">₹{readyInterest.toLocaleString("en-IN")}</p>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-bold">5% Monthly Returns Calculator</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input type="number" value={calcAmt} onChange={(e) => setCalcAmt(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" />
            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-xs">
              30 రోజులకు వడ్డీ: <strong className="text-emerald-400 text-base">+₹{((Number(calcAmt) || 0) * 0.05).toLocaleString("en-IN")}</strong>
            </div>
            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-xs">
              మొత్తం: <strong className="text-white text-base">₹{((Number(calcAmt) || 0) * 1.05).toLocaleString("en-IN")}</strong>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-bold">Deposit Funds &amp; Upload Screenshot</h2>
          <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg text-xs space-y-1">
            <p className="text-amber-400 font-bold mb-1">కింది అడ్మిన్ బ్యాంక్ ఖాతాకు డబ్బు పంపండి:</p>
            <p>Bank Name: <strong>{adminBank.bank_name}</strong> | Account Name: <strong>{adminBank.account_name}</strong></p>
            <p>Account Number: <strong>{adminBank.account_number}</strong> | IFSC: <strong>{adminBank.ifsc}</strong></p>
            <p className="text-emerald-400 font-bold">UPI ID: {adminBank.upi}</p>
          </div>
          <form onSubmit={submitDeposit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input type="number" placeholder="Deposit Amount (₹)" value={depAmt} onChange={(e) => setDepAmt(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
              <input type="text" placeholder="12-digit UTR Number" value={utr} onChange={(e) => setUtr(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
            </div>
            <input type="file" accept="image/*" onChange={handleImage} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs" required />
            <button type="submit" disabled={loading} className="w-full bg-emerald-500 text-slate-950 font-bold py-2.5 rounded-lg text-sm">
              {loading ? "Submitting..." : "Submit Deposit & Screenshot"}
            </button>
          </form>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-emerald-400">My Bank &amp; Phone Details (విత్‌డ్రా కోసం)</h2>
          <form onSubmit={saveProfile} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input type="tel" placeholder="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
            <input type="text" placeholder="Account Holder Name" value={bank.holderName} onChange={(e) => setBank({ ...bank, holderName: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
