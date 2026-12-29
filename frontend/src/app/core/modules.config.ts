import { ModuleDef, ModuleKey, Option } from './models';

export const EMPLOYEE_STATUS: Option[] = [
  { value: 'ACTIVE', label: 'Actif', tone: 'ok' },
  { value: 'ON_LEAVE', label: 'En congé', tone: 'warn' },
  { value: 'INACTIVE', label: 'Inactif', tone: 'muted' }
];
export const TRAINING_STATUS: Option[] = [
  { value: 'PLANNED', label: 'Planifiée', tone: 'info' },
  { value: 'IN_PROGRESS', label: 'En cours', tone: 'warn' },
  { value: 'COMPLETED', label: 'Terminée', tone: 'ok' },
  { value: 'CANCELLED', label: 'Annulée', tone: 'bad' }
];
export const ENROLLMENT_STATUS: Option[] = [
  { value: 'PENDING', label: 'En attente', tone: 'warn' },
  { value: 'APPROVED', label: 'Validée', tone: 'info' },
  { value: 'COMPLETED', label: 'Terminée', tone: 'ok' },
  { value: 'REJECTED', label: 'Refusée', tone: 'bad' },
  { value: 'CANCELLED', label: 'Annulée', tone: 'muted' }
];
export const ATTENDANCE_STATUS: Option[] = [
  { value: 'PRESENT', label: 'Présent', tone: 'ok' },
  { value: 'LATE', label: 'En retard', tone: 'warn' },
  { value: 'EXCUSED', label: 'Excusé', tone: 'info' },
  { value: 'ABSENT', label: 'Absent', tone: 'bad' }
];
export const CERTIFICATE_STATUS: Option[] = [
  { value: 'ISSUED', label: 'Délivré', tone: 'ok' },
  { value: 'REVOKED', label: 'Révoqué', tone: 'bad' }
];
export const LEVELS: Option[] = [0, 1, 2, 3, 4, 5].map(n => ({
  value: String(n),
  label: ['0 · Aucune', '1 · Débutant', '2 · Élémentaire', '3 · Intermédiaire', '4 · Avancé', '5 · Expert'][n]
}));

/** Libellés français des statuts, tous modules confondus (tableau de bord, exports). */
export const STATUS_LABELS: Record<string, string> = Object.fromEntries(
  [...EMPLOYEE_STATUS, ...TRAINING_STATUS, ...ENROLLMENT_STATUS, ...ATTENDANCE_STATUS, ...CERTIFICATE_STATUS]
    .map(o => [o.value, o.label])
);

