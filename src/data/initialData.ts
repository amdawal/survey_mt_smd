import { SurveyResponse, ScoreScale } from '../types';
import { SURVEY_QUESTIONS, getCategoryFromScore } from './constants';

// Deterministic pseudo-random number generator to ensure consistent initial data
function pseudoRandom(seed: number): number {
  const x = Math.sin(seed++) * 10000;
  return x - Math.floor(x);
}

function generateRealisticAnswer(
  qIndex: number, 
  tendency: 'high' | 'medium' | 'low',
  seedIndex: number
): ScoreScale {
  // q2 (P3 - Posisi pribadi), q7 (P7 - Feedback), q8 (P8 - IDP), q11 (P11 - Kanal) historically tend to have gaps
  const isDifficultQuestion = [2, 6, 7, 10].includes(qIndex); // P3, P7, P8, P11
  const isEasyQuestion = [0, 3, 4].includes(qIndex); // P1 (Tujuan), P4 (Kinerja), P5 (Potensi)

  let base = 3;
  if (tendency === 'high') base = 4.3;
  if (tendency === 'medium') base = 3.2;
  if (tendency === 'low') base = 2.4;

  if (isDifficultQuestion) base -= 0.6;
  if (isEasyQuestion) base += 0.4;

  const rand = (pseudoRandom(seedIndex * 13 + qIndex * 7) - 0.5) * 1.5;
  const score = Math.round(base + rand);
  const clamped = Math.max(1, Math.min(5, score)) as ScoreScale;
  return clamped;
}

const sampleASNProfiles = [
  // BKPSDM (High understanding)
  { unit: 'Badan Kepegawaian dan Pengembangan Sumber Daya Manusia (BKPSDM)', tendency: 'high' as const, count: 12 },
  // Bappeda (High understanding)
  { unit: 'Badan Perencanaan Pembangunan Daerah, Penelitian dan Pengembangan (Bappedalitbang)', tendency: 'high' as const, count: 8 },
  // Diskominfo (High-Medium understanding)
  { unit: 'Dinas Komunikasi dan Informatika (Diskominfo)', tendency: 'high' as const, count: 7 },
  // BPKAD
  { unit: 'Badan Pengelolaan Keuangan dan Aset Daerah (BPKAD)', tendency: 'medium' as const, count: 6 },
  // Inspektorat
  { unit: 'Inspektorat Daerah Kota Samarinda', tendency: 'high' as const, count: 5 },
  // DPMPTSP
  { unit: 'Dinas Penanaman Modal dan PTSP (DPMPTSP)', tendency: 'medium' as const, count: 7 },
  // Disdikbud (Large group, varied)
  { unit: 'Dinas Pendidikan dan Kebudayaan (Disdikbud)', tendency: 'medium' as const, count: 14 },
  // Dinkes (Large group)
  { unit: 'Dinas Kesehatan (Dinkes)', tendency: 'medium' as const, count: 12 },
  // RSUD IA Moeis
  { unit: 'RSUD Inche Abdoel Moeis Samarinda', tendency: 'medium' as const, count: 8 },
  // Satpol PP
  { unit: 'Satuan Polisi Pamong Praja (Satpol PP)', tendency: 'low' as const, count: 6 },
  // DLH
  { unit: 'Dinas Lingkungan Hidup (DLH)', tendency: 'medium' as const, count: 5 },
  // Dishub
  { unit: 'Dinas Perhubungan (Dishub)', tendency: 'low' as const, count: 5 },
  // DPUPR
  { unit: 'Dinas Pekerjaan Umum dan Penataan Ruang (DPUPR)', tendency: 'medium' as const, count: 6 },
  // Kecamatan Samarinda Ulu
  { unit: 'Kecamatan Samarinda Ulu', tendency: 'medium' as const, count: 4 },
  // Kecamatan Samarinda Kota
  { unit: 'Kecamatan Samarinda Kota', tendency: 'medium' as const, count: 4 },
  // Kecamatan Sungai Kunjang
  { unit: 'Kecamatan Sungai Kunjang', tendency: 'low' as const, count: 4 },
  // Kecamatan Palaran
  { unit: 'Kecamatan Palaran', tendency: 'low' as const, count: 4 },
  // Setda
  { unit: 'Sekretariat Daerah Kota Samarinda (Setda)', tendency: 'high' as const, count: 8 },
];

