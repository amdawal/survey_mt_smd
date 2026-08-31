import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  getDocs, 
  getDoc,
  setDoc, 
  doc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  Firestore,
  writeBatch
} from 'firebase/firestore';
import { getAuth, signInAnonymously, Auth } from 'firebase/auth';
import firebaseConfigData from '../../firebase-applet-config.json';
import { SurveyResponse, UnitKerjaOption, ScoreScale } from '../types';
import { SAMARINDA_OPD_LIST, getCategoryFromScore } from '../data/constants';

// Inisialisasi Firebase App
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfigData);

// Gunakan databaseId khusus jika tersedia di config (seperti ai-studio-surveymanajement-...)
const databaseId = (firebaseConfigData as Record<string, string>).firestoreDatabaseId || undefined;
export const db: Firestore = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
export const defaultDb: Firestore = getFirestore(app);
export const auth: Auth = getAuth(app);

// Helper to get all database instances (both custom named database and default database)
export function getDbInstances(): Firestore[] {
  const instances = [db];
  if (databaseId) {
    try {
      const def = defaultDb;
      if (def && def !== db) {
        instances.push(def);
      }
    } catch {}
  }
  return instances;
}

// Otomatis autentikasi anonim untuk akses aman Firestore
export const initAuth = async (): Promise<void> => {
  try {
    if (!auth.currentUser) {
      await signInAnonymously(auth);
    }
  } catch (error) {
    console.warn('Firebase Auth notice:', error);
  }
};

const RESPONSES_COLLECTION = 'survey_responses';
const MASTER_OPD_COLLECTION = 'master_opd';
const SETTINGS_COLLECTION = 'app_settings';
const ADMIN_AUTH_DOC = 'admin_auth';
const OPD_STORAGE_CACHE_KEY = 'samarinda_master_opd_cache_v1';
export const DEFAULT_ADMIN_PIN = 'bkpsdm2026';

// Helper to check if error is quota exceeded or resource exhausted
export function isQuotaOrNetworkError(error: unknown): boolean {
  if (!error) return false;
  const msg = typeof error === 'object' && error !== null && 'message' in error 
    ? String((error as { message: unknown }).message).toLowerCase() 
    : String(error).toLowerCase();
  const code = typeof error === 'object' && error !== null && 'code' in error 
    ? String((error as { code: unknown }).code).toLowerCase() 
    : '';
  return (
    code.includes('resource-exhausted') ||
    code.includes('quota') ||
    code.includes('unavailable') ||
    msg.includes('quota exceeded') ||
    msg.includes('resource exhausted') ||
    msg.includes('quota') ||
    msg.includes('failed to get document')
  );
}

/**
 * Mengambil PIN Admin dari Firebase Firestore (Permanen Cloud)
 */
export async function getAdminPinFromFirestore(): Promise<string> {
  try {
    await initAuth();
    const docRef = doc(db, SETTINGS_COLLECTION, ADMIN_AUTH_DOC);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists() && docSnap.data().pin) {
      const pin = String(docSnap.data().pin);
      localStorage.setItem('bkpsdm_custom_admin_pin', pin);
      return pin;
    }
  } catch (error) {
    if (!isQuotaOrNetworkError(error)) {
      console.warn('Gagal membaca PIN dari Firestore, menggunakan cache lokal:', error);
    }
  }
  return localStorage.getItem('bkpsdm_custom_admin_pin') || DEFAULT_ADMIN_PIN;
}

/**
 * Menyimpan PIN Admin baru ke Firebase Firestore (Permanen Cloud di Semua Perangkat)
 */
