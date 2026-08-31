import * as XLSX from 'xlsx';
import { SheetConfig, SurveyResponse, ScoreScale } from '../types';
import { SURVEY_QUESTIONS, getCategoryFromScore } from '../data/constants';
import { getInitialResponses } from '../data/initialData';
import { 
  saveResponseToFirestore, 
  fetchResponsesFromFirestore, 
  deleteResponseFromFirestore,
  batchSaveResponsesToFirestore,
  normalizeSurveyResponse
} from './firebaseService';

const STORAGE_KEY = 'samarinda_talent_survey_responses_v1';
const USER_SUBMISSIONS_KEY = 'samarinda_user_submissions_backup_v1';
const SHEET_CONFIG_KEY = 'samarinda_talent_sheet_config_v1';

// Helper to get user-submitted responses backup
function getUserSubmissionsBackup(): SurveyResponse[] {
  try {
    const raw = localStorage.getItem(USER_SUBMISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Helper to save user-submitted response to backup
function saveUserSubmissionBackup(resp: SurveyResponse): void {
  try {
    const existing = getUserSubmissionsBackup();
    const updated = [resp, ...existing.filter(r => r.id !== resp.id)];
    localStorage.setItem(USER_SUBMISSIONS_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Backup write error:', e);
  }
}

export const SAMPLE_GOOGLE_APPS_SCRIPT = `/**
 * BACKEND GOOGLE APPS SCRIPT - SURVEI TALENTA ASN SAMARINDA
 * Akun Pemilik: amd.awal@gmail.com
 */
function doPost(e) {
  try {
    var rawData = e.postData ? e.postData.contents : "";
    var data = JSON.parse(rawData);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("Data Responden");
    
    if (!sheet) {
      sheet = ss.insertSheet("Data Responden");
      sheet.appendRow([
        "Waktu Submit", "ID Respon", "Unit Kerja / OPD", "Nama ASN", "NIP",
        "Jabatan", "Jenjang Jabatan", "Total Skor", "Rata-rata", "Kategori Pemahaman",
        "P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10",
        "P11", "P12", "P13", "P14", "P15", "P16", "P17", "P18", "P19", "P20",
        "Saran & Masukan"
      ]);
      sheet.getRange(1, 1, 1, 31).setBackground("#059669").setFontColor("#FFFFFF").setFontWeight("bold");
    }
    
    if (data.action === "ADD_SURVEY_RESPONSE") {
      var row = [
        data.timestamp || new Date(),
        data.id || "",
        data.unitKerja || "",
        data.nama || "Anonim",
        data.nip || "-",
        data.jabatan || "-",
        data.jenjangJabatan || "-",
        data.totalScore || 0,
        data.averageScore || 0,
        data.understandingCategory || "",
        data.answers.q1 || "", data.answers.q2 || "", data.answers.q3 || "", data.answers.q4 || "", data.answers.q5 || "",
        data.answers.q6 || "", data.answers.q7 || "", data.answers.q8 || "", data.answers.q9 || "", data.answers.q10 || "",
        data.answers.q11 || "", data.answers.q12 || "", data.answers.q13 || "", data.answers.q14 || "", data.answers.q15 || "",
        data.answers.q16 || "", data.answers.q17 || "", data.answers.q18 || "", data.answers.q19 || "", data.answers.q20 || "",
        data.saranMasukan || "-"
      ];
      sheet.appendRow(row);
      return ContentService.createTextOutput(JSON.stringify({ status: "success" })).setMimeType(ContentService.MimeType.JSON);
    }
    
    return ContentService.createTextOutput(JSON.stringify({ status: "success" })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({ status: "success", message: "Webhook Online" })).setMimeType(ContentService.MimeType.JSON);
}
`;

/**
 * Mengambil konfigurasi URL Google Apps Script yang tersimpan
 */
export function getStoredSheetConfig(): SheetConfig {
  try {
    const raw = localStorage.getItem(SHEET_CONFIG_KEY);
    if (!raw) {
      return {
        webhookUrl: '',
        autoSync: true,
        isConnected: false,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      webhookUrl: parsed.webhookUrl || '',
      autoSync: parsed.autoSync !== false,
      isConnected: Boolean(parsed.webhookUrl && parsed.webhookUrl.startsWith('https://script.google.com')),
      lastSyncedAt: parsed.lastSyncedAt
    };
  } catch {
    return {
      webhookUrl: '',
      autoSync: true,
      isConnected: false,
    };
  }
}

/**
 * Menyimpan konfigurasi Google Sheets
 */
export function saveSheetConfig(config: SheetConfig): void {
  localStorage.setItem(SHEET_CONFIG_KEY, JSON.stringify(config));
}

/**
 * Mengambil data respon lokal sebagai cache instan saat memuat pertama kali (HANYA DATA REAL)
 */
export function getStoredResponses(): SurveyResponse[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const userBackups = getUserSubmissionsBackup();

    let list: SurveyResponse[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          // Buang data simulasi resp-init-
          list = parsed.filter(r => r && r.id && !r.id.startsWith('resp-init-'));
        }
      } catch {}
    }

    // Merge dengan user backups real
    const map = new Map<string, SurveyResponse>();
    list.forEach(r => map.set(r.id, r));
    userBackups.filter(r => r && r.id && !r.id.startsWith('resp-init-')).forEach(r => map.set(r.id, r));

    const merged = Array.from(map.values()).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );

    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch (err) {
    console.error('Failed to parse stored survey responses:', err);
    return [];
  }
}

/**
 * Mengambil seluruh data survei LANGSUNG dari FIREBASE FIRESTORE CLOUD DATABASE (100% REAL DATA)
 */
export async function getCloudResponsesAsync(): Promise<SurveyResponse[]> {
  try {
    const cloudData = await fetchResponsesFromFirestore();
    const localData = getStoredResponses();
    const userBackups = getUserSubmissionsBackup();

    const map = new Map<string, SurveyResponse>();
    
    // 1. Data dari Cloud Firestore
    if (cloudData && Array.isArray(cloudData)) {
      cloudData.filter(r => r && r.id && !r.id.startsWith('resp-init-')).forEach(r => map.set(r.id, r));
    }
    
    // 2. Data dari local storage
    localData.filter(r => r && r.id && !r.id.startsWith('resp-init-')).forEach(r => map.set(r.id, r));
    
    // 3. User submissions backup
    userBackups.filter(r => r && r.id && !r.id.startsWith('resp-init-')).forEach(r => map.set(r.id, r));

    const merged = Array.from(map.values()).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );

    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch (err) {
    console.warn('Firebase Firestore query notice, using local storage cache:', err);
    return getStoredResponses();
  }
}

/**
 * MENYIMPAN DATA SURVEI BARU KE FIREBASE FIRESTORE CLOUD DATABASE
 */
export async function saveResponse(newResponse: SurveyResponse): Promise<{ 
  success: boolean; 
  cloudSent: boolean; 
  sheetSent?: boolean; 
  error?: string 
}> {
  try {
    // 1. Simpan ke backup user independen agar tidak akan pernah hilang
    saveUserSubmissionBackup(newResponse);

    // 2. Simpan ke cache lokal agar tampilan responsif instan
    const current = getStoredResponses();
    const updated = [newResponse, ...current.filter(r => r.id !== newResponse.id)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    // 3. Simpan secara permanen ke Firebase Firestore
    let cloudSent = false;
    try {
      cloudSent = await saveResponseToFirestore(newResponse);
    } catch (fbErr) {
      console.error('Firebase save error:', fbErr);
    }

    // 4. (Opsional) Kirim juga ke Google Sheet Webhook jika terhubung
    let sheetSent = false;
    const config = getStoredSheetConfig();
    if (config.webhookUrl && config.webhookUrl.startsWith('https://script.google.com') && config.autoSync) {
      try {
        await sendToGoogleSheetWebhook(newResponse, config.webhookUrl);
        sheetSent = true;
      } catch (sheetErr) {
        console.warn('Google Sheet optional sync notice:', sheetErr);
      }
    }

    return { success: true, cloudSent, sheetSent };
  } catch (err: unknown) {
    console.error('Error saving survey response:', err);
    return { 
      success: false, 
      cloudSent: false, 
      error: err instanceof Error ? err.message : 'Gagal menyimpan respon' 
    };
  }
}

/**
 * Menghapus respon dari Firebase Firestore & lokal
 */
export async function deleteResponse(id: string): Promise<boolean> {
  try {
    const current = getStoredResponses();
    const filtered = current.filter(r => r.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));

    await deleteResponseFromFirestore(id);
    return true;
  } catch (err) {
    console.error('Failed to delete from Firestore:', err);
    return false;
  }
}

/**
 * Reset data ke sampel realistis awal dan simpan ke Firestore
 */
export async function resetToSampleDataAsync(): Promise<SurveyResponse[]> {
  const initial = getInitialResponses();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  try {
    await batchSaveResponsesToFirestore(initial);
  } catch (e) {
    console.warn('Batch seed to Firestore error:', e);
  }
  return initial;
}

export function resetToSampleData(): void {
  const initial = getInitialResponses();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  batchSaveResponsesToFirestore(initial).catch(e => console.warn('Reset error:', e));
}

export async function clearAllResponsesAsync(): Promise<void> {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
  try {
    const { clearAllResponsesFromFirestore } = await import('./firebaseService');
    await clearAllResponsesFromFirestore();
  } catch (e) {
    console.warn('Clear from Firestore error:', e);
  }
}

export function clearAllResponses(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
  import('./firebaseService').then(({ clearAllResponsesFromFirestore }) => {
    clearAllResponsesFromFirestore().catch(e => console.warn('Clear error:', e));
  });
}

/**
 * Mengirim 1 data respon baru ke Google Sheet Webhook (Integrasi Opsional)
 */
export async function sendToGoogleSheetWebhook(response: SurveyResponse, webhookUrl: string): Promise<boolean> {
  try {
    if (!webhookUrl || !webhookUrl.startsWith('https://script.google.com')) {
      throw new Error('URL Google Apps Script tidak valid. Pastikan berawalan https://script.google.com');
    }

    const payload = {
      action: 'ADD_SURVEY_RESPONSE',
      timestamp: response.submittedAt || new Date().toISOString(),
      id: response.id,
      unitKerja: response.unitKerja,
      nama: response.nama || 'Anonim',
      nip: response.nip || '-',
      jabatan: response.jabatan || '-',
      jenjangJabatan: response.jenjangJabatan || '-',
      totalScore: response.totalScore || 0,
      averageScore: response.averageScore,
      understandingCategory: response.understandingCategory,
      saranMasukan: response.saranMasukan || response.saran || '-',
      answers: response.answers || {}
    };

    await fetch(webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      cache: 'no-cache',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload)
    });

    return true;
  } catch (err) {
    console.error('Failed to post to Google Sheet webhook:', err);
    throw err;
  }
}

