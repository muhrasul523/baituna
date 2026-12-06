/**
 * ============================================================================
 * BAITUNA — Backend Google Apps Script (Code.gs) v2.2
 * "Rumah Rapi, Keluarga Harmonis"
 * ============================================================================
 * Arsitektur Terpisah (Modul 01, 02, 04, 07, 08, 09):
 * - Database    : Google Sheets (pemetaan kolom DINAMIS berdasarkan nama header)
 * - Storage     : Google Drive (Brankas Arsip per Kategori & Logo Aplikasi)
 * - Rencana     : Sheet Rencana (Rihlah & Belanja Barang + Estimasi & Prioritas)
 * - Audit Trail : Sheet EditHistory (Riwayat edit Suami, Istri & Admin lengkap)
 * - 3 WA GW     : Wapisender + Fonnte + MiPOS / ReChat (kredensial terpisah)
 * - Grup Picker : Ambil daftar Grup WA terhubung via API + auto-deteksi webhook
 * - Multi-Target: Grup WA Keluarga (input & alarm), Grup WA Admin (cek kuota &
 *                 monitoring terpusat), Japri WA (628...), dan Email (MailApp)
 * - Webhook     : Unified parser Wapisender/ReChat + perintah "cek kuota" di
 *                 Grup WA Admin + 3 jejak diagnostik terpisah anti-tertimpa
 * - Concurrency : LockService.getScriptLock() 25 detik + CacheService anti-duplikat
 * ============================================================================
 */

var SCHEMA = {
  Pengaturan: ['key', 'value', 'updatedAt', 'updatedBy'],
  Users: ['id', 'role', 'name', 'pin', 'whatsapp', 'email', 'themeId', 'colorMode'],
  Kategori: ['id', 'name', 'type', 'monthlyLimit'],
  Keuangan: [
    'id',
    'date',
    'type',
    'category',
    'title',
    'amount',
    'notes',
    'createdBy',
    'createdByRole',
  ],
  Tagihan: ['id', 'title', 'category', 'amount', 'dueDay', 'status', 'paidMonth', 'paidBy'],
  Belanja: [
    'id',
    'name',
    'qty',
    'category',
    'estimatedPrice',
    'checked',
    'movedToExpense',
    'addedBy',
    'updatedAt',
  ],
  StokPokok: ['id', 'name', 'category', 'quantityNote', 'status', 'updatedBy', 'updatedAt'],
  Rencana: [
    'id',
    'category',
    'title',
    'locationOrStore',
    'targetDate',
    'estimatedCost',
    'savedAmount',
    'priority',
    'status',
    'notes',
    'createdBy',
    'updatedBy',
    'updatedAt',
  ],
  MenuHarian: ['id', 'day', 'breakfast', 'lunch', 'dinner', 'ingredients', 'updatedBy'],
  Agenda: [
    'id',
    'title',
    'date',
    'time',
    'assignee',
    'type',
    'done',
    'remindGroupWa',
    'remindPrivateWa',
    'remindEmail',
    'reminderSent',
    'reminderSentAt',
    'notes',
    'createdBy',
  ],
  Brankas: [
    'id',
    'title',
    'category',
    'fileName',
    'fileUrl',
    'mimeType',
    'uploadedBy',
    'uploadedAt',
    'notes',
  ],
  CatatanCepat: ['id', 'title', 'category', 'content', 'updatedBy', 'updatedAt'],
  EditHistory: [
    'id',
    'timestamp',
    'actorRole',
    'actorName',
    'action',
    'module',
    'itemTitle',
    'detail',
  ],
  NotificationLogs: [
    'id',
    'timestamp',
    'eventType',
    'channel',
    'target',
    'title',
    'messagePreview',
    'status',
    'provider',
    'responseMs',
    'triggeredBy',
    'errorDetail',
  ],
  QuotaUsage: [
    'dateWita',
    'waSentToday',
    'emailSentToday',
    'failedToday',
    'lastUpdatedWita',
  ],
};

var DEFAULT_CONFIG_MAP = {
  appName: 'BAITUNA',
  tagline: 'Rumah Rapi, Keluarga Harmonis',
  logoUrl: '',
  greetingPrefix: 'Assalamualaikum',
  homeSummaryTitle: 'Rekapan Keuangan Bulan Ini',
  menuBeranda: 'Beranda',
  menuKeuangan: 'Keuangan',
  menuBelanja: 'Belanja & Stok',
  menuRencana: 'Rencana & Rihlah',
  menuMenuHarian: 'Menu Harian',
  menuAgenda: 'Tugas & Agenda',
  menuBrankas: 'Brankas & Catatan',
  menuLog: 'Log & Uji Notifikasi',
  menuPengaturan: 'Pengaturan',
  quickAddLabel: 'Catat Cepat',
  financeHeader: 'Keuangan Keluarga',
  shoppingHeader: 'Belanja & Stok Pokok',
  plansHeader: 'Rencana Rihlah & Belanja Barang',
  menuHeader: 'Jadwal Menu Harian',
  agendaHeader: 'Tugas & Agenda Pengingat',
  vaultHeader: 'Brankas Arsip & Catatan',
  logHeader: 'Log Notifikasi, Kuota & Uji Kirim',
  driveRootFolderId: '1-wqkwUyEWG7JQFDmSghELCdeUDIpJdN4',
  driveVaultFolderId: '1-wqkwUyEWG7JQFDmSghELCdeUDIpJdN4',
  waProvider: 'wapisender',
  wapisenderBaseUrl: 'https://wapisender.id/api',
  wapisenderDeviceKey: '',
  wapisenderApiKey: '',
  waSimulateTyping: 'true',
  waPriorityAdmin: 'true',
  fonnteBaseUrl: 'https://api.fonnte.com',
  fonnteToken: '',
  fonnteCountryCode: '62',
  fonnteTyping: 'true',
  fonnteDelay: '1-3',
  rechatEndpointUrl: 'https://www.rechat.id/api/v1/messages',
  rechatGroupsEndpointUrl: '',
  rechatDeviceId: '',
  rechatApiKey: '',
  familyGroupId: '',
  familyGroupName: 'Grup WA Keluarga',
  adminGroupId: '',
  adminGroupName: 'Grup WA Admin Sistem',
  quotaCheckKeywords: 'cek kuota, status kuota, sisa kuota, status sistem',
  dailyWaQuotaLimit: '500',
  quotaLowThresholdPct: '80',
  quotaNotifyMode: 'low_only',
  waRecipientSuami: '6281234567890',
  waRecipientIstri: '6281298765432',
  notificationEmails: '',
  adminNotificationEmail: '',
  inputNotifyGroup: 'true',
  inputNotifyPrivate: 'false',
  inputNotifyEmail: 'false',
  reminderNotifyGroup: 'true',
  reminderNotifyPrivate: 'true',
  reminderNotifyEmail: 'true',
  adminNotifyGroup: 'true',
  adminNotifyEmail: 'true',
  transactionTemplate:
    '*[{appName}] Catatan Keuangan Baru*\nJenis: {type}\nJudul: {title}\nNominal: {amount}\nKategori: {category}\nTanggal: {date}\nDiinput oleh: {user}\nCatatan: {notes}',
  shoppingStockTemplate:
    '*[{appName}] Pembaruan Belanja & Stok*\nItem: {title}\nStatus: {status}\nKeterangan: {notes}\nDiperbarui oleh: {user}',
  planTemplate:
    '*[{appName}] Rencana Keluarga Baru*\nJenis: {category}\nRencana: {title}\nEstimasi Biaya: {amount}\nPrioritas: {priority}\nTarget: {date}\nDiinput oleh: {user}\nCatatan: {notes}',
  reminderTemplate:
    '*[{appName}] Pengingat Alarm & Agenda*\nAgenda: {title}\nJadwal: {date} pukul {time}\nPenanggung Jawab: {assignee}\nCatatan: {notes}',
  adminQuotaTemplate:
    '*[{appName}] Laporan Kuota & Status Sistem*\nWaktu: {date} {time}\nProvider Aktif: {provider}\nWA Terkirim Hari Ini: {waSentToday} / {dailyLimit} ({pct}%)\nEmail Terkirim Hari Ini: {emailSentToday}\nGagal Hari Ini: {failedToday}',
};

var NON_MESSAGE_EVENTS = {
  ack: true,
  receipt: true,
  presence: true,
  connection: true,
  typing: true,
  'messages.status': true,
  device_status: true,
  reaction: true,
  group_participant_join: true,
  group_participant_leave: true,
};

/**
 * Inisialisasi otomatis seluruh sheet, header, user default, dan pengaturan.
 */
function initializeDatabase() {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetNames = Object.keys(SCHEMA);
    for (var i = 0; i < sheetNames.length; i++) {
      ensureSheetAndHeaders_(ss, sheetNames[i], SCHEMA[sheetNames[i]]);
    }

    var users = readSheetObjects_('Users');
    if (users.length === 0) {
      var defaultUsers = [
        {
          id: 'usr-suami',
          role: 'SUAMI',
          name: 'Suami',
          pin: "'1111",
          whatsapp: "'6281234567890",
          email: '',
          themeId: 'creative-illustration',
          colorMode: 'light',
        },
        {
          id: 'usr-istri',
          role: 'ISTRI',
          name: 'Istri',
          pin: "'2222",
          whatsapp: "'6281298765432",
          email: '',
          themeId: 'soft-clay',
          colorMode: 'light',
        },
        {
          id: 'usr-admin',
          role: 'ADMIN',
          name: 'Admin Keluarga',
          pin: "'0000",
          whatsapp: "'6281234567890",
          email: '',
          themeId: 'dashboard-modern',
          colorMode: 'light',
        },
      ];
      for (var u = 0; u < defaultUsers.length; u++) {
        upsertRowByHeader_('Users', 'id', defaultUsers[u]);
      }
    }

    var settings = readSheetObjects_('Pengaturan');
    var existingKeyValMap = {};
    for (var s = 0; s < settings.length; s++) {
      var sKey = String(settings[s].key || '').trim();
      if (sKey) existingKeyValMap[sKey] = String(settings[s].value || '').trim();
    }
    var keys = Object.keys(DEFAULT_CONFIG_MAP);
    var now = new Date().toISOString();
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      var hasExisting = Object.prototype.hasOwnProperty.call(existingKeyValMap, key);
      var isEmptyDriveDefault =
        (key === 'driveRootFolderId' || key === 'driveVaultFolderId') &&
        existingKeyValMap[key] === '' &&
        DEFAULT_CONFIG_MAP[key] !== '';
      if (hasExisting && !isEmptyDriveDefault) continue;
      var val = DEFAULT_CONFIG_MAP[key];
      if (key === 'waRecipientSuami' || key === 'waRecipientIstri') {
        val = "'" + formatPhone628_(val);
      }
      upsertRowByHeader_('Pengaturan', 'key', {
        key: key,
        value: val,
        updatedAt: now,
        updatedBy: 'SYSTEM',
      });
    }

    var cats = readSheetObjects_('Kategori');
    if (cats.length === 0) {
      var defaultCats = [
        { id: 'cat-1', name: 'Belanja Dapur & Sembako', type: 'PENGELUARAN', monthlyLimit: 3000000 },
        { id: 'cat-2', name: 'Listrik, Air & Internet', type: 'PENGELUARAN', monthlyLimit: 1200000 },
        { id: 'cat-3', name: 'Transportasi & BBM', type: 'PENGELUARAN', monthlyLimit: 1000000 },
        { id: 'cat-4', name: 'Kesehatan & Anak', type: 'PENGELUARAN', monthlyLimit: 1500000 },
        { id: 'cat-5', name: 'Kebutuhan Rumah & Lainnya', type: 'PENGELUARAN', monthlyLimit: 1000000 },
        { id: 'cat-6', name: 'Gaji & Penghasilan Utama', type: 'PEMASUKAN', monthlyLimit: 0 },
        { id: 'cat-7', name: 'Usaha / Pemasukan Tambahan', type: 'PEMASUKAN', monthlyLimit: 0 },
        { id: 'cat-8', name: 'Dana Darurat & Pendidikan', type: 'TABUNGAN', monthlyLimit: 2500000 },
      ];
      for (var c = 0; c < defaultCats.length; c++) {
        upsertRowByHeader_('Kategori', 'id', defaultCats[c]);
      }
    }

    return { status: 'success', message: 'Database BAITUNA v2.1 siap digunakan.' };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Endpoint HTTP GET (Health check & Bootstrap)
 */
function doGet(e) {
  try {
    var action = e && e.parameter && e.parameter.action ? String(e.parameter.action) : 'ping';
    if (action === 'ping') {
      return jsonResponse_('success', 'Backend BAITUNA v2.2 aktif.', {
        version: '2.2.0',
        timestampWita: nowWitaString_(),
      });
    }
    if (action === 'bootstrap') {
      ensureAllSheets_();
      var token = e.parameter.token || '';
      var session = validateSessionToken_(token);
      return jsonResponse_('success', 'Data dimuat.', buildBootstrapPayload_(session ? session.role : null));
    }
    return jsonResponse_('error', 'Action GET tidak dikenali: ' + action);
  } catch (err) {
    return jsonResponse_('error', 'Kesalahan server (GET): ' + err.message);
  }
}

