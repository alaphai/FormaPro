export type Role = 'ADMIN' | 'MANAGER' | 'EMPLOYEE';
export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'muted';

export interface Session {
  token: string;
  email: string;
  fullName: string;
  roles: Role[];
}

export interface Option {
  value: string;
  label: string;
  tone?: Tone;
}

export type ModuleKey =
  | 'employees' | 'skills' | 'trainings' | 'evaluations'
  | 'enrollments' | 'attendances' | 'certificates';

export type FieldType = 'text' | 'email' | 'tel' | 'textarea' | 'number' | 'date' | 'select' | 'ref';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: Option[];
  ref?: ModuleKey;
  min?: number;
  max?: number;
  step?: number;
  maxlength?: number;
  placeholder?: string;
  help?: string;
}

export type ColumnKind = 'text' | 'date' | 'status' | 'ref' | 'number' | 'money' | 'level';

export interface ColumnDef {
  key: string;
  label: string;
  kind?: ColumnKind;
  ref?: ModuleKey;
  options?: Option[];
}

export interface ModuleDef {
  key: ModuleKey;
  title: string;
  singular: string;
  article: string;
  icon: string;
  description: string;
  fields: FieldDef[];
  columns: ColumnDef[];
  /** Champs date « début » et « fin » dont l'ordre doit être respecté. */
  dateRange?: [string, string];
  deleteWarning?: string;
}

export type Row = Record<string, any> & { id: string };

export interface UserAccount {
  id: string;
  email: string;
  fullName: string | null;
  roles: Role[];
  enabled: boolean;
  createdAt: string | null;
  lastLoginAt: string | null;
}

export interface DashboardStats {
  employees: number;
  skills: number;
  trainings: number;
  evaluations: number;
  enrollments: number;
  attendances: number;
  certificates: number;
  upcomingTrainings: number;
  activeEmployees: number;
  issuedCertificates: number;
  completionRate: number;
  employeesByDepartment: Record<string, number>;
  trainingsByStatus: Record<string, number>;
  enrollmentsByStatus: Record<string, number>;
  nextTrainings: Row[];
  skillGaps: { skill: string; employees: number; averageGap: number }[];
}
