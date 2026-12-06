import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  CheckCircle2,
  Compass,
  Edit3,
  Flag,
  MapPin,
  Package,
  PiggyBank,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  FamilyPlan,
  HouseholdDataset,
  PlanCategory,
  PlanPriority,
  PlanStatus,
} from '../../types';
import {
  formatDateId,
  formatRibuanInput,
  formatRupiah,
  parseRibuanInput,
} from '../../utils/format';
import { LoadingIndicator } from '../LoadingIndicator';

interface PlansViewProps {
  dataset: HouseholdDataset;
  onSavePlan: (
    plan: Omit<FamilyPlan, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>,
    editingId?: string
  ) => Promise<void>;
  onDeletePlan: (id: string) => void;
  onQuickAddSavings: (plan: FamilyPlan, deltaAmount: number) => void;
  onChangeStatus: (plan: FamilyPlan, status: PlanStatus) => void;
}

const PRIORITY_WEIGHT: Record<PlanPriority, number> = {
  TINGGI: 1,
  SEDANG: 2,
  RENDAH: 3,
};

export const PlansView: React.FC<PlansViewProps> = ({
  dataset,
  onSavePlan,
  onDeletePlan,
  onQuickAddSavings,
  onChangeStatus,
}) => {
  const [filterCat, setFilterCat] = useState<'ALL' | PlanCategory>('ALL');
  const [filterPriority, setFilterPriority] = useState<'ALL' | PlanPriority>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ACTIVE' | 'DONE' | 'ALL'>('ACTIVE');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [category, setCategory] = useState<PlanCategory>('RIHLAH');
  const [title, setTitle] = useState('');
  const [locationOrStore, setLocationOrStore] = useState('');
  const [targetDate, setTargetDate] = useState(new Date().toISOString().slice(0, 10));
  const [estimatedCostStr, setEstimatedCostStr] = useState('');
  const [savedAmountStr, setSavedAmountStr] = useState('');
  const [priority, setPriority] = useState<PlanPriority>('TINGGI');
  const [status, setStatus] = useState<PlanStatus>('RENCANA');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [topupPlanId, setTopupPlanId] = useState<string | null>(null);
  const [topupStr, setTopupStr] = useState('');

  const activePlans = useMemo(
    () => dataset.plans.filter((p) => p.status !== 'TERLAKSANA'),
    [dataset.plans]
  );

  const totalRihlahEst = useMemo(
    () =>
      activePlans
        .filter((p) => p.category === 'RIHLAH')
        .reduce((sum, p) => sum + p.estimatedCost, 0),
    [activePlans]
  );

  const totalGoodsEst = useMemo(
    () =>
      activePlans
        .filter((p) => p.category === 'BELANJA_BARANG')
        .reduce((sum, p) => sum + p.estimatedCost, 0),
    [activePlans]
  );

  const totalTargetActive = totalRihlahEst + totalGoodsEst;
  const totalSavedActive = useMemo(
    () => activePlans.reduce((sum, p) => sum + p.savedAmount, 0),
    [activePlans]
  );
  const overallPct =
    totalTargetActive > 0
      ? Math.min(100, Math.round((totalSavedActive / totalTargetActive) * 100))
      : 0;
  const highPriorityCount = activePlans.filter((p) => p.priority === 'TINGGI').length;

  const filteredPlans = useMemo(() => {
    return dataset.plans
      .filter((p) => (filterCat === 'ALL' ? true : p.category === filterCat))
      .filter((p) => (filterPriority === 'ALL' ? true : p.priority === filterPriority))
      .filter((p) => {
        if (filterStatus === 'ACTIVE') return p.status !== 'TERLAKSANA';
        if (filterStatus === 'DONE') return p.status === 'TERLAKSANA';
        return true;
      })
      .sort((a, b) => {
        const pw = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (pw !== 0) return pw;
        return a.targetDate.localeCompare(b.targetDate);
      });
  }, [dataset.plans, filterCat, filterPriority, filterStatus]);

  const openAddForm = (presetCat: PlanCategory = 'RIHLAH') => {
    setEditingId(undefined);
    setCategory(presetCat);
    setTitle('');
    setLocationOrStore('');
    setTargetDate(new Date().toISOString().slice(0, 10));
    setEstimatedCostStr('');
    setSavedAmountStr('');
    setPriority('TINGGI');
    setStatus('RENCANA');
    setNotes('');
    setFormOpen(true);
  };

  const openEditForm = (plan: FamilyPlan) => {
    setEditingId(plan.id);
    setCategory(plan.category);
    setTitle(plan.title);
    setLocationOrStore(plan.locationOrStore);
    setTargetDate(plan.targetDate);
    setEstimatedCostStr(formatRibuanInput(String(plan.estimatedCost || '')));
    setSavedAmountStr(formatRibuanInput(String(plan.savedAmount || '')));
    setPriority(plan.priority);
    setStatus(plan.status);
    setNotes(plan.notes);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const est = parseRibuanInput(estimatedCostStr);
    if (!title.trim() || est <= 0) return;
    setSubmitting(true);
    try {
      await onSavePlan(
        {
          category,
          title: title.trim(),
          locationOrStore: locationOrStore.trim(),
          targetDate,
          estimatedCost: est,
          savedAmount: parseRibuanInput(savedAmountStr),
          priority,
          status,
          notes: notes.trim(),
        },
        editingId
      );
      setFormOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const getPriorityStyle = (prio: PlanPriority) => {
    if (prio === 'TINGGI') {
      return { bg: 'var(--danger-soft)', color: 'var(--danger)', label: 'Prioritas Tinggi' };
    }
    if (prio === 'SEDANG') {
      return { bg: 'var(--warning-soft)', color: 'var(--warning)', label: 'Prioritas Sedang' };
    }
    return { bg: 'var(--accent-soft)', color: 'var(--accent)', label: 'Prioritas Rendah' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">{dataset.config.copy.plansHeader}</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Rencanakan rihlah keluarga &amp; daftar belanja barang impian lengkap dengan estimasi biaya,
            dana terkumpul, dan tingkat prioritas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openAddForm('RIHLAH')}
            className="rk-btn-primary px-4 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 min-h-[44px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Rencana</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rk-card p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">Estimasi Rencana Rihlah</span>
            <Compass className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <p className="text-xl font-bold font-mono-num">{formatRupiah(totalRihlahEst)}</p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {activePlans.filter((p) => p.category === 'RIHLAH').length} rencana aktif
          </p>
        </div>

        <div className="rk-card p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">Estimasi Belanja Barang</span>
            <Package className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <p className="text-xl font-bold font-mono-num">{formatRupiah(totalGoodsEst)}</p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {activePlans.filter((p) => p.category === 'BELANJA_BARANG').length} barang ditargetkan
          </p>
        </div>

        <div className="rk-card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">Dana Terkumpul ({overallPct}%)</span>
            <PiggyBank className="w-4 h-4" style={{ color: 'var(--success)' }} />
          </div>
          <p className="text-xl font-bold font-mono-num" style={{ color: 'var(--success)' }}>
            {formatRupiah(totalSavedActive)}
          </p>
          <div className="h-1.5 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${overallPct}%`, background: 'var(--success)' }}
            />
          </div>
        </div>

        <div className="rk-card p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">Prioritas Tinggi</span>
            <Flag className="w-4 h-4" style={{ color: 'var(--danger)' }} />
          </div>
          <p className="text-xl font-bold font-mono-num" style={{ color: 'var(--danger)' }}>
            {highPriorityCount} Rencana
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Perlu diprioritaskan alokasi dananya
          </p>
        </div>
      </section>

      {/* Smooth Collapsible Form */}
      <AnimatePresence>
        {formOpen && (
          <motion.form
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={handleSubmit}
            className="rk-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold font-display">
                {editingId ? 'Edit Rencana Keluarga' : 'Buat Rencana Rihlah / Belanja Barang'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-2)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'RIHLAH', label: 'Rencana Rihlah / Liburan', icon: <Compass className="w-4 h-4" /> },
                  { id: 'BELANJA_BARANG', label: 'Rencana Belanja Barang', icon: <Package className="w-4 h-4" /> },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                  style={{
                    background: category === opt.id ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                    color: category === opt.id ? 'var(--accent)' : 'var(--text-secondary)',
                    border:
                      category === opt.id
                        ? '1.5px solid var(--accent)'
                        : '1px solid var(--border-subtle)',
                  }}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Judul Rencana
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    category === 'RIHLAH'
                      ? 'Contoh: Rihlah Keluarga ke Pegunungan / Pantai'
                      : 'Contoh: Beli Mesin Cuci / Kursi Kerja / AC Kamar'
                  }
                  className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  {category === 'RIHLAH' ? 'Destinasi / Lokasi' : 'Toko / Marketplace Rujukan'}
                </label>
                <input
                  type="text"
                  value={locationOrStore}
                  onChange={(e) => setLocationOrStore(e.target.value)}
                  placeholder={
                    category === 'RIHLAH'
                      ? 'Contoh: Villa Syariah Malino / Bandung'
                      : 'Contoh: Official Store / Toko Elektronik'
                  }
                  className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Estimasi Biaya (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={estimatedCostStr}
                  onChange={(e) => setEstimatedCostStr(formatRibuanInput(e.target.value))}
                  placeholder="2.500.000"
                  className="rk-input w-full px-3.5 py-2.5 text-sm font-mono-num font-bold min-h-[44px]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Dana Sudah Terkumpul (Rp · Opsional)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={savedAmountStr}
                  onChange={(e) => setSavedAmountStr(formatRibuanInput(e.target.value))}
                  placeholder="500.000"
                  className="rk-input w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[44px]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Tingkat Prioritas
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PlanPriority)}
                  className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                >
                  <option value="TINGGI">Tinggi (Mendesak / Utama)</option>
                  <option value="SEDANG">Sedang (Terjadwal)</option>
                  <option value="RENDAH">Rendah (Fleksibel / Wishlist)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Target Tanggal
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PlanStatus)}
                    className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
                  >
                    <option value="RENCANA">Rencana</option>
                    <option value="DIPERSIAPKAN">Dipersiapkan</option>
                    <option value="TERLAKSANA">Terlaksana</option>
                    <option value="DITUNDA">Ditunda</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Rincian / Catatan
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Rincian kebutuhan, spesifikasi barang, atau rincian biaya perjalanan..."
                className="rk-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            {submitting && (
              <LoadingIndicator variant="bar" size="sm" label="Menyimpan rencana keluarga..." />
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rk-btn-secondary px-4 py-2.5 text-xs font-semibold min-h-[44px]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rk-btn-primary px-5 py-2.5 text-xs font-semibold min-h-[44px] inline-flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <LoadingIndicator variant="spinner" size="sm" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>{editingId ? 'Simpan Perubahan' : 'Simpan Rencana'}</span>
                )}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
          {(
            [
              { id: 'ALL', label: 'Semua' },
              { id: 'RIHLAH', label: 'Rencana Rihlah' },
              { id: 'BELANJA_BARANG', label: 'Belanja Barang' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterCat(t.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] transition-all"
              style={{
                background: filterCat === t.id ? 'var(--bg-surface)' : 'transparent',
                color: filterCat === t.id ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value as 'ALL' | PlanPriority)}
            className="rk-input px-3 py-2 text-xs min-h-[40px]"
            aria-label="Filter prioritas"
          >
            <option value="ALL">Semua Prioritas</option>
            <option value="TINGGI">Prioritas Tinggi</option>
            <option value="SEDANG">Prioritas Sedang</option>
            <option value="RENDAH">Prioritas Rendah</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'ACTIVE' | 'DONE' | 'ALL')}
            className="rk-input px-3 py-2 text-xs min-h-[40px]"
            aria-label="Filter status rencana"
          >
            <option value="ACTIVE">Rencana Aktif</option>
            <option value="DONE">Sudah Terlaksana</option>
            <option value="ALL">Semua Status</option>
          </select>
        </div>
      </div>

      {/* Plans Grid */}
      {filteredPlans.length === 0 ? (
        <div className="rk-card p-10 text-center space-y-2">
          <Compass className="w-9 h-9 mx-auto text-[var(--text-muted)] opacity-55" />
          <p className="text-sm font-medium text-[var(--text-secondary)]">
            Belum ada rencana rihlah atau belanja barang pada filter ini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPlans.map((plan) => {
            const prio = getPriorityStyle(plan.priority);
            const pct =
              plan.estimatedCost > 0
                ? Math.min(100, Math.round((plan.savedAmount / plan.estimatedCost) * 100))
                : 0;
            const remaining = Math.max(0, plan.estimatedCost - plan.savedAmount);
            const isDone = plan.status === 'TERLAKSANA';

            return (
              <div key={plan.id} className="rk-card p-5 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        {plan.category === 'RIHLAH' ? (
                          <Compass className="w-5 h-5" />
                        ) : (
                          <Package className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md"
                            style={{ background: prio.bg, color: prio.color }}
                          >
                            {prio.label}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[var(--bg-surface-2)] text-[var(--text-secondary)]">
                            {plan.category === 'RIHLAH' ? 'Rihlah' : 'Belanja Barang'}
                          </span>
                        </div>
                        <h3
                          className={`text-base font-bold font-display leading-snug ${
                            isDone ? 'line-through text-[var(--text-muted)]' : ''
                          }`}
                        >
                          {plan.title}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(plan)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-surface-2)]"
                        aria-label={`Edit ${plan.title}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePlan(plan.id)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                        aria-label={`Hapus ${plan.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                    {plan.locationOrStore && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>{plan.locationOrStore}</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>Target: {formatDateId(plan.targetDate)}</span>
                    </span>
                    <span>Diinput: {plan.createdBy}</span>
                  </div>

                  {plan.notes && (
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {plan.notes}
                    </p>
                  )}

                  {/* Cost & Savings Progress */}
                  <div className="rk-card-muted p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-muted)]">Estimasi Biaya</span>
                      <span className="font-mono-num font-bold text-sm text-[var(--text-primary)]">
                        {formatRupiah(plan.estimatedCost)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-muted)]">
                        Terkumpul ({pct}%) · Kurang {formatRupiah(remaining)}
                      </span>
                      <span className="font-mono-num font-semibold" style={{ color: 'var(--success)' }}>
                        {formatRupiah(plan.savedAmount)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          background: pct >= 100 ? 'var(--success)' : 'var(--accent)',
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom Controls */}
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      value={plan.status}
                      onChange={(e) => onChangeStatus(plan, e.target.value as PlanStatus)}
                      className="rk-input px-2.5 py-1.5 text-xs font-semibold min-h-[38px]"
                      aria-label={`Ubah status ${plan.title}`}
                    >
                      <option value="RENCANA">Status: Rencana</option>
                      <option value="DIPERSIAPKAN">Status: Dipersiapkan</option>
                      <option value="TERLAKSANA">Status: Terlaksana</option>
                      <option value="DITUNDA">Status: Ditunda</option>
                    </select>

                    {!isDone ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTopupPlanId(topupPlanId === plan.id ? null : plan.id);
                          setTopupStr('');
                        }}
                        className="rk-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 min-h-[38px]"
                      >
                        <PiggyBank className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>+ Tambah Dana</span>
                      </button>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-bold"
                        style={{ color: 'var(--success)' }}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Alhamdulillah Terlaksana</span>
                      </span>
                    )}
                  </div>

                  {topupPlanId === plan.id && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={topupStr}
                        onChange={(e) => setTopupStr(formatRibuanInput(e.target.value))}
                        placeholder="Nominal tambahan (Rp)"
                        className="rk-input flex-1 px-3 py-2 text-xs font-mono-num min-h-[40px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const delta = parseRibuanInput(topupStr);
                          if (delta > 0) {
                            onQuickAddSavings(plan, delta);
                            setTopupPlanId(null);
                            setTopupStr('');
                          }
                        }}
                        className="rk-btn-primary px-3.5 py-2 text-xs font-semibold min-h-[40px]"
                      >
                        Simpan
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
