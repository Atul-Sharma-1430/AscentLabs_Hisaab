import { useMemo, useState } from "react";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import {
  CURRENCIES,
  formatMoney,
  getCurrencyMeta,
  toMinorUnits,
} from "../utils/currency.js";
import { AVATAR_COLORS } from "../utils/storage.js";

function resizeRows(prevRows, count) {
  const safeCount = Math.max(1, Math.min(20, count));
  if (safeCount === prevRows.length) return prevRows;
  if (safeCount < prevRows.length) return prevRows.slice(0, safeCount);
  const next = [...prevRows];
  while (next.length < safeCount) {
    next.push({ name: "", balanceStr: "" });
  }
  return next;
}

export function CreatePlanView({ onBack, onCreatePlan }) {
  const [planName, setPlanName] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [count, setCount] = useState(3);
  const [rows, setRows] = useState([
    { name: "", balanceStr: "" },
    { name: "", balanceStr: "" },
    { name: "", balanceStr: "" },
  ]);
  const [error, setError] = useState("");

  const { symbol } = getCurrencyMeta(currency);

  const handleCountChange = (nextCount) => {
    const parsed = Math.max(1, Math.min(20, Number(nextCount) || 1));
    setCount(parsed);
    setRows((prev) => resizeRows(prev, parsed));
    if (error) setError("");
  };

  const updateRow = (index, field, value) => {
    setRows((prev) =>
      prev.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row,
      ),
    );
    if (error) setError("");
  };

  const totalInitialMinor = useMemo(() => {
    return rows.reduce((sum, row) => {
      const val = (row.balanceStr || "").trim();
      if (!val) return sum;
      const minor = toMinorUnits(val);
      return Number.isFinite(minor) && minor > 0 ? sum + minor : sum;
    }, 0);
  }, [rows]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = planName.trim();
    if (!cleanName) {
      setError("Enter a name for this plan.");
      return;
    }

    const seenNames = new Set();
    const members = [];

    for (let i = 0; i < rows.length; i += 1) {
      const name = rows[i].name.trim();
      if (!name) {
        setError(`Enter a name for participant ${i + 1}.`);
        return;
      }
      const lower = name.toLowerCase();
      if (seenNames.has(lower)) {
        setError(`Duplicate participant name: "${name}". Use distinct names.`);
        return;
      }
      seenNames.add(lower);

      const rawBal = (rows[i].balanceStr || "").trim();
      let initialBalanceMinor = 0;
      if (rawBal !== "") {
        const parsed = toMinorUnits(rawBal);
        if (!Number.isFinite(parsed) || parsed < 0) {
          setError(
            `Enter a valid starting balance for ${name} (0 or greater).`,
          );
          return;
        }
        initialBalanceMinor = parsed;
      }

      members.push({ name, initialBalanceMinor });
    }

    onCreatePlan({ name: cleanName, currency, members });
  };

  return (
    <div className="create-wrap">
      <div className="page-header">
        <div className="page-header-left">
          <button type="button" className="back-link" onClick={onBack}>
            <ArrowLeft size={15} />
            Back to home
          </button>
          <h1 className="page-title">Plan a New Hisaab</h1>
          <p className="page-sub">
            Add your group size, participant names, and each person’s starting
            balance.
          </p>
        </div>
      </div>

      <form className="card" onSubmit={handleSubmit}>
        <div className="modal-body">
          {error && <div className="form-error">{error}</div>}

          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="plan-name">
                Plan name
              </label>
              <input
                id="plan-name"
                type="text"
                className="text-input"
                placeholder="Enter plan name"
                value={planName}
                onChange={(e) => {
                  setPlanName(e.target.value);
                  if (error) setError("");
                }}
                maxLength={60}
                autoFocus
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="plan-currency">
                Currency
              </label>
              <select
                id="plan-currency"
                className="text-input"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="participant-count">
              Number of participants
            </label>
            <div className="stepper-wrap">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => handleCountChange(count - 1)}
                disabled={count <= 1}
                aria-label="Decrease participants"
              >
                <Minus size={15} />
              </button>
              <input
                id="participant-count"
                type="number"
                min={1}
                max={20}
                className="stepper-input tabular"
                value={count}
                onChange={(e) => handleCountChange(e.target.value)}
              />
              <button
                type="button"
                className="stepper-btn"
                onClick={() => handleCountChange(count + 1)}
                disabled={count >= 20}
                aria-label="Increase participants"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>

          <div className="field">
            <span className="field-label">Participants & initial balances</span>
            <div className="split-box">
              <div className="participant-builder-head">
                <span>#</span>
                <span>Participant name</span>
                <span>Initial balance</span>
              </div>
              {rows.map((row, idx) => {
                const palette = AVATAR_COLORS[idx % AVATAR_COLORS.length];
                return (
                  <div className="participant-builder-row" key={idx}>
                    <span
                      className="participant-idx tabular"
                      style={{ backgroundColor: palette.bg, color: palette.fg }}
                    >
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      className="text-input"
                      placeholder={`Participant ${idx + 1} name`}
                      value={row.name}
                      onChange={(e) => updateRow(idx, "name", e.target.value)}
                      maxLength={32}
                    />
                    <div className="amount-input-wrap">
                      <span className="amount-prefix">{symbol}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        className="text-input amount-input tabular"
                        placeholder="0"
                        value={row.balanceStr}
                        onChange={(e) =>
                          updateRow(idx, "balanceStr", e.target.value)
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="builder-summary">
            <span>
              Total starting pool across {count}{" "}
              {count === 1 ? "person" : "people"}
            </span>
            <strong className="tabular">
              {formatMoney(totalInitialMinor, currency)}
            </strong>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Create Plan
          </button>
        </div>
      </form>
    </div>
  );
}
