import React, { useState } from 'react';
import {
  ArrowRightCircle,
  CheckSquare,
  Package,
  Plus,
  ShoppingCart,
  Square,
  Trash2,
} from 'lucide-react';
import type { HouseholdDataset, PantryStock, ShoppingItem, StockStatus } from '../../types';
import { formatRibuanInput, formatRupiah, parseRibuanInput } from '../../utils/format';

interface ShoppingViewProps {
  dataset: HouseholdDataset;
  onAddShopping: (payload: {
    name: string;
    qty: string;
    category: string;
    estimatedPrice: number;
  }) => Promise<void>;
  onToggleShoppingChecked: (item: ShoppingItem) => void;
  onDeleteShopping: (id: string) => void;
  onMoveCheckedToExpense: () => void;
  onAddStock: (payload: {
    name: string;
    category: string;
    quantityNote: string;
    status: StockStatus;
  }) => void;
  onUpdateStockStatus: (stock: PantryStock, status: StockStatus) => void;
  onDeleteStock: (id: string) => void;
  onPushStockToShopping: (stock: PantryStock) => void;
}

export const ShoppingView: React.FC<ShoppingViewProps> = ({
  dataset,
  onAddShopping,
  onToggleShoppingChecked,
  onDeleteShopping,
  onMoveCheckedToExpense,
  onAddStock,
  onUpdateStockStatus,
  onDeleteStock,
  onPushStockToShopping,
}) => {
  const [quickName, setQuickName] = useState('');
  const [quickQty, setQuickQty] = useState('1');
  const [quickEst, setQuickEst] = useState('');

  const [showStockForm, setShowStockForm] = useState(false);
  const [stockName, setStockName] = useState('');
  const [stockCat, setStockCat] = useState('Sembako');
  const [stockNote, setStockNote] = useState('');
  const [stockStatus, setStockStatus] = useState<StockStatus>('AMAN');

  const activeItems = dataset.shopping.filter((s) => !s.movedToExpense);
  const checkedItems = activeItems.filter((s) => s.checked);
  const totalEstimate = activeItems.reduce((sum, s) => sum + s.estimatedPrice, 0);
  const checkedEstimate = checkedItems.reduce((sum, s) => sum + s.estimatedPrice, 0);

  const handleQuickAddShopping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    await onAddShopping({
      name: quickName.trim(),
      qty: quickQty.trim() || '1',
      category: 'Dapur & Lauk',
      estimatedPrice: parseRibuanInput(quickEst),
    });
    setQuickName('');
    setQuickQty('1');
    setQuickEst('');
  };

  const handleCreateStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockName.trim()) return;
    onAddStock({
      name: stockName.trim(),
      category: stockCat,
      quantityNote: stockNote.trim(),
      status: stockStatus,
    });
    setStockName('');
    setStockNote('');
    setShowStockForm(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display">{dataset.config.copy.shoppingHeader}</h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Checklist belanja bersama Suami &amp; Istri serta pantauan stok bahan pokok dapur.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Shared Shopping Checklist */}
        <section className="lg:col-span-7 rk-card p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold font-display">Daftar Belanja Bersama</h2>
              <p className="text-xs text-[var(--text-muted)] font-mono-num">
                {checkedItems.length}/{activeItems.length} dicentang · Total estimasi{' '}
                {formatRupiah(totalEstimate)}
              </p>
            </div>
            {checkedItems.length > 0 && (
              <button
                type="button"
                onClick={onMoveCheckedToExpense}
                className="rk-btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 min-h-[44px] whitespace-nowrap shrink-0"
              >
                <ArrowRightCircle className="w-4 h-4" />
                <span>Catat {checkedItems.length} Item ke Pengeluaran ({formatRupiah(checkedEstimate)})</span>
              </button>
            )}
          </div>

          {/* Inline Fast Add Bar */}
          <form onSubmit={handleQuickAddShopping} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              placeholder="Tambah barang belanja..."
              className="sm:col-span-6 rk-input px-3.5 py-2.5 text-sm min-h-[44px]"
            />
            <input
              type="text"
              value={quickQty}
              onChange={(e) => setQuickQty(e.target.value)}
              placeholder="Qty"
              className="sm:col-span-2 rk-input px-3 py-2.5 text-sm min-h-[44px]"
            />
            <input
              type="text"
              inputMode="numeric"
              value={quickEst}
              onChange={(e) => setQuickEst(formatRibuanInput(e.target.value))}
              placeholder="Est. Rp"
              className="sm:col-span-2 rk-input px-3 py-2.5 text-sm font-mono-num min-h-[44px]"
            />
            <button
              type="submit"
              className="sm:col-span-2 rk-btn-primary min-h-[44px] px-3 flex items-center justify-center gap-1 text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </button>
          </form>

          {activeItems.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <ShoppingCart className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-60" />
              <p className="text-sm text-[var(--text-secondary)]">
                Daftar belanja masih kosong. Tambahkan item atau ambil dari stok menipis.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {activeItems.map((item) => (
                <div
                  key={item.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onToggleShoppingChecked(item)}
                    className="flex items-start gap-3 text-left flex-1 min-w-0 min-h-[44px] py-1"
                  >
                    {item.checked ? (
                      <CheckSquare
                        className="w-5 h-5 shrink-0 mt-0.5"
                        style={{ color: 'var(--success)' }}
                      />
                    ) : (
                      <Square className="w-5 h-5 shrink-0 mt-0.5 text-[var(--text-muted)]" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          item.checked ? 'line-through text-[var(--text-muted)]' : ''
                        }`}
                      >
                        {item.name}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {item.qty} · {item.category} · Oleh {item.addedBy}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.estimatedPrice > 0 && (
                      <span className="text-xs font-semibold font-mono-num text-[var(--text-secondary)]">
                        {formatRupiah(item.estimatedPrice)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteShopping(item.id)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--danger)]"
                      aria-label={`Hapus ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Pantry Stock Monitor */}
        <section className="lg:col-span-5 rk-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold font-display">Pantauan Stok Pokok</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Ketuk status untuk memperbarui kondisi stok di rumah.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowStockForm((v) => !v)}
              className="text-xs font-semibold text-[var(--accent)] min-h-[40px] px-2 whitespace-nowrap shrink-0"
            >
              {showStockForm ? 'Batal' : '+ Stok'}
            </button>
          </div>

          {showStockForm && (
            <form onSubmit={handleCreateStock} className="rk-card-muted p-3.5 space-y-3">
              <input
                type="text"
                required
                value={stockName}
                onChange={(e) => setStockName(e.target.value)}
                placeholder="Nama bahan pokok (mis. Beras, Gas LPG)"
                className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={stockNote}
                  onChange={(e) => setStockNote(e.target.value)}
                  placeholder="Catatan sisa (mis. 5 kg)"
                  className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                />
                <select
                  value={stockStatus}
                  onChange={(e) => setStockStatus(e.target.value as StockStatus)}
                  className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                >
                  <option value="AMAN">Aman</option>
                  <option value="MENIPIS">Menipis</option>
                  <option value="HABIS">Habis</option>
                </select>
              </div>
              <select
                value={stockCat}
                onChange={(e) => setStockCat(e.target.value)}
                className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
              >
                <option value="Sembako">Sembako</option>
                <option value="Dapur">Dapur</option>
                <option value="Minuman">Minuman</option>
                <option value="Kebersihan">Kebersihan</option>
              </select>
              <button
                type="submit"
                className="rk-btn-primary w-full py-2 text-xs font-semibold min-h-[40px]"
              >
                Simpan Item Stok
              </button>
            </form>
          )}

          {dataset.pantry.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <Package className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-60" />
              <p className="text-sm text-[var(--text-secondary)]">Belum ada data stok pokok.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {dataset.pantry.map((stk) => {
                const statusColor =
                  stk.status === 'HABIS'
                    ? 'var(--danger)'
                    : stk.status === 'MENIPIS'
                      ? 'var(--warning)'
                      : 'var(--success)';
                return (
                  <div key={stk.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{stk.name}</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          <span className="font-semibold" style={{ color: statusColor }}>
                            {stk.status === 'HABIS'
                              ? 'Habis'
                              : stk.status === 'MENIPIS'
                                ? 'Menipis'
                                : 'Aman'}
                          </span>{' '}
                          · {stk.quantityNote || stk.category} · Update {stk.updatedBy}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteStock(stk.id)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                        aria-label={`Hapus stok ${stk.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
                        {(['AMAN', 'MENIPIS', 'HABIS'] as const).map((st) => {
                          const active = stk.status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => onUpdateStockStatus(stk, st)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded-md min-h-[32px] transition-all"
                              style={{
                                background: active ? 'var(--bg-surface)' : 'transparent',
                                color:
                                  active && st === 'HABIS'
                                    ? 'var(--danger)'
                                    : active && st === 'MENIPIS'
                                      ? 'var(--warning)'
                                      : active
                                        ? 'var(--success)'
                                        : 'var(--text-muted)',
                              }}
                            >
                              {st === 'AMAN' ? 'Aman' : st === 'MENIPIS' ? 'Menipis' : 'Habis'}
                            </button>
                          );
                        })}
                      </div>

                      {(stk.status === 'MENIPIS' || stk.status === 'HABIS') && (
                        <button
                          type="button"
                          onClick={() => onPushStockToShopping(stk)}
                          className="rk-btn-secondary px-2.5 py-1 text-[11px] font-semibold min-h-[34px] inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <ShoppingCart className="w-3 h-3" />
                          <span>Masuk Belanja</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
