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
