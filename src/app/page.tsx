"use client";

import { useState, useEffect, useRef } from "react";

// Types
interface Denomination {
  value: number;
  label: string;
  type: "coin" | "paper";
}

interface WalletItem {
  denomination: number;
  count: number;
}

interface Transaction {
  id: string;
  itemName: string;
  quantity: number | null;
  cost: number;
  total: number;
  date: string;
}

const DENOMINATIONS: Denomination[] = [
  { value: 0.25, label: "25 Pt", type: "coin" },
  { value: 0.5, label: "50 Pt", type: "coin" },
  { value: 1, label: "100 Pt", type: "coin" },
  { value: 1, label: "1 EGP", type: "paper" },
  { value: 5, label: "5 EGP", type: "paper" },
  { value: 10, label: "10 EGP", type: "paper" },
  { value: 20, label: "20 EGP", type: "paper" },
  { value: 50, label: "50 EGP", type: "paper" },
  { value: 100, label: "100 EGP", type: "paper" },
  { value: 200, label: "200 EGP", type: "paper" },
];

// Initialize wallet from localStorage or default
const initializeWallet = (): WalletItem[] => {
  if (typeof window === "undefined") {
    return DENOMINATIONS.map((d) => ({ denomination: d.value, count: 0 }));
  }
  try {
    const saved = localStorage.getItem("wallet");
    return saved ? JSON.parse(saved) : DENOMINATIONS.map((d) => ({ denomination: d.value, count: 0 }));
  } catch {
    return DENOMINATIONS.map((d) => ({ denomination: d.value, count: 0 }));
  }
};

