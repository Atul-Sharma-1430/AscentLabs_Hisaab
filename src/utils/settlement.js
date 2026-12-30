import { formatMoney, formatSignedMoney } from './currency.js';

export function computeEqualSplits(amountMinor, participantIds) {
  const shares = {};
  if (!participantIds || participantIds.length === 0 || amountMinor === 0) {
    return shares;
  }
  const count = participantIds.length;
  const base = Math.floor(amountMinor / count);
  const remainder = amountMinor - base * count;
  participantIds.forEach((id, idx) => {
    shares[id] = base + (idx < remainder ? 1 : 0);
  });
  return shares;
}

export function getExpenseShares(expense) {
  if (!expense) return {};
  if (expense.type === 'settlement') {
    const recipient = expense.participants?.[0];
    return recipient ? { [recipient]: expense.amountMinor } : {};
  }
  if (expense.splitType === 'exact' && expense.exactSplits) {
    const shares = {};
    for (const [memberId, value] of Object.entries(expense.exactSplits)) {
      if (value > 0) shares[memberId] = Math.round(value);
    }
    return shares;
  }
  return computeEqualSplits(Math.round(expense.amountMinor), expense.participants || []);
}

export function computeBalances(members, expenses) {
  const byId = new Map();
  let totalInitialBalance = 0;

  for (const member of members) {
    const initial = Math.round(member.initialBalanceMinor || 0);
    totalInitialBalance += initial;
    byId.set(member.id, {
      memberId: member.id,
      name: member.name,
      color: member.color,
      initialBalance: initial,
      paid: 0,
      share: 0,
      settlementsSent: 0,
      settlementsReceived: 0,
      remainingBalance: initial,
      net: 0,
    });
  }

  let totalSpent = 0;
  let expenseCount = 0;
  let settlementCount = 0;

  for (const expense of expenses) {
    const amount = Math.round(expense.amountMinor || 0);
    if (amount <= 0) continue;

    if (expense.type === 'settlement') {
      settlementCount += 1;
      const from = byId.get(expense.paidBy);
      const toId = expense.participants?.[0];
      const to = byId.get(toId);
      if (from && to && from.memberId !== to.memberId) {
        from.settlementsSent += amount;
        from.remainingBalance -= amount;
        from.net += amount;

        to.settlementsReceived += amount;
        to.remainingBalance += amount;
        to.net -= amount;
      }
      continue;
    }

    expenseCount += 1;
    totalSpent += amount;

    const payer = byId.get(expense.paidBy);
    if (payer) {
      payer.paid += amount;
      payer.remainingBalance -= amount;
      payer.net += amount;
    }

    const shares = getExpenseShares(expense);
    for (const [memberId, shareMinor] of Object.entries(shares)) {
      const target = byId.get(memberId);
      if (target) {
        target.share += shareMinor;
        target.net -= shareMinor;
      }
    }
  }

  const totalRemainingBalance = totalInitialBalance - totalSpent;

  return {
    balances: Array.from(byId.values()),
    totalSpent,
    totalInitialBalance,
    totalRemainingBalance,
    expenseCount,
    settlementCount,
  };
}

export function computePairwiseDebtCount(members, expenses) {
  const memberIds = new Set(members.map((m) => m.id));
  const pairMap = new Map();

  const addDebt = (from, to, amount) => {
    if (!from || !to || from === to || amount <= 0) return;
    if (!memberIds.has(from) || !memberIds.has(to)) return;
    const [a, b] = from < to ? [from, to] : [to, from];
    const key = `${a}|${b}`;
    const prev = pairMap.get(key) || 0;
    pairMap.set(key, prev + (from === a ? amount : -amount));
  };

  for (const expense of expenses) {
    const amount = Math.round(expense.amountMinor || 0);
    if (amount <= 0) continue;
    if (expense.type === 'settlement') {
      addDebt(expense.participants?.[0], expense.paidBy, amount);
      continue;
    }
    const shares = getExpenseShares(expense);
    for (const [participantId, shareMinor] of Object.entries(shares)) {
      if (participantId !== expense.paidBy) {
        addDebt(participantId, expense.paidBy, shareMinor);
      }
    }
  }

  let count = 0;
  for (const net of pairMap.values()) {
    if (net !== 0) count += 1;
  }
  return count;
}

