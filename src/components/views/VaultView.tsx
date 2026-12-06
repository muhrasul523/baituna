import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  FolderLock,
  Plus,
  StickyNote,
  Trash2,
  Upload,
} from 'lucide-react';
import type { HouseholdDataset } from '../../types';
import { formatDateId, readFileAsBase64 } from '../../utils/format';
import { LoadingIndicator } from '../LoadingIndicator';

interface VaultViewProps {
  dataset: HouseholdDataset;
  onUploadDocument: (payload: {
    title: string;
    category: string;
    notes: string;
    fileBase64?: string;
    fileName: string;
    mimeType: string;
  }) => Promise<void>;
  onDeleteDocument: (id: string) => void;
  onAddQuickNote: (payload: { title: string; category: string; content: string }) => void;
  onDeleteQuickNote: (id: string) => void;
}

const VAULT_CATEGORIES = [
  'Semua',
  'Dokumen Pribadi',
  'Rumah & Pajak',
  'Kesehatan',
  'Kendaraan',
  'Pendidikan',
];

export const VaultView: React.FC<VaultViewProps> = ({
  dataset,
  onUploadDocument,
  onDeleteDocument,
  onAddQuickNote,
  onDeleteQuickNote,
}) => {
  const [selectedCat, setSelectedCat] = useState('Semua');
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCat, setDocCat] = useState('Dokumen Pribadi');
  const [docNotes, setDocNotes] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);

  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCat, setNoteCat] = useState('Token & ID');
  const [noteContent, setNoteContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredDocs = dataset.vaultDocs.filter((d) =>
    selectedCat === 'Semua' ? true : d.category === selectedCat
  );

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    setUploading(true);
    try {
      let fileBase64: string | undefined;
      let fileName = docTitle.trim().replace(/\s+/g, '_') + '.pdf';
      let mimeType = 'application/pdf';

      if (docFile) {
        const encoded = await readFileAsBase64(docFile);
        fileBase64 = encoded.base64;
        fileName = encoded.name;
        mimeType = encoded.mimeType;
      }

      await onUploadDocument({
        title: docTitle.trim(),
        category: docCat,
        notes: docNotes.trim(),
        fileBase64,
        fileName,
        mimeType,
      });
      setDocTitle('');
      setDocNotes('');
      setDocFile(null);
      setShowUploadForm(false);
    } finally {
      setUploading(false);
    }
  };

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    onAddQuickNote({
      title: noteTitle.trim(),
      category: noteCat,
      content: noteContent.trim(),
    });
    setNoteTitle('');
    setNoteContent('');
    setShowNoteForm(false);
  };

  const handleCopyNote = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display">{dataset.config.copy.vaultHeader}</h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Simpan berkas penting ke sub-folder Google Drive sesuai kategori &amp; catatan cepat keluarga.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Document Vault */}
        <section className="lg:col-span-7 rk-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FolderLock className="w-5 h-5 text-[var(--accent)]" />
              <h2 className="text-base font-bold font-display">Arsip Berkas Google Drive</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowUploadForm((v) => !v)}
              className="rk-btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 min-h-[40px]"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{showUploadForm ? 'Batal' : 'Unggah Berkas'}</span>
            </button>
          </div>

          {showUploadForm && (
            <form onSubmit={handleUpload} className="rk-card-muted p-4 space-y-3">
              <input
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Judul dokumen (mis. Akta Lahir / STNK Mobil)"
                className="rk-input w-full px-3 py-2.5 text-sm min-h-[44px]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={docCat}
                  onChange={(e) => setDocCat(e.target.value)}
                  className="rk-input w-full px-3 py-2.5 text-xs min-h-[44px]"
                >
                  {VAULT_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                    <option key={c} value={c}>
                      Sub-folder: {c}
                    </option>
                  ))}
                </select>
                <label className="rk-input flex items-center gap-2 px-3 py-2 text-xs cursor-pointer min-h-[44px]">
                  <Upload className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="truncate">
                    {docFile ? docFile.name : 'Pilih file PDF / Gambar...'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx"
                    className="hidden"
                    onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
              <input
                type="text"
                value={docNotes}
                onChange={(e) => setDocNotes(e.target.value)}
                placeholder="Catatan singkat (opsional)"
                className="rk-input w-full px-3 py-2.5 text-xs min-h-[40px]"
              />
              {uploading && (
                <LoadingIndicator
                  variant="bar"
                  size="sm"
                  label="Mengunggah berkas ke sub-folder Google Drive..."
                />
              )}
              <button
                type="submit"
                disabled={uploading}
                className="rk-btn-primary w-full py-2.5 text-xs font-semibold min-h-[44px] inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {uploading ? (
                  <>
                    <LoadingIndicator variant="spinner" size="sm" />
                    <span>Mengunggah ke Google Drive...</span>
                  </>
                ) : (
                  <span>Simpan ke Brankas Drive</span>
                )}
              </button>
            </form>
          )}

          {/* Category Filter */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {VAULT_CATEGORIES.map((cat) => {
              const active = selectedCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCat(cat)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg min-h-[36px] whitespace-nowrap shrink-0 transition-all"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    border: active
                      ? '1px solid var(--accent)'
                      : '1px solid var(--border-subtle)',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredDocs.map((doc) => (
              <div
                key={doc.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold truncate">{doc.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {doc.category} · Diunggah {doc.uploadedBy} · {formatDateId(doc.uploadedAt)}
                    </p>
                    {doc.notes && (
                      <p className="text-xs text-[var(--text-secondary)]">{doc.notes}</p>
                    )}
                    {doc.fileUrl && (
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline pt-0.5"
                      >
                        <span>Buka Berkas ({doc.fileName})</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDocument(doc.id)}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                  aria-label={`Hapus arsip ${doc.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Family Quick Notes */}
        <section className="lg:col-span-5 rk-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StickyNote className="w-5 h-5 text-[var(--accent)]" />
              <h2 className="text-base font-bold font-display">Catatan Cepat Keluarga</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowNoteForm((v) => !v)}
              className="text-xs font-semibold text-[var(--accent)] inline-flex items-center gap-1 min-h-[40px] px-2"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showNoteForm ? 'Batal' : 'Catatan'}</span>
            </button>
          </div>

          {showNoteForm && (
            <form onSubmit={handleCreateNote} className="rk-card-muted p-3.5 space-y-3">
              <input
                type="text"
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Judul (mis. Nomor Meter PLN / Kontak Dokter)"
                className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
              />
              <select
                value={noteCat}
                onChange={(e) => setNoteCat(e.target.value)}
                className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
              >
                <option value="Token & ID">Token &amp; ID Pelanggan</option>
                <option value="Kontak Darurat">Kontak Darurat</option>
                <option value="Ukuran Keluarga">Ukuran Baju &amp; Sepatu</option>
                <option value="Catatan Rumah">Catatan Rumah</option>
              </select>
              <textarea
                required
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Isi catatan penting..."
                className="rk-input w-full px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rk-btn-primary w-full py-2 text-xs font-semibold min-h-[40px]"
              >
                Simpan Catatan
              </button>
            </form>
          )}

          <div className="space-y-3">
            {dataset.quickNotes.map((note) => (
              <div key={note.id} className="rk-card-muted p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{note.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {note.category} · Update {note.updatedBy}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyNote(note.id, note.content)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--accent)]"
                      aria-label={`Salin ${note.title}`}
                    >
                      {copiedId === note.id ? (
                        <Check className="w-4 h-4" style={{ color: 'var(--success)' }} />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteQuickNote(note.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                      aria-label={`Hapus catatan ${note.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <pre className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap font-sans leading-relaxed">
                  {note.content}
                </pre>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