/**
 * Endpoint HTTP POST:
 * 1) Webhook WhatsApp masuk (Wapisender / ReChat / MiPOS) — tanpa `body.action`
 * 2) API Frontend BAITUNA — dengan `body.action`
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var lockAcquired = false;
  try {
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(rawBody);

    // Deteksi Webhook WhatsApp Masuk (Modul 01 & 02)
    if (!body.action && (body.event || body.data || body.message || body.chat_jid || body.sender)) {
      return handleInboundWaWebhook_(body, e && e.parameter ? e.parameter : {});
    }

    ensureAllSheets_();
    var action = String(body.action || '');
    var token = String(body.token || '');
    var payload = body.payload || {};

    if (action === 'login') {
      return handleLogin_(payload);
    }

    var session = validateSessionToken_(token);
    if (!session) {
      return jsonResponse_('error', 'Sesi tidak valid atau telah berakhir. Silakan login kembali.');
    }

    if (action === 'bootstrap') {
      return jsonResponse_('success', 'Data disinkronkan.', buildBootstrapPayload_(session.role));
    }

    lock.waitLock(25000);
    lockAcquired = true;

    if (action === 'updateThemePreference') {
      var themeId = String(payload.themeId || 'dashboard-modern');
      var colorMode = String(payload.colorMode || 'light') === 'dark' ? 'dark' : 'light';
      var users = readSheetObjects_('Users');
      var targetUser = null;
      for (var i = 0; i < users.length; i++) {
        if (String(users[i].id) === session.userId || String(users[i].role) === session.role) {
          targetUser = users[i];
          break;
        }
      }
      if (!targetUser) return jsonResponse_('error', 'Akun pengguna tidak ditemukan.');
      targetUser.themeId = themeId;
      targetUser.colorMode = colorMode;
      targetUser.pin = "'" + cleanText_(targetUser.pin);
      targetUser.whatsapp = "'" + formatPhone628_(targetUser.whatsapp);
      upsertRowByHeader_('Users', 'id', targetUser);
      return jsonResponse_('success', 'Preferensi tema disimpan.', { themeId: themeId, colorMode: colorMode });
    }

    if (action === 'saveTransaction') {
      var trx = {
        id: payload.id || 'trx-' + Date.now(),
        date: String(payload.date || todayWita_()),
        type: String(payload.type || 'PENGELUARAN'),
        category: String(payload.category || 'Lainnya'),
        title: String(payload.title || ''),
        amount: Number(payload.amount || 0),
        notes: String(payload.notes || ''),
        createdBy: payload.createdBy || session.userName,
        createdByRole: payload.createdByRole || session.role,
      };
      upsertRowByHeader_('Keuangan', 'id', trx);
      recordEditHistory_(
        session,
        'TAMBAH',
        'Keuangan',
        trx.title,
        trx.type + ' ' + formatRupiahGas_(trx.amount) + ' (' + trx.category + ')'
      );

      var trxNotify = notifyInputTransaction_(trx);
      return jsonResponse_('success', 'Transaksi berhasil disimpan.', trx, trxNotify);
    }

    if (action === 'deleteTransaction') {
      deleteRowById_('Keuangan', 'id', String(payload.id || ''));
      recordEditHistory_(session, 'HAPUS', 'Keuangan', String(payload.title || payload.id || ''), 'Menghapus catatan transaksi keuangan.');
      return jsonResponse_('success', 'Transaksi dihapus.');
    }

    if (action === 'saveBill') {
      var bill = {
        id: payload.id || 'bill-' + Date.now(),
        title: String(payload.title || ''),
        category: String(payload.category || 'Tagihan'),
        amount: Number(payload.amount || 0),
        dueDay: Number(payload.dueDay || 1),
        status: String(payload.status || 'BELUM'),
        paidMonth: String(payload.paidMonth || ''),
        paidBy: String(payload.paidBy || ''),
      };
      upsertRowByHeader_('Tagihan', 'id', bill);
      recordEditHistory_(
        session,
        bill.status === 'LUNAS' ? 'UBAH_STATUS' : 'EDIT',
        'Tagihan',
        bill.title,
        'Status: ' + bill.status + ' · ' + formatRupiahGas_(bill.amount)
      );
      return jsonResponse_('success', 'Tagihan rutin disimpan.', bill);
    }

    if (action === 'deleteBill') {
      deleteRowById_('Tagihan', 'id', String(payload.id || ''));
      recordEditHistory_(session, 'HAPUS', 'Tagihan', String(payload.title || payload.id || ''), 'Menghapus tagihan rutin.');
      return jsonResponse_('success', 'Tagihan dihapus.');
    }

    if (action === 'saveShoppingItem') {
      var item = {
        id: payload.id || 'shp-' + Date.now(),
        name: String(payload.name || ''),
        qty: String(payload.qty || '1'),
        category: String(payload.category || 'Dapur'),
        estimatedPrice: Number(payload.estimatedPrice || 0),
        checked: Boolean(payload.checked),
        movedToExpense: Boolean(payload.movedToExpense),
        addedBy: payload.addedBy || session.userName,
        updatedAt: todayWita_(),
      };
      upsertRowByHeader_('Belanja', 'id', item);
      recordEditHistory_(
        session,
        item.checked ? 'UBAH_STATUS' : 'TAMBAH',
        'Belanja',
        item.name,
        'Jumlah: ' + item.qty + ' · Selesai: ' + (item.checked ? 'Ya' : 'Belum')
      );
      return jsonResponse_('success', 'Item belanja disimpan.', item);
    }

    if (action === 'deleteShoppingItem') {
      deleteRowById_('Belanja', 'id', String(payload.id || ''));
      recordEditHistory_(session, 'HAPUS', 'Belanja', String(payload.name || payload.id || ''), 'Menghapus item belanja.');
      return jsonResponse_('success', 'Item belanja dihapus.');
    }

    if (action === 'savePantryStock') {
      var stock = {
        id: payload.id || 'stk-' + Date.now(),
        name: String(payload.name || ''),
        category: String(payload.category || 'Sembako'),
        quantityNote: String(payload.quantityNote || ''),
        status: String(payload.status || 'AMAN'),
        updatedBy: session.userName,
        updatedAt: todayWita_(),
      };
      upsertRowByHeader_('StokPokok', 'id', stock);
      recordEditHistory_(
        session,
        'UBAH_STATUS',
        'Stok Pokok',
        stock.name,
        'Status stok diubah menjadi ' + stock.status + (stock.quantityNote ? ' (' + stock.quantityNote + ')' : '')
      );

      var stockNotify = null;
      if (stock.status === 'MENIPIS' || stock.status === 'HABIS') {
        stockNotify = notifyLowStock_(stock);
      }
      return jsonResponse_('success', 'Stok pokok diperbarui.', stock, stockNotify);
    }

    if (action === 'deletePantryStock') {
      deleteRowById_('StokPokok', 'id', String(payload.id || ''));
      recordEditHistory_(session, 'HAPUS', 'Stok Pokok', String(payload.name || payload.id || ''), 'Menghapus item stok pokok.');
      return jsonResponse_('success', 'Item stok dihapus.');
    }

    if (action === 'savePlan') {
      var isNewPlan = Boolean(payload.isNew);
      var plan = {
        id: payload.id || 'pln-' + Date.now(),
        category: String(payload.category || 'RIHLAH'),
        title: String(payload.title || ''),
        locationOrStore: String(payload.locationOrStore || ''),
        targetDate: String(payload.targetDate || todayWita_()),
        estimatedCost: Number(payload.estimatedCost || 0),
        savedAmount: Number(payload.savedAmount || 0),
        priority: String(payload.priority || 'SEDANG'),
        status: String(payload.status || 'RENCANA'),
        notes: String(payload.notes || ''),
        createdBy: payload.createdBy || session.userName,
        updatedBy: session.userName,
        updatedAt: todayWita_(),
      };
      upsertRowByHeader_('Rencana', 'id', plan);
      recordEditHistory_(
        session,
        isNewPlan ? 'TAMBAH' : 'EDIT',
        'Rencana & Rihlah',
        plan.title,
        (plan.category === 'RIHLAH' ? 'Rihlah' : 'Belanja Barang') +
          ' · Est. ' +
          formatRupiahGas_(plan.estimatedCost) +
          ' · Terkumpul ' +
          formatRupiahGas_(plan.savedAmount) +
          ' · Prioritas ' +
          plan.priority +
          ' · Status ' +
          plan.status
      );

      var planNotify = isNewPlan ? notifyInputPlan_(plan) : null;
      return jsonResponse_('success', 'Rencana berhasil disimpan.', plan, planNotify);
    }

    if (action === 'deletePlan') {
      deleteRowById_('Rencana', 'id', String(payload.id || ''));
      recordEditHistory_(session, 'HAPUS', 'Rencana & Rihlah', String(payload.title || payload.id || ''), 'Menghapus rencana keluarga.');
      return jsonResponse_('success', 'Rencana dihapus.');
    }

    if (action === 'saveWeeklyMenu') {
      var ingList = Array.isArray(payload.ingredients)
        ? payload.ingredients.join(', ')
        : String(payload.ingredients || '');
      var menu = {
        id: payload.id || 'mn-' + Date.now(),
        day: String(payload.day || 'Senin'),
        breakfast: String(payload.breakfast || ''),
        lunch: String(payload.lunch || ''),
        dinner: String(payload.dinner || ''),
        ingredients: ingList,
        updatedBy: session.userName,
      };
      upsertRowByHeader_('MenuHarian', 'id', menu);
      recordEditHistory_(
        session,
        'EDIT',
        'Menu Harian',
        'Menu Hari ' + menu.day,
        'Pagi: ' + menu.breakfast + ' · Siang: ' + menu.lunch + ' · Malam: ' + menu.dinner
      );
      return jsonResponse_('success', 'Jadwal menu disimpan.', menu);
    }

    if (action === 'saveAgenda') {
      var isNewAgenda = Boolean(payload.isNew);
      var agd = {
        id: payload.id || 'agd-' + Date.now(),
        title: String(payload.title || ''),
        date: String(payload.date || todayWita_()),
        time: String(payload.time || '08:00'),
        assignee: String(payload.assignee || 'Bersama'),
        type: String(payload.type || 'AGENDA'),
        done: Boolean(payload.done),
        remindGroupWa: Boolean(payload.remindGroupWa),
        remindPrivateWa: Boolean(payload.remindPrivateWa),
        remindEmail: Boolean(payload.remindEmail),
        reminderSent: Boolean(payload.reminderSent),
        reminderSentAt: String(payload.reminderSentAt || ''),
        notes: String(payload.notes || ''),
        createdBy: payload.createdBy || session.userName,
      };
      upsertRowByHeader_('Agenda', 'id', agd);
      recordEditHistory_(
        session,
        isNewAgenda ? 'TAMBAH' : 'UBAH_STATUS',
        'Tugas & Agenda',
        agd.title,
        agd.date + ' ' + agd.time + ' · PIC: ' + agd.assignee + ' · Selesai: ' + (agd.done ? 'Ya' : 'Belum')
      );

      var agdNotify = null;
      if (isNewAgenda && !agd.done && agd.date === todayWita_()) {
        agdNotify = notifySingleAgendaNow_(agd, session.userName);
      }
      return jsonResponse_('success', 'Tugas / agenda pengingat disimpan.', agd, agdNotify);
    }

    if (action === 'deleteAgenda') {
      deleteRowById_('Agenda', 'id', String(payload.id || ''));
      recordEditHistory_(session, 'HAPUS', 'Tugas & Agenda', String(payload.title || payload.id || ''), 'Menghapus jadwal tugas/agenda.');
      return jsonResponse_('success', 'Agenda dihapus.');
    }

    if (action === 'uploadVaultDocument') {
      var fileUrl = String(payload.fileUrl || '');
      var fileName = String(payload.fileName || 'dokumen');
      var mimeType = String(payload.mimeType || 'application/octet-stream');
      if (payload.fileBase64) {
        var uploadedDoc = uploadBase64ToDrive_(
          payload.fileBase64,
          fileName,
          mimeType,
          'VAULT',
          String(payload.category || 'Umum')
        );
        fileUrl = uploadedDoc.url;
        fileName = uploadedDoc.name;
      }
      var docObj = {
        id: payload.id || 'doc-' + Date.now(),
        title: String(payload.title || fileName),
        category: String(payload.category || 'Dokumen Pribadi'),
        fileName: fileName,
        fileUrl: fileUrl,
        mimeType: mimeType,
        uploadedBy: session.userName,
        uploadedAt: todayWita_(),
        notes: String(payload.notes || ''),
      };
      upsertRowByHeader_('Brankas', 'id', docObj);
      recordEditHistory_(session, 'TAMBAH', 'Brankas', docObj.title, 'Mengunggah dokumen ke kategori ' + docObj.category);
      return jsonResponse_('success', 'Berkas berhasil diarsipkan ke Google Drive.', docObj);
    }

    if (action === 'deleteVaultDocument') {
      deleteRowById_('Brankas', 'id', String(payload.id || ''));
      recordEditHistory_(session, 'HAPUS', 'Brankas', String(payload.title || payload.id || ''), 'Menghapus dokumen arsip.');
      return jsonResponse_('success', 'Arsip dihapus.');
    }

    if (action === 'saveQuickNote') {
      var noteObj = {
        id: payload.id || 'nt-' + Date.now(),
        title: String(payload.title || ''),
        category: String(payload.category || 'Catatan Rumah'),
        content: String(payload.content || ''),
        updatedBy: session.userName,
        updatedAt: todayWita_(),
      };
      upsertRowByHeader_('CatatanCepat', 'id', noteObj);
      recordEditHistory_(session, 'TAMBAH', 'Catatan Cepat', noteObj.title, 'Menyimpan catatan kategori ' + noteObj.category);
      return jsonResponse_('success', 'Catatan cepat disimpan.', noteObj);
    }

    if (action === 'deleteQuickNote') {
      deleteRowById_('CatatanCepat', 'id', String(payload.id || ''));
      recordEditHistory_(session, 'HAPUS', 'Catatan Cepat', String(payload.title || payload.id || ''), 'Menghapus catatan cepat.');
      return jsonResponse_('success', 'Catatan cepat dihapus.');
    }

    // =========================================================================
    // AKSI KHUSUS ADMIN (VALIDASI ROLE SERVER-SIDE)
    // =========================================================================
    if (
      action === 'saveAdminConfig' ||
      action === 'saveAdminUsers' ||
      action === 'saveAdminCategories' ||
      action === 'uploadBrandLogo' ||
      action === 'testReminderNow' ||
      action === 'sendAdminQuotaReportNow' ||
      action === 'sendTestNotification' ||
      action === 'clearNotificationLogs'
    ) {
      if (session.role !== 'ADMIN') {
        return jsonResponse_('error', 'Akses ditolak: hanya role ADMIN yang diizinkan.');
      }

      if (action === 'uploadBrandLogo') {
        if (!payload.fileBase64 || !payload.fileName) {
          return jsonResponse_('error', 'Berkas logo tidak ditemukan.');
        }
        var uploadedLogo = uploadBase64ToDrive_(
          payload.fileBase64,
          payload.fileName,
          payload.mimeType || 'image/png',
          'LOGO',
          ''
        );
        upsertRowByHeader_('Pengaturan', 'key', {
          key: 'logoUrl',
          value: uploadedLogo.directImageUrl || uploadedLogo.url,
          updatedAt: new Date().toISOString(),
          updatedBy: session.userName,
        });
        recordEditHistory_(session, 'PENGATURAN', 'Pengaturan', 'Logo Aplikasi', 'Mengunggah logo baru ke Google Drive.');
        return jsonResponse_('success', 'Logo berhasil diunggah ke Google Drive.', {
          logoUrl: uploadedLogo.directImageUrl || uploadedLogo.url,
        });
      }

      if (action === 'saveAdminConfig') {
        var flat = {};
        if (payload.copy) {
          var ckList = Object.keys(payload.copy);
          for (var ck = 0; ck < ckList.length; ck++) {
            flat[ckList[ck]] = payload.copy[ckList[ck]];
          }
        }
        if (payload.integrations) {
          var intObj = payload.integrations;
          var scalarKeys = [
            'driveRootFolderId',
            'driveVaultFolderId',
            'waProvider',
            'wapisenderBaseUrl',
            'wapisenderDeviceKey',
            'wapisenderApiKey',
            'waSimulateTyping',
            'waPriorityAdmin',
            'fonnteBaseUrl',
            'fonnteToken',
            'fonnteCountryCode',
            'fonnteTyping',
            'fonnteDelay',
            'rechatEndpointUrl',
            'rechatGroupsEndpointUrl',
            'rechatDeviceId',
            'rechatApiKey',
            'familyGroupId',
            'familyGroupName',
            'adminGroupId',
            'adminGroupName',
            'quotaCheckKeywords',
            'dailyWaQuotaLimit',
            'quotaLowThresholdPct',
            'quotaNotifyMode',
            'waRecipientSuami',
            'waRecipientIstri',
            'notificationEmails',
            'adminNotificationEmail',
          ];
          for (var si = 0; si < scalarKeys.length; si++) {
            var sk = scalarKeys[si];
            if (intObj[sk] === undefined) continue;
            var sv = intObj[sk];
            if (sk === 'waRecipientSuami' || sk === 'waRecipientIstri') {
              sv = "'" + formatPhone628_(sv);
            } else if (sk === 'familyGroupId' || sk === 'adminGroupId') {
              sv = "'" + cleanText_(sv);
            } else if (typeof sv === 'boolean' || typeof sv === 'number') {
              sv = String(sv);
            }
            flat[sk] = sv;
          }
          if (intObj.channels) {
            var chKeys = Object.keys(intObj.channels);
            for (var ci = 0; ci < chKeys.length; ci++) {
              flat[chKeys[ci]] = String(Boolean(intObj.channels[chKeys[ci]]));
            }
          }
          if (intObj.templates) {
            var tpKeys = Object.keys(intObj.templates);
            for (var ti = 0; ti < tpKeys.length; ti++) {
              flat[tpKeys[ti]] = String(intObj.templates[tpKeys[ti]] || '');
            }
          }
        }

        var nowStr = new Date().toISOString();
        var fKeys = Object.keys(flat);
        for (var fk = 0; fk < fKeys.length; fk++) {
          upsertRowByHeader_('Pengaturan', 'key', {
            key: fKeys[fk],
            value: flat[fKeys[fk]],
            updatedAt: nowStr,
            updatedBy: session.userName,
          });
        }
        CacheService.getScriptCache().remove('RK_FAST_ROUTING_V2');
        recordEditHistory_(session, 'PENGATURAN', 'Pengaturan', 'Konfigurasi Sistem & Template', 'Memperbarui identitas aplikasi, gateway WA, grup, atau template pesan.');
        return jsonResponse_('success', 'Pengaturan tersimpan.', getStructuredConfig_(true));
      }

      if (action === 'saveAdminUsers') {
        var listUsers = Array.isArray(payload.users) ? payload.users : [];
        for (var lu = 0; lu < listUsers.length; lu++) {
          var uRow = listUsers[lu];
          upsertRowByHeader_('Users', 'id', {
            id: String(uRow.id || 'usr-' + Date.now() + '-' + lu),
            role: String(uRow.role || 'SUAMI'),
            name: String(uRow.name || ''),
            pin: "'" + cleanText_(uRow.pin || '1111'),
            whatsapp: "'" + formatPhone628_(uRow.whatsapp || ''),
            email: String(uRow.email || ''),
            themeId: String(uRow.themeId || 'dashboard-modern'),
            colorMode: String(uRow.colorMode || 'light'),
          });
        }
        recordEditHistory_(session, 'PENGATURAN', 'Pengguna & PIN', 'Data Akun Keluarga', 'Memperbarui nama, PIN, nomor WA, atau email pengguna.');
        return jsonResponse_('success', 'Data pengguna & PIN diperbarui.');
      }

      if (action === 'saveAdminCategories') {
        var catList = Array.isArray(payload.categories) ? payload.categories : [];
        for (var lc = 0; lc < catList.length; lc++) {
          var cRow = catList[lc];
          upsertRowByHeader_('Kategori', 'id', {
            id: String(cRow.id || 'cat-' + Date.now() + '-' + lc),
            name: String(cRow.name || ''),
            type: String(cRow.type || 'PENGELUARAN'),
            monthlyLimit: Number(cRow.monthlyLimit || 0),
          });
        }
        recordEditHistory_(session, 'PENGATURAN', 'Kategori & Anggaran', 'Daftar Pos Anggaran', 'Memperbarui kategori keuangan & batas bulanan.');
        return jsonResponse_('success', 'Kategori & anggaran bulanan disimpan.');
      }

      if (action === 'testReminderNow') {
        var summary = runReminderDispatch_(true);
        return jsonResponse_(
          summary.errors.length > 0 && summary.sentCount === 0 ? 'error' : 'success',
          summary.sentCount > 0
            ? 'Trigger pengingat selesai: ' + summary.sentCount + ' pengingat terkirim.'
            : summary.errors.length > 0
              ? 'Gagal mengirim pengingat: ' + summary.errors.join(' | ')
              : 'Tidak ada agenda jatuh tempo hari ini/besok yang belum dikirim.',
          summary
        );
      }

      if (action === 'sendAdminQuotaReportNow') {
        var reportRes = sendAdminQuotaReport_(session.userName, null);
        return jsonResponse_(
          reportRes.ok ? 'success' : 'error',
          reportRes.ok ? 'Laporan kuota berhasil dikirim ke Grup Admin / Email Admin.' : reportRes.error,
          reportRes
        );
      }

      if (action === 'sendTestNotification') {
        var testRes = handleAdminTestNotification_(payload, session.userName);
        return jsonResponse_(testRes.ok ? 'success' : 'error', testRes.message, testRes);
      }

      if (action === 'fetchWaGroups') {
        var grpRes = handleFetchWaGroups_(payload);
        return jsonResponse_(
          grpRes.ok ? 'success' : 'error',
          grpRes.message,
          grpRes
        );
      }

      if (action === 'clearNotificationLogs') {
        var ssLog = SpreadsheetApp.getActiveSpreadsheet();
        var shLog = ssLog.getSheetByName('NotificationLogs');
        if (shLog && shLog.getLastRow() > 1) {
          shLog.deleteRows(2, shLog.getLastRow() - 1);
        }
        return jsonResponse_('success', 'Riwayat log notifikasi dibersihkan.');
      }
    }

    return jsonResponse_('error', 'Aksi POST tidak dikenali: ' + action);
  } catch (err) {
    return jsonResponse_('error', 'Kesalahan server (POST): ' + err.message);
  } finally {
    if (lockAcquired) lock.releaseLock();
  }
}

/**
 * ============================================================================
 * AUDIT TRAIL / RIWAYAT PENGEDITAN SUAMI, ISTRI, ADMIN
 * ============================================================================
 */