export async function saveAdminPinToFirestore(newPin: string): Promise<void> {
  try {
    await initAuth();
    const docRef = doc(db, SETTINGS_COLLECTION, ADMIN_AUTH_DOC);
    await setDoc(docRef, {
      pin: newPin,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.warn('Notice saving PIN to Firestore (using local storage):', error);
  }
  localStorage.setItem('bkpsdm_custom_admin_pin', newPin);
}

/**
 * Mengambil Master OPD dari cache lokal
 */
export function getLocalMasterOPD(): UnitKerjaOption[] {
  try {
    const cached = localStorage.getItem(OPD_STORAGE_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return [...SAMARINDA_OPD_LIST];
}

/**
 * Menyimpan Master OPD ke cache lokal
 */
export function saveLocalMasterOPD(list: UnitKerjaOption[]): void {
  try {
    localStorage.setItem(OPD_STORAGE_CACHE_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn('Gagal menyimpan cache Master OPD:', e);
  }
}

/**
 * Mengambil daftar Master OPD dari Firestore (jika offline/quota, gunakan cache lokal atau default)
 */
export async function fetchMasterOPDFromFirestore(): Promise<UnitKerjaOption[]> {
  try {
    await initAuth();
    const snapshot = await getDocs(collection(db, MASTER_OPD_COLLECTION));
    if (!snapshot.empty) {
      const opds: UnitKerjaOption[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        opds.push({
          id: data.id || docSnap.id,
          name: data.name,
          category: data.category || 'Lainnya',
          totalPNSApprox: data.totalPNSApprox ? Number(data.totalPNSApprox) : undefined
        });
      });
      // Sort alphabetically by name
      opds.sort((a, b) => a.name.localeCompare(b.name, 'id'));
      saveLocalMasterOPD(opds);
      return opds;
    }

    // Jika koleksi master_opd di Firestore belum pernah diisi, gunakan cache atau inisialisasi
    const local = getLocalMasterOPD();
    try {
      await batchSaveMasterOPDToFirestore(local, false);
    } catch {
      // Ignore write failure on initial seed
    }
    return local;
  } catch (error) {
    if (!isQuotaOrNetworkError(error)) {
      console.warn('Error fetching master OPD from Firestore, using cache or fallback:', error);
    }
    return getLocalMasterOPD();
  }
}

/**
 * Injek / Simpan Batch Master Data OPD dari Excel langsung ke Firebase Firestore
 * @param opds List unit kerja hasil parse Excel
 * @param replaceAll Jika true, data OPD lama dihapus dan diganti penuh. Jika false, di-merge/append.
 */
export async function batchSaveMasterOPDToFirestore(
  opds: UnitKerjaOption[], 
  replaceAll: boolean = false
): Promise<{ success: boolean; count: number; updatedList: UnitKerjaOption[]; error?: string }> {
  // 1. Simpan ke local cache terlebih dahulu agar UI selalu instan
  let finalList: UnitKerjaOption[] = [];
  if (replaceAll) {
    finalList = [...opds];
  } else {
    const current = getLocalMasterOPD();
    const map = new Map<string, UnitKerjaOption>();
    current.forEach(o => map.set(o.id || o.name, o));
    opds.forEach(o => map.set(o.id || o.name, o));
    finalList = Array.from(map.values());
  }
  finalList.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  saveLocalMasterOPD(finalList);

  // 2. Simpan ke Firestore
  try {
    await initAuth();

    if (replaceAll) {
      try {
        const oldSnapshot = await getDocs(collection(db, MASTER_OPD_COLLECTION));
        const deleteBatch = writeBatch(db);
        oldSnapshot.forEach((d) => {
          deleteBatch.delete(d.ref);
        });
        await deleteBatch.commit();
      } catch (delErr) {
        console.warn('Notice clearing old OPD batch in Firestore:', delErr);
      }
    }

    // Batch insert data baru
    const chunkSize = 400;
    for (let i = 0; i < opds.length; i += chunkSize) {
      const chunk = opds.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const safeId = (item.id || item.name)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '_')
          .slice(0, 50);
        const docRef = doc(db, MASTER_OPD_COLLECTION, safeId);
        batch.set(docRef, {
          id: safeId,
          name: item.name.trim(),
          category: item.category || 'Lainnya',
          totalPNSApprox: item.totalPNSApprox || null,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }
      await batch.commit();
    }

    return { success: true, count: opds.length, updatedList: finalList };
  } catch (err: unknown) {
    if (!isQuotaOrNetworkError(err)) {
      console.warn('Error saving master OPD to Firestore (saved in local cache):', err);
    }
    return { 
      success: true, 
      count: opds.length, 
      updatedList: finalList 
    };
  }
}

/**
 * Menghapus 1 OPD dari Master Database
 */
export async function deleteMasterOPDFromFirestore(opdId: string): Promise<{ success: boolean; updatedList: UnitKerjaOption[] }> {
  // 1. Hapus dari cache lokal
  const current = getLocalMasterOPD();
  const updatedList = current.filter(item => item.id !== opdId && item.name !== opdId);
  saveLocalMasterOPD(updatedList);

  // 2. Hapus dari Firestore
  try {
    await initAuth();
    await deleteDoc(doc(db, MASTER_OPD_COLLECTION, opdId));
  } catch (err) {
    if (!isQuotaOrNetworkError(err)) {
      console.warn('Notice deleting OPD from Firestore (deleted locally):', err);
    }
  }
  return { success: true, updatedList };
}

/**
 * Mengubah / memperbarui nama & data Perangkat Daerah (OPD) di Master Database Firestore
 */
export async function updateMasterOPDInFirestore(
  opdId: string, 
  data: { 
    name: string; 
    category?: UnitKerjaOption['category']; 
    totalPNSApprox?: number;
    oldName?: string;
  }
): Promise<{ success: boolean; updatedList: UnitKerjaOption[]; error?: string }> {
  const cleanName = data.name.trim();
  const currentList = getLocalMasterOPD();
  
  // 1. Update di list lokal
  let matched = false;
  const updatedList = currentList.map(item => {
    const isTarget = 
      item.id === opdId || 
      (data.oldName && item.name.toLowerCase() === data.oldName.toLowerCase()) ||
      item.name.toLowerCase() === cleanName.toLowerCase();
    
    if (isTarget) {
      matched = true;
      return {
        ...item,
        id: item.id || opdId,
        name: cleanName,
        category: data.category || item.category || 'Lainnya',
        totalPNSApprox: data.totalPNSApprox !== undefined && !isNaN(data.totalPNSApprox) ? Number(data.totalPNSApprox) : item.totalPNSApprox
      };
    }
    return item;
  });

  if (!matched) {
    updatedList.push({
      id: opdId,
      name: cleanName,
      category: data.category || 'Lainnya',
      totalPNSApprox: data.totalPNSApprox !== undefined && !isNaN(data.totalPNSApprox) ? Number(data.totalPNSApprox) : undefined
    });
  }

  updatedList.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  saveLocalMasterOPD(updatedList);

  // 2. Jika nama berubah, perbarui juga riwayat respon survei lokal
  if (data.oldName && data.oldName.trim() !== cleanName) {
    try {
      const RESP_KEY = 'samarinda_talent_survey_responses_v1';
      const rawResp = localStorage.getItem(RESP_KEY);
      if (rawResp) {
        const responses = JSON.parse(rawResp);
        if (Array.isArray(responses)) {
          let hasChange = false;
          const updatedResp = responses.map(r => {
            if (r.unitKerja === data.oldName) {
              hasChange = true;
              return { ...r, unitKerja: cleanName };
            }
            return r;
          });
          if (hasChange) {
            localStorage.setItem(RESP_KEY, JSON.stringify(updatedResp));
          }
        }
      }
    } catch (respErr) {
      console.warn('Error updating OPD in responses cache:', respErr);
    }
  }

  // 3. Simpan ke Firestore
  try {
    await initAuth();
    const docRef = doc(db, MASTER_OPD_COLLECTION, opdId);
    await setDoc(docRef, {
      id: opdId,
      name: cleanName,
      category: data.category || 'Lainnya',
      totalPNSApprox: data.totalPNSApprox !== undefined && !isNaN(data.totalPNSApprox) ? Number(data.totalPNSApprox) : null,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return { success: true, updatedList };
  } catch (err: unknown) {
    if (!isQuotaOrNetworkError(err)) {
      console.warn('Notice saving updated OPD to Firestore (saved in local master):', err);
    }
    return { 
      success: true, 
      updatedList 
    };
  }
}

/**
 * Real-time listener untuk Master OPD
 */
export function subscribeToMasterOPD(onData: (opds: UnitKerjaOption[]) => void): () => void {
  try {
    const colRef = collection(db, MASTER_OPD_COLLECTION);
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      if (snapshot.empty) {
        onData(SAMARINDA_OPD_LIST);
        return;
      }
      const list: UnitKerjaOption[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        list.push({
          id: data.id || d.id,
          name: data.name,
          category: data.category || 'Lainnya',
          totalPNSApprox: data.totalPNSApprox ? Number(data.totalPNSApprox) : undefined
        });
      });
      list.sort((a, b) => a.name.localeCompare(b.name, 'id'));
      localStorage.setItem(OPD_STORAGE_CACHE_KEY, JSON.stringify(list));
      onData(list);
    }, (error) => {
      if (!isQuotaOrNetworkError(error)) {
        console.warn('Master OPD snapshot notice:', error);
      }
    });
    return unsubscribe;
  } catch (err) {
    if (!isQuotaOrNetworkError(err)) {
      console.warn('Error setting up OPD listener:', err);
    }
    return () => {};
  }
}

/**
 * Normalisasi data respon survei dari dokumen Firestore apapun ke interface SurveyResponse
 */
export function normalizeSurveyResponse(raw: any, docId: string): SurveyResponse | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || docId || `resp-${Date.now()}`);

  // Jangan sertakan data dummy resp-init jika kita mencari data real
  const unitKerja = String(raw.unitKerja || raw.unit_kerja || raw.opd || raw.nama_opd || 'Lainnya').trim();
  const nama = String(raw.nama || raw.namaLengkap || raw.nama_lengkap || '').trim();
  const nip = String(raw.nip || '').trim();
  const jabatan = String(raw.jabatan || raw.posisi || '').trim();
  const jenjangJabatan = String(raw.jenjangJabatan || raw.jenjang_jabatan || raw.jenjang || 'Pelaksana').trim();

  // Parse answers map
  const answers: Record<string, ScoreScale> = {};
  const rawAnswers = raw.answers || raw.jawaban || raw;
  if (typeof rawAnswers === 'object' && rawAnswers !== null) {
    for (let i = 1; i <= 15; i++) {
      const qKey = `q${i}`;
      const val = rawAnswers[qKey] ?? rawAnswers[`p${i}`] ?? rawAnswers[`P${i}`] ?? rawAnswers[String(i)];
      if (val !== undefined && val !== null && !isNaN(Number(val))) {
        answers[qKey] = Math.max(1, Math.min(5, Math.round(Number(val)))) as ScoreScale;
      }
    }
  }

  // Hitung skor jika belum terhitung
  const questionKeys = Object.keys(answers);
  let totalScore = Number(raw.totalScore || raw.total_score || 0);
  if (totalScore === 0 && questionKeys.length > 0) {
    totalScore = questionKeys.reduce((acc, k) => acc + (answers[k] || 0), 0);
  }

  let averageScore = Number(raw.averageScore || raw.average_score || raw.rerata || 0);
  if (averageScore === 0 && questionKeys.length > 0) {
    averageScore = Number((totalScore / questionKeys.length).toFixed(2));
  }

  const categoryInfo = getCategoryFromScore(averageScore || 3);
  const understandingCategory = raw.understandingCategory || raw.kategori || categoryInfo.level;

  let submittedAt = raw.submittedAt || raw.created_at || raw.createdAt || raw.timestamp;
  if (!submittedAt) {
    submittedAt = new Date().toISOString();
  } else if (typeof submittedAt === 'object' && submittedAt !== null && 'toDate' in submittedAt) {
    // Firestore Timestamp object
    try {
      submittedAt = (submittedAt as { toDate: () => Date }).toDate().toISOString();
    } catch {
      submittedAt = new Date().toISOString();
    }
  }

  return {
    id,
    unitKerja,
    nama,
    nip,
    jabatan,
    jenjangJabatan,
    answers,
    totalScore,
    averageScore,
    understandingCategory,
    submittedAt: String(submittedAt),
    saranMasukan: raw.saranMasukan || raw.saran_masukan || raw.saran || raw.catatan || undefined
  };
}

/**
 * Menyimpan data respon survei langsung ke Firebase Firestore Cloud Database (kedua instance)
 */
export async function saveResponseToFirestore(response: SurveyResponse): Promise<boolean> {
  try {
    await initAuth();
    const cleanData = JSON.parse(JSON.stringify({
      ...response,
      submittedAt: response.submittedAt || new Date().toISOString()
    }));

    const instances = getDbInstances();
    let savedAny = false;

    for (const dbInst of instances) {
      try {
        const docRef = doc(dbInst, RESPONSES_COLLECTION, response.id);
        await setDoc(docRef, cleanData, { merge: true });
        savedAny = true;
      } catch (err) {
        if (!isQuotaOrNetworkError(err)) {
          console.warn('Notice saving to db instance:', err);
        }
      }
    }
    return savedAny;
  } catch (error) {
    if (!isQuotaOrNetworkError(error)) {
      console.warn('Notice saving response to Firestore (saved locally):', error);
    }
    return false;
  }
}

/**
 * Mengambil seluruh respon survei REAL dari Firebase Firestore
 * Mendukung pembacaan dari custom named database dan default database serta multi-koleksi
 */
export async function fetchResponsesFromFirestore(): Promise<SurveyResponse[]> {
  const map = new Map<string, SurveyResponse>();
  const instances = getDbInstances();
  // Scan all standard Firestore collection names where survey responses could be stored
  const collectionsToCheck = [
    RESPONSES_COLLECTION, 
    'responses', 
    'surveys', 
    'survey_submissions', 
    'surveyResponses', 
    'survei_talenta', 
    'data_survei',
    'submissions'
  ];

  await initAuth();

  for (const dbInst of instances) {
    for (const colName of collectionsToCheck) {
      try {
        let snapshot;
        try {
          const q = query(collection(dbInst, colName), orderBy('submittedAt', 'desc'));
          snapshot = await getDocs(q);
        } catch {
          // Unordered fallback
          snapshot = await getDocs(collection(dbInst, colName));
        }

        if (snapshot && !snapshot.empty) {
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const normalized = normalizeSurveyResponse(data, docSnap.id);
            if (normalized) {
              map.set(normalized.id, normalized);
            }
          });
        }
      } catch (colErr) {
        if (!isQuotaOrNetworkError(colErr)) {
          console.warn(`Query ${colName} notice:`, colErr);
        }
      }
    }
  }

  const results = Array.from(map.values()).sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );

  return results;
}

