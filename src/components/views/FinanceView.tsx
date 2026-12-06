import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import type {
  FinanceTransaction,
  HouseholdDataset,
  RecurringBill,
} from '../../types';
import {
  formatDateId,
  formatRibuanInput,
  formatRupiah,
  parseRibuanInput,
} from '../../utils/format';
import type { QuickAddMode } from '../QuickAddSheet';

interface FinanceViewProps {
  dataset: HouseholdDataset;
  onOpenQuickAdd: (mode: QuickAddMode) => void;
  onDeleteTransaction: (id: string) => void;
  onToggleBillPaid: (bill: RecurringBill, recordExpense: boolean) => void;
  onAddBill: (bill: Omit<RecurringBill, 'id' | 'status' | 'paidMonth'>) => void;
  onDeleteBill: (id: string) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  dataset,
  onOpenQuickAdd,
  onDeleteTransaction,
  onToggleBillPaid,
  onAddBill,
  onDeleteBill,
}) => {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [filterType, setFilterType] = useState<'ALL' | 'PEMASUKAN' | 'PENGELUARAN' | 'TABUNGAN'>('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterCreator, setFilterCreator] = useState('ALL');
  const [showBillForm, setShowBillForm] = useState(false);

  const [billTitle, setBillTitle] = useState('');
  const [billAmountStr, setBillAmountStr] = useState('');
  const [billDueDay, setBillDueDay] = useState('10');
  const [billCategory, setBillCategory] = useState(
    dataset.categories.find((c) => c.type === 'PENGELUARAN')?.name || 'Listrik, Air & Internet'
  );

  const monthOptions = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    dataset.transactions.forEach((t) => {
      if (t.date.length >= 7) set.add(t.date.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [dataset.transactions, currentMonth]);

  const creators = useMemo(() => {
    const set = new Set<string>();
    dataset.transactions.forEach((t) => {
      if (t.createdBy) set.add(t.createdBy);
    });
    return Array.from(set);
  }, [dataset.transactions]);

  const monthTransactions = useMemo(
    () => dataset.transactions.filter((t) => t.date.startsWith(selectedMonth)),
    [dataset.transactions, selectedMonth]
  );

  const filteredTransactions = useMemo(() => {
    return monthTransactions
      .filter((t) => (filterType === 'ALL' ? true : t.type === filterType))
      .filter((t) => (filterCategory === 'ALL' ? true : t.category === filterCategory))
      .filter((t) => (filterCreator === 'ALL' ? true : t.createdBy === filterCreator))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [monthTransactions, filterType, filterCategory, filterCreator]);

  const expenseCategories = dataset.categories.filter(
    (c) => c.type === 'PENGELUARAN' && c.monthlyLimit > 0
  );

  const handleCreateBill = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseRibuanInput(billAmountStr);
    if (!billTitle.trim() || amt <= 0) return;
    onAddBill({
      title: billTitle.trim(),
      category: billCategory,
      amount: amt,
      dueDay: Math.min(31, Math.max(1, Number(billDueDay) || 1)),
    });
    setBillTitle('');
    setBillAmountStr('');
    setShowBillForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">{dataset.config.copy.financeHeader}</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Pantau arus kas keluarga, batas anggaran bulanan, dan tagihan rutin secara ringkas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenQuickAdd('KEUANGAN')}
          className="rk-btn-primary px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 min-h-[44px] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Catat Transaksi</span>
        </button>
      </div>

      {/* Budget Progress & Recurring Bills Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Budgets */}
        <div className="lg:col-span-7 rk-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold font-display">Batas Anggaran Kategori</h2>
            <span className="text-xs text-[var(--text-muted)] font-mono-num">{selectedMonth}</span>
          </div>
          <div className="space-y-4">
            {expenseCategories.map((cat) => {
              const spent = monthTransactions
                .filter((t) => t.type === 'PENGELUARAN' && t.category === cat.name)
                .reduce((s, t) => s + t.amount, 0);
              const pct = Math.min(100, Math.round((spent / cat.monthlyLimit) * 100));
              const over = spent > cat.monthlyLimit;
              return (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold truncate">{cat.name}</span>
                    <span
                      className="font-mono-num shrink-0"
                      style={{ color: over ? 'var(--danger)' : 'var(--text-secondary)' }}
                    >
                      {formatRupiah(spent)} / {formatRupiah(cat.monthlyLimit)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        background: over
                          ? 'var(--danger)'
                          : pct >= 80
                            ? 'var(--warning)'
                            : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recurring Monthly Bills */}
        <div className="lg:col-span-5 rk-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold font-display">Tagihan Rutin Bulanan</h2>
            <button
              type="button"
              onClick={() => setShowBillForm((v) => !v)}
              className="text-xs font-semibold text-[var(--accent)] min-h-[40px] px-2 whitespace-nowrap shrink-0"
            >
              {showBillForm ? 'Batal' : '+ Tagihan'}
            </button>
          </div>

          {showBillForm && (
            <form onSubmit={handleCreateBill} className="rk-card-muted p-3.5 space-y-3">
              <input
                type="text"
                required
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                placeholder="Nama tagihan (mis. Listrik / BPJS)"
                className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={billAmountStr}
                  onChange={(e) => setBillAmountStr(formatRibuanInput(e.target.value))}
                  placeholder="Nominal (Rp)"
                  className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                />
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={billDueDay}
                  onChange={(e) => setBillDueDay(e.target.value)}
                  placeholder="Tgl jatuh tempo"
                  className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                />
              </div>
              <select
                value={billCategory}
                onChange={(e) => setBillCategory(e.target.value)}
                className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
              >
                {dataset.categories
                  .filter((c) => c.type === 'PENGELUARAN')
                  .map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <button
                type="submit"
                className="rk-btn-primary w-full py-2 text-xs font-semibold min-h-[40px]"
              >
                Simpan Tagihan Rutin
              </button>
            </form>
          )}

          <div className="divide-y divide-[var(--border-subtle)]">
            {dataset.bills.map((bill) => {
              const isPaid = bill.status === 'LUNAS' && bill.paidMonth === currentMonth;
              return (
                <div
                  key={bill.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onToggleBillPaid(bill, !isPaid)}
                    className="flex items-start gap-2.5 text-left min-w-0 flex-1 min-h-[44px] py-1"
                  >
                    {isPaid ? (
                      <CheckCircle2
                        className="w-5 h-5 shrink-0 mt-0.5"
                        style={{ color: 'var(--success)' }}
                      />
                    ) : (
                      <Circle className="w-5 h-5 shrink-0 mt-0.5 text-[var(--text-muted)]" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          isPaid ? 'line-through text-[var(--text-muted)]' : ''
                        }`}
                      >
                        {bill.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Tgl {bill.dueDay} ·{' '}
                        <span style={{ color: isPaid ? 'var(--success)' : 'var(--warning)' }}>
                          {isPaid ? `Lunas (${bill.paidBy || '-'})` : 'Belum Lunas'}
                        </span>
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold font-mono-num">
                      {formatRupiah(bill.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteBill(bill.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                      aria-label={`Hapus tagihan ${bill.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Transaction History with Filters */}
      <section className="rk-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold font-display">Riwayat Transaksi</h2>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rk-input px-3 py-2 text-xs min-h-[40px]"
              aria-label="Filter bulan"
            >
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  Bulan {m}
                </option>
              ))}
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rk-input px-3 py-2 text-xs min-h-[40px]"
              aria-label="Filter kategori"
            >
              <option value="ALL">Semua Kategori</option>
              {dataset.categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterCreator}
              onChange={(e) => setFilterCreator(e.target.value)}
              className="rk-input px-3 py-2 text-xs min-h-[40px]"
              aria-label="Filter penginput"
            >
              <option value="ALL">Semua Penginput</option>
              {creators.map((name) => (
                <option key={name} value={name}>
                  Oleh: {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Type Filter Buttons */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] w-fit">
          {(
            [
              { id: 'ALL', label: 'Semua' },
              { id: 'PENGELUARAN', label: 'Pengeluaran' },
              { id: 'PEMASUKAN', label: 'Pemasukan' },
              { id: 'TABUNGAN', label: 'Tabungan' },
            ] as const
          ).map((tab) => {
            const active = filterType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg min-h-[36px] whitespace-nowrap transition-all"
                style={{
                  background: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Receipt className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-60" />
            <p className="text-sm text-[var(--text-secondary)]">
              Belum ada transaksi yang cocok dengan filter ini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredTransactions.map((trx: FinanceTransaction) => {
              const color =
                trx.type === 'PEMASUKAN'
                  ? 'var(--success)'
                  : trx.type === 'TABUNGAN'
                    ? 'var(--accent)'
                    : 'var(--danger)';
              const prefix = trx.type === 'PEMASUKAN' ? '+' : '-';
              return (
                <div
                  key={trx.id}
                  className="py-3.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold truncate">{trx.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatDateId(trx.date)} · {trx.category} · Input: {trx.createdBy}
                    </p>
                    {trx.notes && (
                      <p className="text-xs text-[var(--text-secondary)] truncate">{trx.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold font-mono-num" style={{ color }}>
                      {prefix} {formatRupiah(trx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(trx.id)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                      aria-label={`Hapus transaksi ${trx.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