function settleGreedy(entries) {
  const debtors = [];
  const creditors = [];

  for (const entry of entries) {
    if (entry.net < 0) debtors.push({ ...entry, remaining: -entry.net });
    else if (entry.net > 0) creditors.push({ ...entry, remaining: entry.net });
  }

  debtors.sort((a, b) => b.remaining - a.remaining);
  creditors.sort((a, b) => b.remaining - a.remaining);

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amountMinor = Math.min(debtor.remaining, creditor.remaining);

    if (amountMinor > 0) {
      transfers.push({
        from: debtor.memberId,
        fromName: debtor.name,
        fromColor: debtor.color,
        to: creditor.memberId,
        toName: creditor.name,
        toColor: creditor.color,
        amountMinor,
      });
    }

    debtor.remaining -= amountMinor;
    creditor.remaining -= amountMinor;
    if (debtor.remaining === 0) i += 1;
    if (creditor.remaining === 0) j += 1;
  }

  return transfers;
}

export function computeOptimalSettlements(balances) {
  const active = balances
    .filter((b) => Math.round(b.net) !== 0)
    .map((b) => ({ ...b, net: Math.round(b.net) }));

  const n = active.length;
  if (n <= 1) return [];

  const totalNet = active.reduce((sum, b) => sum + b.net, 0);
  if (totalNet !== 0 || n > 12) {
    return settleGreedy(active).sort((a, b) => b.amountMinor - a.amountMinor);
  }

  const size = 1 << n;
  const subsetSum = new Int32Array(size);
  for (let mask = 1; mask < size; mask += 1) {
    const lsb = mask & -mask;
    const bit = Math.clz32(lsb) ^ 31;
    subsetSum[mask] = subsetSum[mask ^ lsb] + active[bit].net;
  }

  const dp = new Int8Array(size);
  dp.fill(-1);
  dp[0] = 0;
  const chosenSub = new Int32Array(size);

  for (let mask = 1; mask < size; mask += 1) {
    if (subsetSum[mask] !== 0) continue;

    dp[mask] = 1;
    chosenSub[mask] = mask;

    const anchor = mask & -mask;
    for (let sub = (mask - 1) & mask; sub > 0; sub = (sub - 1) & mask) {
      if ((sub & anchor) === 0) continue;
      if (subsetSum[sub] !== 0) continue;
      const rest = mask ^ sub;
      if (dp[rest] !== -1) {
        const candidate = 1 + dp[rest];
        if (candidate > dp[mask]) {
          dp[mask] = candidate;
          chosenSub[mask] = sub;
        }
      }
    }
  }

  const fullMask = size - 1;
  if (dp[fullMask] <= 0) {
    return settleGreedy(active).sort((a, b) => b.amountMinor - a.amountMinor);
  }

  const transfers = [];
  let cursor = fullMask;
  while (cursor > 0) {
    const part = chosenSub[cursor];
    const groupEntries = [];
    for (let i = 0; i < n; i += 1) {
      if (part & (1 << i)) groupEntries.push(active[i]);
    }
    transfers.push(...settleGreedy(groupEntries));
    cursor ^= part;
  }

  return transfers.sort((a, b) => b.amountMinor - a.amountMinor);
}

export function buildShareSummary({ group, totalSpent, balances, settlements }) {
  const lines = [];
  const currency = group.currency || 'INR';

  lines.push(`Hisaab — ${group.name}`);
  lines.push(`Total spent: ${formatMoney(totalSpent, currency)} across ${group.members.length} people`);
  lines.push('');
  lines.push('Balances:');
  for (const b of balances) {
    const tag = b.net > 0 ? 'gets back' : b.net < 0 ? 'owes' : 'settled';
    lines.push(
      `• ${b.name}: Remaining ${formatMoney(b.remainingBalance, currency)} | Paid ${formatMoney(b.paid, currency)} | Share ${formatMoney(b.share, currency)} | Net ${formatSignedMoney(b.net, currency)} (${tag})`
    );
  }

  lines.push('');
  if (settlements.length === 0) {
    lines.push('All settled up! No transfers needed.');
  } else {
    lines.push(`Settle up (${settlements.length} ${settlements.length === 1 ? 'transfer' : 'transfers'}):`);
    for (const s of settlements) {
      lines.push(`• ${s.fromName} pays ${s.toName} ${formatMoney(s.amountMinor, currency)}`);
    }
  }

  return lines.join('\n');
}
