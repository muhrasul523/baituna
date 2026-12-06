import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CalendarClock,
  ChevronRight,
  Compass,
  FolderLock,
  Package,
  PiggyBank,
  Plus,
  Receipt,
  ShoppingCart,
  StickyNote,
  UtensilsCrossed,
} from 'lucide-react';
import { FACELESS_ILLUSTRATION_URL } from '../../data/defaults';
import type {
  HouseholdDataset,
  PantryStock,
  SessionState,
  TabKey,
  ThemeId,
} from '../../types';
import { formatDateId, formatRupiah, getMonthLabelId } from '../../utils/format';
import type { QuickAddMode } from '../QuickAddSheet';
import { RoleAvatar } from '../RoleAvatar';

interface HomeViewProps {
  dataset: HouseholdDataset;
  session: SessionState;
  activeTheme: ThemeId;
  onNavigate: (tab: TabKey) => void;
  onOpenQuickAdd: (mode: QuickAddMode) => void;
  onPushStockToShopping: (stock: PantryStock) => void;
  onPushIngredientsToShopping: (day: string, ingredients: string[]) => void;
}

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const HomeView: React.FC<HomeViewProps> = ({
  dataset,
  session,
  activeTheme,
  onNavigate,
  onOpenQuickAdd,
  onPushStockToShopping,
  onPushIngredientsToShopping,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const currentMonth = new Date().toISOString().slice(0, 7);
  const todayDayName = DAY_NAMES_ID[new Date().getDay()] || 'Senin';
  const copy = dataset.config.copy;

  // 1. Rekap Keuangan & Tagihan
  const monthTrx = dataset.transactions.filter((t) => t.date.startsWith(currentMonth));
  const totalIncome = monthTrx
    .filter((t) => t.type === 'PEMASUKAN')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = monthTrx
    .filter((t) => t.type === 'PENGELUARAN')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalSaving = monthTrx
    .filter((t) => t.type === 'TABUNGAN')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalBudgetLimit = dataset.categories
    .filter((c) => c.type === 'PENGELUARAN')
    .reduce((sum, c) => sum + c.monthlyLimit, 0);
  const saldoBersih = totalIncome - totalExpense - totalSaving;
  const budgetPct =
    totalBudgetLimit > 0 ? Math.min(100, Math.round((totalExpense / totalBudgetLimit) * 100)) : 0;

  const unpaidBills = dataset.bills.filter(
    (b) => b.status !== 'LUNAS' || b.paidMonth !== currentMonth
  );
  const unpaidBillsTotal = unpaidBills.reduce((s, b) => s + b.amount, 0);

  // 2. Rekap Belanja & Stok
  const activeShopping = dataset.shopping.filter((s) => !s.movedToExpense);
  const uncheckedShopping = activeShopping.filter((s) => !s.checked);
  const shoppingEst = activeShopping.reduce((s, i) => s + i.estimatedPrice, 0);
  const lowStocks = dataset.pantry.filter(
    (s) => s.status === 'MENIPIS' || s.status === 'HABIS'
  );

  // 3. Rekap Menu Hari Ini
  const todayMenu =
    dataset.menus.find((m) => m.day.toLowerCase() === todayDayName.toLowerCase()) ||
    dataset.menus[0];

  // 4. Rekap Tugas & Agenda Pengingat
  const activeAgendas = dataset.agendas
    .filter((a) => !a.done)
    .sort((a, b) => a.date.localeCompare(b.date));

  // 5. Rekap Rencana Rihlah & Belanja Barang
  const activePlans = dataset.plans
    .filter((p) => p.status !== 'TERLAKSANA')
    .sort((a, b) => {
      const order = { TINGGI: 1, SEDANG: 2, RENDAH: 3 };
      return order[a.priority] - order[b.priority];
    });
  const totalPlansEst = activePlans.reduce((s, p) => s + p.estimatedCost, 0);
  const totalPlansSaved = activePlans.reduce((s, p) => s + p.savedAmount, 0);

  // 6. Rekap Brankas & Catatan Cepat
  const latestDocs = dataset.vaultDocs.slice(0, 3);
  const latestNotes = dataset.quickNotes.slice(0, 2);

  // 6. Rekap Kuota & Notifikasi
  const waQuotaPct = Math.min(
    100,
    Math.round(
      (dataset.diagnostics.waSentToday /
        Math.max(1, dataset.config.integrations.dailyWaQuotaLimit || 500)) *
        100
    )
  );

  return (
    <div className="space-y-6">
      {/* Muslim & Muslimah Faceless Editorial Banner (prominent on creative-illustration theme) */}
      {activeTheme === 'creative-illustration' && !imgFailed && (
        <section className="rk-card overflow-hidden relative min-h-[180px] sm:min-h-[210px] flex items-end">
          <img
            src={FACELESS_ILLUSTRATION_URL}
            alt="Ilustrasi keluarga Muslim dan Muslimah berhijab bergaya faceless minimalis"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
          <div className="relative z-10 p-5 sm:p-6 text-white max-w-2xl">
            <p className="text-xs font-medium text-white/85">
              {copy.greetingPrefix}, {session.userName} · {todayDayName}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold font-display mt-1">
              {copy.tagline}
            </h1>
          </div>
        </section>
      )}

      {/* Row 1: Rekap Keuangan & 3 Kartu Arus Kas */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 rk-hero p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <RoleAvatar role={session.role} size="md" />
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-medium truncate" style={{ color: 'var(--hero-muted)' }}>
                  {copy.greetingPrefix}, {session.userName} · {getMonthLabelId(currentMonth)}
                </p>
                <h1 className="text-xl sm:text-2xl font-bold font-display truncate">
                  {copy.homeSummaryTitle}
                </h1>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('KEUANGAN')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-transform active:scale-95"
              style={{
                background: 'rgba(255,255,255,0.16)',
                color: 'var(--hero-fg)',
                border: '1px solid rgba(255,255,255,0.24)',
              }}
            >
              <Plus className="w-4 h-4" />
              <span>{copy.quickAddLabel}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div className="space-y-1">
              <p className="text-xs" style={{ color: 'var(--hero-muted)' }}>
                Sisa Saldo Kas Bulan Ini
              </p>
              <p className="text-3xl sm:text-4xl font-bold font-mono-num tracking-tight">
                {formatRupiah(saldoBersih)}
              </p>
            </div>
            <div className="space-y-1 sm:text-right">
              <p className="text-xs" style={{ color: 'var(--hero-muted)' }}>
                Tagihan Rutin Belum Lunas ({unpaidBills.length})
              </p>
              <p className="text-lg font-bold font-mono-num">
                {formatRupiah(unpaidBillsTotal)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--hero-muted)' }}>
              <span>Serapan Anggaran Bulanan</span>
              <span className="font-mono-num font-semibold">
                {budgetPct}% ({formatRupiah(totalExpense)} / {formatRupiah(totalBudgetLimit)})
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden bg-black/20">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${budgetPct}%`,
                  background: budgetPct >= 90 ? '#FB7185' : '#34D399',
                }}
              />
            </div>
          </div>
        </div>

        <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('keuangan')}
            className="rk-card p-4 flex items-center justify-between gap-3 text-left hover:translate-y-[-1px]"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs text-[var(--text-muted)]">Pemasukan Bulan Ini</p>
              <p className="text-lg font-bold font-mono-num truncate" style={{ color: 'var(--success)' }}>
                {formatRupiah(totalIncome)}
              </p>
            </div>
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
            >
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('keuangan')}
            className="rk-card p-4 flex items-center justify-between gap-3 text-left hover:translate-y-[-1px]"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs text-[var(--text-muted)]">Pengeluaran Bulan Ini</p>
              <p className="text-lg font-bold font-mono-num truncate" style={{ color: 'var(--danger)' }}>
                {formatRupiah(totalExpense)}
              </p>
            </div>
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('keuangan')}
            className="rk-card p-4 flex items-center justify-between gap-3 text-left hover:translate-y-[-1px]"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs text-[var(--text-muted)]">Tabungan &amp; Alokasi</p>
              <p className="text-lg font-bold font-mono-num truncate" style={{ color: 'var(--accent)' }}>
                {formatRupiah(totalSaving)}
              </p>
            </div>
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <PiggyBank className="w-5 h-5" />
            </div>
          </button>
        </div>
      </section>

      {/* Row 2: Rekap Belanja & Stok + Rekap Tugas & Agenda Pengingat */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Rekap Belanja & Stok Pokok */}
        <div className="lg:col-span-6 rk-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold font-display">Rekap Belanja &amp; Stok Pokok</h2>
              <p className="text-xs text-[var(--text-muted)] font-mono-num">
                {uncheckedShopping.length} belum dibeli · Est. {formatRupiah(shoppingEst)} ·{' '}
                {lowStocks.length} stok menipis/habis
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('belanja')}
              className="text-xs font-semibold text-[var(--accent)] inline-flex items-center gap-1 min-h-[40px] px-2 whitespace-nowrap shrink-0"
            >
              <span>Buka</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {lowStocks.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-3">
              Semua stok bahan pokok di rumah dalam kondisi aman.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {lowStocks.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className="w-4 h-4 shrink-0"
                        style={{
                          color: item.status === 'HABIS' ? 'var(--danger)' : 'var(--warning)',
                        }}
                      />
                      <p className="text-sm font-semibold truncate">{item.name}</p>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      <span
                        className="font-semibold"
                        style={{
                          color: item.status === 'HABIS' ? 'var(--danger)' : 'var(--warning)',
                        }}
                      >
                        {item.status === 'HABIS' ? 'Habis' : 'Menipis'}
                      </span>{' '}
                      · {item.quantityNote || item.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPushStockToShopping(item)}
                    className="rk-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>+ Belanja</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rekap Tugas & Agenda Pengingat */}
        <div className="lg:col-span-6 rk-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold font-display">Rekap Tugas &amp; Agenda Pengingat</h2>
              <p className="text-xs text-[var(--text-muted)]">
                {activeAgendas.length} jadwal aktif · Pengingat Grup WA / Japri / Email
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('agenda')}
              className="text-xs font-semibold text-[var(--accent)] inline-flex items-center gap-1 min-h-[40px] px-2 whitespace-nowrap shrink-0"
            >
              <span>Kelola</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {activeAgendas.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-3">
              Semua tugas rumah tangga dan agenda keluarga telah selesai.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {activeAgendas.slice(0, 4).map((agd) => {
                const channels = [
                  agd.remindGroupWa ? 'Grup WA' : '',
                  agd.remindPrivateWa ? 'Japri' : '',
                  agd.remindEmail ? 'Email' : '',
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <div
                    key={agd.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <CalendarClock className="w-4 h-4 shrink-0 text-[var(--accent)]" />
                        <p className="text-sm font-semibold truncate">{agd.title}</p>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {formatDateId(agd.date)} · {agd.time} · {agd.assignee}
                        {channels ? ` · ${channels}` : ''}
                      </p>
                    </div>
                    <span
                      className="text-[11px] font-semibold whitespace-nowrap shrink-0"
                      style={{ color: agd.reminderSent ? 'var(--success)' : 'var(--accent)' }}
                    >
                      {agd.reminderSent ? 'Terkirim' : 'Terjadwal'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Row 2.5: Rekap Rencana Rihlah & Belanja Barang */}
      <section className="rk-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold font-display">
              Rekap Rencana Rihlah &amp; Belanja Barang
            </h2>
            <p className="text-xs text-[var(--text-muted)] font-mono-num">
              {activePlans.length} rencana aktif · Total Estimasi {formatRupiah(totalPlansEst)} ·
              Dana Terkumpul {formatRupiah(totalPlansSaved)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('rencana')}
            className="text-xs font-semibold text-[var(--accent)] inline-flex items-center gap-1 min-h-[40px] px-2 whitespace-nowrap shrink-0"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {activePlans.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            Belum ada rencana rihlah atau belanja barang aktif.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {activePlans.slice(0, 3).map((plan) => {
              const pct =
                plan.estimatedCost > 0
                  ? Math.min(100, Math.round((plan.savedAmount / plan.estimatedCost) * 100))
                  : 0;
              const prioColor =
                plan.priority === 'TINGGI'
                  ? 'var(--danger)'
                  : plan.priority === 'SEDANG'
                    ? 'var(--warning)'
                    : 'var(--accent)';
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => onNavigate('rencana')}
                  className="rk-card-muted p-3.5 text-left space-y-2 hover:border-[var(--accent)] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)]">
                      {plan.category === 'RIHLAH' ? (
                        <Compass className="w-3.5 h-3.5" />
                      ) : (
                        <Package className="w-3.5 h-3.5" />
                      )}
                      <span>{plan.category === 'RIHLAH' ? 'Rihlah' : 'Barang'}</span>
                    </span>
                    <span className="text-[10px] font-bold" style={{ color: prioColor }}>
                      Prioritas {plan.priority}
                    </span>
                  </div>
                  <p className="text-sm font-bold truncate">{plan.title}</p>
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="text-[var(--text-muted)]">Est. {formatRupiah(plan.estimatedCost)}</span>
                    <span className="font-semibold" style={{ color: 'var(--success)' }}>
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, background: 'var(--accent)' }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Row 3: Rekap Menu Harian Hari Ini + Rekap Brankas & Catatan + Rekap Tagihan/Notifikasi */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Menu Masakan Hari Ini */}
        <div className="lg:col-span-4 rk-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-base font-bold font-display">
                Menu Hari Ini ({todayMenu?.day || todayDayName})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('menu')}
              className="text-xs font-semibold text-[var(--accent)] min-h-[36px] px-1 whitespace-nowrap"
            >
              7 Hari
            </button>
          </div>

          {todayMenu ? (
            <div className="space-y-2.5 text-xs">
              <div className="rk-card-muted p-3 space-y-1.5">
                <p className="text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Pagi:</strong>{' '}
                  {todayMenu.breakfast || '-'}
                </p>
                <p className="text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Siang:</strong>{' '}
                  {todayMenu.lunch || '-'}
                </p>
                <p className="text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Malam:</strong>{' '}
                  {todayMenu.dinner || '-'}
                </p>
              </div>
              {todayMenu.ingredients.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPushIngredientsToShopping(todayMenu.day, todayMenu.ingredients)}
                  className="rk-btn-secondary w-full py-2 px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>Kirim {todayMenu.ingredients.length} Bahan ke Belanja</span>
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">Belum ada jadwal menu.</p>
          )}
        </div>

        {/* Rekap Brankas Arsip & Catatan Cepat */}
        <div className="lg:col-span-4 rk-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FolderLock className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-base font-bold font-display">Brankas &amp; Catatan</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('brankas')}
              className="text-xs font-semibold text-[var(--accent)] min-h-[36px] px-1 whitespace-nowrap"
            >
              Semua ({dataset.vaultDocs.length})
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            {latestDocs.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between gap-2">
                <span className="font-medium truncate">{doc.title}</span>
                <span className="text-[var(--text-muted)] shrink-0">{doc.category}</span>
              </div>
            ))}
            {latestNotes.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                {latestNotes.map((nt) => (
                  <div key={nt.id} className="flex items-start gap-2">
                    <StickyNote className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{nt.title}</p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {nt.content.replace(/\n/g, ' · ')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Rekap Tagihan Rutin & Status Notifikasi */}
        <div className="lg:col-span-4 rk-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {session.role === 'ADMIN' ? (
                <Bell className="w-4 h-4 text-[var(--accent)]" />
              ) : (
                <Receipt className="w-4 h-4 text-[var(--accent)]" />
              )}
              <h2 className="text-base font-bold font-display">
                {session.role === 'ADMIN' ? 'Notifikasi & Kuota Hari Ini' : 'Tagihan Terdekat'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(session.role === 'ADMIN' ? 'log' : 'keuangan')}
              className="text-xs font-semibold text-[var(--accent)] min-h-[36px] px-1 whitespace-nowrap"
            >
              Detail
            </button>
          </div>

          {session.role === 'ADMIN' ? (
            <div className="space-y-3 text-xs">
              <div className="rk-card-muted p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Provider WA Aktif</span>
                  <span className="font-semibold uppercase">
                    {dataset.config.integrations.waProvider}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">WA Terkirim Hari Ini</span>
                  <span className="font-mono-num font-bold">
                    {dataset.diagnostics.waSentToday} /{' '}
                    {dataset.config.integrations.dailyWaQuotaLimit} ({waQuotaPct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Email Terkirim · Gagal</span>
                  <span className="font-mono-num font-semibold">
                    {dataset.diagnostics.emailSentToday} · {dataset.diagnostics.failedToday}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Grup Keluarga: {dataset.config.integrations.familyGroupName} · Grup Admin:{' '}
                {dataset.config.integrations.adminGroupName}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {unpaidBills.length === 0 ? (
                <p className="text-[var(--text-secondary)] py-2">
                  Seluruh tagihan rutin bulan ini sudah lunas.
                </p>
              ) : (
                unpaidBills.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{b.title}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Jatuh tempo tgl {b.dueDay}
                      </p>
                    </div>
                    <span className="font-mono-num font-bold shrink-0">
                      {formatRupiah(b.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
