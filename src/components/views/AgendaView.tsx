import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  Bell,
  CheckCircle2,
  Circle,
  Mail,
  MessageSquare,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import type { FamilyAgenda, HouseholdDataset } from '../../types';
import { formatDateId } from '../../utils/format';
import type { QuickAddMode } from '../QuickAddSheet';

interface AgendaViewProps {
  dataset: HouseholdDataset;
  onOpenQuickAdd: (mode: QuickAddMode) => void;
  onToggleAgendaDone: (agenda: FamilyAgenda) => void;
  onDeleteAgenda: (id: string) => void;
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  dataset,
  onOpenQuickAdd,
  onToggleAgendaDone,
  onDeleteAgenda,
}) => {
  const [filterType, setFilterType] = useState<'ALL' | 'TUGAS' | 'AGENDA' | 'TAGIHAN' | 'ALARM'>('ALL');
  const [showCompleted, setShowCompleted] = useState(true);

  const filtered = useMemo(() => {
    return dataset.agendas
      .filter((a) => (filterType === 'ALL' ? true : a.type === filterType))
      .filter((a) => (showCompleted ? true : !a.done))
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (a.date + a.time).localeCompare(b.date + b.time);
      });
  }, [dataset.agendas, filterType, showCompleted]);

  const activeCount = dataset.agendas.filter((a) => !a.done).length;
  const sentCount = dataset.agendas.filter((a) => a.reminderSent).length;
  const integ = dataset.config.integrations;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">{dataset.config.copy.agendaHeader}</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Kelola tugas rumah tangga, alarm pengingat, dan agenda keluarga via Grup WA Keluarga, Japri, atau Email.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenQuickAdd('AGENDA')}
          className="rk-btn-primary px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 min-h-[44px] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Tugas / Alarm</span>
        </button>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rk-card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Tugas &amp; Alarm Aktif</p>
            <p className="text-2xl font-bold font-mono-num mt-0.5">{activeCount}</p>
          </div>
          <AlarmClock className="w-6 h-6 text-[var(--accent)]" />
        </div>
        <div className="rk-card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Pengingat Terkirim</p>
            <p className="text-2xl font-bold font-mono-num mt-0.5" style={{ color: 'var(--success)' }}>
              {sentCount}
            </p>
          </div>
          <Bell className="w-6 h-6" style={{ color: 'var(--success)' }} />
        </div>
        <div className="rk-card p-4 space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Saluran Pengingat Aktif</p>
          <p className="text-xs font-semibold leading-relaxed">
            {[
              integ.channels.reminderNotifyGroup ? integ.familyGroupName || 'Grup WA Keluarga' : '',
              integ.channels.reminderNotifyPrivate ? 'Japri WA' : '',
              integ.channels.reminderNotifyEmail ? 'Email' : '',
            ]
              .filter(Boolean)
              .join(' · ') || 'Belum diaktifkan di Pengaturan'}
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
          {(
            [
              { id: 'ALL', label: 'Semua' },
              { id: 'TUGAS', label: 'Tugas' },
              { id: 'AGENDA', label: 'Agenda' },
              { id: 'TAGIHAN', label: 'Tagihan' },
              { id: 'ALARM', label: 'Alarm' },
            ] as const
          ).map((t) => {
            const active = filterType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterType(t.id)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg min-h-[36px] whitespace-nowrap transition-all"
                style={{
                  background: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer min-h-[40px]">
          <input
            type="checkbox"
            checked={showCompleted}
            onChange={(e) => setShowCompleted(e.target.checked)}
            className="w-4 h-4 accent-[var(--accent)]"
          />
          <span>Tampilkan yang sudah selesai</span>
        </label>
      </div>

      {/* Agenda List */}
      <section className="rk-card p-5">
        {filtered.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <AlarmClock className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-60" />
            <p className="text-sm text-[var(--text-secondary)]">
              Belum ada tugas atau pengingat alarm pada filter ini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((agd) => (
              <div
                key={agd.id}
                className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onToggleAgendaDone(agd)}
                  className="flex items-start gap-3 text-left flex-1 min-w-0 min-h-[44px]"
                >
                  {agd.done ? (
                    <CheckCircle2
                      className="w-5 h-5 shrink-0 mt-0.5"
                      style={{ color: 'var(--success)' }}
                    />
                  ) : (
                    <Circle className="w-5 h-5 shrink-0 mt-0.5 text-[var(--text-muted)]" />
                  )}
                  <div className="min-w-0 space-y-1">
                    <p
                      className={`text-sm font-semibold ${
                        agd.done ? 'line-through text-[var(--text-muted)]' : ''
                      }`}
                    >
                      {agd.title}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatDateId(agd.date)} · {agd.time} · {agd.type} · PIC: {agd.assignee} ·
                      Input: {agd.createdBy}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                      {agd.remindGroupWa && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Grup WA Keluarga</span>
                        </span>
                      )}
                      {agd.remindPrivateWa && (
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Japri WA</span>
                        </span>
                      )}
                      {agd.remindEmail && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Email</span>
                        </span>
                      )}
                      <span
                        className="font-semibold"
                        style={{
                          color: agd.reminderSent ? 'var(--success)' : 'var(--accent)',
                        }}
                      >
                        · {agd.reminderSent ? 'Pengingat Terkirim' : 'Menunggu Jadwal'}
                      </span>
                    </div>
                    {agd.notes && (
                      <p className="text-xs text-[var(--text-muted)]">{agd.notes}</p>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteAgenda(agd.id)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                  aria-label={`Hapus agenda ${agd.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
