import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { Avatar } from "./Avatar.jsx";
import {
  DEFAULT_CATEGORIES,
  getCanonicalCategory,
  normalizeCategoryLabel,
  todayISO,
} from "../utils/storage.js";
import {
  formatMoney,
  getCurrencyMeta,
  minorToInputString,
  toMinorUnits,
} from "../utils/currency.js";
import { computeEqualSplits } from "../utils/settlement.js";

const CUSTOM_OPTION = "__custom__";

export function ExpenseModal({
  members,
  balances,
  existingCategories,
  currency,
  initialExpense,
  defaultCategory,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(initialExpense);
  const { symbol } = getCurrencyMeta(currency);

  const balanceMap = useMemo(
    () => new Map((balances || []).map((b) => [b.memberId, b])),
    [balances],
  );

  const categoryOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const raw of [...DEFAULT_CATEGORIES, ...(existingCategories || [])]) {
      const label = normalizeCategoryLabel(raw);
      if (label === "Settlement") continue;
      const lower = label.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        list.push(label);
      }
    }
    return list;
  }, [existingCategories]);

  const initialCatLabel = initialExpense
    ? normalizeCategoryLabel(initialExpense.category)
    : defaultCategory
      ? normalizeCategoryLabel(defaultCategory)
      : DEFAULT_CATEGORIES[0];

  const [selectedIds, setSelectedIds] = useState(() => {
    if (initialExpense?.participants?.length) {
      return initialExpense.participants.filter((id) =>
        members.some((m) => m.id === id),
      );
    }
    return members.map((m) => m.id);
  });

  const [title, setTitle] = useState(initialExpense?.title || "");
  const [amountStr, setAmountStr] = useState(
    initialExpense ? minorToInputString(initialExpense.amountMinor) : "",
  );
  const [paidBy, setPaidBy] = useState(
    initialExpense?.paidBy || members[0]?.id || "",
  );
  const [categorySelect, setCategorySelect] = useState(() =>
    categoryOptions.some(
      (c) => c.toLowerCase() === initialCatLabel.toLowerCase(),
    )
      ? categoryOptions.find(
          (c) => c.toLowerCase() === initialCatLabel.toLowerCase(),
        )
      : CUSTOM_OPTION,
  );
  const [customCategory, setCustomCategory] = useState(() =>
    categoryOptions.some(
      (c) => c.toLowerCase() === initialCatLabel.toLowerCase(),
    )
      ? ""
      : initialCatLabel,
  );
  const [date, setDate] = useState(initialExpense?.date || todayISO());
  const [note, setNote] = useState(initialExpense?.note || "");
  const [splitType, setSplitType] = useState(
    initialExpense?.splitType || "equal",
  );

  const [exactInputs, setExactInputs] = useState(() => {
    const map = {};
    for (const m of members) {
      const val = initialExpense?.exactSplits?.[m.id];
      map[m.id] =
        Number.isFinite(val) && val > 0 ? minorToInputString(val) : "";
    }
    return map;
  });

  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const parsedAmount = toMinorUnits(amountStr);
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;

  const payerPreview = useMemo(() => {
    const b = balanceMap.get(paidBy);
    if (!b) return null;
    const refundedOldAmount =
      isEditing && initialExpense?.paidBy === paidBy
        ? initialExpense.amountMinor || 0
        : 0;
    const availableBefore = b.remainingBalance + refundedOldAmount;
    const afterPayment = validAmount
      ? availableBefore - parsedAmount
      : availableBefore;
    return { name: b.name, availableBefore, afterPayment };
  }, [
    balanceMap,
    paidBy,
    isEditing,
    initialExpense,
    validAmount,
    parsedAmount,
  ]);

  const equalPreview = useMemo(() => {
    if (!validAmount || selectedIds.length === 0) return {};
    return computeEqualSplits(parsedAmount, selectedIds);
  }, [validAmount, parsedAmount, selectedIds]);

  const exactSummary = useMemo(() => {
    let allocated = 0;
    let hasInvalid = false;
    const splits = {};
    for (const m of members) {
      if (!selectedIds.includes(m.id)) continue;
      const raw = (exactInputs[m.id] || "").trim();
      if (!raw) continue;
      const minor = toMinorUnits(raw);
      if (!Number.isFinite(minor) || minor < 0) {
        hasInvalid = true;
        continue;
      }
      if (minor > 0) {
        splits[m.id] = minor;
        allocated += minor;
      }
    }
    return {
      allocated,
      remaining: validAmount ? parsedAmount - allocated : 0,
      hasInvalid,
      splits,
    };
  }, [members, selectedIds, exactInputs, validAmount, parsedAmount]);

  const toggleParticipant = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    if (error) setError("");
  };

  const handleSelectAll = () => {
    setSelectedIds(members.map((m) => m.id));
    if (error) setError("");
  };

  const handleSplitEvenlyIntoExact = () => {
    if (!validAmount || selectedIds.length === 0) return;
    const splits = computeEqualSplits(parsedAmount, selectedIds);
    const next = {};
    for (const m of members) {
      next[m.id] = splits[m.id] ? minorToInputString(splits[m.id]) : "";
    }
    setExactInputs(next);
    if (error) setError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (selectedIds.length === 0) {
      setError("Select at least one contributor for this expense.");
      return;
    }

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Enter an expense description.");
      return;
    }

    if (!validAmount) {
      setError("Enter a valid amount greater than 0 (up to 2 decimal places).");
      return;
    }

    if (!paidBy || !members.some((m) => m.id === paidBy)) {
      setError("Select who made the payment.");
      return;
    }

    let finalCategory = categorySelect;
    if (categorySelect === CUSTOM_OPTION) {
      const trimmedCustom = customCategory.trim();
      if (!trimmedCustom) {
        setError(
          "Enter a custom category name or choose one from the dropdown.",
        );
        return;
      }
      finalCategory = getCanonicalCategory(trimmedCustom, categoryOptions);
    }

    if (splitType === "equal") {
      onSave({
        title: cleanTitle,
        amountMinor: parsedAmount,
        paidBy,
        category: finalCategory,
        date: date || todayISO(),
        note: note.trim(),
        splitType: "equal",
        participants: selectedIds,
        exactSplits: null,
      });
      return;
    }

    if (exactSummary.hasInvalid) {
      setError("One or more custom contributor amounts are invalid.");
      return;
    }
    const exactParticipants = Object.keys(exactSummary.splits);
    if (exactParticipants.length === 0) {
      setError("Enter amounts for at least one selected contributor.");
      return;
    }
    if (exactSummary.allocated !== parsedAmount) {
      setError(
        exactSummary.remaining > 0
          ? `Assign the remaining ${formatMoney(exactSummary.remaining, currency)} to match the total.`
          : `Contributor amounts exceed the total by ${formatMoney(-exactSummary.remaining, currency)}.`,
      );
      return;
    }

    onSave({
      title: cleanTitle,
      amountMinor: parsedAmount,
      paidBy,
      category: finalCategory,
      date: date || todayISO(),
      note: note.trim(),
      splitType: "exact",
      participants: exactParticipants,
      exactSplits: exactSummary.splits,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {isEditing ? "Edit Expense" : "Add Expense"}
          </h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="form-error">{error}</div>}

            <div className="field">
              <span className="field-label">
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span className="step-badge">Step 1</span>
                  Select contributors
                </span>
                {selectedIds.length < members.length && (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={handleSelectAll}
                  >
                    Select all
                  </button>
                )}
              </span>

              <div className="split-box">
                <div className="split-box-head">
                  <span>
                    Divided only among <strong>{selectedIds.length}</strong> of{" "}
                    {members.length} selected
                  </span>
                  {selectedIds.length > 1 && (
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() =>
                        setSplitType(splitType === "equal" ? "exact" : "equal")
                      }
                    >
                      {splitType === "equal"
                        ? "Use exact amounts"
                        : "Split equally"}
                    </button>
                  )}
                </div>

                {members.map((member) => {
                  const checked = selectedIds.includes(member.id);
                  return (
                    <div className="split-row" key={member.id}>
                      <label className="split-check-label">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParticipant(member.id)}
                        />
                        <Avatar
                          name={member.name}
                          color={member.color}
                          size={24}
                        />
                        <span>{member.name}</span>
                      </label>

                      {splitType === "equal" ? (
                        <span className="split-share-preview tabular">
                          {checked && validAmount
                            ? formatMoney(
                                equalPreview[member.id] || 0,
                                currency,
                              )
                            : "—"}
                        </span>
                      ) : checked ? (
                        <div className="amount-input-wrap">
                          <span
                            className="amount-prefix"
                            style={{ fontSize: 12, left: 9 }}
                          >
                            {symbol}
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            className="text-input exact-input tabular"
                            style={{ paddingLeft: 22 }}
                            placeholder="0"
                            value={exactInputs[member.id] || ""}
                            onChange={(e) => {
                              setExactInputs((prev) => ({
                                ...prev,
                                [member.id]: e.target.value,
                              }));
                              if (error) setError("");
                            }}
                          />
                        </div>
                      ) : (
                        <span className="split-share-preview">Excluded</span>
                      )}
                    </div>
                  );
                })}

                {splitType === "exact" && (
                  <div
                    className="split-box-head"
                    style={{
                      borderTop: "1px solid var(--border)",
                      borderBottom: "none",
                    }}
                  >
                    <span>
                      {!validAmount ? (
                        "Enter expense amount below"
                      ) : exactSummary.remaining === 0 &&
                        exactSummary.allocated > 0 ? (
                        <span className="split-status-ok">
                          Matches total exactly
                        </span>
                      ) : exactSummary.remaining > 0 ? (
                        <span className="split-status-warn">
                          {formatMoney(exactSummary.remaining, currency)} left
                          to assign
                        </span>
                      ) : (
                        <span className="split-status-warn">
                          {formatMoney(-exactSummary.remaining, currency)} over
                          total
                        </span>
                      )}
                    </span>
                    {validAmount && selectedIds.length > 0 && (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={handleSplitEvenlyIntoExact}
                      >
                        Auto-fill equal
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="exp-title">
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span className="step-badge">Step 2</span>
                  Expense description
                </span>
              </label>
              <input
                id="exp-title"
                type="text"
                className="text-input"
                placeholder="Enter expense description"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError("");
                }}
                maxLength={80}
              />
            </div>

            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="exp-amount">
                  Amount
                </label>
                <div className="amount-input-wrap">
                  <span className="amount-prefix">{symbol}</span>
                  <input
                    id="exp-amount"
                    type="text"
                    inputMode="decimal"
                    className="text-input amount-input tabular"
                    placeholder="0"
                    value={amountStr}
                    onChange={(e) => {
                      setAmountStr(e.target.value);
                      if (error) setError("");
                    }}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="exp-paidby">
                  Paid by
                </label>
                <select
                  id="exp-paidby"
                  className="text-input"
                  value={paidBy}
                  onChange={(e) => setPaidBy(e.target.value)}
                >
                  {members.map((m) => {
                    const bal = balanceMap.get(m.id);
                    const avail = bal
                      ? formatMoney(bal.remainingBalance, currency)
                      : "";
                    return (
                      <option key={m.id} value={m.id}>
                        {m.name} {avail ? `(${avail} left)` : ""}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {payerPreview && validAmount && (
              <div
                className={`deduction-hint tabular ${payerPreview.afterPayment < 0 ? "warn" : ""}`}
              >
                <span>{payerPreview.name}’s balance after payment</span>
                <strong>
                  {formatMoney(payerPreview.afterPayment, currency)}
                </strong>
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="exp-category">
                Category
              </label>
              <select
                id="exp-category"
                className="text-input"
                value={categorySelect}
                onChange={(e) => {
                  setCategorySelect(e.target.value);
                  if (error) setError("");
                }}
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>+ Custom category...</option>
              </select>

              {categorySelect === CUSTOM_OPTION && (
                <input
                  type="text"
                  className="text-input"
                  placeholder="Enter custom category name"
                  value={customCategory}
                  onChange={(e) => {
                    setCustomCategory(e.target.value);
                    if (error) setError("");
                  }}
                  maxLength={36}
                  autoFocus
                />
              )}
            </div>

            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="exp-date">
                  Date
                </label>
                <input
                  id="exp-date"
                  type="date"
                  className="text-input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="exp-note">
                  Note (optional)
                </label>
                <input
                  id="exp-note"
                  type="text"
                  className="text-input"
                  placeholder="Add an optional note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={120}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {isEditing ? "Save Changes" : "Add Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
