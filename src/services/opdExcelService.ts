import * as XLSX from 'xlsx';
import { UnitKerjaOption } from '../types';
import { SAMARINDA_OPD_LIST } from '../data/constants';

export interface ParseOPDResult {
  success: boolean;
  data: UnitKerjaOption[];
  totalRows: number;
  validCount: number;
  skippedCount: number;
  errors: string[];
  warnings: string[];
}

/**
 * Normalisasi string header kolom untuk pencocokan pintar
 */
function normalizeHeader(header: string): string {
  return String(header || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Deteksi otomatis kategori OPD berdasarkan nama jika kolom kategori kosong
 */
export function inferCategory(name: string): UnitKerjaOption['category'] {
  const lower = name.toLowerCase();
  if (lower.startsWith('dinas ') || lower.includes(' dinas ')) return 'Dinas';
  if (lower.startsWith('badan ') || lower.includes(' badan ') || lower.includes('bappeda') || lower.includes('bpkad') || lower.includes('bapenda') || lower.includes('bkpsdm')) return 'Badan';
  if (lower.startsWith('kecamatan ') || lower.includes(' kec.')) return 'Kecamatan';
  if (lower.includes('sekretariat') || lower.includes('setda') || lower.includes('setwan')) return 'Sekretariat';
  if (lower.includes('inspektorat')) return 'Inspektorat';
  if (lower.includes('rsud') || lower.includes('rumah sakit')) return 'RSUD';
  if (lower.includes('satuan') || lower.includes('satpol')) return 'Satuan';
  return 'Lainnya';
}

/**
 * Parsing file Excel / CSV dari admin untuk diinjek ke Master Database OPD
 */
export async function parseOPDExcelFile(file: File): Promise<ParseOPDResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return {
        success: false,
        data: [],
        totalRows: 0,
        validCount: 0,
        skippedCount: 0,
        errors: ['File Excel tidak memiliki lembar kerja (worksheet).'],
        warnings: []
      };
    }

    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];
    const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    if (rawRows.length === 0) {
      return {
        success: false,
        data: [],
        totalRows: 0,
        validCount: 0,
        skippedCount: 0,
        errors: ['File Excel kosong atau tidak memiliki baris data.'],
        warnings: []
      };
    }

    // Identifikasi nama kolom secara dinamis
    const sampleRow = rawRows[0];
    const headers = Object.keys(sampleRow);

    let nameCol = headers.find(h => {
      const n = normalizeHeader(h);
      return n.includes('namaopd') || n.includes('unitkerja') || n.includes('perangkatdaerah') || n.includes('instansi') || n.includes('nama') || n === 'opd';
    });

    let catCol = headers.find(h => {
      const n = normalizeHeader(h);
      return n.includes('kategori') || n.includes('jenis') || n.includes('tipe') || n.includes('golongan');
    });

    let pnsCol = headers.find(h => {
      const n = normalizeHeader(h);
      return n.includes('pns') || n.includes('asn') || n.includes('pegawai') || n.includes('jumlah') || n.includes('total');
    });

    let idCol = headers.find(h => {
      const n = normalizeHeader(h);
      return n.includes('id') || n.includes('kode') || n.includes('singkatan');
    });

    if (!nameCol) {
      // Fallback: gunakan kolom pertama bertipe string yang panjangnya > 2
      nameCol = headers[0];
      warnings.push(`Kolom nama OPD tidak terdeteksi spesifik, menggunakan kolom '${nameCol}'.`);
    }

    const parsedList: UnitKerjaOption[] = [];
    const seenNames = new Set<string>();

    rawRows.forEach((row, idx) => {
      const rawName = String(row[nameCol!] || '').trim();
      
      // Lewati baris kosong atau baris judul berulang
      if (!rawName || rawName.toLowerCase() === 'nama opd' || rawName.toLowerCase() === 'unit kerja') {
        return;
      }

      // Hindari duplikasi dalam 1 file
      const normalizedCheck = rawName.toLowerCase();
      if (seenNames.has(normalizedCheck)) {
        warnings.push(`Baris ${idx + 2}: "${rawName}" diabaikan karena duplikat.`);
        return;
      }
      seenNames.add(normalizedCheck);

      // Kategori
      let category: UnitKerjaOption['category'] = 'Lainnya';
      if (catCol && row[catCol]) {
        const rawCat = String(row[catCol]).trim();
        const lowerCat = rawCat.toLowerCase();
        if (lowerCat.includes('badan')) category = 'Badan';
        else if (lowerCat.includes('dinas')) category = 'Dinas';
        else if (lowerCat.includes('kecamatan')) category = 'Kecamatan';
        else if (lowerCat.includes('sekretariat')) category = 'Sekretariat';
        else if (lowerCat.includes('inspektorat')) category = 'Inspektorat';
        else if (lowerCat.includes('rsud') || lowerCat.includes('rumah sakit')) category = 'RSUD';
        else if (lowerCat.includes('satuan') || lowerCat.includes('satpol')) category = 'Satuan';
        else category = 'Lainnya';
      } else {
        category = inferCategory(rawName);
      }

      // Jumlah ASN
      let totalPNS: number | undefined = undefined;
      if (pnsCol && row[pnsCol]) {
        const parsedNum = parseInt(String(row[pnsCol]).replace(/[^0-9]/g, ''), 10);
        if (!isNaN(parsedNum) && parsedNum > 0) {
          totalPNS = parsedNum;
        }
      }

      // ID
      let customId = '';
      if (idCol && row[idCol]) {
        customId = String(row[idCol])
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '_')
          .slice(0, 40);
      }
      if (!customId) {
        customId = rawName
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '_')
          .replace(/_+/g, '_')
          .slice(0, 40);
      }

      parsedList.push({
        id: customId,
        name: rawName,
        category,
        totalPNSApprox: totalPNS
      });
    });

    if (parsedList.length === 0) {
      return {
        success: false,
        data: [],
        totalRows: rawRows.length,
        validCount: 0,
        skippedCount: rawRows.length,
        errors: ['Tidak ada data OPD valid yang berhasil diekstrak dari file Excel.'],
        warnings
      };
    }

    return {
      success: true,
      data: parsedList,
      totalRows: rawRows.length,
      validCount: parsedList.length,
      skippedCount: rawRows.length - parsedList.length,
      errors: [],
      warnings
    };
  } catch (err: unknown) {
    return {
      success: false,
      data: [],
      totalRows: 0,
      validCount: 0,
      skippedCount: 0,
      errors: [`Gagal membaca file Excel: ${err instanceof Error ? err.message : 'Format file tidak didukung'}`],
      warnings: []
    };
  }
}

