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
  // Unique ID counter ref - starts at transactions count to avoid collisions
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

  // Subtract money from wallet
  const subtractFromWallet = (amount: number) => {
    let remaining = amount;
    const newWallet = [...wallet];

    for (let i = newWallet.length - 1; i >= 0 && remaining > 0; i--) {
      const item = newWallet[i];
      const itemValue = item.denomination * item.count;

      if (itemValue <= remaining) {
        remaining -= itemValue;
        item.count = 0;
      } else {
        // Calculate how many of this denomination to use
        const needed = Math.ceil(remaining / item.denomination);
        item.count -= needed;
        remaining = 0;
      }
    }

    setWallet(newWallet);
  };

  // Add money to wallet
  const addToWallet = (amount: number) => {
    // Find the largest denomination that fits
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

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-center text-gray-800 mb-8">
          💰 Expense Tracker
        </h1>

        {/* Wallet Section */}
        <div className="bg-white rounded-xl shadow-md p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-700">My Wallet</h2>
            <div className="text-2xl font-bold text-green-600">
              {formatCurrency(totalAmount)}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {wallet.map((item) => {
              const denomInfo = getDenominationInfo(item.denomination);
              return (
                <div
                  key={item.denomination}
                  className={`p-3 rounded-lg border-2 ${
                    denomInfo?.type === "coin"
                      ? "border-yellow-400 bg-yellow-50"
                      : "border-blue-400 bg-blue-50"
                  }`}
                >
                  <div className="text-sm font-medium text-center mb-2">
                    {denomInfo?.label}
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => updateDenomination(item.denomination, -1)}
                      className="w-8 h-8 rounded-full bg-red-500 text-white font-bold hover:bg-red-600"
                    >
                      -
                    </button>
                    <span className="font-semibold text-lg">{item.count}</span>
                    <button
                      onClick={() => updateDenomination(item.denomination, 1)}
                      className="w-8 h-8 rounded-full bg-green-500 text-white font-bold hover:bg-green-600"
                    >
                      +
                    </button>
                  </div>
                  <div className="text-center text-xs text-gray-500 mt-1">
                    = {formatCurrency(item.denomination * item.count)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Add Money */}
          <div className="mt-4 pt-4 border-t">
            <p className="text-sm text-gray-600 mb-2">Quick Add:</p>
            <div className="flex flex-wrap gap-2">
              {[1, 5, 10, 20, 50, 100, 200].map((amount) => (
                <button
                  key={amount}
                  onClick={() => addToWallet(amount)}
                  className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
                >
                  +{amount} EGP
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Transaction Form */}
        <div className="bg-white rounded-xl shadow-md p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-700 mb-4">
            Add Expense
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Item Name with Autocomplete */}
            <div className="relative" ref={autocompleteRef}>
              <label className="block text-sm font-medium text-gray-600 mb-1">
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
                placeholder="Enter item name"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              {showSuggestions && (
                <ul className="absolute z-10 w-full bg-white border border-gray-300 rounded-lg mt-1 max-h-40 overflow-y-auto">
                  {filteredSuggestions.map((suggestion, index) => (
                    <li
                      key={index}
                      onClick={() => selectSuggestion(suggestion)}
                      className="px-3 py-2 hover:bg-blue-50 cursor-pointer"
                    >
                      {suggestion}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Quantity */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">
                Quantity (optional)
              </label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g., 0.5 for half kg"
                step="0.01"
                min="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Cost */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">
                Cost (EGP) *
              </label>
              <input
                type="number"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="Price per item"
                step="0.01"
                min="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Date */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Total Preview */}
          {quantity && cost && (
            <div className="mt-3 text-right text-lg font-semibold text-red-600">
              Total: {formatCurrency(parseFloat(quantity) * parseFloat(cost))}
            </div>
          )}

          <button
            onClick={addExpense}
            className="mt-4 w-full bg-red-500 text-white py-3 rounded-lg font-semibold hover:bg-red-600 transition"
          >
            💸 Subtract from Wallet
          </button>
        </div>

        {/* Transaction History */}
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-700">
              Transaction History
            </h2>
            <span className="text-sm text-gray-500">
              {transactions.length} transaction(s)
            </span>
          </div>

          {transactions.length === 0 ? (
            <p className="text-gray-500 text-center py-8">
              No transactions yet. Add your first expense!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                      Date
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                      Item Name
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                      Quantity
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">
                      Cost
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr
                      key={transaction.id}
                      className="border-t border-gray-100 hover:bg-gray-50"
                    >
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {new Date(transaction.date).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-800">
                        {transaction.itemName}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {transaction.quantity !== null
                          ? transaction.quantity + (transaction.quantity >= 1 ? " pcs" : " kg")
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-600">
                        {formatCurrency(transaction.cost)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-red-600">
                        -{formatCurrency(transaction.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Total Spent */}
          {transactions.length > 0 && (
            <div className="mt-4 pt-4 border-t flex justify-between items-center">
              <span className="text-gray-600">Total Spent:</span>
              <span className="text-xl font-bold text-red-600">
                {formatCurrency(
                  transactions.reduce((sum, t) => sum + t.total, 0)
                )}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
