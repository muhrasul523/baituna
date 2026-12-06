import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, Compass, ShoppingCart, Wallet, X } from 'lucide-react';
import type {
  BudgetCategory,
  PlanCategory,
  PlanPriority,
  SessionState,
} from '../types';
import { formatRibuanInput, parseRibuanInput } from '../utils/format';
import { LoadingIndicator } from './LoadingIndicator';

export type QuickAddMode = 'KEUANGAN' | 'BELANJA' | 'RENCANA' | 'AGENDA';

interface QuickAddSheetProps {
  open: boolean;
  initialMode?: QuickAddMode;
  onClose: () => void;
  session: SessionState;
  categories: BudgetCategory[];
  onAddTransaction: (payload: {
    date: string;
    type: 'PEMASUKAN' | 'PENGELUARAN' | 'TABUNGAN';
    category: string;
    title: string;
    amount: number;
    notes: string;
  }) => Promise<void>;
  onAddShopping: (payload: {
    name: string;
    qty: string;
    category: string;
    estimatedPrice: number;
  }) => Promise<void>;
  onAddPlan: (payload: {
    category: PlanCategory;
    title: string;
    locationOrStore: string;
    targetDate: string;
    estimatedCost: number;
    savedAmount: number;
    priority: PlanPriority;
    status: 'RENCANA' | 'DIPERSIAPKAN' | 'TERLAKSANA' | 'DITUNDA';
    notes: string;
  }) => Promise<void>;
  onAddAgenda: (payload: {
    title: string;
    date: string;
    time: string;
    assignee: string;
    type: 'TUGAS' | 'AGENDA' | 'TAGIHAN' | 'ALARM';
    remindGroupWa: boolean;
    remindPrivateWa: boolean;
    remindEmail: boolean;
    notes: string;
  }) => Promise<void>;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  open,
  initialMode = 'KEUANGAN',
  onClose,
  categories,
  onAddTransaction,
  onAddShopping,
  onAddPlan,
  onAddAgenda,
}) => {
  const [mode, setMode] = useState<QuickAddMode>(initialMode);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  // Finance fields (tanpa foto struk)
  const [trxType, setTrxType] = useState<'PENGELUARAN' | 'PEMASUKAN' | 'TABUNGAN'>('PENGELUARAN');
  const [trxTitle, setTrxTitle] = useState('');
  const [trxAmountStr, setTrxAmountStr] = useState('');
  const [trxDate, setTrxDate] = useState(new Date().toISOString().slice(0, 10));
  const [trxCategory, setTrxCategory] = useState('');
  const [trxNotes, setTrxNotes] = useState('');

  // Shopping fields
  const [shpName, setShpName] = useState('');
  const [shpQty, setShpQty] = useState('1');
  const [shpCat, setShpCat] = useState('Dapur & Lauk');
  const [shpEstStr, setShpEstStr] = useState('');

  // Plan (Rihlah / Belanja Barang) fields
  const [plnCategory, setPlnCategory] = useState<PlanCategory>('RIHLAH');
  const [plnTitle, setPlnTitle] = useState('');
  const [plnLocation, setPlnLocation] = useState('');
  const [plnCostStr, setPlnCostStr] = useState('');
  const [plnPriority, setPlnPriority] = useState<PlanPriority>('TINGGI');
  const [plnDate, setPlnDate] = useState(new Date().toISOString().slice(0, 10));
  const [plnNotes, setPlnNotes] = useState('');

  // Agenda / Alarm fields
  const [agdTitle, setAgdTitle] = useState('');
  const [agdDate, setAgdDate] = useState(new Date().toISOString().slice(0, 10));
  const [agdTime, setAgdTime] = useState('08:00');
  const [agdAssignee, setAgdAssignee] = useState('Bersama');
  const [agdType, setAgdType] = useState<'TUGAS' | 'AGENDA' | 'TAGIHAN' | 'ALARM'>('ALARM');
  const [agdGroupWa, setAgdGroupWa] = useState(true);
  const [agdPrivateWa, setAgdPrivateWa] = useState(true);
  const [agdEmail, setAgdEmail] = useState(true);
  const [agdNotes, setAgdNotes] = useState('');

  const filteredCats = categories.filter((c) => c.type === trxType);
  const effectiveCat =
    trxCategory && filteredCats.some((c) => c.name === trxCategory)
      ? trxCategory
      : filteredCats[0]?.name || 'Lainnya';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'KEUANGAN') {
        const amount = parseRibuanInput(trxAmountStr);
        if (!trxTitle.trim() || amount <= 0) return;
        await onAddTransaction({
          date: trxDate,
          type: trxType,
          category: effectiveCat,
          title: trxTitle.trim(),
          amount,
          notes: trxNotes.trim(),
        });
        setTrxTitle('');
        setTrxAmountStr('');
        setTrxNotes('');
      } else if (mode === 'BELANJA') {
        if (!shpName.trim()) return;
        await onAddShopping({
          name: shpName.trim(),
          qty: shpQty.trim() || '1',
          category: shpCat,
          estimatedPrice: parseRibuanInput(shpEstStr),
        });
        setShpName('');
        setShpQty('1');
        setShpEstStr('');
      } else if (mode === 'RENCANA') {
        const est = parseRibuanInput(plnCostStr);
        if (!plnTitle.trim() || est <= 0) return;
        await onAddPlan({
          category: plnCategory,
          title: plnTitle.trim(),
          locationOrStore: plnLocation.trim(),
          targetDate: plnDate,
          estimatedCost: est,
          savedAmount: 0,
          priority: plnPriority,
          status: 'RENCANA',
          notes: plnNotes.trim(),
        });
        setPlnTitle('');
        setPlnLocation('');
        setPlnCostStr('');
        setPlnNotes('');
      } else {
        if (!agdTitle.trim()) return;
        await onAddAgenda({
          title: agdTitle.trim(),
          date: agdDate,
          time: agdTime,
          assignee: agdAssignee,
          type: agdType,
          remindGroupWa: agdGroupWa,
          remindPrivateWa: agdPrivateWa,
          remindEmail: agdEmail,
          notes: agdNotes.trim(),
        });
        setAgdTitle('');
        setAgdNotes('');
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Catat Cepat"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="rk-card w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-b-none sm:rounded-b-[var(--card-radius)] p-5 sm:p-6 space-y-5"
          >
            <div className="w-10 h-1.5 rounded-full bg-[var(--border-strong)] mx-auto sm:hidden" />

            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold font-display">Catat Cepat</h2>
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-2)]"
                aria-label="Tutup modal catat cepat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submitting && (
              <LoadingIndicator
                variant="bar"
                size="sm"
                label="Menyimpan ke Google Sheets & memproses notifikasi..."
              />
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'KEUANGAN', label: 'Keuangan', icon: <Wallet className="w-3.5 h-3.5" /> },
                  { id: 'BELANJA', label: 'Belanja', icon: <ShoppingCart className="w-3.5 h-3.5" /> },
                  { id: 'RENCANA', label: 'Rihlah/Barang', icon: <Compass className="w-3.5 h-3.5" /> },
                  { id: 'AGENDA', label: 'Alarm/Tugas', icon: <Calendar className="w-3.5 h-3.5" /> },
                ] as const
              ).map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMode(tab.id)}
                    className="min-h-[40px] px-2 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-all"
                    style={{
                      background: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--accent)' : 'var(--text-muted)',
                      boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                    }}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'KEUANGAN' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {(['PENGELUARAN', 'PEMASUKAN', 'TABUNGAN'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTrxType(t)}
                        className="min-h-[42px] rounded-xl text-xs font-semibold transition-all"
                        style={{
                          background: trxType === t ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                          border:
                            trxType === t
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                          color: trxType === t ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        {t === 'PENGELUARAN'
                          ? 'Pengeluaran'
                          : t === 'PEMASUKAN'
                            ? 'Pemasukan'
                            : 'Tabungan'}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Nominal (Rp)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[var(--text-muted)]">
                        Rp
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={trxAmountStr}
                        onChange={(e) => setTrxAmountStr(formatRibuanInput(e.target.value))}
                        placeholder="150.000"
                        className="rk-input w-full pl-11 pr-4 py-3 text-lg font-bold font-mono-num min-h-[48px]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Keterangan Transaksi
                    </label>
                    <input
                      type="text"
                      required
                      value={trxTitle}
                      onChange={(e) => setTrxTitle(e.target.value)}
                      placeholder="Contoh: Belanja sayur & buah mingguan"
                      className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Kategori
                      </label>
                      <select
                        value={effectiveCat}
                        onChange={(e) => setTrxCategory(e.target.value)}
                        className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                      >
                        {filteredCats.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Tanggal
                      </label>
                      <input
                        type="date"
                        value={trxDate}
                        onChange={(e) => setTrxDate(e.target.value)}
                        className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Catatan Tambahan
                    </label>
                    <input
                      type="text"
                      value={trxNotes}
                      onChange={(e) => setTrxNotes(e.target.value)}
                      placeholder="Opsional"
                      className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                </>
              )}

              {mode === 'BELANJA' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Nama Barang Belanja
                    </label>
                    <input
                      type="text"
                      required
                      value={shpName}
                      onChange={(e) => setShpName(e.target.value)}
                      placeholder="Contoh: Beras 5 kg, Susu UHT"
                      className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Jumlah / Satuan
                      </label>
                      <input
                        type="text"
                        value={shpQty}
                        onChange={(e) => setShpQty(e.target.value)}
                        placeholder="2 kg / 1 pack"
                        className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Estimasi Harga (Rp)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={shpEstStr}
                        onChange={(e) => setShpEstStr(formatRibuanInput(e.target.value))}
                        placeholder="50.000"
                        className="rk-input w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[44px]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Kategori Belanja
                    </label>
                    <select
                      value={shpCat}
                      onChange={(e) => setShpCat(e.target.value)}
                      className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                    >
                      <option value="Dapur & Lauk">Dapur &amp; Lauk</option>
                      <option value="Sembako">Sembako</option>
                      <option value="Buah & Sayur">Buah &amp; Sayur</option>
                      <option value="Kebersihan">Kebersihan</option>
                      <option value="Kebutuhan Anak">Kebutuhan Anak</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </div>
                </>
              )}

              {mode === 'RENCANA' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'RIHLAH', label: 'Rencana Rihlah' },
                        { id: 'BELANJA_BARANG', label: 'Belanja Barang' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPlnCategory(opt.id)}
                        className="min-h-[42px] rounded-xl text-xs font-semibold transition-all"
                        style={{
                          background:
                            plnCategory === opt.id ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                          border:
                            plnCategory === opt.id
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                          color: plnCategory === opt.id ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Judul Rencana
                    </label>
                    <input
                      type="text"
                      required
                      value={plnTitle}
                      onChange={(e) => setPlnTitle(e.target.value)}
                      placeholder={
                        plnCategory === 'RIHLAH'
                          ? 'Contoh: Rihlah Keluarga Akhir Tahun'
                          : 'Contoh: Mesin Cuci / Lemari Pakaian'
                      }
                      className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Estimasi Biaya (Rp)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={plnCostStr}
                        onChange={(e) => setPlnCostStr(formatRibuanInput(e.target.value))}
                        placeholder="2.000.000"
                        className="rk-input w-full px-3.5 py-2.5 text-sm font-mono-num font-bold min-h-[44px]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Tingkat Prioritas
                      </label>
                      <select
                        value={plnPriority}
                        onChange={(e) => setPlnPriority(e.target.value as PlanPriority)}
                        className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                      >
                        <option value="TINGGI">Tinggi</option>
                        <option value="SEDANG">Sedang</option>
                        <option value="RENDAH">Rendah</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Lokasi / Toko
                      </label>
                      <input
                        type="text"
                        value={plnLocation}
                        onChange={(e) => setPlnLocation(e.target.value)}
                        placeholder="Opsional"
                        className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Target Tanggal
                      </label>
                      <input
                        type="date"
                        value={plnDate}
                        onChange={(e) => setPlnDate(e.target.value)}
                        className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Catatan
                    </label>
                    <input
                      type="text"
                      value={plnNotes}
                      onChange={(e) => setPlnNotes(e.target.value)}
                      placeholder="Rincian kebutuhan atau spesifikasi"
                      className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                </>
              )}

              {mode === 'AGENDA' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Judul Tugas / Alarm / Agenda
                    </label>
                    <input
                      type="text"
                      required
                      value={agdTitle}
                      onChange={(e) => setAgdTitle(e.target.value)}
                      placeholder="Contoh: Alarm Bayar PDAM atau Servis Motor"
                      className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Tanggal
                      </label>
                      <input
                        type="date"
                        value={agdDate}
                        onChange={(e) => setAgdDate(e.target.value)}
                        className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Jam Pengingat
                      </label>
                      <input
                        type="time"
                        value={agdTime}
                        onChange={(e) => setAgdTime(e.target.value)}
                        className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Kategori
                      </label>
                      <select
                        value={agdType}
                        onChange={(e) =>
                          setAgdType(e.target.value as 'TUGAS' | 'AGENDA' | 'TAGIHAN' | 'ALARM')
                        }
                        className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                      >
                        <option value="ALARM">Alarm Pengingat</option>
                        <option value="TUGAS">Tugas Rumah</option>
                        <option value="AGENDA">Agenda Keluarga</option>
                        <option value="TAGIHAN">Tagihan Rutin</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Penanggung Jawab
                      </label>
                      <select
                        value={agdAssignee}
                        onChange={(e) => setAgdAssignee(e.target.value)}
                        className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                      >
                        <option value="Bersama">Bersama</option>
                        <option value="Suami">Suami</option>
                        <option value="Istri">Istri</option>
                      </select>
                    </div>
                  </div>
                  <div className="rk-card-muted p-3 space-y-2">
                    <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Kirim Pengingat Melalui (otomatis juga muncul di Notifikasi App HP):
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={agdGroupWa}
                          onChange={(e) => setAgdGroupWa(e.target.checked)}
                          className="w-4 h-4 accent-[var(--accent)]"
                        />
                        <span>Grup WA Keluarga</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={agdPrivateWa}
                          onChange={(e) => setAgdPrivateWa(e.target.checked)}
                          className="w-4 h-4 accent-[var(--accent)]"
                        />
                        <span>Japri WA</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={agdEmail}
                          onChange={(e) => setAgdEmail(e.target.checked)}
                          className="w-4 h-4 accent-[var(--accent)]"
                        />
                        <span>Email</span>
                      </label>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Catatan
                    </label>
                    <input
                      type="text"
                      value={agdNotes}
                      onChange={(e) => setAgdNotes(e.target.value)}
                      placeholder="Lokasi atau rincian singkat"
                      className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="rk-btn-primary w-full py-3 px-4 text-sm font-semibold min-h-[48px] inline-flex items-center justify-center gap-2 disabled:opacity-75"
              >
                {submitting && <LoadingIndicator variant="spinner" size="xs" color="#FFFFFF" />}
                <span>{submitting ? 'Menyimpan...' : 'Simpan Data'}</span>
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
