import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
} from "lucide-react";
import { CURRENCIES, formatMoney } from "./utils/currency.js";
import {
  buildShareSummary,
  computeBalances,
  computeOptimalSettlements,
  computePairwiseDebtCount,
} from "./utils/settlement.js";
import {
  createId,
  createPlan,
  loadState,
  loadTheme,
  normalizeCategoryLabel,
  pickNextColor,
  saveState,
  saveTheme,
  todayISO,
} from "./utils/storage.js";
import { LandingPage } from "./components/LandingPage.jsx";
import { CreatePlanView } from "./components/CreatePlanView.jsx";
import { PreviousPlansView } from "./components/PreviousPlansView.jsx";
import { CategoryExpenses } from "./components/CategoryExpenses.jsx";
import { SettlementPanel } from "./components/SettlementPanel.jsx";
import { ExpenseModal } from "./components/ExpenseModal.jsx";
import { GroupModal } from "./components/GroupModal.jsx";

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [theme, setTheme] = useState(() => loadTheme());
  const [view, setView] = useState("landing");
  const [expenseModal, setExpenseModal] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const menuRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  const showToast = (message, undoAction = null) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, undoAction });
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  };

  const activeGroup = useMemo(() => {
    if (!state.activeGroupId) return null;
    return state.groups.find((g) => g.id === state.activeGroupId) || null;
  }, [state]);

  const activeStats = useMemo(() => {
    if (!activeGroup) {
      return {
        balances: [],
        totalSpent: 0,
        totalInitialBalance: 0,
        totalRemainingBalance: 0,
        expenseCount: 0,
        settlements: [],
        pairwiseCount: 0,
        expenseMemberIds: new Set(),
        existingCategories: [],
      };
    }

    const stats = computeBalances(activeGroup.members, activeGroup.expenses);
    const settlements = computeOptimalSettlements(stats.balances);
    const pairwiseCount = computePairwiseDebtCount(
      activeGroup.members,
      activeGroup.expenses,
    );

    const expenseMemberIds = new Set();
    const categorySet = new Set();
    for (const exp of activeGroup.expenses) {
      if (exp.paidBy) expenseMemberIds.add(exp.paidBy);
      for (const id of exp.participants || []) expenseMemberIds.add(id);
      if (exp.type !== "settlement" && exp.category) {
        categorySet.add(normalizeCategoryLabel(exp.category));
      }
    }

    return {
      ...stats,
      settlements,
      pairwiseCount,
      expenseMemberIds,
      existingCategories: Array.from(categorySet),
    };
  }, [activeGroup]);

  const updateGroupById = (groupId, updater) => {
    setState((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => (g.id === groupId ? updater(g) : g)),
    }));
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const handleCreatePlan = ({ name, currency, members }) => {
    const newPlan = createPlan({ name, currency, members });
    setState((prev) => ({
      ...prev,
      activeGroupId: newPlan.id,
      groups: [newPlan, ...prev.groups],
    }));
    setView("detail");
    showToast(`Created plan "${newPlan.name}"`);
  };

  const handleOpenPlan = (planId) => {
    setState((prev) => ({ ...prev, activeGroupId: planId }));
    setView("detail");
    setMenuOpen(false);
  };

  const handleRenameSubmit = ({ name, currency }) => {
    if (!renameTarget) return;
    const targetId = renameTarget.id;
    updateGroupById(targetId, (g) => ({ ...g, name, currency }));
    setRenameTarget(null);
    showToast(`Updated "${name}"`);
  };

  const handleDeletePlan = (plan) => {
    setMenuOpen(false);
    setState((prev) => {
      const remaining = prev.groups.filter((g) => g.id !== plan.id);
      const nextActive =
        prev.activeGroupId === plan.id ? null : prev.activeGroupId;
      return { ...prev, activeGroupId: nextActive, groups: remaining };
    });
    if (view === "detail" && activeGroup?.id === plan.id) {
      setView("plans");
    }
    showToast(`Deleted "${plan.name}"`, () => {
      setState((prev) => ({
        ...prev,
        groups: [plan, ...prev.groups],
      }));
    });
  };

  const handleAddMember = (name, initialBalanceMinor = 0) => {
    if (!activeGroup) return;
    updateGroupById(activeGroup.id, (g) => ({
      ...g,
      members: [
        ...g.members,
        {
          id: createId("m"),
          name,
          initialBalanceMinor,
          color: pickNextColor(g.members),
        },
      ],
    }));
    showToast(`Added ${name}`);
  };

  const handleRemoveMember = (memberId, memberName) => {
    if (!activeGroup) return;
    updateGroupById(activeGroup.id, (g) => ({
      ...g,
      members: g.members.filter((m) => m.id !== memberId),
    }));
    showToast(`Removed ${memberName}`);
  };

  const handleSaveExpense = (payload) => {
    if (!activeGroup) return;
    if (expenseModal?.mode === "edit" && expenseModal.expense) {
      const targetId = expenseModal.expense.id;
      updateGroupById(activeGroup.id, (g) => ({
        ...g,
        expenses: g.expenses.map((exp) =>
          exp.id === targetId ? { ...exp, ...payload } : exp,
        ),
      }));
      showToast(`Updated "${payload.title}"`);
    } else {
      const newExp = {
        id: createId("exp"),
        type: "expense",
        ...payload,
        createdAt: Date.now(),
      };
      updateGroupById(activeGroup.id, (g) => ({
        ...g,
        expenses: [newExp, ...g.expenses],
      }));
      showToast(`Added "${payload.title}" to ${payload.category}`);
    }
    setExpenseModal(null);
  };

  const handleDeleteExpense = (expense) => {
    if (!activeGroup) return;
    const groupId = activeGroup.id;
    updateGroupById(groupId, (g) => ({
      ...g,
      expenses: g.expenses.filter((e) => e.id !== expense.id),
    }));
    showToast(
      expense.type === "settlement"
        ? "Settlement removed"
        : `Deleted "${expense.title}"`,
      () => {
        updateGroupById(groupId, (g) => ({
          ...g,
          expenses: [expense, ...g.expenses],
        }));
      },
    );
  };

  const handleMarkSettled = (transfer) => {
    if (!activeGroup) return;
    const groupId = activeGroup.id;
    const settlementExp = {
      id: createId("stl"),
      type: "settlement",
      title: `Payment to ${transfer.toName}`,
      category: "Settlement",
      amountMinor: transfer.amountMinor,
      paidBy: transfer.from,
      participants: [transfer.to],
      splitType: "exact",
      exactSplits: { [transfer.to]: transfer.amountMinor },
      date: todayISO(),
      note: "Marked paid",
      createdAt: Date.now(),
    };
    updateGroupById(groupId, (g) => ({
      ...g,
      expenses: [settlementExp, ...g.expenses],
    }));
    showToast(
      `Settled ${formatMoney(transfer.amountMinor, activeGroup.currency)} (${transfer.fromName} → ${transfer.toName})`,
      () => {
        updateGroupById(groupId, (g) => ({
          ...g,
          expenses: g.expenses.filter((e) => e.id !== settlementExp.id),
        }));
      },
    );
  };

  const handleCopySummary = async () => {
    if (!activeGroup) return false;
    const text = buildShareSummary({
      group: activeGroup,
      totalSpent: activeStats.totalSpent,
      balances: activeStats.balances,
      settlements: activeStats.settlements,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast("Settlement summary copied");
      return true;
    } catch {
      showToast("Could not copy automatically");
      return false;
    }
  };

  const handleClearExpenses = () => {
    setMenuOpen(false);
    if (!activeGroup || activeGroup.expenses.length === 0) return;
    const prevExpenses = activeGroup.expenses;
    const groupId = activeGroup.id;
    updateGroupById(groupId, (g) => ({ ...g, expenses: [] }));
    showToast(`Cleared ${prevExpenses.length} entries`, () => {
      updateGroupById(groupId, (g) => ({ ...g, expenses: prevExpenses }));
    });
  };

  const currency = activeGroup?.currency || "INR";

  return (
    <div className={`app-shell ${view === "landing" ? "landing-mode" : ""}`}>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <button
              type="button"
              className="brand-btn"
              onClick={() => {
                setMenuOpen(false);
                setView("landing");
              }}
              aria-label="Go to home"
            >
              <div className="brand-mark">₹</div>
              <div>
                <span className="brand-name">Hisaab</span>
                <span className="brand-tag">Expense planner & splitter</span>
              </div>
            </button>

            {view === "detail" && activeGroup && (
              <>
                <div className="header-divider" />
                <span className="topbar-nav-title" title={activeGroup.name}>
                  {activeGroup.name}
                </span>
              </>
            )}
          </div>

          <div className="topbar-actions">
            {view === "detail" && activeGroup && (
              <>
                <div className="select-wrap">
                  <select
                    className="currency-select"
                    aria-label="Currency"
                    value={currency}
                    onChange={(e) =>
                      updateGroupById(activeGroup.id, (g) => ({
                        ...g,
                        currency: e.target.value,
                      }))
                    }
                  >
                    {Object.values(CURRENCIES).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.symbol} {c.code}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={13} className="select-chevron" />
                </div>

                <div className="menu-wrap" ref={menuRef}>
                  <button
                    type="button"
                    className="btn-icon bordered"
                    onClick={() => setMenuOpen((o) => !o)}
                    aria-label="Plan options"
                  >
                    <MoreHorizontal size={17} />
                  </button>
                  {menuOpen && (
                    <div className="menu-popover">
                      <button
                        type="button"
                        className="menu-item"
                        onClick={() => {
                          setMenuOpen(false);
                          setRenameTarget(activeGroup);
                        }}
                      >
                        <Pencil size={14} />
                        Rename plan
                      </button>
                      <button
                        type="button"
                        className="menu-item"
                        onClick={() => {
                          setMenuOpen(false);
                          setView("plans");
                        }}
                      >
                        <ArrowLeft size={14} />
                        All previous plans
                      </button>
                      <div className="menu-sep" />
                      <button
                        type="button"
                        className="menu-item"
                        onClick={handleClearExpenses}
                        disabled={activeGroup.expenses.length === 0}
                      >
                        <RotateCcw size={14} />
                        Clear expenses
                      </button>
                      <button
                        type="button"
                        className="menu-item danger"
                        onClick={() => handleDeletePlan(activeGroup)}
                      >
                        <Trash2 size={14} />
                        Delete plan
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setExpenseModal({ mode: "add" })}
                  disabled={activeGroup.members.length === 0}
                >
                  <Plus size={16} />
                  Add Expense
                </button>
              </>
            )}

            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {view === "landing" && (
          <LandingPage
            planCount={state.groups.length}
            onNewPlan={() => setView("create")}
            onViewPlans={() => setView("plans")}
          />
        )}

        {view === "create" && (
          <CreatePlanView
            onBack={() => setView("landing")}
            onCreatePlan={handleCreatePlan}
          />
        )}

        {view === "plans" && (
          <PreviousPlansView
            plans={state.groups}
            onBack={() => setView("landing")}
            onNewPlan={() => setView("create")}
            onOpenPlan={handleOpenPlan}
            onRenamePlan={(plan) => setRenameTarget(plan)}
            onDeletePlan={handleDeletePlan}
          />
        )}

        {view === "detail" && activeGroup && (
          <>
            <div className="page-header">
              <div className="page-header-left">
                <button
                  type="button"
                  className="back-link"
                  onClick={() => setView("plans")}
                >
                  <ArrowLeft size={15} />
                  Back to plans
                </button>
                <h1 className="page-title">{activeGroup.name}</h1>
                <p className="page-sub">
                  Manage expenses by category, track individual balances, and
                  settle up easily.
                </p>
              </div>
            </div>

            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">Total spent</span>
                <span className="kpi-value tabular">
                  {formatMoney(activeStats.totalSpent, currency)}
                </span>
                <span className="kpi-sub">
                  {activeStats.expenseCount}{" "}
                  {activeStats.expenseCount === 1 ? "expense" : "expenses"}
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Remaining pool</span>
                <span
                  className={`kpi-value tabular ${activeStats.totalRemainingBalance < 0 ? "coral" : "emerald"}`}
                >
                  {formatMoney(activeStats.totalRemainingBalance, currency)}
                </span>
                <span className="kpi-sub tabular">
                  of {formatMoney(activeStats.totalInitialBalance, currency)}{" "}
                  initial
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Participants</span>
                <span className="kpi-value tabular">
                  {activeGroup.members.length}
                </span>
                <span className="kpi-sub tabular">
                  {activeGroup.members.length > 0
                    ? `${formatMoney(Math.round(activeStats.totalSpent / activeGroup.members.length), currency)} avg share`
                    : "No participants yet"}
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">To settle up</span>
                <span
                  className={`kpi-value tabular ${activeStats.settlements.length === 0 ? "emerald" : ""}`}
                >
                  {activeStats.settlements.length === 0
                    ? "All clear"
                    : `${activeStats.settlements.length} ${activeStats.settlements.length === 1 ? "transfer" : "transfers"}`}
                </span>
                <span className="kpi-sub">
                  {activeStats.settlements.length === 0
                    ? "Everyone is even"
                    : activeStats.pairwiseCount > activeStats.settlements.length
                      ? `Down from ${activeStats.pairwiseCount} raw debts`
                      : "Minimum transfers"}
                </span>
              </div>
            </div>

            <div className="workspace-grid">
              <CategoryExpenses
                members={activeGroup.members}
                expenses={activeGroup.expenses}
                currency={currency}
                onAddExpense={() => setExpenseModal({ mode: "add" })}
                onAddExpenseInCategory={(cat) =>
                  setExpenseModal({ mode: "add", defaultCategory: cat })
                }
                onEditExpense={(expense) =>
                  setExpenseModal({ mode: "edit", expense })
                }
                onDeleteExpense={handleDeleteExpense}
              />

              <SettlementPanel
                members={activeGroup.members}
                balances={activeStats.balances}
                settlements={activeStats.settlements}
                pairwiseCount={activeStats.pairwiseCount}
                currency={currency}
                expenseMemberIds={activeStats.expenseMemberIds}
                onMarkSettled={handleMarkSettled}
                onCopySummary={handleCopySummary}
                onAddMember={handleAddMember}
                onRemoveMember={handleRemoveMember}
              />
            </div>
          </>
        )}
      </main>

      <footer className="storage-note">Made by Atul Sharma</footer>

      {expenseModal && activeGroup && (
        <ExpenseModal
          members={activeGroup.members}
          balances={activeStats.balances}
          existingCategories={activeStats.existingCategories}
          currency={currency}
          initialExpense={
            expenseModal.mode === "edit" ? expenseModal.expense : null
          }
          defaultCategory={expenseModal.defaultCategory}
          onClose={() => setExpenseModal(null)}
          onSave={handleSaveExpense}
        />
      )}

      {renameTarget && (
        <GroupModal
          initialName={renameTarget.name}
          initialCurrency={renameTarget.currency || "INR"}
          onClose={() => setRenameTarget(null)}
          onSubmit={handleRenameSubmit}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.undoAction && (
            <button
              type="button"
              className="toast-undo"
              onClick={() => {
                toast.undoAction();
                setToast(null);
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
