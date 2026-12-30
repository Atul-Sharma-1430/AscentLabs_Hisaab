import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEqualSplits,
  computeBalances,
  computeOptimalSettlements,
  computePairwiseDebtCount,
} from '../src/utils/settlement.js';
import { toMinorUnits, formatMoney } from '../src/utils/currency.js';

test('toMinorUnits parses whole, decimal, and comma-formatted inputs accurately', () => {
  assert.equal(toMinorUnits('100'), 10000);
  assert.equal(toMinorUnits('1,250.5'), 125050);
  assert.equal(toMinorUnits('99.99'), 9999);
  assert.equal(Number.isNaN(toMinorUnits('abc')), true);
  assert.equal(Number.isNaN(toMinorUnits('12.345')), true);
});

test('formatMoney omits trailing .00 for whole amounts and keeps decimals when needed', () => {
  assert.equal(formatMoney(125000, 'INR'), '₹1,250');
  assert.equal(formatMoney(125050, 'INR'), '₹1,250.50');
  assert.equal(formatMoney(4500, 'USD'), '$45');
});

test('computeEqualSplits preserves exact sum with remainder distribution', () => {
  const shares = computeEqualSplits(10000, ['a', 'b', 'c']);
  assert.equal(shares.a + shares.b + shares.c, 10000);
  assert.deepEqual(shares, { a: 3334, b: 3333, c: 3333 });
});

test('exact settlement partitioning strictly beats greedy on classic counterexample', () => {
  const balances = [
    { memberId: 'd1', name: 'P1', color: '#000', net: -500 },
    { memberId: 'd2', name: 'P2', color: '#000', net: -400 },
    { memberId: 'd3', name: 'P3', color: '#000', net: -300 },
    { memberId: 'c1', name: 'P4', color: '#000', net: 700 },
    { memberId: 'c2', name: 'P5', color: '#000', net: 500 },
  ];

  const transfers = computeOptimalSettlements(balances);
  assert.equal(transfers.length, 3);

  const residual = new Map(balances.map((b) => [b.memberId, b.net]));
  for (const t of transfers) {
    residual.set(t.from, residual.get(t.from) + t.amountMinor);
    residual.set(t.to, residual.get(t.to) - t.amountMinor);
  }
  for (const val of residual.values()) {
    assert.equal(val, 0);
  }
});

test('computeBalances deducts payments from initial balance and keeps settlements conserved', () => {
  const members = [
    { id: 'a', name: 'Member A', color: '#111', initialBalanceMinor: 500000 },
    { id: 'b', name: 'Member B', color: '#222', initialBalanceMinor: 500000 },
  ];
  const expenses = [
    {
      id: 'e1',
      type: 'expense',
      category: 'Hotel',
      amountMinor: 300000,
      paidBy: 'a',
      participants: ['a', 'b'],
      splitType: 'equal',
    },
    {
      id: 's1',
      type: 'settlement',
      category: 'Settlement',
      amountMinor: 150000,
      paidBy: 'b',
      participants: ['a'],
    },
  ];

  const { balances, totalSpent, totalInitialBalance, totalRemainingBalance } = computeBalances(
    members,
    expenses
  );

  assert.equal(totalInitialBalance, 1000000);
  assert.equal(totalSpent, 300000);
  assert.equal(totalRemainingBalance, 700000);

  const byId = Object.fromEntries(balances.map((b) => [b.memberId, b]));
  assert.equal(byId.a.remainingBalance, 350000);
  assert.equal(byId.b.remainingBalance, 350000);
  assert.equal(byId.a.net, 0);
  assert.equal(byId.b.net, 0);
  assert.equal(computeOptimalSettlements(balances).length, 0);
});

test('computeBalances divides expense only among selected contributors', () => {
  const members = [
    { id: 'm1', name: 'M1', color: '#111', initialBalanceMinor: 200000 },
    { id: 'm2', name: 'M2', color: '#222', initialBalanceMinor: 200000 },
    { id: 'm3', name: 'M3', color: '#333', initialBalanceMinor: 200000 },
    { id: 'm4', name: 'M4', color: '#444', initialBalanceMinor: 200000 },
    { id: 'm5', name: 'M5', color: '#555', initialBalanceMinor: 200000 },
  ];
  const expenses = [
    {
      id: 'e1',
      type: 'expense',
      category: 'Hotel',
      amountMinor: 300000,
      paidBy: 'm1',
      participants: ['m1', 'm2', 'm3'],
      splitType: 'equal',
    },
  ];

  const { balances, totalSpent } = computeBalances(members, expenses);
  assert.equal(totalSpent, 300000);

  const byId = Object.fromEntries(balances.map((b) => [b.memberId, b]));
  assert.equal(byId.m1.remainingBalance, -100000);
  assert.equal(byId.m1.share, 100000);
  assert.equal(byId.m2.share, 100000);
  assert.equal(byId.m3.share, 100000);
  assert.equal(byId.m4.share, 0);
  assert.equal(byId.m5.share, 0);
  assert.equal(byId.m4.net, 0);
  assert.equal(byId.m5.net, 0);
  assert.equal(computeOptimalSettlements(balances).length, 2);
  assert.equal(computePairwiseDebtCount(members, expenses), 2);
});