export const MODULES: Record<ModuleKey, ModuleDef> = {
  employees: {
    key: 'employees', title: 'Collaborateurs', singular: 'collaborateur', article: 'le', icon: '♙',
    description: 'Fiches des collaborateurs de l\'entreprise.',
    deleteWarning: 'La suppression est refusée tant que le collaborateur a des inscriptions, évaluations ou certificats.',
    fields: [
      { key: 'firstName', label: 'Prénom', type: 'text', required: true, maxlength: 80 },
      { key: 'lastName', label: 'Nom', type: 'text', required: true, maxlength: 80 },
      { key: 'email', label: 'E-mail', type: 'email', required: true, maxlength: 150 },
      { key: 'department', label: 'Département', type: 'text', maxlength: 100 },
      { key: 'position', label: 'Poste', type: 'text', maxlength: 100 },
      { key: 'phone', label: 'Téléphone', type: 'tel', maxlength: 25, placeholder: '+216 20 000 000' },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: EMPLOYEE_STATUS }
    ],
    columns: [
      { key: 'firstName', label: 'Prénom' },
      { key: 'lastName', label: 'Nom' },
      { key: 'email', label: 'E-mail' },
      { key: 'department', label: 'Département' },
      { key: 'position', label: 'Poste' },
      { key: 'status', label: 'Statut', kind: 'status', options: EMPLOYEE_STATUS }
    ]
  },
  skills: {
    key: 'skills', title: 'Compétences', singular: 'compétence', article: 'la', icon: '✦',
    description: 'Référentiel des compétences à suivre.',
    deleteWarning: 'La suppression est refusée tant que la compétence est utilisée dans des évaluations.',
    fields: [
      { key: 'name', label: 'Nom de la compétence', type: 'text', required: true, maxlength: 100 },
      { key: 'category', label: 'Catégorie', type: 'text', maxlength: 100, placeholder: 'Technique, Management...' },
      { key: 'description', label: 'Description', type: 'textarea', maxlength: 1000 }
    ],
    columns: [
      { key: 'name', label: 'Compétence' },
      { key: 'category', label: 'Catégorie' },
      { key: 'description', label: 'Description' }
    ]
  },
  trainings: {
    key: 'trainings', title: 'Formations', singular: 'formation', article: 'la', icon: '▣',
    description: 'Sessions de formation, dates, capacité et coût.',
    dateRange: ['startDate', 'endDate'],
    deleteWarning: 'La suppression est refusée tant que la formation a des inscriptions ou des certificats.',
    fields: [
      { key: 'title', label: 'Intitulé', type: 'text', required: true, maxlength: 150 },
      { key: 'provider', label: 'Organisme', type: 'text', maxlength: 120 },
      { key: 'location', label: 'Lieu', type: 'text', maxlength: 120 },
      { key: 'startDate', label: 'Date de début', type: 'date' },
      { key: 'endDate', label: 'Date de fin', type: 'date' },
      { key: 'capacity', label: 'Places', type: 'number', min: 1, max: 1000, step: 1, required: true },
      { key: 'cost', label: 'Coût (DT)', type: 'number', min: 0, step: 0.001 },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: TRAINING_STATUS },
      { key: 'description', label: 'Description', type: 'textarea', maxlength: 2000 }
    ],
    columns: [
      { key: 'title', label: 'Formation' },
      { key: 'provider', label: 'Organisme' },
      { key: 'startDate', label: 'Début', kind: 'date' },
      { key: 'endDate', label: 'Fin', kind: 'date' },
      { key: 'capacity', label: 'Places', kind: 'number' },
      { key: 'cost', label: 'Coût', kind: 'money' },
      { key: 'status', label: 'Statut', kind: 'status', options: TRAINING_STATUS }
    ]
  },
  evaluations: {
    key: 'evaluations', title: 'Évaluations', singular: 'évaluation', article: 'l\'', icon: '◉',
    description: 'Niveau de chaque collaborateur sur chaque compétence (0 à 5).',
    fields: [
      { key: 'employeeId', label: 'Collaborateur', type: 'ref', ref: 'employees', required: true },
      { key: 'skillId', label: 'Compétence', type: 'ref', ref: 'skills', required: true },
      { key: 'level', label: 'Niveau actuel', type: 'select', required: true, options: LEVELS },
      { key: 'targetLevel', label: 'Niveau cible', type: 'select', options: LEVELS },
      { key: 'evaluatedAt', label: 'Date d\'évaluation', type: 'date' },
      { key: 'comment', label: 'Commentaire', type: 'textarea', maxlength: 1000 }
    ],
    columns: [
      { key: 'employeeId', label: 'Collaborateur', kind: 'ref', ref: 'employees' },
      { key: 'skillId', label: 'Compétence', kind: 'ref', ref: 'skills' },
      { key: 'level', label: 'Niveau', kind: 'level' },
      { key: 'targetLevel', label: 'Cible', kind: 'level' },
      { key: 'evaluatedAt', label: 'Date', kind: 'date' }
    ]
  },
  enrollments: {
    key: 'enrollments', title: 'Inscriptions', singular: 'inscription', article: 'l\'', icon: '☷',
    description: 'Inscriptions des collaborateurs aux formations.',
    deleteWarning: 'La suppression est refusée tant que l\'inscription a des présences enregistrées.',
    fields: [
      { key: 'employeeId', label: 'Collaborateur', type: 'ref', ref: 'employees', required: true },
      { key: 'trainingId', label: 'Formation', type: 'ref', ref: 'trainings', required: true },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: ENROLLMENT_STATUS,
        help: 'Une formation complète refuse les nouvelles inscriptions en attente, validées ou terminées.' }
    ],
    columns: [
      { key: 'employeeId', label: 'Collaborateur', kind: 'ref', ref: 'employees' },
      { key: 'trainingId', label: 'Formation', kind: 'ref', ref: 'trainings' },
      { key: 'enrolledAt', label: 'Inscrit le', kind: 'date' },
      { key: 'status', label: 'Statut', kind: 'status', options: ENROLLMENT_STATUS }
    ]
  },
  attendances: {
    key: 'attendances', title: 'Présences', singular: 'présence', article: 'la', icon: '✓',
    description: 'Suivi des présences par séance de formation.',
    fields: [
      { key: 'enrollmentId', label: 'Inscription', type: 'ref', ref: 'enrollments', required: true },
      { key: 'sessionDate', label: 'Date de la séance', type: 'date', required: true },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: ATTENDANCE_STATUS },
      { key: 'comment', label: 'Commentaire', type: 'textarea', maxlength: 500 }
    ],
    columns: [
      { key: 'enrollmentId', label: 'Inscription', kind: 'ref', ref: 'enrollments' },
      { key: 'sessionDate', label: 'Séance', kind: 'date' },
      { key: 'status', label: 'Statut', kind: 'status', options: ATTENDANCE_STATUS },
      { key: 'comment', label: 'Commentaire' }
    ]
  },
  certificates: {
    key: 'certificates', title: 'Certificats', singular: 'certificat', article: 'le', icon: '♧',
    description: 'Certificats délivrés après une formation.',
    fields: [
      { key: 'employeeId', label: 'Collaborateur', type: 'ref', ref: 'employees', required: true },
      { key: 'trainingId', label: 'Formation', type: 'ref', ref: 'trainings', required: true },
      { key: 'certificateNumber', label: 'Numéro', type: 'text', maxlength: 50,
        help: 'Laissez vide : un numéro unique est généré automatiquement.' },
      { key: 'issuedAt', label: 'Date de délivrance', type: 'date' },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: CERTIFICATE_STATUS }
    ],
    columns: [
      { key: 'certificateNumber', label: 'Numéro' },
      { key: 'employeeId', label: 'Collaborateur', kind: 'ref', ref: 'employees' },
      { key: 'trainingId', label: 'Formation', kind: 'ref', ref: 'trainings' },
      { key: 'issuedAt', label: 'Délivré le', kind: 'date' },
      { key: 'status', label: 'Statut', kind: 'status', options: CERTIFICATE_STATUS }
    ]
  }
};

export const MODULE_KEYS = Object.keys(MODULES) as ModuleKey[];

export function isModuleKey(value: string | null): value is ModuleKey {
  return value !== null && Object.prototype.hasOwnProperty.call(MODULES, value);
}
