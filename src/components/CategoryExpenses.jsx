import { useMemo, useState } from "react";
import {
  Layers,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { CategoryIcon } from "./CategoryIcon.jsx";
import { formatMoney } from "../utils/currency.js";
import { getExpenseShares } from "../utils/settlement.js";
import {
  DEFAULT_CATEGORIES,
  normalizeCategoryLabel,
} from "../utils/storage.js";

function formatShortDate(iso) {
  if (!iso) return "";
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function CategoryExpenses({
  members,
  expenses,
  currency,
  onAddExpense,
  onAddExpenseInCategory,
  onEditExpense,
  onDeleteExpense,
}) {
  const [query, setQuery] = useState("");
  const [memberFilter, setMemberFilter] = useState("all");

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members],
  );

  const sortedExpenses = useMemo(() => {
    return [...expenses].sort((a, b) => {
      if (a.date !== b.date) return (b.date || "").localeCompare(a.date || "");
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [expenses]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedExpenses.filter((exp) => {
      if (memberFilter !== "all") {
        const involves =
          exp.paidBy === memberFilter ||
          (exp.participants || []).includes(memberFilter);
        if (!involves) return false;
      }
      if (!q) return true;
      const payerName = memberMap.get(exp.paidBy)?.name?.toLowerCase() || "";
      const categoryLabel = normalizeCategoryLabel(exp.category).toLowerCase();
      return (
        (exp.title || "").toLowerCase().includes(q) ||
        (exp.note || "").toLowerCase().includes(q) ||
        payerName.includes(q) ||
        categoryLabel.includes(q)
      );
    });
  }, [sortedExpenses, query, memberFilter, memberMap]);

  const groupedCategories = useMemo(() => {
    const map = new Map();

    for (const exp of filtered) {
      const isSettlement = exp.type === "settlement";
      const label = isSettlement
        ? "Settlements"
        : normalizeCategoryLabel(exp.category);
      if (!map.has(label)) {
        map.set(label, {
          label,
          isSettlement,
          items: [],
          totalMinor: 0,
          contributorTotals: new Map(),
        });
      }
      const bucket = map.get(label);
      bucket.items.push(exp);
      bucket.totalMinor += Math.round(exp.amountMinor || 0);

      if (!isSettlement) {
        const shares = getExpenseShares(exp);
        for (const [mId, amt] of Object.entries(shares)) {
          bucket.contributorTotals.set(
            mId,
            (bucket.contributorTotals.get(mId) || 0) + amt,
          );
        }
      }
    }

    const defaultOrder = DEFAULT_CATEGORIES.map((c) => c.toLowerCase());
    return Array.from(map.values()).sort((a, b) => {
      if (a.isSettlement !== b.isSettlement) return a.isSettlement ? 1 : -1;
      const idxA = defaultOrder.indexOf(a.label.toLowerCase());
      const idxB = defaultOrder.indexOf(b.label.toLowerCase());
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.label.localeCompare(b.label);
    });
  }, [filtered]);

  const hasFilters = query.trim().length > 0 || memberFilter !== "all";

  return (
    <div className="main-column">
      <div className="section-toolbar">
        <div className="toolbar-top">
          <div className="toolbar-heading">
            <h2 className="card-title">Expenses by Category</h2>
            <span className="count-pill tabular">
              {groupedCategories.length}{" "}
              {groupedCategories.length === 1 ? "category" : "categories"}
            </span>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onAddExpense}
            disabled={members.length === 0}
          >
            <Plus size={15} />
            Add expense
          </button>
        </div>

        {expenses.length > 0 && (
          <>
            <div className="search-row">
              <div className="search-input-wrap">
                <Search size={14} className="search-icon" />
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search expenses, categories, or payers..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              {hasFilters && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setQuery("");
                    setMemberFilter("all");
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            {members.length > 1 && (
              <div className="chip-row">
                <button
                  type="button"
                  className={`filter-chip ${memberFilter === "all" ? "active" : ""}`}
                  onClick={() => setMemberFilter("all")}
                >
                  Everyone
                </button>
                {members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`filter-chip ${memberFilter === m.id ? "active" : ""}`}
                    onClick={() =>
                      setMemberFilter(memberFilter === m.id ? "all" : m.id)
                    }
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {members.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <div className="empty-icon">
              <Users size={22} />
            </div>
            <h3 className="empty-title">Add participants first</h3>
            <p className="empty-sub">
              Add at least one participant on the right panel to start logging
              expenses.
            </p>
          </div>
        </section>
      ) : expenses.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <div className="empty-icon">
              <Receipt size={22} />
            </div>
            <h3 className="empty-title">No expenses logged yet</h3>
            <p className="empty-sub">
              Each expense category will appear here as its own card with
              contributors and individual share breakdowns.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onAddExpense}
            >
              <Plus size={15} />
              Add first expense
            </button>
          </div>
        </section>
      ) : groupedCategories.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <div className="empty-icon">
              <Layers size={20} />
            </div>
            <h3 className="empty-title">No matching expenses</h3>
            <p className="empty-sub">
              Try clearing your search or selecting Everyone.
            </p>
          </div>
        </section>
      ) : (
        <div className="category-cards-stack">
          {groupedCategories.map((group) => {
            const contributorEntries = Array.from(
              group.contributorTotals.entries(),
            ).filter(([id, amt]) => memberMap.has(id) && amt > 0);

            return (
              <section className="card" key={group.label}>
                <div className="card-header">
                  <div className="card-title-wrap">
                    <div
                      className={`cat-tile ${group.isSettlement ? "settlement" : ""}`}
                    >
                      <CategoryIcon
                        category={
                          group.isSettlement ? "settlement" : group.label
                        }
                        size={17}
                      />
                    </div>
                    <h3 className="card-title">{group.label}</h3>
                    <span className="count-pill tabular">
                      {group.items.length}{" "}
                      {group.items.length === 1 ? "item" : "items"}
                    </span>
                  </div>

                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <span className="category-total tabular">
                      {formatMoney(group.totalMinor, currency)}
                    </span>
                    {!group.isSettlement && (
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => onAddExpenseInCategory(group.label)}
                        title={`Add expense in ${group.label}`}
                        aria-label={`Add expense in ${group.label}`}
                        style={{ width: 30, height: 30 }}
                      >
                        <Plus size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {!group.isSettlement && contributorEntries.length > 0 && (
                  <div className="cat-contrib-summary">
                    <span className="cat-contrib-label">Shares:</span>
                    {contributorEntries.map(([mId, amountMinor]) => {
                      const member = memberMap.get(mId);
                      return (
                        <span className="contrib-chip tabular" key={mId}>
                          <span>{member?.name}</span>
                          <strong>{formatMoney(amountMinor, currency)}</strong>
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="expense-list">
                  {group.items.map((exp) => {
                    const isSettlement = exp.type === "settlement";
                    const payer = memberMap.get(exp.paidBy);
                    const payerName = payer?.name || "Participant";
                    const shares = !isSettlement ? getExpenseShares(exp) : {};
                    const shareEntries = Object.entries(shares).filter(
                      ([id, amt]) => memberMap.has(id) && amt > 0,
                    );

                    const splitSummary = isSettlement
                      ? `${payerName} paid ${memberMap.get(exp.participants?.[0])?.name || "Participant"}`
                      : exp.splitType === "exact"
                        ? `Custom split · ${shareEntries.length} ${shareEntries.length === 1 ? "contributor" : "contributors"}`
                        : `Equal split · ${shareEntries.length} of ${members.length}`;

                    return (
                      <div
                        key={exp.id}
                        className={`expense-row ${isSettlement ? "settlement" : ""}`}
                      >
                        <div className="expense-main">
                          <div className="expense-title">
                            <span>{exp.title}</span>
                            {isSettlement && (
                              <span className="settlement-badge">Settled</span>
                            )}
                          </div>

                          <div className="expense-meta">
                            {!isSettlement && (
                              <>
                                <span>
                                  Paid by <strong>{payerName}</strong>
                                </span>
                                <span className="meta-dot">·</span>
                              </>
                            )}
                            <span>{splitSummary}</span>
                            {exp.date && (
                              <>
                                <span className="meta-dot">·</span>
                                <span>{formatShortDate(exp.date)}</span>
                              </>
                            )}
                          </div>

                          {!isSettlement && shareEntries.length > 0 && (
                            <div className="expense-shares-row">
                              {shareEntries.map(([mId, shareMinor]) => (
                                <span
                                  className="contrib-chip tabular"
                                  key={mId}
                                >
                                  <span>{memberMap.get(mId)?.name}</span>
                                  <strong>
                                    {formatMoney(shareMinor, currency)}
                                  </strong>
                                </span>
                              ))}
                            </div>
                          )}

                          {exp.note && (
                            <div className="expense-note">{exp.note}</div>
                          )}
                        </div>

                        <div className="expense-right">
                          <div
                            className={`expense-amount tabular ${isSettlement ? "settlement" : ""}`}
                          >
                            {formatMoney(exp.amountMinor, currency)}
                          </div>
                          <div className="expense-actions">
                            {!isSettlement && (
                              <button
                                type="button"
                                className="btn-icon"
                                onClick={() => onEditExpense(exp)}
                                aria-label={`Edit ${exp.title}`}
                                title="Edit expense"
                                style={{ width: 30, height: 30 }}
                              >
                                <Pencil size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-icon danger"
                              onClick={() => onDeleteExpense(exp)}
                              aria-label={`Delete ${exp.title}`}
                              title={
                                isSettlement
                                  ? "Undo settlement"
                                  : "Delete expense"
                              }
                              style={{ width: 30, height: 30 }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