function recordEditHistory_(session, action, moduleName, itemTitle, detail) {
  try {
    upsertRowByHeader_('EditHistory', 'id', {
      id: 'eh-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      timestamp: new Date().toISOString(),
      actorRole: session && session.role ? String(session.role) : 'ADMIN',
      actorName: session && session.userName ? String(session.userName) : 'Sistem',
      action: String(action || 'EDIT'),
      module: String(moduleName || 'Umum'),
      itemTitle: String(itemTitle || '-'),
      detail: String(detail || ''),
    });
  } catch (e) {
    // Jangan gagalkan transaksi utama jika penulisan audit gagal
  }
}

/**
 * ============================================================================
 * UNIFIED INBOUND WA WEBHOOK (MODUL 02, 04, 08, 09)
 * Mendukung perintah "cek kuota" di Grup WA Admin + 3 Jejak Diagnostik Terpisah
 * ============================================================================
 */
function handleInboundWaWebhook_(body, queryParams) {
  var parsed = parseInboundWebhook_(body);

  if (parsed.isGroup && parsed.groupId) {
    rememberKnownWaGroup_(parsed.groupId, parsed.groupName || parsed.groupId);
  }

  if (parsed.isStatusEvent) {
    saveWebhookDiagnostic_('lastStatusWebhook', {
      timestamp: nowWitaString_(),
      status: 'IGNORED_STATUS',
      reason: 'Event non-pesan: ' + parsed.eventName,
      chatType: parsed.isGroup ? 'group' : 'private',
      senderId: parsed.senderPhone,
      groupId: parsed.groupId,
      textPreview: parsed.text.slice(0, 80),
    });
    return jsonResponse_('success', 'Status event dicatat.');
  }

  if (parsed.fromMe || !parsed.text) {
    saveWebhookDiagnostic_('lastWebhookTrace', {
      timestamp: nowWitaString_(),
      status: 'IGNORED',
      reason: parsed.fromMe ? 'Pesan fromMe=true' : 'Teks kosong',
      chatType: parsed.isGroup ? 'group' : 'private',
      senderId: parsed.senderPhone,
      groupId: parsed.groupId,
      textPreview: parsed.text.slice(0, 80),
    });
    return jsonResponse_('success', 'Pesan diabaikan.');
  }

  var routing = getFastRoutingConfig_();
  var textLower = parsed.text.toLowerCase();
  var isFromAdminGroup =
    Boolean(routing.adminGroupId) &&
    cleanText_(parsed.groupId) === cleanText_(routing.adminGroupId);

  var matchedQuotaCmd = false;
  if (isFromAdminGroup) {
    var kwList = String(routing.quotaCheckKeywords || 'cek kuota')
      .split(',')
      .map(function (s) { return s.trim().toLowerCase(); })
      .filter(Boolean);
    for (var i = 0; i < kwList.length; i++) {
      if (textLower.indexOf(kwList[i]) !== -1) {
        matchedQuotaCmd = true;
        break;
      }
    }
  }

  if (!matchedQuotaCmd) {
    saveWebhookDiagnostic_('lastWebhookTrace', {
      timestamp: nowWitaString_(),
      status: 'IGNORED',
      reason: isFromAdminGroup
        ? 'Tidak memuat kata kunci cek kuota'
        : 'Bukan dari Grup Admin Bot',
      chatType: parsed.isGroup ? 'group' : 'private',
      senderId: parsed.senderPhone,
      groupId: parsed.groupId,
      textPreview: parsed.text.slice(0, 80),
    });
    return jsonResponse_('success', 'Diabaikan (bukan perintah admin).');
  }

  if (!claimWebhookMessageOnce_(parsed.messageId, parsed.senderPhone, parsed.text)) {
    return jsonResponse_('success', 'Duplikat webhook diabaikan.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureAllSheets_();
    var quoteOpts = {
      quotedId: parsed.messageId,
      quotedParticipant: parsed.senderJid,
      isPriority: true,
    };
    var res = sendAdminQuotaReport_('WA Command (' + parsed.senderName + ')', quoteOpts);
    saveWebhookDiagnostic_('lastWebhook', {
      timestamp: nowWitaString_(),
      status: res.ok ? 'REPLIED_QUOTA' : 'REPLY_ERROR',
      reason: res.ok ? 'Perintah cek kuota dibalas' : res.error,
      chatType: 'group',
      senderId: parsed.senderPhone,
      groupId: parsed.groupId,
      textPreview: parsed.text.slice(0, 80),
    });
    return jsonResponse_('success', 'Perintah cek kuota diproses.');
  } finally {
    lock.releaseLock();
  }
}

function parseInboundWebhook_(body) {
  var eventName = String(body.event || body.type || '').toLowerCase();
  var d = body.data || body;
  var chatJid = String(d.chat_jid || d.chatId || d.group || d.from || '');
  var senderJid = String(d.sender_jid || d.participant || d.sender || d.from || '');
  var isGroup = Boolean(d.is_group) || chatJid.indexOf('@g.us') !== -1;
  var fromMe = Boolean(d.is_from_me || d.fromMe);
  var text = String(d.message || d.text || d.body || '').trim();
  var messageId = String(d.message_id || d.id || '');
  var senderName = String(d.sender_name || d.pushName || formatPhone628_(senderJid));
  var groupName = String(
    d.group_name || d.groupName || d.subject || d.chat_name || d.chatName || ''
  ).trim();

  return {
    eventName: eventName,
    isStatusEvent: Boolean(NON_MESSAGE_EVENTS[eventName]),
    isGroup: isGroup,
    fromMe: fromMe,
    groupId: isGroup ? chatJid : '',
    groupName: groupName,
    senderJid: senderJid,
    senderPhone: formatPhone628_(senderJid.split('@')[0]),
    senderName: senderName,
    messageId: messageId,
    text: text,
  };
}

function claimWebhookMessageOnce_(messageId, senderPhone, text) {
  var cache = CacheService.getScriptCache();
  var sig = messageId
    ? 'RK_WH_MSG_' + messageId
    : 'RK_WH_HASH_' + Utilities.base64Encode(senderPhone + '|' + text.slice(0, 60)).slice(0, 40);
  if (cache.get(sig)) return false;
  cache.put(sig, '1', 180);
  return true;
}

function getFastRoutingConfig_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('RK_FAST_ROUTING_V2');
  if (cached) {
    try { return JSON.parse(cached); } catch (e) {}
  }
  var cfg = getStructuredConfig_(true);
  var obj = {
    adminGroupId: cfg.integrations.adminGroupId,
    quotaCheckKeywords: cfg.integrations.quotaCheckKeywords,
  };
  cache.put('RK_FAST_ROUTING_V2', JSON.stringify(obj), 300);
  return obj;
}

