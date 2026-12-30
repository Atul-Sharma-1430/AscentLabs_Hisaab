import { useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  UserPlus,
  X,
} from "lucide-react";
import { Avatar } from "./Avatar.jsx";
import {
  formatMoney,
  formatSignedMoney,
  toMinorUnits,
} from "../utils/currency.js";

export function SettlementPanel({
  members,
  balances,
  settlements,
  pairwiseCount,
  currency,
  expenseMemberIds,
  onMarkSettled,
  onCopySummary,
  onAddMember,
  onRemoveMember,
}) {
  const [newName, setNewName] = useState("");
  const [newBalanceStr, setNewBalanceStr] = useState("");
  const [memberError, setMemberError] = useState("");
  const [copied, setCopied] = useState(false);

  const maxAbsNet = Math.max(1, ...balances.map((b) => Math.abs(b.net || 0)));

  const savedCount =
    pairwiseCount > settlements.length && settlements.length > 0
      ? pairwiseCount - settlements.length
      : 0;

  const handleCopy = async () => {
    const ok = await onCopySummary();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setMemberError("Enter a participant name.");
      return;
    }
    const exists = members.some(
      (m) => m.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) {
      setMemberError(`${trimmed} is already in this plan.`);
      return;
    }

    let initialBalanceMinor = 0;
    const rawBal = newBalanceStr.trim();
    if (rawBal !== "") {
      const parsed = toMinorUnits(rawBal);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setMemberError("Enter a valid starting balance (0 or greater).");
        return;
      }
      initialBalanceMinor = parsed;
    }

    onAddMember(trimmed, initialBalanceMinor);
    setNewName("");
    setNewBalanceStr("");
    setMemberError("");
  };

  return (
    <aside className="side-column">
      <section className="card">
        <div className="card-header">
          <div className="card-title-wrap">
            <h2 className="card-title">Settle up</h2>
            {savedCount > 0 && (
              <span
                className="saved-pill"
                title={`Simplified from ${pairwiseCount} raw debts to ${settlements.length} optimal transfers`}
              >
                {settlements.length} vs {pairwiseCount} debts
              </span>
            )}
          </div>
          {members.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleCopy}
              title="Copy settlement summary"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>

        <div className="card-body">
          {settlements.length === 0 ? (
            <div className="settled-banner">
              <div className="settled-icon">
                <CheckCircle2 size={22} />
              </div>
              <div className="settled-title">
                {members.length === 0 ? "No transfers yet" : "All settled up!"}
              </div>
              <div className="settled-sub">
                {members.length === 0
                  ? "Add participants and expenses to calculate settlements."
                  : "Nobody owes anything right now."}
              </div>
            </div>
          ) : (
            <div className="settlement-list">
              {settlements.map((t) => (
                <div className="transfer-row" key={`${t.from}_${t.to}`}>
                  <div className="transfer-parties">
                    <Avatar name={t.fromName} color={t.fromColor} size={28} />
                    <div className="transfer-text">
                      <strong>{t.fromName}</strong>
                      <ArrowRight
                        size={12}
                        style={{
                          display: "inline",
                          verticalAlign: "-2px",
                          margin: "0 4px",
                          color: "var(--ink-muted)",
                        }}
                      />
                      <strong>{t.toName}</strong>
                    </div>
                  </div>
                  <div className="transfer-right">
                    <span className="transfer-amount tabular">
                      {formatMoney(t.amountMinor, currency)}
                    </span>
                    <button
                      type="button"
                      className="btn-settle"
                      onClick={() => onMarkSettled(t)}
                      title={`Record payment from ${t.fromName} to ${t.toName}`}
                    >
                      Mark paid
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {balances.length > 0 && (
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Participant Balances</h2>
            <span className="count-pill tabular">{balances.length}</span>
          </div>
          <div className="card-body">
            <div className="balance-list">
              {balances.map((b) => {
                const pct = Math.min(100, (Math.abs(b.net) / maxAbsNet) * 100);
                const state = b.net > 0 ? "pos" : b.net < 0 ? "neg" : "zero";
                return (
                  <div className="balance-item" key={b.memberId}>
                    <div className="balance-top">
                      <div className="balance-name-wrap">
                        <Avatar name={b.name} color={b.color} size={26} />
                        <span className="balance-name">{b.name}</span>
                      </div>
                      <span className={`balance-amount tabular ${state}`}>
                        {b.net === 0
                          ? "Settled"
                          : formatSignedMoney(b.net, currency)}
                      </span>
                    </div>

                    <div className="wallet-stats tabular">
                      <div className="wallet-stat">
                        <span className="wallet-stat-label">Remaining</span>
                        <span
                          className={`wallet-stat-val ${b.remainingBalance < 0 ? "neg" : "pos"}`}
                        >
                          {formatMoney(b.remainingBalance, currency)}
                        </span>
                      </div>
                      <div className="wallet-stat">
                        <span className="wallet-stat-label">Paid</span>
                        <span className="wallet-stat-val">
                          {formatMoney(b.paid, currency)}
                        </span>
                      </div>
                      <div className="wallet-stat">
                        <span className="wallet-stat-label">Share</span>
                        <span className="wallet-stat-val">
                          {formatMoney(b.share, currency)}
                        </span>
                      </div>
                    </div>

                    <div className="balance-track" aria-hidden="true">
                      <div className="balance-half left">
                        {b.net < 0 && (
                          <div
                            className="balance-fill neg"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                      </div>
                      <div className="balance-half right">
                        {b.net > 0 && (
                          <div
                            className="balance-fill pos"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-header">
          <div className="card-title-wrap">
            <h2 className="card-title">Participants</h2>
            <span className="count-pill tabular">{members.length}</span>
          </div>
        </div>
        <div className="card-body">
          <form className="add-member-grid" onSubmit={handleAdd}>
            <input
              type="text"
              className="text-input"
              placeholder="Participant name"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (memberError) setMemberError("");
              }}
              maxLength={32}
            />
            <input
              type="text"
              inputMode="decimal"
              className="text-input tabular"
              placeholder="Balance"
              title="Initial available balance"
              value={newBalanceStr}
              onChange={(e) => {
                setNewBalanceStr(e.target.value);
                if (memberError) setMemberError("");
              }}
            />
            <button
              type="submit"
              className="btn btn-secondary"
              aria-label="Add participant"
            >
              <UserPlus size={15} />
              Add
            </button>
          </form>
          {memberError && <div className="inline-error">{memberError}</div>}

          {members.length === 0 ? (
            <div
              style={{
                fontSize: 12.5,
                color: "var(--ink-muted)",
                textAlign: "center",
                padding: "6px 0",
              }}
            >
              No participants added yet.
            </div>
          ) : (
            <div className="member-list">
              {balances.map((b) => {
                const inUse = expenseMemberIds.has(b.memberId);
                return (
                  <div className="member-row" key={b.memberId}>
                    <div className="member-info">
                      <Avatar name={b.name} color={b.color} size={28} />
                      <div style={{ minWidth: 0 }}>
                        <div className="member-name">{b.name}</div>
                        <div className="member-sub tabular">
                          Started with {formatMoney(b.initialBalance, currency)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-icon danger"
                      disabled={inUse}
                      onClick={() => onRemoveMember(b.memberId, b.name)}
                      title={
                        inUse
                          ? `Delete expenses involving ${b.name} first to remove them`
                          : `Remove ${b.name}`
                      }
                      aria-label={`Remove ${b.name}`}
                      style={{ width: 28, height: 28 }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </aside>
  );
}