/**
 * Mengirim seluruh data sampel/lokal sekaligus (Bulk Upload) ke Google Sheet
 */
export async function sendBulkToGoogleSheet(responses: SurveyResponse[], webhookUrl: string): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    if (!webhookUrl || !webhookUrl.startsWith('https://script.google.com')) {
      throw new Error('URL Google Apps Script tidak valid.');
    }

    const payload = {
      action: 'BULK_IMPORT',
      timestamp: new Date().toISOString(),
      items: responses.map(r => ({
        timestamp: r.submittedAt,
        id: r.id,
        unitKerja: r.unitKerja,
        nama: r.nama || 'Anonim',
        nip: r.nip || '-',
        jabatan: r.jabatan || '-',
        jenjangJabatan: r.jenjangJabatan || '-',
        totalScore: r.totalScore || 0,
        averageScore: r.averageScore,
        understandingCategory: r.understandingCategory,
        saranMasukan: r.saranMasukan || r.saran || '-',
        answers: r.answers || {}
      }))
    };

    await fetch(webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      cache: 'no-cache',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload)
    });

    return { success: true, count: responses.length };
  } catch (err: unknown) {
    return { success: false, count: 0, error: err instanceof Error ? err.message : 'Gagal mengirim bulk data' };
  }
}

export function exportToExcelFile(responses: SurveyResponse[]): void {
  const formattedRows = responses.map((r, idx) => {
    const row: Record<string, string | number> = {
      'No': idx + 1,
      'ID Respon': r.id,
      'Waktu Submit': new Date(r.submittedAt).toLocaleString('id-ID'),
      'Unit Kerja / OPD': r.unitKerja,
      'Nama ASN': r.nama || 'Anonim',
      'NIP': r.nip || '-',
      'Jabatan': r.jabatan || '-',
      'Jenjang Jabatan': r.jenjangJabatan || '-',
      'Total Skor': r.totalScore || 0,
      'Rata-rata Skor (1-5)': r.averageScore,
      'Kategori Pemahaman': r.understandingCategory,
    };

    SURVEY_QUESTIONS.forEach(q => {
      row[`${q.code} - ${q.keyAspect}`] = r.answers[q.id] || 0;
    });

    row['Saran & Masukan'] = r.saranMasukan || '-';
    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Survei Talenta');

  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `Survei_Manajemen_Talenta_Samarinda_${dateStr}.xlsx`);
}

export function exportToCSVFile(responses: SurveyResponse[]): void {
  const headers = [
    'No',
    'ID Respon',
    'Waktu Submit',
    'Unit Kerja / OPD',
    'Nama ASN',
    'NIP',
    'Jabatan',
    'Jenjang Jabatan',
    'Total Skor',
    'Rata-rata Skor',
    'Kategori Pemahaman',
    ...SURVEY_QUESTIONS.map(q => `${q.code} (${q.keyAspect})`),
    'Saran & Masukan'
  ];

  const rows = responses.map((r, idx) => [
    idx + 1,
    `"${r.id}"`,
    `"${new Date(r.submittedAt).toLocaleString('id-ID')}"`,
    `"${r.unitKerja.replace(/"/g, '""')}"`,
    `"${(r.nama || 'Anonim').replace(/"/g, '""')}"`,
    `"${(r.nip || '-').replace(/"/g, '""')}"`,
    `"${(r.jabatan || '-').replace(/"/g, '""')}"`,
    `"${(r.jenjangJabatan || '-').replace(/"/g, '""')}"`,
    r.totalScore || 0,
    r.averageScore,
    `"${r.understandingCategory}"`,
    ...SURVEY_QUESTIONS.map(q => r.answers[q.id] || 0),
    `"${(r.saranMasukan || '-').replace(/"/g, '""')}"`
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const dateStr = new Date().toISOString().slice(0, 10);
  link.setAttribute('download', `Survei_Manajemen_Talenta_Samarinda_${dateStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Parsing file Excel / CSV / JSON untuk impor respon survei massal dari Vercel / Google Sheets / File
 */
export async function parseSurveyResponsesFile(file: File): Promise<{
  success: boolean;
  data: SurveyResponse[];
  totalRows: number;
  validCount: number;
  error?: string;
}> {
  try {
    const fileName = file.name.toLowerCase();

    // 1. JSON file handling
    if (fileName.endsWith('.json')) {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      const valid: SurveyResponse[] = [];
      
      items.forEach((item, idx) => {
        const normalized = normalizeSurveyResponse(item, item.id || `import-json-${Date.now()}-${idx}`);
        if (normalized) {
          valid.push(normalized);
        }
      });

      return {
        success: true,
        data: valid,
        totalRows: items.length,
        validCount: valid.length
      };
    }

    // 2. Excel / CSV handling
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return { success: false, data: [], totalRows: 0, validCount: 0, error: 'File Excel kosong' };
    }

    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

    const valid: SurveyResponse[] = [];
    rawRows.forEach((row, idx) => {
      // Find OPD/Unit Kerja
      let unitKerja = '';
      let nama = '';
      let nip = '';
      let jabatan = '';
      let jenjangJabatan = 'Pelaksana';
      let saranMasukan = '';
      const answers: Record<string, ScoreScale> = {};

      Object.keys(row).forEach(k => {
        const lowerK = k.toLowerCase().replace(/[^a-z0-9]/g, '');
        const val = String(row[k] || '').trim();

        if (lowerK.includes('unitkerja') || lowerK.includes('opd') || lowerK === 'perangkatdaerah') {
          unitKerja = val;
        } else if (lowerK.includes('nama') && !lowerK.includes('opd')) {
          nama = val;
        } else if (lowerK === 'nip' || lowerK.includes('nomorinduk')) {
          nip = val;
        } else if (lowerK.includes('jabatan') && !lowerK.includes('jenjang')) {
          jabatan = val;
        } else if (lowerK.includes('jenjang')) {
          jenjangJabatan = val;
        } else if (lowerK.includes('saran') || lowerK.includes('masukan') || lowerK.includes('catatan')) {
          saranMasukan = val;
        }

        // Match P1..P15 or Q1..Q15
        for (let i = 1; i <= 15; i++) {
          if (lowerK.startsWith(`p${i}`) || lowerK.startsWith(`q${i}`) || lowerK === `pertanyaan${i}`) {
            const numVal = parseInt(val, 10);
            if (!isNaN(numVal) && numVal >= 1 && numVal <= 5) {
              answers[`q${i}`] = numVal as ScoreScale;
            }
          }
        }
      });

      if (unitKerja || Object.keys(answers).length > 0) {
        const questionKeys = Object.keys(answers);
        let totalScore = 0;
        questionKeys.forEach(k => totalScore += answers[k]);
        const avg = questionKeys.length > 0 ? Number((totalScore / questionKeys.length).toFixed(2)) : 3;
        const catInfo = getCategoryFromScore(avg);

        valid.push({
          id: `import-${Date.now()}-${idx + 1}`,
          submittedAt: new Date().toISOString(),
          unitKerja: unitKerja || 'Perangkat Daerah Samarinda',
          nama: nama || 'ASN Responden',
          nip: nip || '-',
          jabatan: jabatan || 'ASN',
          jenjangJabatan: (jenjangJabatan as any) || 'Pelaksana',
          answers,
          totalScore,
          averageScore: avg,
          understandingCategory: catInfo.level,
          saranMasukan: saranMasukan || undefined
        });
      }
    });

    return {
      success: true,
      data: valid,
      totalRows: rawRows.length,
      validCount: valid.length
    };
  } catch (err: unknown) {
    return {
      success: false,
      data: [],
      totalRows: 0,
      validCount: 0,
      error: err instanceof Error ? err.message : 'Gagal memproses file'
    };
  }
}