/**
 * ============================================================================
 * MULTI-CHANNEL NOTIFICATION DISPATCHER (GRUP WA KELUARGA / ADMIN / JAPRI / EMAIL)
 * ============================================================================
 */
function notifyInputTransaction_(trx) {
  var cfg = getStructuredConfig_(true);
  var ch = cfg.integrations.channels;
  if (!ch.inputNotifyGroup && !ch.inputNotifyPrivate && !ch.inputNotifyEmail) return null;

  var msg = renderTemplate_(cfg.integrations.templates.transactionTemplate, {
    appName: cfg.copy.appName,
    type: trx.type,
    title: trx.title,
    amount: formatRupiahGas_(trx.amount),
    category: trx.category,
    date: trx.date,
    user: trx.createdBy,
    notes: trx.notes || '-',
  });

  return dispatchToChannels_(cfg, {
    eventType: 'INPUT',
    title: 'Input Keuangan: ' + trx.title,
    message: msg,
    toFamilyGroup: ch.inputNotifyGroup,
    toPrivate: ch.inputNotifyPrivate,
    toEmail: ch.inputNotifyEmail,
    assignee: 'Bersama',
    triggeredBy: trx.createdBy,
  });
}

function notifyLowStock_(stock) {
  var cfg = getStructuredConfig_(true);
  var ch = cfg.integrations.channels;
  if (!ch.inputNotifyGroup && !ch.inputNotifyPrivate && !ch.inputNotifyEmail) return null;

  var msg = renderTemplate_(cfg.integrations.templates.shoppingStockTemplate, {
    appName: cfg.copy.appName,
    title: stock.name,
    status: stock.status,
    notes: stock.quantityNote || stock.category,
    user: stock.updatedBy,
  });

  return dispatchToChannels_(cfg, {
    eventType: 'INPUT',
    title: 'Stok ' + stock.status + ': ' + stock.name,
    message: msg,
    toFamilyGroup: ch.inputNotifyGroup,
    toPrivate: ch.inputNotifyPrivate,
    toEmail: ch.inputNotifyEmail,
    assignee: 'Bersama',
    triggeredBy: stock.updatedBy,
  });
}

function notifyInputPlan_(plan) {
  var cfg = getStructuredConfig_(true);
  var ch = cfg.integrations.channels;
  if (!ch.inputNotifyGroup && !ch.inputNotifyPrivate && !ch.inputNotifyEmail) return null;

  var msg = renderTemplate_(cfg.integrations.templates.planTemplate, {
    appName: cfg.copy.appName,
    category: plan.category === 'RIHLAH' ? 'Rencana Rihlah' : 'Rencana Belanja Barang',
    title: plan.title,
    amount: formatRupiahGas_(plan.estimatedCost),
    priority: plan.priority,
    date: plan.targetDate,
    user: plan.createdBy,
    notes: plan.notes || plan.locationOrStore || '-',
  });

  return dispatchToChannels_(cfg, {
    eventType: 'INPUT',
    title: 'Rencana Baru: ' + plan.title,
    message: msg,
    toFamilyGroup: ch.inputNotifyGroup,
    toPrivate: ch.inputNotifyPrivate,
    toEmail: ch.inputNotifyEmail,
    assignee: 'Bersama',
    triggeredBy: plan.createdBy,
  });
}

function notifySingleAgendaNow_(agd, triggeredBy) {
  var cfg = getStructuredConfig_(true);
  var ch = cfg.integrations.channels;
  var msg = renderTemplate_(cfg.integrations.templates.reminderTemplate, {
    appName: cfg.copy.appName,
    title: agd.title,
    date: normalizeDateStr_(agd.date),
    time: agd.time || '08:00',
    assignee: agd.assignee || 'Bersama',
    notes: agd.notes || '-',
  });
  return dispatchToChannels_(cfg, {
    eventType: 'REMINDER',
    title: 'Jadwal Hari Ini: ' + agd.title,
    message: msg,
    toFamilyGroup: Boolean(agd.remindGroupWa) && ch.reminderNotifyGroup,
    toPrivate: Boolean(agd.remindPrivateWa) && ch.reminderNotifyPrivate,
    toEmail: Boolean(agd.remindEmail) && ch.reminderNotifyEmail,
    assignee: agd.assignee || 'Bersama',
    triggeredBy: triggeredBy,
  });
}

function sendAdminQuotaReport_(triggeredBy, quoteOpts) {
  var cfg = getStructuredConfig_(true);
  var quota = getTodayQuotaRow_();
  var limit = Math.max(1, Number(cfg.integrations.dailyWaQuotaLimit || 500));
  var pct = Math.min(100, Math.round((quota.waSentToday / limit) * 100));
  var nowStr = nowWitaString_();
  var parts = nowStr.split(' ');

  var msg = renderTemplate_(cfg.integrations.templates.adminQuotaTemplate, {
    appName: cfg.copy.appName,
    date: parts[0] || todayWita_(),
    time: parts[1] || '',
    provider: String(cfg.integrations.waProvider || 'wapisender').toUpperCase(),
    waSentToday: quota.waSentToday,
    dailyLimit: limit,
    pct: pct,
    emailSentToday: quota.emailSentToday,
    failedToday: quota.failedToday,
  });

  var sentAny = false;
  var errors = [];

  if (cfg.integrations.channels.adminNotifyGroup && cfg.integrations.adminGroupId) {
    var r = deliverWaAndLog_(cfg.integrations, {
      eventType: quoteOpts ? 'WEBHOOK_CMD' : 'ADMIN_QUOTA',
      channel: 'WA_GRUP_ADMIN',
      isGroup: true,
      target: cleanText_(cfg.integrations.adminGroupId),
      targetLabel: cfg.integrations.adminGroupName || cfg.integrations.adminGroupId,
      title: 'Laporan Kuota & Status Sistem',
      message: msg,
      triggeredBy: triggeredBy,
      quoteOpts: quoteOpts,
    });
    if (r.ok) sentAny = true;
    else errors.push('Grup WA Admin: ' + r.error);
  }

  if (cfg.integrations.channels.adminNotifyEmail && cfg.integrations.adminNotificationEmail) {
    var em = deliverEmailAndLog_(cfg.integrations, {
      eventType: 'ADMIN_QUOTA',
      to: cfg.integrations.adminNotificationEmail,
      subject: '[' + cfg.copy.appName + '] Laporan Kuota & Status Sistem',
      message: msg,
      triggeredBy: triggeredBy,
    });
    if (em.ok) sentAny = true;
    else errors.push('Email Admin: ' + em.error);
  }

  if (!sentAny && errors.length === 0) {
    errors.push('ID Grup WA Admin dan Email Admin belum dikonfigurasi di Pengaturan.');
  }
  return { ok: sentAny, error: errors.join(' | '), preview: msg };
}

function handleAdminTestNotification_(payload, triggeredBy) {
  var cfg = getStructuredConfig_(true);
  var targetChannel = String(payload.channel || 'WA_GRUP_KELUARGA');
  var dryRun = Boolean(payload.dryRun);
  var customMsg = String(payload.message || 'Uji notifikasi dari ' + cfg.copy.appName);

  if (dryRun) {
    appendNotificationLog_({
      eventType: 'SIMULATION',
      channel: targetChannel,
      target: 'Simulasi Web (Tanpa Kirim WA)',
      title: 'Simulasi Template Notifikasi',
      messagePreview: customMsg.slice(0, 180),
      status: 'SIMULATED',
      provider: cfg.integrations.waProvider,
      responseMs: 12,
      triggeredBy: triggeredBy,
      errorDetail: '',
    });
    return { ok: true, message: 'Simulasi berhasil dicatat ke Log (tanpa mengirim pesan keluar).', preview: customMsg };
  }

  if (targetChannel === 'WA_GRUP_KELUARGA') {
    if (!cfg.integrations.familyGroupId) return { ok: false, message: 'ID Grup WA Keluarga belum diisi di Pengaturan.' };
    var r1 = deliverWaAndLog_(cfg.integrations, {
      eventType: 'SIMULATION',
      channel: 'WA_GRUP_KELUARGA',
      isGroup: true,
      target: cleanText_(cfg.integrations.familyGroupId),
      targetLabel: cfg.integrations.familyGroupName || cfg.integrations.familyGroupId,
      title: 'Uji Kirim Grup Keluarga',
      message: customMsg,
      triggeredBy: triggeredBy,
      bypassDedup: true,
    });
    return { ok: r1.ok, message: r1.ok ? 'Terkirim nyata ke Grup WA Keluarga.' : r1.error };
  }

  if (targetChannel === 'WA_GRUP_ADMIN') {
    if (!cfg.integrations.adminGroupId) return { ok: false, message: 'ID Grup WA Admin belum diisi di Pengaturan.' };
    var r2 = deliverWaAndLog_(cfg.integrations, {
      eventType: 'SIMULATION',
      channel: 'WA_GRUP_ADMIN',
      isGroup: true,
      target: cleanText_(cfg.integrations.adminGroupId),
      targetLabel: cfg.integrations.adminGroupName || cfg.integrations.adminGroupId,
      title: 'Uji Kirim Grup Admin',
      message: customMsg,
      triggeredBy: triggeredBy,
      bypassDedup: true,
    });
    return { ok: r2.ok, message: r2.ok ? 'Terkirim nyata ke Grup WA Admin.' : r2.error };
  }

  if (targetChannel === 'WA_JAPRI') {
    var phone = formatPhone628_(payload.phone || cfg.integrations.waRecipientSuami);
    if (!phone) return { ok: false, message: 'Nomor tujuan Japri WA belum diisi.' };
    var r3 = deliverWaAndLog_(cfg.integrations, {
      eventType: 'SIMULATION',
      channel: 'WA_JAPRI',
      isGroup: false,
      target: phone,
      targetLabel: phone,
      title: 'Uji Kirim Japri WA',
      message: customMsg,
      triggeredBy: triggeredBy,
      bypassDedup: true,
    });
    return { ok: r3.ok, message: r3.ok ? 'Terkirim nyata ke Japri WA ' + phone + '.' : r3.error };
  }

  if (targetChannel === 'EMAIL') {
    var toMail = String(payload.email || cfg.integrations.notificationEmails || cfg.integrations.adminNotificationEmail);
    if (!toMail) return { ok: false, message: 'Alamat email tujuan belum diisi di Pengaturan.' };
    var r4 = deliverEmailAndLog_(cfg.integrations, {
      eventType: 'SIMULATION',
      to: toMail,
      subject: '[' + cfg.copy.appName + '] Uji Notifikasi Email',
      message: customMsg,
      triggeredBy: triggeredBy,
    });
    return { ok: r4.ok, message: r4.ok ? 'Terkirim nyata ke Email ' + toMail + '.' : r4.error };
  }

  return { ok: false, message: 'Channel uji tidak dikenali.' };
}