const sampleNames = [
  'Ahmad Fauzi, S.STP', 'Siti Rahmawaty, S.E.', 'Bambang Sudibyo, M.Si.', 'Dewi Anggraini, S.Kom.',
  'H. Hendra Pratama, S.Sos.', 'Rina Melati, S.AP.', 'Dr. M. Ikhsan, Sp.A.', 'Rahmat Hidayat, S.T.',
  'Sri Wahyuni, M.Pd.', 'Muhammad Yusuf, S.H.', 'Nurul Hidayati, S.Tr.Keb.', 'Wahyu Nurrohman, S.E.',
  'Agus Salim, S.IP.', 'Ratna Juwita, S.Gz.', 'Danang Prasetyo, S.Kom.', 'Fitria Agustina, S.Psi.',
  'Andi Nurlela, S.Sos.', 'Tri Purnomo, S.T.', 'Yuliana Sari, S.E.', 'Eko Supriyanto, S.Pd.'
];

const samplePositions = [
  'Pranata Komputer Ahli Muda', 'Analis SDM Aparatur Ahli Pertama', 'Kepala Sub Bagian Umum & Kepegawaian',
  'Analis Kebijakan Ahli Muda', 'Perencana Ahli Pertama', 'Auditor Ahli Muda', 'Pengadministrasi Umum',
  'Pengelola Gaji dan Keuangan', 'Pamong Praja Ahli Pertama', 'Dokter Ahli Muda', 'Arsiparis Ahli Pertama'
];

export function getInitialResponses(): SurveyResponse[] {
  const responses: SurveyResponse[] = [];
  let idCounter = 1;

  // Generate for past 2 weeks
  const now = new Date('2026-08-20T10:00:00Z');

  sampleASNProfiles.forEach(profile => {
    for (let i = 0; i < profile.count; i++) {
      const answers: { [key: string]: ScoreScale } = {};
      let total = 0;

      SURVEY_QUESTIONS.forEach((q, qIndex) => {
        const score = generateRealisticAnswer(qIndex, profile.tendency, idCounter);
        answers[q.id] = score;
        total += score;
      });

      const avg = Number((total / SURVEY_QUESTIONS.length).toFixed(2));
      const categoryInfo = getCategoryFromScore(avg);

      const daysAgo = Math.floor(pseudoRandom(idCounter * 17) * 14);
      const hoursAgo = Math.floor(pseudoRandom(idCounter * 23) * 24);
      const date = new Date(now.getTime() - (daysAgo * 86400000 + hoursAgo * 3600000));

      const name = sampleNames[Math.floor(pseudoRandom(idCounter * 29) * sampleNames.length)] + (i > 0 ? ` (${i + 1})` : '');
      const position = samplePositions[Math.floor(pseudoRandom(idCounter * 31) * samplePositions.length)];

      responses.push({
        id: `resp-init-${idCounter.toString().padStart(3, '0')}`,
        submittedAt: date.toISOString(),
        unitKerja: profile.unit,
        nama: name,
        nip: `198${Math.floor(pseudoRandom(idCounter * 7) * 10 + 80)}0${Math.floor(pseudoRandom(idCounter * 11) * 9 + 1)}15200${Math.floor(pseudoRandom(idCounter * 5) * 9 + 1)}100${idCounter}`,
        jabatan: position,
        jenjangJabatan: position.includes('Muda') ? 'Fungsional' : (position.includes('Kepala') ? 'Pengawas' : (position.includes('Pengadministrasi') ? 'Pelaksana' : 'Fungsional')),
        answers,
        totalScore: total,
        averageScore: avg,
        understandingCategory: categoryInfo.level,
        saranMasukan: i % 3 === 0 ? 'Mohon diadakan sosialisasi langsung dan bimbingan teknis mengenai cara mengetahui posisi 9-Box serta pengisian IDP di lingkungan OPD kami.' : undefined
      });

      idCounter++;
    }
  });

  return responses;
}
