/** Role groups mirrored from backend core/roles.py. They only decide what is shown; the API enforces access. */
import type { User } from '../session/types';

export const ADMINS = ['super_admin', 'principal', 'admin'];
export const ACADEMIC = [...ADMINS, 'academic_coordinator'];
export const FINANCE = [...ADMINS, 'accountant'];
export const HR = [...ADMINS, 'hr_manager'];
export const LIBRARY = [...ADMINS, 'librarian'];
export const TEACHING = [...ACADEMIC, 'teacher'];
export const EXAM = [...ACADEMIC, 'exam_controller'];

export const hasRole = (user: User, roles: string[]) =>
  !!user.is_superuser || user.role === 'super_admin' || roles.includes(user.role);
export const isFamily = (user: User) => user.role === 'student' || user.role === 'parent';