function dispatchToChannels_(cfg, opts) {
  var summary = { attempted: 0, sent: 0, failed: 0, channels: [], errors: [] };

  if (opts.toFamilyGroup) {
    if (!cfg.integrations.familyGroupId) {
      summary.errors.push('ID Grup WA Keluarga belum diisi.');
    } else {
      summary.attempted++;
      var rg = deliverWaAndLog_(cfg.integrations, {
        eventType: opts.eventType,
        channel: 'WA_GRUP_KELUARGA',
        isGroup: true,
        target: cleanText_(cfg.integrations.familyGroupId),
        targetLabel: cfg.integrations.familyGroupName || cfg.integrations.familyGroupId,
        title: opts.title,
        message: opts.message,
        triggeredBy: opts.triggeredBy,
      });
      if (rg.ok) {
        summary.sent++;
        summary.channels.push('Grup WA');
      } else {
        summary.failed++;
        summary.errors.push('Grup WA: ' + rg.error);
      }
    }
  }

  if (opts.toPrivate) {
    var phones = [];
    if (opts.assignee === 'Suami' && cfg.integrations.waRecipientSuami) {
      phones.push(formatPhone628_(cfg.integrations.waRecipientSuami));
    } else if (opts.assignee === 'Istri' && cfg.integrations.waRecipientIstri) {
      phones.push(formatPhone628_(cfg.integrations.waRecipientIstri));
    } else {
      if (cfg.integrations.waRecipientSuami) phones.push(formatPhone628_(cfg.integrations.waRecipientSuami));
      if (cfg.integrations.waRecipientIstri) phones.push(formatPhone628_(cfg.integrations.waRecipientIstri));
    }
    for (var i = 0; i < phones.length; i++) {
      if (!phones[i]) continue;
      summary.attempted++;
      var rp = deliverWaAndLog_(cfg.integrations, {
        eventType: opts.eventType,
        channel: 'WA_JAPRI',
        isGroup: false,
        target: phones[i],
        targetLabel: phones[i],
        title: opts.title,
        message: opts.message,
        triggeredBy: opts.triggeredBy,
      });
      if (rp.ok) {
        summary.sent++;
        summary.channels.push('Japri ' + phones[i]);
      } else {
        summary.failed++;
        summary.errors.push('Japri ' + phones[i] + ': ' + rp.error);
      }
    }
  }

  if (opts.toEmail) {
    if (!cfg.integrations.notificationEmails) {
      summary.errors.push('Email penerima keluarga belum diisi.');
    } else {
      summary.attempted++;
      var re = deliverEmailAndLog_(cfg.integrations, {
        eventType: opts.eventType,
        to: cfg.integrations.notificationEmails,
        subject: '[' + cfg.copy.appName + '] ' + opts.title,
        message: opts.message,
        triggeredBy: opts.triggeredBy,
      });
      if (re.ok) {
        summary.sent++;
        summary.channels.push('Email');
      } else {
        summary.failed++;
        summary.errors.push('Email: ' + re.error);
      }
    }
  }

  return summary;
}

/**
 * ============================================================================
 * DUAL GATEWAY WHATSAPP ENGINE (WAPISENDER DEFAULT + RECHAT/MIPOS)
 * Validasi JSON payload balasan + Anti-duplikat 30 detik + Retry HTTP 429
 * ============================================================================
 */
function deliverWaAndLog_(integrations, req) {
  var startMs = Date.now();
  if (!req.bypassDedup) {
    var cache = CacheService.getScriptCache();
    var outKey =
      'RK_OUT_' +
      Utilities.base64Encode(req.target + '|' + req.message.slice(0, 70)).slice(0, 42);
    if (cache.get(outKey)) {
      return { ok: true, skippedDuplicate: true };
    }
    cache.put(outKey, '1', 30);
  }

  var res = sendWaMessage_(integrations, req.target, req.isGroup, req.message, req.quoteOpts || {});
  var elapsed = Date.now() - startMs;

  appendNotificationLog_({
    eventType: req.eventType,
    channel: req.channel,
    target: req.targetLabel || req.target,
    title: req.title,
    messagePreview: req.message.slice(0, 180),
    status: res.ok ? 'SENT' : 'FAILED',
    provider: integrations.waProvider || 'wapisender',
    responseMs: elapsed,
    triggeredBy: req.triggeredBy || 'SYSTEM',
    errorDetail: res.error || '',
  });

  incrementQuotaCounter_(res.ok ? 'WA_OK' : 'FAILED');
  return res;
}

function inspectGatewayJson_(code, txt) {
  if (code < 200 || code >= 300) {
    return { ok: false, code: code, error: 'HTTP ' + code + ': ' + String(txt || '').slice(0, 140) };
  }
  try {
    var j = JSON.parse(txt);
    if (j && (j.status === false || j.ok === false || j.success === false || j.status === 'error')) {
      return {
        ok: false,
        code: code,
        error: String(j.message || j.error || j.reason || 'Ditolak oleh gateway WA.'),
      };
    }
  } catch (e) {
    // Response non-JSON tetap dianggap berhasil bila HTTP 2xx
  }
  return { ok: true, code: code };
}

function sendWaMessage_(integrations, target, isGroup, messageText, quoteOpts) {
  var provider = String(integrations.waProvider || 'wapisender').toLowerCase();

  if (provider === 'fonnte') {
    return sendViaFonnte_(integrations, target, messageText);
  }
  if (provider === 'rechat') {
    return sendViaRechat_(integrations, target, isGroup, messageText);
  }
  return sendViaWapisender_(integrations, target, isGroup, messageText, quoteOpts);
}

function sendViaWapisender_(integrations, target, isGroup, messageText, quoteOpts) {
  var baseUrl = String(integrations.wapisenderBaseUrl || 'https://wapisender.id/api').replace(/\/+$/, '');
  var apiKey =
    String(integrations.wapisenderApiKey || '').trim() ||
    PropertiesService.getScriptProperties().getProperty('WAPISENDER_API_KEY') ||
    '';
  var deviceKey = String(integrations.wapisenderDeviceKey || '').trim();
  if (!apiKey || !deviceKey) {
    return { ok: false, error: 'Wapisender API Key atau Device Key belum dikonfigurasi.' };
  }

  var url = baseUrl + '/message/send';
  var payload = {
    api_key: apiKey,
    device_key: deviceKey,
    message: messageText,
  };
  if (isGroup) payload.group = target;
  else payload.to = target;

  if (integrations.waSimulateTyping) payload.simulate_typing = true;
  if (quoteOpts && quoteOpts.isPriority && integrations.waPriorityAdmin) payload.is_priority = true;
  if (quoteOpts && quoteOpts.quotedId) {
    payload.quoted_id = quoteOpts.quotedId;
    if (quoteOpts.quotedParticipant) payload.quoted_participant = quoteOpts.quotedParticipant;
  }

  var res = wapisenderFetchWithRetry_(url, payload);
  if (!res.ok && res.code !== 429 && (payload.quoted_id || payload.simulate_typing)) {
    var minPayload = {
      api_key: apiKey,
      device_key: deviceKey,
      message: messageText,
    };
    if (isGroup) minPayload.group = target;
    else minPayload.to = target;
    res = wapisenderFetchWithRetry_(url, minPayload);
  }
  return res;
}

function wapisenderFetchWithRetry_(url, payload) {
  var backoff = [3000, 6000];
  for (var attempt = 0; attempt <= backoff.length; attempt++) {
    try {
      var resp = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payload),
        muteHttpExceptions: true,
      });
      var code = resp.getResponseCode();
      var txt = resp.getContentText() || '';
      var checked = inspectGatewayJson_(code, txt);
      if (checked.ok) return checked;
      if (code === 429 && attempt < backoff.length) {
        Utilities.sleep(backoff[attempt]);
        continue;
      }
      if ((code >= 500 || txt.indexOf('Device must be connected') !== -1) && attempt === 0) {
        Utilities.sleep(3500);
        continue;
      }
      return checked;
    } catch (err) {
      if (attempt === 0) {
        Utilities.sleep(3000);
        continue;
      }
      return { ok: false, code: 0, error: err.message };
    }
  }
  return { ok: false, code: 429, error: 'Rate limit HTTP 429 dari Wapisender.' };
}

function sendViaRechat_(integrations, target, isGroup, messageText) {
  var url = String(integrations.rechatEndpointUrl || 'https://www.rechat.id/api/v1/messages').trim();
  var apiKey =
    String(integrations.rechatApiKey || '').trim() ||
    PropertiesService.getScriptProperties().getProperty('MIPOS_API_KEY') ||
    '';
  if (!url) return { ok: false, error: 'Endpoint ReChat / MiPOS belum diisi.' };
  if (!apiKey) return { ok: false, error: 'API Key / Bearer Token ReChat / MiPOS belum diisi.' };

  var deviceId = String(integrations.rechatDeviceId || '').trim();
  var payload = {
    recipient_type: isGroup ? 'group' : 'individual',
    to: target,
    type: 'text',
    text: { body: messageText },
    device_id: deviceId,
    phone: isGroup ? '' : target,
    group: isGroup ? target : '',
    target: target,
    message: messageText,
    token: apiKey,
  };
  var headers = {
    Authorization: 'Bearer ' + apiKey,
  };

  try {
    var resp = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: headers,
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
    return inspectGatewayJson_(resp.getResponseCode(), resp.getContentText());
  } catch (err) {
    return { ok: false, code: 0, error: err.message };
  }
}

function sendViaFonnte_(integrations, target, messageText) {
  var baseUrl = String(integrations.fonnteBaseUrl || 'https://api.fonnte.com').replace(/\/+$/, '');
  var url = baseUrl.indexOf('/send') !== -1 ? baseUrl : baseUrl + '/send';
  var token =
    String(integrations.fonnteToken || '').trim() ||
    PropertiesService.getScriptProperties().getProperty('FONNTE_TOKEN') ||
    '';
  if (!token) return { ok: false, error: 'Device Token Fonnte belum diisi.' };

  var payload = {
    target: String(target || '').trim(),
    message: String(messageText || ''),
    countryCode: String(integrations.fonnteCountryCode || '62').trim() || '62',
    typing: integrations.fonnteTyping ? 'true' : 'false',
  };
  var delayVal = String(integrations.fonnteDelay || '').trim();
  if (delayVal) payload.delay = delayVal;

  try {
    var resp = UrlFetchApp.fetch(url, {
      method: 'post',
      headers: { Authorization: token },
      payload: payload,
      muteHttpExceptions: true,
    });
    return inspectGatewayJson_(resp.getResponseCode(), resp.getContentText());
  } catch (err) {
    return { ok: false, code: 0, error: err.message };
  }
}

/**
 * ============================================================================
 * AMBIL DAFTAR GRUP WHATSAPP TERHUBUNG (WAPISENDER, FONNTE, MIPOS/RECHAT)
 * + AUTO-DISCOVERY DARI WEBHOOK MASUK
 * ============================================================================
 */