/**
 * Menghapus dokumen respon tertentu dari Firestore
 */
export async function deleteResponseFromFirestore(id: string): Promise<void> {
  try {
    await initAuth();
    const instances = getDbInstances();
    for (const dbInst of instances) {
      try {
        await deleteDoc(doc(dbInst, RESPONSES_COLLECTION, id));
      } catch {}
    }
  } catch (error) {
    if (!isQuotaOrNetworkError(error)) {
      console.warn('Notice deleting response from Firestore (deleted locally):', error);
    }
  }
}

/**
 * Menghapus seluruh dokumen survei dari Firestore
 */
export async function clearAllResponsesFromFirestore(): Promise<void> {
  try {
    await initAuth();
    const instances = getDbInstances();
    for (const dbInst of instances) {
      try {
        const snapshot = await getDocs(collection(dbInst, RESPONSES_COLLECTION));
        const batch = writeBatch(dbInst);
        snapshot.forEach((docSnap) => {
          batch.delete(docSnap.ref);
        });
        await batch.commit();
      } catch {}
    }
  } catch (error) {
    if (!isQuotaOrNetworkError(error)) {
      console.warn('Notice clearing all responses from Firestore:', error);
    }
  }
}

/**
 * Memasukkan banyak data (Batch / Seeding) ke Firestore
 */
