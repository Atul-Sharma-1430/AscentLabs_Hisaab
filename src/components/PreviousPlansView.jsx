import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Avatar } from "./Avatar.jsx";
import { formatMoney } from "../utils/currency.js";
import {
  computeBalances,
  computeOptimalSettlements,
} from "../utils/settlement.js";

function formatCreatedDate(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function PreviousPlansView({
  plans,
  onBack,
  onNewPlan,
  onOpenPlan,
  onRenamePlan,
  onDeletePlan,
}) {
  const [query, setQuery] = useState("");

  const enriched = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...plans]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.members || []).some((m) => m.name.toLowerCase().includes(q))
        );
      })
      .map((plan) => {
        const { balances, totalSpent, totalRemainingBalance, expenseCount } =
          computeBalances(plan.members, plan.expenses);
        const settlements = computeOptimalSettlements(balances);
        return {
          plan,
          totalSpent,
          totalRemainingBalance,
          expenseCount,
          settlementCount: settlements.length,
        };
      });
  }, [plans, query]);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <button type="button" className="back-link" onClick={onBack}>
            <ArrowLeft size={15} />
            Back to home
          </button>
          <h1 className="page-title">Previous Plans</h1>
          <p className="page-sub">
            {plans.length} {plans.length === 1 ? "saved plan" : "saved plans"}{" "}
            in your browser.
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={onNewPlan}>
          <Plus size={16} />
          Plan a New Hisaab
        </button>
      </div>

      {plans.length > 0 && (
        <div className="section-toolbar" style={{ marginBottom: 18 }}>
          <div className="search-input-wrap">
            <Search size={14} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search plans or participants..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      )}

      {plans.length === 0 ? (
        <div className="card">
          <div className="empty-state" style={{ padding: "56px 24px" }}>
            <div className="empty-icon">
              <FolderOpen size={24} />
            </div>
            <h2 className="empty-title">No previous plans yet</h2>
            <p className="empty-sub">
              Create your first plan to start tracking participants, balances,
              and expense categories.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onNewPlan}
            >
              <Plus size={15} />
              Plan a New Hisaab
            </button>
          </div>
        </div>
      ) : enriched.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon">
              <Search size={20} />
            </div>
            <h2 className="empty-title">No matching plans</h2>
            <p className="empty-sub">Try clearing your search term.</p>
          </div>
        </div>
      ) : (
        <div className="plans-grid">
          {enriched.map(
            ({ plan, totalSpent, expenseCount, settlementCount }) => {
              const visibleMembers = plan.members.slice(0, 5);
              const extraCount = Math.max(
                0,
                plan.members.length - visibleMembers.length,
              );

              return (
                <article className="plan-card" key={plan.id}>
                  <div className="plan-card-top">
                    <div style={{ minWidth: 0 }}>
                      <h2
                        className="plan-card-title"
                        onClick={() => onOpenPlan(plan.id)}
                      >
                        {plan.name}
                      </h2>
                      <div className="plan-card-date">
                        Created {formatCreatedDate(plan.createdAt)}
                      </div>
                    </div>
                    <div className="expense-actions">
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => onRenamePlan(plan)}
                        title="Edit plan name"
                        aria-label={`Edit ${plan.name}`}
                        style={{ width: 30, height: 30 }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon danger"
                        onClick={() => onDeletePlan(plan)}
                        title="Delete plan"
                        aria-label={`Delete ${plan.name}`}
                        style={{ width: 30, height: 30 }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="plan-stats">
                    <div>
                      <div className="plan-stat-label">Total spent</div>
                      <div className="plan-stat-value tabular">
                        {formatMoney(totalSpent, plan.currency)}
                      </div>
                    </div>
                    <div>
                      <div className="plan-stat-label">Expenses</div>
                      <div className="plan-stat-value tabular">
                        {expenseCount}
                      </div>
                    </div>
                  </div>

                  <div className="plan-avatar-row">
                    <div className="avatar-stack">
                      {visibleMembers.map((m) => (
                        <Avatar
                          key={m.id}
                          name={m.name}
                          color={m.color}
                          size={26}
                        />
                      ))}
                      {extraCount > 0 && (
                        <span
                          className="avatar"
                          style={{
                            width: 26,
                            height: 26,
                            fontSize: 10.5,
                            backgroundColor: "var(--surface-subtle)",
                            color: "var(--ink-secondary)",
                          }}
                        >
                          +{extraCount}
                        </span>
                      )}
                    </div>
                    <span
                      className={
                        settlementCount === 0 ? "saved-pill" : "count-pill"
                      }
                    >
                      {settlementCount === 0
                        ? "All settled"
                        : `${settlementCount} ${settlementCount === 1 ? "transfer" : "transfers"}`}
                    </span>
                  </div>

                  <div className="plan-card-footer">
                    <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                      {plan.members.length}{" "}
                      {plan.members.length === 1
                        ? "participant"
                        : "participants"}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onOpenPlan(plan.id)}
                    >
                      Open plan
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </article>
              );
            },
          )}
        </div>
      )}
    </div>
  );
}