// Initialize transactions from localStorage or default
const initializeTransactions = (): Transaction[] => {
  if (typeof window === "undefined") return [];
  try {
    const saved = localStorage.getItem("transactions");
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

// Initialize item names from localStorage or default
const initializeItemNames = (): string[] => {
  if (typeof window === "undefined") return [];
  try {
    const saved = localStorage.getItem("itemNames");
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

export default function ExpenseTracker() {
  // Unique ID counter ref
  const idCounter = useRef(0);

  const getNextId = () => {
    idCounter.current += 1;
    return `txn-${idCounter.current}`;
  };

  // Initialize states with localStorage data using lazy initialization
  const [wallet, setWallet] = useState<WalletItem[]>(initializeWallet);
  const [transactions, setTransactions] = useState<Transaction[]>(initializeTransactions);
  const [itemNames, setItemNames] = useState<string[]>(initializeItemNames);

  // Form state
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [cost, setCost] = useState("");
  const [date, setDate] = useState(() => {
    if (typeof window !== "undefined") {
      return new Date().toISOString().split("T")[0];
    }
    return "";
  });

  // Autocomplete state
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredSuggestions, setFilteredSuggestions] = useState<string[]>([]);
  const autocompleteRef = useRef<HTMLDivElement>(null);

  // Active tab state
  const [activeTab, setActiveTab] = useState<"wallet" | "expense">("wallet");

  // Modal state
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showAddCashModal, setShowAddCashModal] = useState(false);
  const [addCashAmount, setAddCashAmount] = useState("");

  // Initialize idCounter based on existing transactions
  useEffect(() => {
    if (transactions.length > 0) {
      const maxId = Math.max(...transactions.map(t => {
        const num = parseInt(t.id.replace("txn-", ""), 10);
        return isNaN(num) ? 0 : num;
      }));
      idCounter.current = maxId;
    }
  }, []);

  // Save wallet to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== "undefined" && wallet.length > 0) {
      localStorage.setItem("wallet", JSON.stringify(wallet));
    }
  }, [wallet]);

  // Save transactions and itemNames to localStorage whenever they change
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("transactions", JSON.stringify(transactions));
      localStorage.setItem("itemNames", JSON.stringify(itemNames));
    }
  }, [transactions, itemNames]);

  // Click outside to close autocomplete
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (autocompleteRef.current && !autocompleteRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Calculate total wallet amount
  const totalAmount = wallet.reduce((sum, item) => sum + item.denomination * item.count, 0);

  // Calculate total spent
  const totalSpent = transactions.reduce((sum, t) => sum + t.total, 0);

  // Handle wallet denomination change
  const updateDenomination = (value: number, change: number) => {
    setWallet((prev) =>
      prev.map((item) =>
        item.denomination === value
          ? { ...item, count: Math.max(0, item.count + change) }
          : item
      )
    );
  };

  // Handle item name input
  const handleItemNameChange = (value: string) => {
    setItemName(value);
    if (value.length > 0 && itemNames.length > 0) {
      const filtered = itemNames.filter((name) =>
        name.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredSuggestions(filtered);
      setShowSuggestions(filtered.length > 0);
    } else {
      setShowSuggestions(false);
    }
  };

  // Select suggestion
  const selectSuggestion = (name: string) => {
    setItemName(name);
    setShowSuggestions(false);
  };

  // Add transaction (expense)
  const addExpense = () => {
    if (!itemName.trim() || !cost) return;

    const costNum = parseFloat(cost);
    const quantityNum = quantity ? parseFloat(quantity) : null;
    const total = quantityNum ? costNum * quantityNum : costNum;

    if (total > totalAmount) {
      alert("Not enough money in wallet!");
      return;
    }

    const newTransaction: Transaction = {
      id: getNextId(),
      itemName: itemName.trim(),
      quantity: quantityNum,
      cost: costNum,
      total,
      date,
    };

    setTransactions((prev) => [newTransaction, ...prev]);

    // Add new item name to history if not exists
    if (!itemNames.includes(itemName.trim())) {
      setItemNames((prev) => [itemName.trim(), ...prev]);
    }

    // Subtract from wallet
    subtractFromWallet(total);

    // Reset form
    setItemName("");
    setQuantity("");
    setCost("");
    setDate(new Date().toISOString().split("T")[0]);
  };

  // Subtract money from wallet with proper bill breakdown
  const subtractFromWallet = (amount: number) => {
    let remaining = amount;
    const newWallet = [...wallet];

    // Sort denominations from largest to smallest for optimal bill selection
    const sortedDenoms = [...newWallet].sort((a, b) => b.denomination - a.denomination);

    // Find bills/coins to give (should sum to >= amount)
    let paymentTotal = 0;
    const paymentBreakdown: { denomination: number; count: number }[] = [];

    for (const denom of sortedDenoms) {
      const walletItem = newWallet.find((w) => w.denomination === denom.denomination);
      if (!walletItem || walletItem.count === 0) continue;

      if (paymentTotal < remaining) {
        const needed = Math.ceil((remaining - paymentTotal) / denom.denomination);
        const available = walletItem.count;
        const toUse = Math.min(needed, available);

        if (toUse > 0) {
          paymentBreakdown.push({ denomination: denom.denomination, count: toUse });
          paymentTotal += denom.denomination * toUse;
        }
      }
    }

    if (paymentTotal < remaining) {
      alert("Not enough valid bills/coins to make this payment!");
      return;
    }

    // Subtract the payment bills from wallet
    for (const payment of paymentBreakdown) {
      const walletItem = newWallet.find((w) => w.denomination === payment.denomination);
      if (walletItem) {
        walletItem.count -= payment.count;
      }
    }

    // Add change back to wallet
    const change = paymentTotal - remaining;
    if (change > 0) {
      let changeRemaining = change;
      const changeDenoms = sortedDenoms.filter(d => d.denomination <= change);

      for (const denom of changeDenoms) {
        if (changeRemaining <= 0) break;
        const count = Math.floor(changeRemaining / denom.denomination);
        if (count > 0) {
          const walletItem = newWallet.find((w) => w.denomination === denom.denomination);
          if (walletItem) {
            walletItem.count += count;
            changeRemaining -= denom.denomination * count;
          }
        }
      }
    }

    setWallet(newWallet);
  };

  // Remove transaction and add money back to wallet
  const removeTransaction = (transaction: Transaction) => {
    // Add the money back to wallet
    addToWallet(transaction.total);

    // Remove the transaction
    setTransactions((prev) => prev.filter((t) => t.id !== transaction.id));
  };

  // Add money to wallet
  const addToWallet = (amount: number) => {
    const sortedDenoms = [...wallet].sort((a, b) => b.denomination - a.denomination);
    let remaining = amount;
    const newWallet = [...wallet];

    for (const denom of sortedDenoms) {
      if (remaining >= denom.denomination) {
        const count = Math.floor(remaining / denom.denomination);
        const index = newWallet.findIndex((w) => w.denomination === denom.denomination);
        if (index !== -1) {
          newWallet[index].count += count;
          remaining %= denom.denomination;
        }
      }
    }

    setWallet(newWallet);
  };

  // Get denomination info
  const getDenominationInfo = (value: number) => {
    return DENOMINATIONS.find((d) => d.value === value);
  };

  // Format currency
  const formatCurrency = (amount: number) => {
    return amount.toFixed(2) + " EGP";
  };

  // Calculate preview total
  const previewTotal = quantity && cost ? parseFloat(quantity) * parseFloat(cost) : 0;

  // Clear all data
  const clearAllData = () => {
    if (confirm("Are you sure you want to clear all data? This will reset your wallet and transaction history.")) {
      setWallet(DENOMINATIONS.map((d) => ({ denomination: d.value, count: 0 })));
      setTransactions([]);
      setItemNames([]);
    }
  };

  // Add cash with custom amount
  const handleAddCash = () => {
    const amount = parseFloat(addCashAmount);
    if (amount > 0) {
      addToWallet(amount);
      setAddCashAmount("");
      setShowAddCashModal(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Header */}
      <header className="bg-white/10 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl flex items-center justify-center text-2xl shadow-lg">
                💰
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Expense Tracker</h1>
                <p className="text-purple-200 text-sm">Track your Egyptian pounds</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowWalletModal(true)}
                className="px-4 py-2 bg-white/10 text-white rounded-lg font-medium hover:bg-white/20 transition flex items-center gap-2"
              >
                👛 View Wallet
              </button>
              <div className="text-right">
                <p className="text-purple-200 text-xs uppercase tracking-wider">Total Balance</p>
                <p className="text-3xl font-bold text-emerald-400">{formatCurrency(totalAmount)}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Stats Bar */}
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="flex gap-4">
          <div className="flex-1 bg-gradient-to-r from-emerald-500/20 to-emerald-600/20 backdrop-blur-sm rounded-xl p-4 border border-emerald-500/30">
            <p className="text-emerald-200 text-xs uppercase tracking-wider">In Wallet</p>
            <p className="text-2xl font-bold text-emerald-400">{formatCurrency(totalAmount)}</p>
          </div>
          <div className="flex-1 bg-gradient-to-r from-rose-500/20 to-rose-600/20 backdrop-blur-sm rounded-xl p-4 border border-rose-500/30">
            <p className="text-rose-200 text-xs uppercase tracking-wider">Total Spent</p>
            <p className="text-2xl font-bold text-rose-400">{formatCurrency(totalSpent)}</p>
          </div>
          <div className="flex-1 bg-gradient-to-r from-violet-500/20 to-violet-600/20 backdrop-blur-sm rounded-xl p-4 border border-violet-500/30">
            <p className="text-violet-200 text-xs uppercase tracking-wider">Transactions</p>
            <p className="text-2xl font-bold text-violet-400">{transactions.length}</p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 pb-8">
        {/* Tab Navigation */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab("wallet")}
            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
              activeTab === "wallet"
                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/25"
                : "bg-white/10 text-white/70 hover:bg-white/20"
            }`}
          >
            👛 Wallet
          </button>
          <button
            onClick={() => setActiveTab("expense")}
            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
              activeTab === "expense"
                ? "bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-lg shadow-rose-500/25"
                : "bg-white/10 text-white/70 hover:bg-white/20"
            }`}
          >
            💸 Add Expense
          </button>
        </div>

        {/* Wallet Tab */}
        {activeTab === "wallet" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Coins Section */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/10">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-2xl">🪙</span>
                <h2 className="text-xl font-bold text-white">Coins</h2>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {wallet.filter((w) => {
                  const info = getDenominationInfo(w.denomination);
                  return info?.type === "coin";
                }).map((item) => {
                  const denomInfo = getDenominationInfo(item.denomination);
                  return (
                    <div
                      key={item.denomination}
                      className="bg-gradient-to-br from-amber-500/20 to-amber-600/20 rounded-xl p-3 border border-amber-500/30"
                    >
                      <div className="text-center mb-2">
                        <span className="text-amber-300 font-bold">{denomInfo?.label}</span>
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => updateDenomination(item.denomination, -1)}
                          className="w-8 h-8 rounded-full bg-rose-500/80 text-white font-bold hover:bg-rose-500 transition flex items-center justify-center"
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-bold text-white text-lg">{item.count}</span>
                        <button
                          onClick={() => updateDenomination(item.denomination, 1)}
                          className="w-8 h-8 rounded-full bg-emerald-500/80 text-white font-bold hover:bg-emerald-500 transition flex items-center justify-center"
                        >
                          +
                        </button>
                      </div>
                      <div className="text-center text-xs text-amber-200/70 mt-1">
                        {formatCurrency(item.denomination * item.count)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Paper Money Section */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/10">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-2xl">📝</span>
                <h2 className="text-xl font-bold text-white">Paper Money</h2>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {wallet.filter((w) => {
                  const info = getDenominationInfo(w.denomination);
                  return info?.type === "paper";
                }).map((item) => {
                  const denomInfo = getDenominationInfo(item.denomination);
                  return (
                    <div
                      key={item.denomination}
                      className="bg-gradient-to-br from-emerald-500/20 to-emerald-600/20 rounded-xl p-3 border border-emerald-500/30"
                    >
                      <div className="text-center mb-2">
                        <span className="text-emerald-300 font-bold">{denomInfo?.label}</span>
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => updateDenomination(item.denomination, -1)}
                          className="w-8 h-8 rounded-full bg-rose-500/80 text-white font-bold hover:bg-rose-500 transition flex items-center justify-center"
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-bold text-white text-lg">{item.count}</span>
                        <button
                          onClick={() => updateDenomination(item.denomination, 1)}
                          className="w-8 h-8 rounded-full bg-emerald-500/80 text-white font-bold hover:bg-emerald-500 transition flex items-center justify-center"
                        >
                          +
                        </button>
                      </div>
                      <div className="text-center text-xs text-emerald-200/70 mt-1">
                        {formatCurrency(item.denomination * item.count)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Add */}
            <div className="lg:col-span-2 bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/10">
              <h3 className="text-lg font-semibold text-white mb-4">⚡ Quick Add Money</h3>
              <div className="flex flex-wrap gap-3">
                {[1, 5, 10, 20, 50, 100, 200].map((amount) => (
                  <button
                    key={amount}
                    onClick={() => addToWallet(amount)}
                    className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold hover:from-emerald-400 hover:to-teal-400 transition-all hover:scale-105 shadow-lg shadow-emerald-500/25"
                  >
                    +{amount} EGP
                  </button>
                ))}
                <button
                  onClick={() => setShowAddCashModal(true)}
                  className="px-5 py-2.5 bg-gradient-to-r from-violet-500 to-purple-500 text-white rounded-xl font-semibold hover:from-violet-400 hover:to-purple-400 transition-all hover:scale-105 shadow-lg shadow-violet-500/25"
                >
                  + Custom Amount
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Expense Tab */}
        {activeTab === "expense" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Add Expense Form */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/10">
              <h2 className="text-xl font-bold text-white mb-6">💸 Add New Expense</h2>
              
              <div className="space-y-4">
                {/* Item Name */}
                <div className="relative" ref={autocompleteRef}>
                  <label className="block text-sm font-medium text-purple-200 mb-2">
                    Item Name *
                  </label>
                  <input
                    type="text"
                    value={itemName}
                    onChange={(e) => handleItemNameChange(e.target.value)}
                    onFocus={() => {
                      if (itemNames.length > 0 && itemName.length > 0) {
                        const filtered = itemNames.filter((name) =>
                          name.toLowerCase().includes(itemName.toLowerCase())
                        );
                        setFilteredSuggestions(filtered);
                        setShowSuggestions(filtered.length > 0);
                      }
                    }}
                    placeholder="Enter item name or choose from history"
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                  />
                  {showSuggestions && (
                    <ul className="absolute z-20 w-full bg-slate-800 border border-white/20 rounded-xl mt-2 max-h-48 overflow-y-auto shadow-xl">
                      {filteredSuggestions.map((suggestion, index) => (
                        <li
                          key={index}
                          onClick={() => selectSuggestion(suggestion)}
                          className="px-4 py-3 hover:bg-white/10 cursor-pointer text-white transition flex items-center gap-2"
                        >
                          <span className="text-purple-400">📦</span>
                          {suggestion}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Quantity & Cost */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-2">
                      Quantity <span className="text-white/50">(optional)</span>
                    </label>
                    <input
                      type="number"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="e.g., 0.5 kg"
                      step="0.01"
                      min="0"
                      className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-2">
                      Cost (EGP) *
                    </label>
                    <input
                      type="number"
                      value={cost}
                      onChange={(e) => setCost(e.target.value)}
                      placeholder="Price"
                      step="0.01"
                      min="0"
                      className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                    />
                  </div>
                </div>

                {/* Date */}
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-2">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                  />
                </div>

                {/* Preview */}
                {quantity && cost && parseFloat(cost) > 0 && (
                  <div className="bg-rose-500/20 border border-rose-500/30 rounded-xl p-4">
                    <div className="flex justify-between items-center">
                      <span className="text-rose-200">Total to subtract:</span>
                      <span className="text-2xl font-bold text-rose-400">{formatCurrency(previewTotal)}</span>
                    </div>
                    {previewTotal > totalAmount && (
                      <p className="text-rose-300 text-sm mt-2">⚠️ Not enough money in wallet!</p>
                    )}
                  </div>
                )}

                {/* Submit Button */}
                <button
                  onClick={addExpense}
                  disabled={!itemName.trim() || !cost}
                  className="w-full py-4 bg-gradient-to-r from-rose-500 to-pink-500 text-white rounded-xl font-bold text-lg hover:from-rose-400 hover:to-pink-400 transition-all hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 shadow-lg shadow-rose-500/25"
                >
                  💸 Subtract from Wallet
                </button>
              </div>
            </div>

            {/* Recent Transactions Preview */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/10">
              <h2 className="text-xl font-bold text-white mb-6">📋 Recent Transactions</h2>
              
              {transactions.length === 0 ? (
                <div className="text-center py-12">
                  <span className="text-6xl mb-4 block">📭</span>
                  <p className="text-white/60">No transactions yet</p>
                  <p className="text-white/40 text-sm">Add your first expense!</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                  {transactions.slice(0, 10).map((transaction) => (
                    <div
                      key={transaction.id}
                      className="bg-white/5 rounded-xl p-4 border border-white/10 hover:bg-white/10 transition group"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-semibold text-white">{transaction.itemName}</h4>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-purple-300 text-sm">
                              {new Date(transaction.date).toLocaleDateString("en-GB")}
                            </span>
                            {transaction.quantity && (
                              <span className="text-blue-300 text-sm">
                                ✨ {transaction.quantity} {transaction.quantity >= 1 ? "pcs" : "kg"}
                              </span>
                            )}
                            <span className="text-white/50 text-sm">
                              × {formatCurrency(transaction.cost)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-rose-400 font-bold text-lg">
                            -{formatCurrency(transaction.total)}
                          </span>
                          <button
                            onClick={() => removeTransaction(transaction)}
                            className="p-2 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white transition opacity-0 group-hover:opacity-100"
                            title="Remove transaction"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {transactions.length > 10 && (
                    <p className="text-center text-white/50 text-sm py-2">
                      +{transactions.length - 10} more transactions
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Full Transaction History (always visible below on mobile) */}
        <div className="mt-6 bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/10">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-white">📊 All Transactions</h2>
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 bg-violet-500/30 text-violet-200 rounded-full text-sm">
                {transactions.length} total
              </span>
              <button
                onClick={clearAllData}
                className="px-4 py-1.5 bg-rose-500/20 text-rose-300 rounded-lg text-sm font-medium hover:bg-rose-500 hover:text-white transition"
              >
                🗑️ Clear All
              </button>
            </div>
          </div>

          {transactions.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-white/50">No transactions recorded yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="px-4 py-3 text-left text-sm font-semibold text-purple-200">Date</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-purple-200">Item</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-purple-200">Qty</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-purple-200">Cost</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-purple-200">Total</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-purple-200"></th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr
                      key={transaction.id}
                      className="border-b border-white/5 hover:bg-white/5 group"
                    >
                      <td className="px-4 py-3 text-white/70">
                        {new Date(transaction.date).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-4 py-3 font-medium text-white">{transaction.itemName}</td>
                      <td className="px-4 py-3 text-white/70">
                        {transaction.quantity !== null
                          ? `${transaction.quantity}${transaction.quantity >= 1 ? " pcs" : " kg"}`
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-right text-white/70">
                        {formatCurrency(transaction.cost)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-rose-400">
                        -{formatCurrency(transaction.total)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => removeTransaction(transaction)}
                          className="p-2 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white transition opacity-0 group-hover:opacity-100"
                          title="Remove transaction"
                        >
                          🗑️
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* View Wallet Modal */}
      {showWalletModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-6 max-w-md w-full max-h-[80vh] overflow-y-auto border border-white/10">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-white">👛 Wallet Inventory</h2>
              <button
                onClick={() => setShowWalletModal(false)}
                className="p-2 hover:bg-white/10 rounded-lg transition"
              >
                ✕
              </button>
            </div>
            <div className="space-y-4">
              {/* Paper Money */}
              <div>
                <h3 className="text-lg font-semibold text-emerald-300 mb-3">📝 Paper Money</h3>
                <div className="grid grid-cols-2 gap-3">
                  {wallet.filter((w) => {
                    const info = getDenominationInfo(w.denomination);
                    return info?.type === "paper";
                  }).map((item) => {
                    const denomInfo = getDenominationInfo(item.denomination);
                    return (
                      <div
                        key={item.denomination}
                        className={`bg-white/5 rounded-xl p-4 border ${item.count > 0 ? "border-emerald-500/30" : "border-white/10"}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-emerald-300 font-bold">{denomInfo?.label}</span>
                          <span className="text-white font-semibold">× {item.count}</span>
                        </div>
                        <div className="text-emerald-200/70 text-sm mt-1">
                          = {formatCurrency(item.denomination * item.count)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              {/* Coins */}
              <div>
                <h3 className="text-lg font-semibold text-amber-300 mb-3">🪙 Coins</h3>
                <div className="grid grid-cols-2 gap-3">
                  {wallet.filter((w) => {
                    const info = getDenominationInfo(w.denomination);
                    return info?.type === "coin";
                  }).map((item) => {
                    const denomInfo = getDenominationInfo(item.denomination);
                    return (
                      <div
                        key={item.denomination}
                        className={`bg-white/5 rounded-xl p-4 border ${item.count > 0 ? "border-amber-500/30" : "border-white/10"}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-amber-300 font-bold">{denomInfo?.label}</span>
                          <span className="text-white font-semibold">× {item.count}</span>
                        </div>
                        <div className="text-amber-200/70 text-sm mt-1">
                          = {formatCurrency(item.denomination * item.count)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-white/10">
              <div className="flex justify-between items-center">
                <span className="text-white/70">Total:</span>
                <span className="text-2xl font-bold text-emerald-400">{formatCurrency(totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Cash Modal */}
      {showAddCashModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-6 max-w-sm w-full border border-white/10">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-white">➕ Add Cash</h2>
              <button
                onClick={() => setShowAddCashModal(false)}
                className="p-2 hover:bg-white/10 rounded-lg transition"
              >
                ✕
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-purple-200 mb-2">
                  Amount (EGP)
                </label>
                <input
                  type="number"
                  value={addCashAmount}
                  onChange={(e) => setAddCashAmount(e.target.value)}
                  placeholder="Enter amount"
                  step="0.01"
                  min="0"
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  autoFocus
                />
              </div>
              <button
                onClick={handleAddCash}
                disabled={!addCashAmount || parseFloat(addCashAmount) <= 0}
                className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-bold hover:from-emerald-400 hover:to-teal-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Add Cash
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
