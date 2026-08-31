export interface SurveyQuestion {
  id: string;
  code: string;
  category: 'Dasar' | 'Talent Box' | 'Penilaian' | 'Pengembangan' | 'Karier & Konsultasi';
  text: string;
  description?: string;
  keyAspect: string;
}

export type ScoreScale = 1 | 2 | 3 | 4 | 5;

export interface ScaleDefinition {
  value: ScoreScale;
  label: string;
  description: string;
  color: string;
  badgeBg: string;
  badgeText: string;
}

export interface SurveyResponse {
  id: string;
  submittedAt: string; // ISO string
  unitKerja: string;
  nama?: string;
  nip?: string;
  jabatan?: string;
  golonganRuang?: string;
  jenjangJabatan?: 'JPT' | 'Administrator' | 'Pengawas' | 'Fungsional' | 'Pelaksana' | string;
  answers: {
    [questionId: string]: ScoreScale;
  };
  totalScore?: number;
  averageScore: number;
  understandingCategory: 'Sangat Rendah' | 'Rendah' | 'Cukup' | 'Tinggi' | 'Sangat Tinggi';
  saranMasukan?: string;
  saran?: string;
}

export interface UnitKerjaOption {
  id: string;
  name: string;
  category: 'Sekretariat' | 'Dinas' | 'Badan' | 'Inspektorat' | 'Kecamatan' | 'RSUD' | 'Satuan' | 'Lainnya';
  totalPNSApprox?: number;
}

export interface UnitKerjaStats {
  unitName: string;
  category: string;
  totalRespondents: number;
  averageScore: number;
  indexPercentage: number;
  categoryLevel: string;
  questionAverages: { [questionId: string]: number };
  scoreDistribution: { [key in ScoreScale]: number };
  highestAspect: { questionText: string; score: number };
  lowestAspect: { questionText: string; score: number };
}

export interface SheetConfig {
  webhookUrl: string;
  sheetId?: string;
  lastSyncedAt?: string;
  autoSync: boolean;
  isConnected: boolean;
}