function handleFetchWaGroups_(payload) {
  var cfg = getStructuredConfig_(true);
  var draft = payload && payload.integrations ? payload.integrations : {};
  var integ = {};
  var baseKeys = Object.keys(cfg.integrations);
  for (var i = 0; i < baseKeys.length; i++) {
    integ[baseKeys[i]] = cfg.integrations[baseKeys[i]];
  }
  var draftKeys = Object.keys(draft);
  for (var j = 0; j < draftKeys.length; j++) {
    if (draft[draftKeys[j]] !== undefined) {
      integ[draftKeys[j]] = draft[draftKeys[j]];
    }
  }

  var provider = String(integ.waProvider || 'wapisender').toLowerCase();
  var apiResult = { ok: false, groups: [], error: '' };

  if (provider === 'fonnte') {
    apiResult = fetchGroupsFromFonnte_(integ);
  } else if (provider === 'wapisender') {
    apiResult = fetchGroupsFromWapisender_(integ);
  } else {
    apiResult = fetchGroupsFromRechat_(integ);
  }

  var known = readKnownWaGroups_();
  var mergedMap = {};
  var mergedList = [];

  for (var a = 0; a < apiResult.groups.length; a++) {
    var ga = apiResult.groups[a];
    if (!ga || !ga.id) continue;
    mergedMap[ga.id] = true;
    mergedList.push({
      id: ga.id,
      name: ga.name || ga.id,
      membersCount: ga.membersCount || undefined,
      source: 'gateway_api',
    });
  }

  for (var b = 0; b < known.length; b++) {
    var gb = known[b];
    if (!gb || !gb.id || mergedMap[gb.id]) continue;
    mergedMap[gb.id] = true;
    mergedList.push({
      id: gb.id,
      name: gb.name || gb.id,
      source: 'webhook_history',
    });
  }

  if (mergedList.length > 0) {
    return {
      ok: true,
      provider: provider,
      groups: mergedList,
      message:
        'Ditemukan ' +
        mergedList.length +
        ' grup WhatsApp terhubung (' +
        provider.toUpperCase() +
        ').',
      warning: apiResult.ok ? '' : apiResult.error,
    };
  }

  return {
    ok: false,
    provider: provider,
    groups: [],
    message:
      apiResult.error ||
      'Belum ada grup WhatsApp yang dikembalikan oleh gateway ' + provider.toUpperCase() + '.',
  };
}

function fetchGroupsFromFonnte_(integ) {
  var baseUrl = String(integ.fonnteBaseUrl || 'https://api.fonnte.com').replace(/\/+$/, '');
  var token =
    String(integ.fonnteToken || '').trim() ||
    PropertiesService.getScriptProperties().getProperty('FONNTE_TOKEN') ||
    '';
  if (!token) {
    return { ok: false, groups: [], error: 'Device Token Fonnte belum diisi.' };
  }

  try {
    // Langkah 1 sesuai docs.fonnte.com: sinkronisasi daftar grup dari perangkat WA
    UrlFetchApp.fetch(baseUrl + '/fetch-group', {
      method: 'post',
      headers: { Authorization: token },
      muteHttpExceptions: true,
    });
    Utilities.sleep(600);

    // Langkah 2 sesuai docs.fonnte.com: ambil daftar grup
    var resp = UrlFetchApp.fetch(baseUrl + '/get-whatsapp-group', {
      method: 'post',
      headers: { Authorization: token },
      muteHttpExceptions: true,
    });
    var code = resp.getResponseCode();
    var txt = resp.getContentText() || '';
    var checked = inspectGatewayJson_(code, txt);
    if (!checked.ok) {
      return { ok: false, groups: [], error: checked.error };
    }
    var parsed = JSON.parse(txt);
    var list = extractGroupsFromGenericJson_(parsed);
    return { ok: true, groups: list, error: '' };
  } catch (err) {
    return { ok: false, groups: [], error: 'Gagal menghubungi API Fonnte: ' + err.message };
  }
}

function fetchGroupsFromWapisender_(integ) {
  var baseUrl = String(integ.wapisenderBaseUrl || 'https://wapisender.id/api').replace(/\/+$/, '');
  var apiKey =
    String(integ.wapisenderApiKey || '').trim() ||
    PropertiesService.getScriptProperties().getProperty('WAPISENDER_API_KEY') ||
    '';
  var deviceKey = String(integ.wapisenderDeviceKey || '').trim();
  if (!apiKey || !deviceKey) {
    return {
      ok: false,
      groups: [],
      error: 'API Key dan Device Key Wapisender wajib diisi terlebih dahulu.',
    };
  }

  var attempts = [
    { url: baseUrl + '/group/list', method: 'post' },
    { url: baseUrl + '/groups', method: 'post' },
    { url: baseUrl + '/device/groups', method: 'post' },
    { url: baseUrl + '/v5/groups', method: 'post' },
    { url: baseUrl + '/group/list?api_key=' + encodeURIComponent(apiKey) + '&device_key=' + encodeURIComponent(deviceKey), method: 'get' },
    { url: baseUrl + '/groups?api_key=' + encodeURIComponent(apiKey) + '&device_key=' + encodeURIComponent(deviceKey), method: 'get' },
  ];

  var lastErr = '';
  for (var i = 0; i < attempts.length; i++) {
    try {
      var opts = {
        method: attempts[i].method,
        muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + apiKey },
      };
      if (attempts[i].method === 'post') {
        opts.contentType = 'application/json';
        opts.payload = JSON.stringify({ api_key: apiKey, device_key: deviceKey });
      }
      var resp = UrlFetchApp.fetch(attempts[i].url, opts);
      var code = resp.getResponseCode();
      var txt = resp.getContentText() || '';
      if (code >= 200 && code < 300) {
        try {
          var json = JSON.parse(txt);
          var list = extractGroupsFromGenericJson_(json);
          if (list.length > 0 || json.status === true || json.ok === true || json.success === true) {
            return { ok: true, groups: list, error: '' };
          }
          if (json.message || json.error) {
            lastErr = String(json.message || json.error);
          }
        } catch (eParse) {
          lastErr = 'Respon Wapisender bukan JSON valid.';
        }
      } else {
        lastErr = 'HTTP ' + code + ' (' + attempts[i].url.replace(baseUrl, '') + ')';
      }
    } catch (err) {
      lastErr = err.message;
    }
  }

  return {
    ok: false,
    groups: [],
    error:
      'Endpoint daftar grup Wapisender tidak merespon (' +
      lastErr +
      '). Anda tetap bisa menyalin ID grup (@g.us) dari dashboard Wapisender atau kirim 1 pesan di grup agar terdeteksi otomatis via Webhook.',
  };
}

function fetchGroupsFromRechat_(integ) {
  var msgUrl = String(integ.rechatEndpointUrl || 'https://www.rechat.id/api/v1/messages').trim();
  var apiKey =
    String(integ.rechatApiKey || '').trim() ||
    PropertiesService.getScriptProperties().getProperty('MIPOS_API_KEY') ||
    '';
  var deviceId = String(integ.rechatDeviceId || '').trim();
  if (!apiKey) {
    return { ok: false, groups: [], error: 'API Key / Bearer Token ReChat / MiPOS belum diisi.' };
  }

  var originMatch = msgUrl.match(/^(https?:\/\/[^\/]+)/i);
  var origin = originMatch ? originMatch[1] : 'https://www.rechat.id';
  var customGroupUrl = String(integ.rechatGroupsEndpointUrl || '').trim();
  var candidateUrls = [];
  if (customGroupUrl) candidateUrls.push(customGroupUrl);
  candidateUrls.push(origin + '/api/v1/groups');
  candidateUrls.push(origin + '/api/groups');
  candidateUrls.push(origin + '/api/v1/chats?type=group');
  candidateUrls.push(origin + '/api/device/groups');

  var lastErr = '';
  for (var i = 0; i < candidateUrls.length; i++) {
    var targetUrl = candidateUrls[i];
    if (deviceId && targetUrl.indexOf('device_id=') === -1) {
      targetUrl += (targetUrl.indexOf('?') === -1 ? '?' : '&') + 'device_id=' + encodeURIComponent(deviceId);
    }
    var methods = ['get', 'post'];
    for (var m = 0; m < methods.length; m++) {
      try {
        var opts = {
          method: methods[m],
          muteHttpExceptions: true,
          headers: { Authorization: 'Bearer ' + apiKey },
        };
        if (methods[m] === 'post') {
          opts.contentType = 'application/json';
          opts.payload = JSON.stringify({ device_id: deviceId, token: apiKey });
        }
        var resp = UrlFetchApp.fetch(targetUrl, opts);
        var code = resp.getResponseCode();
        var txt = resp.getContentText() || '';
        if (code >= 200 && code < 300) {
          try {
            var json = JSON.parse(txt);
            var list = extractGroupsFromGenericJson_(json);
            if (list.length > 0) {
              return { ok: true, groups: list, error: '' };
            }
          } catch (eP) {}
        } else {
          lastErr = 'HTTP ' + code;
        }
      } catch (err) {
        lastErr = err.message;
      }
    }
  }

  return {
    ok: false,
    groups: [],
    error:
      'Daftar grup ReChat/MiPOS belum ditemukan otomatis (' +
      (lastErr || 'periksa URL Endpoint Daftar Grup') +
      '). Isi URL Endpoint Grup khusus atau kirim 1 pesan di grup terhubung Webhook agar ID grup muncul otomatis.',
  };
}

function extractGroupsFromGenericJson_(json) {
  if (!json) return [];
  var arr = [];
  if (Array.isArray(json)) arr = json;
  else if (Array.isArray(json.data)) arr = json.data;
  else if (json.data && Array.isArray(json.data.groups)) arr = json.data.groups;
  else if (json.data && Array.isArray(json.data.data)) arr = json.data.data;
  else if (Array.isArray(json.groups)) arr = json.groups;
  else if (Array.isArray(json.chats)) arr = json.chats;

  var out = [];
  var seen = {};
  for (var i = 0; i < arr.length; i++) {
    var item = arr[i];
    if (!item || typeof item !== 'object') continue;
    var rawId = String(
      item.id || item.jid || item.chat_jid || item.group_id || item.groupId || item.chatId || ''
    ).trim();
    if (!rawId) continue;
    // Pastikan grup atau valid JID
    if (seen[rawId]) continue;
    seen[rawId] = true;
    var rawName = String(
      item.name || item.subject || item.group_name || item.groupName || item.title || rawId
    ).trim();
    var count = Number(
      item.size ||
        item.participants_count ||
        item.members_count ||
        (Array.isArray(item.participants) ? item.participants.length : 0) ||
        0
    );
    out.push({
      id: rawId,
      name: rawName || rawId,
      membersCount: count > 0 ? count : undefined,
    });
  }
  return out;
}

function rememberKnownWaGroup_(groupId, groupName) {
  try {
    var cleanId = cleanText_(groupId);
    if (!cleanId) return;
    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty('BAITUNA_KNOWN_GROUPS_V1');
    var list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === cleanId) {
        if (groupName && groupName !== cleanId) list[i].name = groupName;
        list[i].lastSeen = new Date().toISOString();
        found = true;
        break;
      }
    }
    if (!found) {
      list.unshift({
        id: cleanId,
        name: groupName || cleanId,
        lastSeen: new Date().toISOString(),
      });
    }
    props.setProperty('BAITUNA_KNOWN_GROUPS_V1', JSON.stringify(list.slice(0, 40)));
  } catch (e) {}
}

function readKnownWaGroups_() {
  try {
    var raw = PropertiesService.getScriptProperties().getProperty('BAITUNA_KNOWN_GROUPS_V1');
    if (!raw) return [];
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function deliverEmailAndLog_(integrations, req) {
  var startMs = Date.now();
  try {
    MailApp.sendEmail({
      to: req.to,
      subject: req.subject,
      body: req.message,
    });
    appendNotificationLog_({
      eventType: req.eventType,
      channel: 'EMAIL',
      target: req.to,
      title: req.subject,
      messagePreview: req.message.slice(0, 180),
      status: 'SENT',
      provider: 'MailApp',
      responseMs: Date.now() - startMs,
      triggeredBy: req.triggeredBy || 'SYSTEM',
      errorDetail: '',
    });
    incrementQuotaCounter_('EMAIL_OK');
    return { ok: true };
  } catch (err) {
    appendNotificationLog_({
      eventType: req.eventType,
      channel: 'EMAIL',
      target: req.to,
      title: req.subject,
      messagePreview: req.message.slice(0, 180),
      status: 'FAILED',
      provider: 'MailApp',
      responseMs: Date.now() - startMs,
      triggeredBy: req.triggeredBy || 'SYSTEM',
      errorDetail: err.message,
    });
    incrementQuotaCounter_('FAILED');
    return { ok: false, error: err.message };
  }
}

/**
 * ============================================================================
 * PENGINGAT ALARM & AGENDA OTOMATIS (TIME-DRIVEN TRIGGER)
 * Jalankan fungsi installReminderTrigger() sekali agar berjalan tiap 15 menit
 * ============================================================================
 */
function installReminderTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    var fn = triggers[i].getHandlerFunction();
    if (fn === 'runScheduledReminders' || fn === 'sendScheduledReminders') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('runScheduledReminders')
    .timeBased()
    .everyMinutes(15)
    .create();
}

function installDailyReminderTrigger() {
  installReminderTrigger();
}

function runScheduledReminders() {
  return sendScheduledReminders();
}

function sendScheduledReminders() {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureAllSheets_();
    return runReminderDispatch_(false);
  } finally {
    lock.releaseLock();
  }
}