export async function batchSaveResponsesToFirestore(responses: SurveyResponse[]): Promise<number> {
  try {
    await initAuth();
    const instances = getDbInstances();
    for (const dbInst of instances) {
      try {
        const batch = writeBatch(dbInst);
        for (const resp of responses) {
          const docRef = doc(dbInst, RESPONSES_COLLECTION, resp.id);
          const cleanData = JSON.parse(JSON.stringify(resp));
          batch.set(docRef, cleanData, { merge: true });
        }
        await batch.commit();
      } catch {}
    }
    return responses.length;
  } catch (error) {
    if (!isQuotaOrNetworkError(error)) {
      console.warn('Notice batch saving responses to Firestore (cached locally):', error);
    }
    return responses.length;
  }
}

/**
 * Real-time listener: data otomatis terupdate di semua layar admin jika ada ASN yang mengisi
 */
export function subscribeToSurveyResponses(onData: (responses: SurveyResponse[]) => void): () => void {
  const unsubs: (() => void)[] = [];
  const map = new Map<string, SurveyResponse>();

  const emit = () => {
    const list = Array.from(map.values()).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
    if (list.length > 0) {
      onData(list);
    }
  };

  try {
    const instances = getDbInstances();
    for (const dbInst of instances) {
      try {
        const colRef = collection(dbInst, RESPONSES_COLLECTION);
        const unsubscribe = onSnapshot(colRef, (snapshot) => {
          snapshot.forEach((docSnap) => {
            const normalized = normalizeSurveyResponse(docSnap.data(), docSnap.id);
            if (normalized) {
              map.set(normalized.id, normalized);
            }
          });
          emit();
        }, (error) => {
          if (!isQuotaOrNetworkError(error)) {
            console.warn('Firestore survey snapshot notice:', error);
          }
        });
        unsubs.push(unsubscribe);
      } catch {}
    }
  } catch (err) {
    if (!isQuotaOrNetworkError(err)) {
      console.warn('Error setting up snapshot listener:', err);
    }
  }

  return () => {
    unsubs.forEach(fn => {
      try { fn(); } catch {}
    });
  };
}
