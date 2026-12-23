"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";

export default function InvestProApp() {
  const [view, setView] = useState<"auth" | "customer" | "admin">("auth");
  const [isReg, setIsReg] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uid, setUid] = useState("");
  const [pwd, setPwd] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState("");
  const [user, setUser] = useState<any>(null);

  const [adminBank, setAdminBank] = useState({
    bank_name: "INDUSLND BANK",
    account_name: "InvestPro Solutions",
    account_number: "100239543306",
    ifsc: "INDB0001418",
    upi: "rockybhai5432@ibl",
    whatsapp_number: "919876543210",
  });

  const [users, setUsers] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [calcAmt, setCalcAmt] = useState("10000");
  const [depAmt, setDepAmt] = useState("10000");
  const [utr, setUtr] = useState("");
  const [imgData, setImgData] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custBank, setCustBank] = useState({ holderName: "", bankName: "", accountNumber: "", ifsc: "", upi: "" });
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  useEffect(() => {
    supabase.from("admin_settings").select("*").eq("id", 1).single().then(({ data }) => {
      if (data) setAdminBank((p) => ({ ...p, ...data }));
    });
  }, []);

  const loadCustomerOrders = async (id: string) => {
    const { data } = await supabase
      .from("orders")
      .select("id, user_id, type, plan, amount, details, bank_info, status, created_at, approved_at, cycle_start_at, is_closed, withdraw_mode")
      .eq("user_id", id)
      .order("created_at", { ascending: false });
    if (data) setOrders(data);
  };

  const loadAdminData = async () => {
    const { data: u } = await supabase.from("users").select("*").order("created_at", { ascending: false });
    if (u) setUsers(u);
    const { data: o } = await supabase
      .from("orders")
      .select("id, user_id, type, plan, amount, details, bank_info, status, created_at, approved_at, cycle_start_at, is_closed, withdraw_mode")
      .order("created_at", { ascending: false })
      .limit(100);
    if (o) setOrders(o);
  };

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

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setLoading(true);
    if (!isReg && uid.trim() === "20081998" && pwd === "Aseervadam123") {
      await loadAdminData();
      setView("admin");
      setLoading(false);
      return;
    }
    if (isReg) {
      const { error } = await supabase.from("users").insert([
        { id: uid.trim(), name: name.trim(), phone: phone.trim(), password: pwd, status: "Pending" },
      ]);
      if (error) setMsg("ఈ User ID ఇప్పటికే ఉంది.");
      else {
        setMsg("రిజిస్ట్రేషన్ పూర్తయింది! అడ్మిన్ అప్రూవ్ చేసిన తర్వాత లాగిన్ అవ్వండి.");
        setIsReg(false);
      }
    } else {
      const { data: u, error } = await supabase.from("users").select("*").eq("id", uid.trim()).eq("password", pwd).single();
      if (error || !u) setMsg("తప్పు User ID లేదా Password.");
      else if (u.status !== "Approved") setMsg(`మీ అకౌంట్ ${u.status} లో ఉంది.`);
      else {
        setUser(u);
        setCustPhone(u.phone || "");
        if (u.saved_bank) setCustBank(u.saved_bank);
        await loadCustomerOrders(u.id);
        setView("customer");
      }
    }
    setLoading(false);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.from("users").update({ phone: custPhone, saved_bank: custBank }).eq("id", user.id);
    setLoading(false);
    if (!error) alert("మీ ఫోన్ & బ్యాంక్ వివరాలు సేవ్ చేయబడ్డాయి!");
  };

  const submitDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(depAmt);
    if (!amt || !utr || !imgData) return alert("అమౌంట్, UTR మరియు స్క్రీన్‌షాట్ తప్పనిసరి.");
    setLoading(true);
    const { error } = await supabase.from("orders").insert([{
      id: `DEP-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: user.id,
      type: "Deposit",
      plan: `5% Monthly (₹${(amt * 0.05).toLocaleString("en-IN")}/mo)`,
      amount: amt,
      details: `UTR: ${utr}`,
      screenshot_url: imgData,
      status: "Pending",
      is_closed: false,
    }]);
    setLoading(false);
    if (!error) {
      setUtr("");
      setImgData("");
      await loadCustomerOrders(user.id);
      alert("డిపాజిట్ పంపబడింది!");
    }
  };

  const handleWithdraw = async (dep: any, mode: "Interest Only" | "Full Amount") => {
    if (!custBank.holderName || !custBank.accountNumber || !custBank.ifsc || !custPhone) {
      return alert("ముందుగా 'My Bank & Phone Details' లో మీ వివరాలు సేవ్ చేయండి.");
    }
    const startMs = new Date(dep.cycle_start_at || dep.approved_at || dep.created_at).getTime();
    if ((Date.now() - startMs) / 86400000 < 30 || dep.is_closed) return alert("ఇంకా 30 రోజులు పూర్తి కాలేదు.");

    const interest = Math.round(Number(dep.amount) * 0.05);
    const wAmt = mode === "Interest Only" ? interest : Number(dep.amount) + interest;
    if (!window.confirm(`₹${wAmt.toLocaleString("en-IN")} (${mode}) విత్‌డ్రా చేయాలా?`)) return;

    setLoading(true);
    const upd = mode === "Interest Only" ? { cycle_start_at: new Date().toISOString() } : { is_closed: true };
    await supabase.from("orders").update(upd).eq("id", dep.id);
    await supabase.from("orders").insert([{
      id: `WDR-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: user.id,
      type: "Withdrawal",
      plan: `Ref: ${dep.id} (${mode})`,
      amount: wAmt,
      details: `[${mode}] ${custBank.holderName} | Ph:${custPhone} | ${custBank.bankName} | A/C:${custBank.accountNumber} | IFSC:${custBank.ifsc} | UPI:${custBank.upi}`,
      bank_info: custBank,
      status: "Pending",
      withdraw_mode: mode,
    }]);
    await loadCustomerOrders(user.id);
    setLoading(false);
    alert("విత్‌డ్రా రిక్వెస్ట్ పంపబడింది!");
  };
  if (view === "auth") {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="max-w-4xl w-full grid md:grid-cols-2 gap-6 items-center">
          <div className="bg-gradient-to-br from-emerald-950 to-slate-900 border border-emerald-500/30 rounded-2xl p-6 space-y-3">
            <span className="bg-emerald-500/20 text-emerald-400 text-xs font-bold px-3 py-1 rounded-full">★ TRUSTED PLATFORM</span>
            <h1 className="text-3xl font-extrabold">Grow Your Wealth with <span className="text-emerald-400">5% Monthly Returns</span></h1>
            <p className="text-slate-300 text-sm">ప్రతి 30 రోజులకు ఖచ్చితమైన 5% నెలవారీ రాబడి. 30 రోజుల తర్వాత కేవలం వడ్డీ మాత్రమే విత్‌డ్రా చేసుకోవచ్చు లేదా అసలు + వడ్డీ మొత్తం తీసుకోవచ్చు.</p>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800"><p className="text-slate-400">Monthly Return</p><p className="text-lg font-bold text-emerald-400">5.0% / 30 Days</p></div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800"><p className="text-slate-400">Payouts</p><p className="text-lg font-bold text-amber-400">Interest / Full</p></div>
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-2xl font-bold text-emerald-400 text-center">InvestPro</h2>
            <p className="text-xs text-slate-400 text-center">{isReg ? "కొత్త కస్టమర్ రిజిస్ట్రేషన్" : "లాగిన్ అవ్వండి"}</p>
            {msg && <p className="bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs p-2.5 rounded text-center">{msg}</p>}
            <form onSubmit={handleAuth} className="space-y-3">
              {isReg && (
                <>
                  <input type="text" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
                  <input type="tel" placeholder="Mobile Number" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
                </>
              )}
              <input type="text" placeholder="User ID" value={uid} onChange={(e) => setUid(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
              <input type="password" placeholder="Password" value={pwd} onChange={(e) => setPwd(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
              <button type="submit" disabled={loading} className="w-full bg-emerald-500 text-slate-950 font-bold py-2.5 rounded-lg text-sm">{loading ? "Please wait..." : isReg ? "Register Now" : "Login"}</button>
            </form>
            <button type="button" onClick={() => setIsReg(!isReg)} className="w-full text-center text-xs text-emerald-400 underline">{isReg ? "ఇప్పటికే అకౌంట్ ఉందా? Login అవ్వండి" : "కొత్త కస్టమరా? Register చేసుకోండి"}</button>
          </div>
        </div>
      </div>
    );
  }
if (view === "customer" && user) {
    const activeDeps = (orders || []).filter((o) => o.type === "Deposit" && o.status === "Approved" && !o.is_closed);
    const totalPrincipal = activeDeps.reduce((s, o) => s + Number(o.amount), 0);
    const maturedDeps = activeDeps.filter((d) => (Date.now() - new Date(d.cycle_start_at || d.approved_at || d.created_at).getTime()) / 86400000 >= 30);
    const readyInterest = maturedDeps.reduce((s, d) => s + Math.round(Number(d.amount) * 0.05), 0);
    const waUrl = "https://wa.me" + (adminBank.whatsapp_number || "").replace(/\D/g, "") + "?text=" + encodeURIComponent("Hello InvestPro, User ID: " + user.id);

    return (
      <div className="min-h-screen bg-slate-950 text-white p-4 pb-20">
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex justify-between items-center">
            <div>
              <h1 className="text-lg font-bold text-emerald-400">InvestPro Customer Panel</h1>
              <p className="text-xs text-slate-400">స్వాగతం, {user.name} (ID: {user.id})</p>
            </div>
            <div className="flex gap-2">
              <a href={waUrl} target="_blank" rel="noreferrer" className="bg-green-600 text-white text-xs font-bold px-3 py-2 rounded-lg">WhatsApp Support</a>
              <button onClick={() => { setUser(null); setView("auth"); }} className="bg-slate-800 text-xs px-3 py-2 rounded-lg">Logout</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Active Principal</p>
              <p className="text-2xl font-bold mt-1">₹{totalPrincipal.toLocaleString("en-IN")}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">5% Monthly Interest</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">+₹{(totalPrincipal * 0.05).toLocaleString("en-IN")}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Ready Interest (30 Days)</p>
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
              <p>Bank: <strong>{adminBank.bank_name}</strong> | Name: <strong>{adminBank.account_name}</strong></p>
              <p>A/C No: <strong>{adminBank.account_number}</strong> | IFSC: <strong>{adminBank.ifsc}</strong></p>
              <p className="text-emerald-400 font-bold">UPI ID: {adminBank.upi}</p>
            </div>
            <form onSubmit={submitDeposit} className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input type="number" placeholder="Deposit Amount" value={depAmt} onChange={(e) => setDepAmt(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
                <input type="text" placeholder="12-digit UTR Number" value={utr} onChange={(e) => setUtr(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
              </div>
              <input type="file" accept="image/*" onChange={handleImage} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs" required />
              <button type="submit" disabled={loading} className="w-full bg-emerald-500 text-slate-950 font-bold py-2.5 rounded-lg text-sm">Submit Deposit &amp; Screenshot</button>
            </form>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-bold text-emerald-400">My Bank &amp; Phone Details (విత్‌డ్రా కోసం)</h2>
            <form onSubmit={saveProfile} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input type="tel" placeholder="Phone Number" value={custPhone} onChange={(e) => setCustPhone(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
              <input type="text" placeholder="Account Holder Name" value={custBank.holderName} onChange={(e) => setCustBank({ ...custBank, holderName: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
              <input type="text" placeholder="Bank Name" value={custBank.bankName} onChange={(e) => setCustBank({ ...custBank, bankName: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
              <input type="text" placeholder="Account Number" value={custBank.accountNumber} onChange={(e) => setCustBank({ ...custBank, accountNumber: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
              <input type="text" placeholder="IFSC Code" value={custBank.ifsc} onChange={(e) => setCustBank({ ...custBank, ifsc: e.target.value.toUpperCase() })} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" required />
              <input type="text" placeholder="UPI ID" value={custBank.upi} onChange={(e) => setCustBank({ ...custBank, upi: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm" />
              <button type="submit" className="md:col-span-3 bg-blue-600 text-white font-bold py-2 rounded-lg text-xs">Save My Bank &amp; Phone Details</button>
            </form>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-bold">Withdraw Funds (30 రోజుల తర్వాత విత్‌డ్రా)</h2>
            <p className="text-xs text-slate-400">కేవలం 5% వడ్డీ మాత్రమే తీసుకుంటే అసలు అలాగే ఉండి మళ్ళీ వడ్డీ వస్తుంది. లేదా మొత్తం (అసలు + వడ్డీ) తీసుకోవచ్చు.</p>
            {activeDeps.map((dep) => {
              const startMs = new Date(dep.cycle_start_at || dep.approved_at || dep.created_at).getTime();
              const daysPassed = (Date.now() - startMs) / 86400000;
              const interest = Math.round(Number(dep.amount) * 0.05);
              return (
                <div key={dep.id} className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <p className="font-bold text-sm">Principal: ₹{Number(dep.amount).toLocaleString("en-IN")} (+₹{interest} Interest)</p>
                    <p className="text-xs text-slate-400">Cycle Start: {new Date(startMs).toLocaleDateString("en-GB")}</p>
                  </div>
                  {daysPassed >= 30 ? (
                    <div className="flex gap-2">
                      <button onClick={() => handleWithdraw(dep, "Interest Only")} className="bg-emerald-500 text-slate-950 font-bold text-xs px-3 py-2 rounded-lg">Withdraw Interest (₹{interest})</button>
                      <button onClick={() => handleWithdraw(dep, "Full Amount")} className="bg-amber-500 text-slate-950 font-bold text-xs px-3 py-2 rounded-lg">Withdraw Full (₹{Number(dep.amount) + interest})</button>
                    </div>
                  ) : (
                    <span className="text-xs text-amber-400 bg-amber-500/10 px-3 py-1 rounded">Locked: ఇంకా {Math.ceil(30 - daysPassed)} రోజులు వేచి ఉండాలి</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
            <h2 className="text-sm font-bold">My Deposits &amp; Withdrawals Status</h2>
            {(orders || []).map((o) => (
              <div key={o.id} className="bg-slate-950 border border-slate-800 p-3 rounded-lg flex justify-between items-center text-xs">
                <div>
                  <p className="font-bold text-sm">{o.type} - ₹{Number(o.amount).toLocaleString("en-IN")}</p>
                  <p className="text-slate-400">{o.details}</p>
                </div>
                <span className={`px-2 py-1 rounded font-bold ${o.status === "Approved" ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-400"}`}>{o.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-4 pb-20">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex justify-between items-center">
          <h1 className="text-lg font-bold text-amber-400">InvestPro Admin Panel</h1>
          <button onClick={() => setView("auth")} className="bg-slate-800 text-xs px-4 py-2 rounded-lg">Logout</button>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-emerald-400">Admin Bank &amp; Customer Care WhatsApp</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input type="text" placeholder="Bank Name" value={adminBank.bank_name} onChange={(e) => setAdminBank({ ...adminBank, bank_name: e.target.value })} className="bg-slate-950 border border-slate-700 p-2.5 rounded-lg" />
            <input type="text" placeholder="Account Name" value={adminBank.account_name} onChange={(e) => setAdminBank({ ...adminBank, account_name: e.target.value })} className="bg-slate-950 border border-slate-700 p-2.5 rounded-lg" />
            <input type="text" placeholder="Account Number" value={adminBank.account_number} onChange={(e) => setAdminBank({ ...adminBank, account_number: e.target.value })} className="bg-slate-950 border border-slate-700 p-2.5 rounded-lg" />
            <input type="text" placeholder="IFSC" value={adminBank.ifsc} onChange={(e) => setAdminBank({ ...adminBank, ifsc: e.target.value })} className="bg-slate-950 border border-slate-700 p-2.5 rounded-lg" />
            <input type="text" placeholder="UPI ID" value={adminBank.upi} onChange={(e) => setAdminBank({ ...adminBank, upi: e.target.value })} className="bg-slate-950 border border-slate-700 p-2.5 rounded-lg" />
            <input type="text" placeholder="WhatsApp (91...)" value={adminBank.whatsapp_number || ""} onChange={(e) => setAdminBank({ ...adminBank, whatsapp_number: e.target.value })} className="bg-slate-950 border border-emerald-500 p-2.5 rounded-lg" />
          </div>
          <button onClick={async () => { await supabase.from("admin_settings").update(adminBank).eq("id", 1); alert("Saved!"); }} className="bg-emerald-500 text-slate-950 font-bold text-xs px-4 py-2 rounded-lg">Save Settings</button>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <h2 className="text-sm font-bold">Orders (Deposits &amp; Withdrawals)</h2>
          {(orders || []).map((o) => (
            <div key={o.id} className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg flex flex-wrap justify-between items-center gap-2 text-xs">
              <div>
                <p className="font-bold text-sm">{o.type} - ₹{Number(o.amount).toLocaleString("en-IN")} (User: {o.user_id})</p>
                <p className="text-slate-400">{o.details}</p>
                <p className="text-slate-500">Status: {o.status}</p>
              </div>
              <div className="flex gap-2">
                {o.type === "Deposit" && (
                  <button onClick={async () => { const { data } = await supabase.from("orders").select("screenshot_url").eq("id", o.id).single(); if (data?.screenshot_url) setPreviewImg(data.screenshot_url); }} className="bg-slate-800 px-3 py-1.5 rounded">Screenshot</button>
                )}
                {o.status === "Pending" && (
                  <>
                    <button onClick={async () => { const now = new Date().toISOString(); await supabase.from("orders").update({ status: "Approved", approved_at: now, cycle_start_at: now }).eq("id", o.id); loadAdminData(); }} className="bg-emerald-500 text-slate-950 font-bold px-3 py-1.5 rounded">Approve</button>
                    <button onClick={async () => { await supabase.from("orders").update({ status: "Rejected" }).eq("id", o.id); loadAdminData(); }} className="bg-red-500 text-white font-bold px-3 py-1.5 rounded">Reject</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
          <h2 className="text-sm font-bold">Users ({(users || []).length})</h2>
          {(users || []).map((u) => (
            <div key={u.id} className="bg-slate-950 border border-slate-800 p-3 rounded-lg flex justify-between items-center text-xs">
              <div>
                <p className="font-bold">{u.name} (ID: {u.id})</p>
                <p className="text-slate-400">Phone: {u.phone || "N/A"} • Status: {u.status}</p>
              </div>
              <div className="flex gap-2">
                {u.status !== "Approved" && <button onClick={async () => { await supabase.from("users").update({ status: "Approved" }).eq("id", u.id); loadAdminData(); }} className="bg-emerald-500 text-slate-950 font-bold px-3 py-1 rounded">Approve</button>}
                {u.status !== "Blocked" && <button onClick={async () => { await supabase.from("users").update({ status: "Blocked" }).eq("id", u.id); loadAdminData(); }} className="bg-red-500 text-white px-3 py-1 rounded">Block</button>}
              </div>
            </div>
          ))}
        </div>

        {previewImg && (
          <div onClick={() => setPreviewImg(null)} className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 p-3 rounded-xl max-w-md w-full">
              <img src={previewImg} alt="Screenshot" className="w-full rounded" />
              <button onClick={() => setPreviewImg(null)} className="mt-2 w-full bg-red-500 text-white font-bold py-2 rounded text-xs">Close</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