function runReminderDispatch_(isManualTest) {
  var cfg = getStructuredConfig_(true);
  var agendas = readSheetObjects_('Agenda');
  var today = todayWita_();
  var tomorrow = offsetWita_(1);
  var nowHHmm = Utilities.formatDate(new Date(), 'Asia/Makassar', 'HH:mm');
  var sentCount = 0;
  var allErrors = [];

  for (var i = 0; i < agendas.length; i++) {
    var agd = agendas[i];
    var isDone = String(agd.done) === 'true' || agd.done === true;
    var alreadySent = String(agd.reminderSent) === 'true' || agd.reminderSent === true;
    var agdDate = normalizeDateStr_(agd.date);
    var agdTime = String(agd.time || '08:00').slice(0, 5);
    if (isDone || alreadySent) continue;

    var isDueToday = agdDate === today && (isManualTest || nowHHmm >= agdTime);
    var isDueTomorrow = agdDate === tomorrow && (isManualTest || nowHHmm >= '07:00');
    if (!isDueToday && !isDueTomorrow) continue;

    var msg = renderTemplate_(cfg.integrations.templates.reminderTemplate, {
      appName: cfg.copy.appName,
      title: agd.title,
      date: agdDate,
      time: agdTime,
      assignee: agd.assignee || 'Bersama',
      notes: agd.notes || '-',
    });

    var ch = cfg.integrations.channels;
    var summary = dispatchToChannels_(cfg, {
      eventType: 'REMINDER',
      title: 'Pengingat: ' + agd.title,
      message: msg,
      toFamilyGroup: (String(agd.remindGroupWa) === 'true' || agd.remindGroupWa === true) && ch.reminderNotifyGroup,
      toPrivate: (String(agd.remindPrivateWa) === 'true' || agd.remindPrivateWa === true) && ch.reminderNotifyPrivate,
      toEmail: (String(agd.remindEmail) === 'true' || agd.remindEmail === true) && ch.reminderNotifyEmail,
      assignee: agd.assignee || 'Bersama',
      triggeredBy: isManualTest ? 'Admin Test' : 'Trigger Otomatis',
    });

    if (summary.errors.length > 0) {
      allErrors = allErrors.concat(summary.errors);
    }

    if (summary.sent > 0) {
      agd.reminderSent = true;
      agd.reminderSentAt = nowWitaString_();
      upsertRowByHeader_('Agenda', 'id', agd);
      sentCount++;
    }
  }
  return { sentCount: sentCount, errors: allErrors };
}

/**
 * ============================================================================
 * LOGS, QUOTA & 3 SEPARATE WEBHOOK DIAGNOSTICS
 * ============================================================================
 */
function appendNotificationLog_(entry) {
  upsertRowByHeader_('NotificationLogs', 'id', {
    id: 'log-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    timestamp: new Date().toISOString(),
    eventType: entry.eventType || 'INPUT',
    channel: entry.channel || 'WA_GRUP_KELUARGA',
    target: "'" + cleanText_(entry.target || ''),
    title: String(entry.title || ''),
    messagePreview: String(entry.messagePreview || ''),
    status: String(entry.status || 'SENT'),
    provider: String(entry.provider || ''),
    responseMs: Number(entry.responseMs || 0),
    triggeredBy: String(entry.triggeredBy || ''),
    errorDetail: String(entry.errorDetail || ''),
  });
}

function getTodayQuotaRow_() {
  var today = todayWita_();
  var rows = readSheetObjects_('QuotaUsage');
  for (var i = 0; i < rows.length; i++) {
    if (normalizeDateStr_(rows[i].dateWita) === today) {
      return {
        dateWita: today,
        waSentToday: Number(rows[i].waSentToday || 0),
        emailSentToday: Number(rows[i].emailSentToday || 0),
        failedToday: Number(rows[i].failedToday || 0),
      };
    }
  }
  return { dateWita: today, waSentToday: 0, emailSentToday: 0, failedToday: 0 };
}

function incrementQuotaCounter_(kind) {
  var row = getTodayQuotaRow_();
  if (kind === 'WA_OK') row.waSentToday++;
  else if (kind === 'EMAIL_OK') row.emailSentToday++;
  else row.failedToday++;
  upsertRowByHeader_('QuotaUsage', 'dateWita', {
    dateWita: "'" + row.dateWita,
    waSentToday: row.waSentToday,
    emailSentToday: row.emailSentToday,
    failedToday: row.failedToday,
    lastUpdatedWita: nowWitaString_(),
  });
}

function saveWebhookDiagnostic_(propKey, obj) {
  PropertiesService.getScriptProperties().setProperty('RK_DIAG_' + propKey, JSON.stringify(obj));
}

function readWebhookDiagnostic_(propKey) {
  var raw = PropertiesService.getScriptProperties().getProperty('RK_DIAG_' + propKey);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

/**
 * ============================================================================
 * GOOGLE DRIVE UPLOAD (BRANKAS & LOGO) & AUTH HELPERS
 * ============================================================================
 */
function uploadBase64ToDrive_(base64String, fileName, mimeType, targetType, subFolderName) {
  var cfg = getStructuredConfig_(true);
  var folderId =
    targetType === 'VAULT'
      ? cfg.integrations.driveVaultFolderId || cfg.integrations.driveRootFolderId
      : cfg.integrations.driveRootFolderId;

  var parentFolder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.getRootFolder();
  var targetFolder = parentFolder;

  if (targetType === 'VAULT') {
    var vaultRoot = cfg.integrations.driveVaultFolderId
      ? parentFolder
      : getOrCreateSubFolder_(parentFolder, 'Brankas BAITUNA');
    targetFolder = subFolderName ? getOrCreateSubFolder_(vaultRoot, subFolderName) : vaultRoot;
  } else if (targetType === 'LOGO') {
    targetFolder = getOrCreateSubFolder_(parentFolder, 'Branding BAITUNA');
  }

  var pureBase64 = String(base64String).replace(/^data:[^;]+;base64,/, '');
  var decoded = Utilities.base64Decode(pureBase64);
  var safeName = String(fileName || 'berkas').replace(/[^\w.\-() ]+/g, '_');
  var blob = Utilities.newBlob(decoded, mimeType || 'application/octet-stream', safeName);
  var file = targetFolder.createFile(blob);

  if (targetType === 'LOGO') {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  }

  return {
    id: file.getId(),
    name: file.getName(),
    url: file.getUrl(),
    directImageUrl: 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w512',
  };
}

function getOrCreateSubFolder_(parentFolder, name) {
  var folders = parentFolder.getFoldersByName(name);
  return folders.hasNext() ? folders.next() : parentFolder.createFolder(name);
}

function handleLogin_(payload) {
  var role = String(payload.role || '').toUpperCase();
  var pin = cleanText_(payload.pin || '');
  var users = readSheetObjects_('Users');
  var matched = null;

  for (var i = 0; i < users.length; i++) {
    if (String(users[i].role).toUpperCase() === role && cleanText_(users[i].pin) === pin) {
      matched = users[i];
      break;
    }
  }
  if (!matched) {
    return jsonResponse_('error', 'PIN tidak sesuai untuk akun ' + role + '.');
  }

  var token = Utilities.getUuid() + '-' + new Date().getTime();
  var sessionObj = {
    token: token,
    userId: String(matched.id),
    role: String(matched.role).toUpperCase(),
    userName: String(matched.name),
    loggedInAt: new Date().toISOString(),
  };
  PropertiesService.getScriptProperties().setProperty('SESSION_' + token, JSON.stringify(sessionObj));

  return jsonResponse_('success', 'Login berhasil.', {
    session: sessionObj,
    themePreference: {
      themeId: String(matched.themeId || 'dashboard-modern'),
      colorMode: String(matched.colorMode || 'light'),
    },
    dataset: buildBootstrapPayload_(sessionObj.role),
  });
}

function validateSessionToken_(token) {
  if (!token) return null;
  var raw = PropertiesService.getScriptProperties().getProperty('SESSION_' + token);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

/**
 * ============================================================================
 * DYNAMIC HEADER-BASED SHEETS ENGINE
 * ============================================================================
 */
function ensureAllSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var names = Object.keys(SCHEMA);
  for (var i = 0; i < names.length; i++) {
    ensureSheetAndHeaders_(ss, names[i], SCHEMA[names[i]]);
  }
}

function ensureSheetAndHeaders_(ss, sheetName, expectedHeaders) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) sheet = ss.insertSheet(sheetName);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
    sheet.setFrozenRows(1);
    return sheet;
  }
  var existingHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var headerSet = {};
  for (var i = 0; i < existingHeaders.length; i++) {
    headerSet[String(existingHeaders[i]).trim()] = true;
  }
  var missing = [];
  for (var j = 0; j < expectedHeaders.length; j++) {
    if (!headerSet[expectedHeaders[j]]) missing.push(expectedHeaders[j]);
  }
  if (missing.length > 0) {
    sheet.getRange(1, existingHeaders.length + 1, 1, missing.length).setValues([missing]);
  }
  return sheet;
}

function getHeaderMap_(sheet) {
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var map = {};
  for (var i = 0; i < headers.length; i++) {
    var name = String(headers[i]).trim();
    if (name) map[name] = i;
  }
  return { headers: headers, map: map };
}

function readSheetObjects_(sheetName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var info = getHeaderMap_(sheet);
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, info.headers.length).getValues();
  var rows = [];
  for (var r = 0; r < values.length; r++) {
    var obj = {};
    var hasData = false;
    for (var c = 0; c < info.headers.length; c++) {
      var key = String(info.headers[c]).trim();
      if (!key) continue;
      var val = values[r][c];
      if (val !== '' && val !== null && val !== undefined) hasData = true;
      obj[key] = val;
    }
    if (hasData) rows.push(obj);
  }
  return rows;
}

function upsertRowByHeader_(sheetName, idKey, rowObj) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSheetAndHeaders_(ss, sheetName, SCHEMA[sheetName] || Object.keys(rowObj));
  var info = getHeaderMap_(sheet);
  var idColIdx = info.map[idKey];
  if (idColIdx === undefined) {
    throw new Error('Kolom kunci "' + idKey + '" tidak ditemukan di sheet ' + sheetName);
  }
  var targetId = cleanText_(rowObj[idKey]);
  var lastRow = sheet.getLastRow();
  var foundRowNum = -1;

  if (lastRow >= 2) {
    var idValues = sheet.getRange(2, idColIdx + 1, lastRow - 1, 1).getValues();
    for (var r = 0; r < idValues.length; r++) {
      if (cleanText_(idValues[r][0]) === targetId) {
        foundRowNum = r + 2;
        break;
      }
    }
  }

  var existingRow =
    foundRowNum !== -1
      ? sheet.getRange(foundRowNum, 1, 1, info.headers.length).getValues()[0]
      : new Array(info.headers.length).fill('');

  for (var c = 0; c < info.headers.length; c++) {
    var headerName = String(info.headers[c]).trim();
    if (Object.prototype.hasOwnProperty.call(rowObj, headerName)) {
      existingRow[c] = rowObj[headerName];
    }
  }

  if (foundRowNum !== -1) {
    sheet.getRange(foundRowNum, 1, 1, info.headers.length).setValues([existingRow]);
  } else {
    sheet.appendRow(existingRow);
  }
}

function deleteRowById_(sheetName, idKey, idValue) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return;
  var info = getHeaderMap_(sheet);
  var idColIdx = info.map[idKey];
  if (idColIdx === undefined) return;
  var values = sheet.getRange(2, idColIdx + 1, sheet.getLastRow() - 1, 1).getValues();
  for (var r = values.length - 1; r >= 0; r--) {
    if (cleanText_(values[r][0]) === cleanText_(idValue)) {
      sheet.deleteRow(r + 2);
      break;
    }
  }
}

/**
 * ============================================================================
 * PAYLOAD & FORMATTING HELPERS
 * ============================================================================
 */
