import { ActionItem, AuthUser } from './types';

const DEPT_ALIAS_GROUPS: string[][] = [
  ['mechanical', 'mech', 'maintenance', 'maint'],
  ['electrical', 'elec'],
  ['instrumentation', 'instrument', 'inst', 'i&c'],
  ['utilities', 'utility', 'util'],
  ['production', 'prod'],
  ['process qa', 'qa', 'quality'],
  ['ehs / safety', 'ehs', 'safety'],
];

/**
 * Case-insensitive department comparison with common plant department aliases
 * (e.g., Mechanical <-> Maintenance, Instrument <-> Instrumentation).
 */
export function departmentsMatch(deptA?: string | null, deptB?: string | null): boolean {
  const a = (deptA || '').trim().toLowerCase();
  const b = (deptB || '').trim().toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;
  return DEPT_ALIAS_GROUPS.some((grp) => grp.includes(a) && grp.includes(b));
}

/**
 * Engineering role users are strictly scoped to their own department only.
 */
export function isEngineeringScopedUser(user?: AuthUser | null): boolean {
  return Boolean(user && user.role === 'Engineering');
}

/**
 * Determines whether a user is allowed to view an action / deviation point.
 * Admin, QA, Auditor, and Viewer see all departments; Engineering users strictly see only their department's points.
 */
export function canUserSeeAction(act: ActionItem, user?: AuthUser | null): boolean {
  if (!user) return false;
  if (user.role !== 'Engineering') return true;

  const userDept = (user.department || '').trim();
  if (userDept && userDept.toLowerCase() !== 'all' && userDept.toLowerCase() !== 'general') {
    return departmentsMatch(act.responsibleDepartment, userDept);
  }

  // Fallback only when an Engineering account has no department set on profile: match direct assignment
  const userEmail = (user.email || '').trim().toLowerCase();
  if (userEmail) {
    const assigned = (act.assignedEmail || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (assigned.includes(userEmail)) return true;
  }

  const userName = (user.name || '').trim().toLowerCase();
  if (userName) {
    const respName = (act.responsiblePerson || '').trim().toLowerCase();
    if (respName && (respName === userName || respName.includes(userName) || userName.includes(respName))) {
      return true;
    }
  }

  return false;
}

/**
 * Determines whether a user can edit/update an action item.
 * Engineering users can ONLY manage action items belonging to their own department.
 */
export function canUserManageAction(act: ActionItem, user?: AuthUser | null): boolean {
  if (!user) return false;
  if (user.role === 'Viewer') return false;
  if (user.role === 'Admin' || user.role === 'QA' || user.role === 'Auditor') return true;
  if (user.role === 'Engineering') {
    return canUserSeeAction(act, user);
  }
  return false;
}