/**
 * Mengunduh file template Excel (.xlsx) resmi untuk pengisian Master OPD
 */
export function downloadOPDExcelTemplate(): void {
  const templateData = [
    {
      'No': 1,
      'Kode / Singkatan': 'BKPSDM',
      'Nama OPD / Unit Kerja': 'Badan Kepegawaian dan Pengembangan Sumber Daya Manusia (BKPSDM)',
      'Kategori (Badan/Dinas/Sekretariat/Kecamatan/RSUD/Inspektorat/Satuan/Lainnya)': 'Badan',
      'Estimasi Jumlah ASN / PNS (Opsional)': 85
    },
    {
      'No': 2,
      'Kode / Singkatan': 'BAPPEDALITBANG',
      'Nama OPD / Unit Kerja': 'Badan Perencanaan Pembangunan Daerah, Penelitian dan Pengembangan (Bappedalitbang)',
      'Kategori (Badan/Dinas/Sekretariat/Kecamatan/RSUD/Inspektorat/Satuan/Lainnya)': 'Badan',
      'Estimasi Jumlah ASN / PNS (Opsional)': 90
    },
    {
      'No': 3,
      'Kode / Singkatan': 'DISDIKBUD',
      'Nama OPD / Unit Kerja': 'Dinas Pendidikan dan Kebudayaan (Disdikbud)',
      'Kategori (Badan/Dinas/Sekretariat/Kecamatan/RSUD/Inspektorat/Satuan/Lainnya)': 'Dinas',
      'Estimasi Jumlah ASN / PNS (Opsional)': 350
    },
    {
      'No': 4,
      'Kode / Singkatan': 'DINKES',
      'Nama OPD / Unit Kerja': 'Dinas Kesehatan (Dinkes)',
      'Kategori (Badan/Dinas/Sekretariat/Kecamatan/RSUD/Inspektorat/Satuan/Lainnya)': 'Dinas',
      'Estimasi Jumlah ASN / PNS (Opsional)': 280
    },
    {
      'No': 5,
      'Kode / Singkatan': 'SETDA',
      'Nama OPD / Unit Kerja': 'Sekretariat Daerah Kota Samarinda (Setda)',
      'Kategori (Badan/Dinas/Sekretariat/Kecamatan/RSUD/Inspektorat/Satuan/Lainnya)': 'Sekretariat',
      'Estimasi Jumlah ASN / PNS (Opsional)': 210
    },
    {
      'No': 6,
      'Kode / Singkatan': 'INSPEKTORAT',
      'Nama OPD / Unit Kerja': 'Inspektorat Daerah Kota Samarinda',
      'Kategori (Badan/Dinas/Sekretariat/Kecamatan/RSUD/Inspektorat/Satuan/Lainnya)': 'Inspektorat',
      'Estimasi Jumlah ASN / PNS (Opsional)': 75
    },
    {
      'No': 7,
      'Kode / Singkatan': 'RSUD_IAMOEIS',
      'Nama OPD / Unit Kerja': 'RSUD Inche Abdoel Moeis Samarinda',
      'Kategori (Badan/Dinas/Sekretariat/Kecamatan/RSUD/Inspektorat/Satuan/Lainnya)': 'RSUD',
      'Estimasi Jumlah ASN / PNS (Opsional)': 180
    },
    {
      'No': 8,
      'Kode / Singkatan': 'KEC_SMD_KOTA',
      'Nama OPD / Unit Kerja': 'Kecamatan Samarinda Kota',
      'Kategori (Badan/Dinas/Sekretariat/Kecamatan/RSUD/Inspektorat/Satuan/Lainnya)': 'Kecamatan',
      'Estimasi Jumlah ASN / PNS (Opsional)': 45
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(templateData);

  // Set column widths
  worksheet['!cols'] = [
    { wch: 6 },  // No
    { wch: 18 }, // Kode
    { wch: 65 }, // Nama OPD
    { wch: 25 }, // Kategori
    { wch: 30 }  // Estimasi Jumlah ASN
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Master OPD Samarinda');

  XLSX.writeFile(workbook, 'Template_Injek_Master_OPD_Samarinda.xlsx');
}

/**
 * Ekspor seluruh Master OPD aktif ke file Excel
 */
export function exportMasterOPDToExcel(opdList: UnitKerjaOption[]): void {
  const rows = opdList.map((opd, idx) => ({
    'No': idx + 1,
    'Kode / ID': opd.id,
    'Nama OPD / Unit Kerja': opd.name,
    'Kategori': opd.category,
    'Estimasi Jumlah ASN': opd.totalPNSApprox || '-'
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 20 },
    { wch: 65 },
    { wch: 20 },
    { wch: 22 }
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Master OPD');

  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `Master_OPD_Samarinda_${dateStr}.xlsx`);
}