function buildBootstrapPayload_(role) {
  var isAdmin = role === 'ADMIN';
  var quotaToday = getTodayQuotaRow_();
  var allQuotaRows = readSheetObjects_('QuotaUsage');
  var waTotal = 0;
  for (var q = 0; q < allQuotaRows.length; q++) {
    waTotal += Number(allQuotaRows[q].waSentToday || 0);
  }

  var logs = readSheetObjects_('NotificationLogs')
    .slice(-100)
    .reverse()
    .map(function (l) {
      return {
        id: String(l.id || ''),
        timestamp: String(l.timestamp || ''),
        eventType: String(l.eventType || 'INPUT'),
        channel: String(l.channel || 'WA_GRUP_KELUARGA'),
        target: cleanText_(l.target),
        title: String(l.title || ''),
        messagePreview: String(l.messagePreview || ''),
        status: String(l.status || 'SENT'),
        provider: String(l.provider || ''),
        responseMs: Number(l.responseMs || 0),
        triggeredBy: String(l.triggeredBy || ''),
        errorDetail: String(l.errorDetail || ''),
      };
    });

  var historyList = readSheetObjects_('EditHistory')
    .slice(-150)
    .reverse()
    .map(function (h) {
      return {
        id: String(h.id || ''),
        timestamp: String(h.timestamp || ''),
        actorRole: String(h.actorRole || 'SUAMI'),
        actorName: String(h.actorName || ''),
        action: String(h.action || 'EDIT'),
        module: String(h.module || 'Umum'),
        itemTitle: String(h.itemTitle || ''),
        detail: String(h.detail || ''),
      };
    });

  return {
    config: getStructuredConfig_(isAdmin),
    users: readSheetObjects_('Users').map(function (u) {
      return {
        id: String(u.id || ''),
        role: String(u.role || 'SUAMI'),
        name: String(u.name || ''),
        pin: isAdmin ? cleanText_(u.pin) : '',
        whatsapp: formatPhone628_(u.whatsapp),
        email: String(u.email || ''),
        themeId: String(u.themeId || 'dashboard-modern'),
        colorMode: String(u.colorMode || 'light'),
      };
    }),
    categories: readSheetObjects_('Kategori').map(function (c) {
      return {
        id: String(c.id || ''),
        name: String(c.name || ''),
        type: String(c.type || 'PENGELUARAN'),
        monthlyLimit: Number(c.monthlyLimit || 0),
      };
    }),
    transactions: readSheetObjects_('Keuangan').map(function (t) {
      return {
        id: String(t.id || ''),
        date: normalizeDateStr_(t.date),
        type: String(t.type || 'PENGELUARAN'),
        category: String(t.category || ''),
        title: String(t.title || ''),
        amount: Number(t.amount || 0),
        notes: String(t.notes || ''),
        createdBy: String(t.createdBy || ''),
        createdByRole: String(t.createdByRole || 'SUAMI'),
      };
    }),
    bills: readSheetObjects_('Tagihan').map(function (b) {
      return {
        id: String(b.id || ''),
        title: String(b.title || ''),
        category: String(b.category || ''),
        amount: Number(b.amount || 0),
        dueDay: Number(b.dueDay || 1),
        status: String(b.status || 'BELUM'),
        paidMonth: String(b.paidMonth || ''),
        paidBy: String(b.paidBy || ''),
      };
    }),
    shopping: readSheetObjects_('Belanja').map(function (s) {
      return {
        id: String(s.id || ''),
        name: String(s.name || ''),
        qty: String(s.qty || ''),
        category: String(s.category || ''),
        estimatedPrice: Number(s.estimatedPrice || 0),
        checked: String(s.checked) === 'true' || s.checked === true,
        movedToExpense: String(s.movedToExpense) === 'true' || s.movedToExpense === true,
        addedBy: String(s.addedBy || ''),
        updatedAt: normalizeDateStr_(s.updatedAt),
      };
    }),
    pantry: readSheetObjects_('StokPokok').map(function (p) {
      return {
        id: String(p.id || ''),
        name: String(p.name || ''),
        category: String(p.category || ''),
        quantityNote: String(p.quantityNote || ''),
        status: String(p.status || 'AMAN'),
        updatedBy: String(p.updatedBy || ''),
        updatedAt: normalizeDateStr_(p.updatedAt),
      };
    }),
    plans: readSheetObjects_('Rencana').map(function (pl) {
      return {
        id: String(pl.id || ''),
        category: String(pl.category || 'RIHLAH'),
        title: String(pl.title || ''),
        locationOrStore: String(pl.locationOrStore || ''),
        targetDate: normalizeDateStr_(pl.targetDate),
        estimatedCost: Number(pl.estimatedCost || 0),
        savedAmount: Number(pl.savedAmount || 0),
        priority: String(pl.priority || 'SEDANG'),
        status: String(pl.status || 'RENCANA'),
        notes: String(pl.notes || ''),
        createdBy: String(pl.createdBy || ''),
        updatedBy: String(pl.updatedBy || ''),
        updatedAt: normalizeDateStr_(pl.updatedAt),
      };
    }),
    menus: readSheetObjects_('MenuHarian').map(function (m) {
      return {
        id: String(m.id || ''),
        day: String(m.day || ''),
        breakfast: String(m.breakfast || ''),
        lunch: String(m.lunch || ''),
        dinner: String(m.dinner || ''),
        ingredients: String(m.ingredients || '')
          .split(',')
          .map(function (x) { return x.trim(); })
          .filter(Boolean),
        updatedBy: String(m.updatedBy || ''),
      };
    }),
    agendas: readSheetObjects_('Agenda').map(function (a) {
      return {
        id: String(a.id || ''),
        title: String(a.title || ''),
        date: normalizeDateStr_(a.date),
        time: String(a.time || '08:00'),
        assignee: String(a.assignee || 'Bersama'),
        type: String(a.type || 'AGENDA'),
        done: String(a.done) === 'true' || a.done === true,
        remindGroupWa: String(a.remindGroupWa) === 'true' || a.remindGroupWa === true,
        remindPrivateWa: String(a.remindPrivateWa) === 'true' || a.remindPrivateWa === true,
        remindEmail: String(a.remindEmail) === 'true' || a.remindEmail === true,
        reminderSent: String(a.reminderSent) === 'true' || a.reminderSent === true,
        reminderSentAt: String(a.reminderSentAt || ''),
        notes: String(a.notes || ''),
        createdBy: String(a.createdBy || ''),
      };
    }),
    vaultDocs: readSheetObjects_('Brankas').map(function (v) {
      return {
        id: String(v.id || ''),
        title: String(v.title || ''),
        category: String(v.category || ''),
        fileName: String(v.fileName || ''),
        fileUrl: String(v.fileUrl || ''),
        mimeType: String(v.mimeType || ''),
        uploadedBy: String(v.uploadedBy || ''),
        uploadedAt: normalizeDateStr_(v.uploadedAt),
        notes: String(v.notes || ''),
      };
    }),
    quickNotes: readSheetObjects_('CatatanCepat').map(function (n) {
      return {
        id: String(n.id || ''),
        title: String(n.title || ''),
        category: String(n.category || ''),
        content: String(n.content || ''),
        updatedBy: String(n.updatedBy || ''),
        updatedAt: normalizeDateStr_(n.updatedAt),
      };
    }),
    editHistory: isAdmin ? historyList : [],
    notificationLogs: logs,
    diagnostics: {
      dateWita: quotaToday.dateWita,
      waSentToday: quotaToday.waSentToday,
      emailSentToday: quotaToday.emailSentToday,
      failedToday: quotaToday.failedToday,
      waTotalAllTime: waTotal,
      lastWebhook: isAdmin ? readWebhookDiagnostic_('lastWebhook') : null,
      lastWebhookTrace: isAdmin ? readWebhookDiagnostic_('lastWebhookTrace') : null,
      lastStatusWebhook: isAdmin ? readWebhookDiagnostic_('lastStatusWebhook') : null,
    },
  };
}

function getStructuredConfig_(includeSecrets) {
  var rows = readSheetObjects_('Pengaturan');
  var kv = {};
  var defaults = Object.keys(DEFAULT_CONFIG_MAP);
  for (var i = 0; i < defaults.length; i++) {
    kv[defaults[i]] = DEFAULT_CONFIG_MAP[defaults[i]];
  }
  for (var r = 0; r < rows.length; r++) {
    var k = String(rows[r].key || '').trim();
    if (k) kv[k] = cleanText_(rows[r].value);
  }

  return {
    copy: {
      appName: kv.appName,
      tagline: kv.tagline,
      logoUrl: kv.logoUrl,
      greetingPrefix: kv.greetingPrefix,
      homeSummaryTitle: kv.homeSummaryTitle,
      menuBeranda: kv.menuBeranda,
      menuKeuangan: kv.menuKeuangan,
      menuBelanja: kv.menuBelanja,
      menuRencana: kv.menuRencana,
      menuMenuHarian: kv.menuMenuHarian,
      menuAgenda: kv.menuAgenda,
      menuBrankas: kv.menuBrankas,
      menuLog: kv.menuLog,
      menuPengaturan: kv.menuPengaturan,
      quickAddLabel: kv.quickAddLabel,
      financeHeader: kv.financeHeader,
      shoppingHeader: kv.shoppingHeader,
      plansHeader: kv.plansHeader,
      menuHeader: kv.menuHeader,
      agendaHeader: kv.agendaHeader,
      vaultHeader: kv.vaultHeader,
      logHeader: kv.logHeader,
    },
    integrations: {
      gasWebAppUrl: '',
      driveRootFolderId: includeSecrets ? kv.driveRootFolderId : '',
      driveVaultFolderId: includeSecrets ? kv.driveVaultFolderId : '',
      waProvider: kv.waProvider === 'fonnte' || kv.waProvider === 'rechat' ? kv.waProvider : 'wapisender',
      wapisenderBaseUrl: kv.wapisenderBaseUrl || 'https://wapisender.id/api',
      wapisenderDeviceKey: includeSecrets ? kv.wapisenderDeviceKey : '',
      wapisenderApiKey: includeSecrets ? kv.wapisenderApiKey : '',
      waSimulateTyping: kv.waSimulateTyping === 'true',
      waPriorityAdmin: kv.waPriorityAdmin === 'true',
      fonnteBaseUrl: kv.fonnteBaseUrl || 'https://api.fonnte.com',
      fonnteToken: includeSecrets ? kv.fonnteToken : '',
      fonnteCountryCode: kv.fonnteCountryCode || '62',
      fonnteTyping: kv.fonnteTyping !== 'false',
      fonnteDelay: kv.fonnteDelay || '1-3',
      rechatEndpointUrl: includeSecrets ? (kv.rechatEndpointUrl || 'https://www.rechat.id/api/v1/messages') : '',
      rechatGroupsEndpointUrl: includeSecrets ? kv.rechatGroupsEndpointUrl : '',
      rechatDeviceId: includeSecrets ? kv.rechatDeviceId : '',
      rechatApiKey: includeSecrets ? kv.rechatApiKey : '',
      familyGroupId: includeSecrets ? cleanText_(kv.familyGroupId) : '',
      familyGroupName: kv.familyGroupName || 'Grup WA Keluarga',
      adminGroupId: includeSecrets ? cleanText_(kv.adminGroupId) : '',
      adminGroupName: kv.adminGroupName || 'Grup WA Admin Sistem',
      quotaCheckKeywords: kv.quotaCheckKeywords || 'cek kuota, status kuota, sisa kuota',
      dailyWaQuotaLimit: Number(kv.dailyWaQuotaLimit || 500),
      quotaLowThresholdPct: Number(kv.quotaLowThresholdPct || 80),
      quotaNotifyMode: kv.quotaNotifyMode || 'low_only',
      waRecipientSuami: formatPhone628_(kv.waRecipientSuami),
      waRecipientIstri: formatPhone628_(kv.waRecipientIstri),
      notificationEmails: includeSecrets ? kv.notificationEmails : '',
      adminNotificationEmail: includeSecrets ? kv.adminNotificationEmail : '',
      channels: {
        inputNotifyGroup: kv.inputNotifyGroup === 'true',
        inputNotifyPrivate: kv.inputNotifyPrivate === 'true',
        inputNotifyEmail: kv.inputNotifyEmail === 'true',
        reminderNotifyGroup: kv.reminderNotifyGroup === 'true',
        reminderNotifyPrivate: kv.reminderNotifyPrivate === 'true',
        reminderNotifyEmail: kv.reminderNotifyEmail === 'true',
        adminNotifyGroup: kv.adminNotifyGroup === 'true',
        adminNotifyEmail: kv.adminNotifyEmail === 'true',
      },
      templates: {
        transactionTemplate: kv.transactionTemplate || DEFAULT_CONFIG_MAP.transactionTemplate,
        shoppingStockTemplate: kv.shoppingStockTemplate || DEFAULT_CONFIG_MAP.shoppingStockTemplate,
        planTemplate: kv.planTemplate || DEFAULT_CONFIG_MAP.planTemplate,
        reminderTemplate: kv.reminderTemplate || DEFAULT_CONFIG_MAP.reminderTemplate,
        adminQuotaTemplate: kv.adminQuotaTemplate || DEFAULT_CONFIG_MAP.adminQuotaTemplate,
      },
    },
  };
}

function renderTemplate_(tpl, vars) {
  var out = String(tpl || '');
  var keys = Object.keys(vars);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    out = out.split('{' + k + '}').join(String(vars[k] !== undefined ? vars[k] : '-'));
  }
  return out;
}

function formatRupiahGas_(amount) {
  var n = Math.round(Number(amount || 0));
  return 'Rp' + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatPhone628_(raw) {
  var digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.indexOf('0') === 0) digits = '62' + digits.substring(1);
  else if (digits.indexOf('8') === 0) digits = '62' + digits;
  return digits;
}

function cleanText_(val) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/^'/, '').trim();
}

function normalizeDateStr_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    return Utilities.formatDate(val, 'Asia/Makassar', 'yyyy-MM-dd');
  }
  return String(val).slice(0, 10);
}

function todayWita_() {
  return Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd');
}

function offsetWita_(days) {
  var d = new Date();
  d.setDate(d.getDate() + days);
  return Utilities.formatDate(d, 'Asia/Makassar', 'yyyy-MM-dd');
}

function nowWitaString_() {
  return Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd HH:mm:ss') + ' WITA';
}

function jsonResponse_(status, message, data, notifySummary) {
  var out = {
    status: status,
    message: message,
    data: data !== undefined ? data : null,
  };
  if (notifySummary) {
    out.notifySummary = notifySummary;
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(
    ContentService.MimeType.JSON
  );
}
