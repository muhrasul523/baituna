import React, { useState } from 'react';
import { Edit3, ShoppingCart, UtensilsCrossed } from 'lucide-react';
import type { HouseholdDataset, WeeklyMenu } from '../../types';

interface MenuViewProps {
  dataset: HouseholdDataset;
  onSaveMenu: (menu: WeeklyMenu) => void;
  onPushIngredientsToShopping: (day: string, ingredients: string[]) => void;
}

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const MenuView: React.FC<MenuViewProps> = ({
  dataset,
  onSaveMenu,
  onPushIngredientsToShopping,
}) => {
  const todayDayName = DAY_NAMES_ID[new Date().getDay()] || 'Senin';
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [draftBreakfast, setDraftBreakfast] = useState('');
  const [draftLunch, setDraftLunch] = useState('');
  const [draftDinner, setDraftDinner] = useState('');
  const [draftIngredients, setDraftIngredients] = useState('');

  const startEditMenu = (menu: WeeklyMenu) => {
    setEditingMenuId(menu.id);
    setDraftBreakfast(menu.breakfast);
    setDraftLunch(menu.lunch);
    setDraftDinner(menu.dinner);
    setDraftIngredients(menu.ingredients.join(', '));
  };

  const handleSave = (menu: WeeklyMenu) => {
    const parsedIng = draftIngredients
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onSaveMenu({
      ...menu,
      breakfast: draftBreakfast.trim(),
      lunch: draftLunch.trim(),
      dinner: draftDinner.trim(),
      ingredients: parsedIng,
    });
    setEditingMenuId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">{dataset.config.copy.menuHeader}</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Rencana masakan harian keluarga Senin–Minggu beserta tombol kirim bahan langsung ke daftar belanja.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <UtensilsCrossed className="w-4 h-4 text-[var(--accent)]" />
          <span>Hari ini: <strong>{todayDayName}</strong></span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {dataset.menus.map((menu) => {
          const isToday = menu.day.toLowerCase() === todayDayName.toLowerCase();
          const isEditing = editingMenuId === menu.id;
          return (
            <article
              key={menu.id}
              className="rk-card p-5 flex flex-col justify-between gap-4"
              style={isToday ? { borderColor: 'var(--accent)' } : undefined}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold font-display text-[var(--accent)]">
                      {menu.day}
                    </h2>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isToday ? 'Menu Hari Ini · ' : ''}Update oleh {menu.updatedBy}
                    </p>
                  </div>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEditMenu(menu)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)]"
                      aria-label={`Ubah menu ${menu.day}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={draftBreakfast}
                      onChange={(e) => setDraftBreakfast(e.target.value)}
                      placeholder="Sarapan"
                      className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                    />
                    <input
                      type="text"
                      value={draftLunch}
                      onChange={(e) => setDraftLunch(e.target.value)}
                      placeholder="Makan Siang"
                      className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                    />
                    <input
                      type="text"
                      value={draftDinner}
                      onChange={(e) => setDraftDinner(e.target.value)}
                      placeholder="Makan Malam"
                      className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                    />
                    <input
                      type="text"
                      value={draftIngredients}
                      onChange={(e) => setDraftIngredients(e.target.value)}
                      placeholder="Bahan utama (pisahkan dengan koma)"
                      className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                    />
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingMenuId(null)}
                        className="rk-btn-secondary px-3 py-2 text-xs font-medium min-h-[38px]"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSave(menu)}
                        className="rk-btn-primary px-4 py-2 text-xs font-semibold min-h-[38px]"
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    <div className="rk-card-muted p-3 space-y-1.5">
                      <p className="text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Pagi:</strong>{' '}
                        {menu.breakfast || '-'}
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Siang:</strong>{' '}
                        {menu.lunch || '-'}
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Malam:</strong>{' '}
                        {menu.dinner || '-'}
                      </p>
                    </div>
                    {menu.ingredients.length > 0 && (
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        Bahan utama: {menu.ingredients.join(' · ')}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {!isEditing && menu.ingredients.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPushIngredientsToShopping(menu.day, menu.ingredients)}
                  className="rk-btn-secondary w-full py-2.5 px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-h-[42px]"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>Kirim {menu.ingredients.length} Bahan ke Belanja</span>
                </button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};
