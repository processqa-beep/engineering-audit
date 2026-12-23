import {
  Section,
  SubSection,
  Line,
  Equipment,
  Component,
  Checkpoint,
  Employee,
  AuditHeader,
  AuditResult,
  ActionItem,
  PhotoRecord,
  SystemSettings,
  MailConfig,
  FprEntry,
  UserRole,
  AuthUser,
  CheckpointImportRow,
} from './types';
import {
  initialSections,
  initialSubSections,
  initialLines,
  initialEquipment,
  initialComponents,
  initialCheckpoints,
  initialEmployees,
  initialAudits,
  initialAuditResults,
  initialActions,
  initialMailConfigs,
  initialFprMatrix,
  defaultSettings,
} from './demoData';

// v5 keys — ensures a clean fresh start after the data model update
const STORAGE_KEYS = {
  SECTIONS:      'plant_eng_sections_v5',
  SUB_SECTIONS:  'plant_eng_subsections_v5',
  LINES:         'plant_eng_lines_v5',
  EQUIPMENT:     'plant_eng_equipment_v5',
  COMPONENTS:    'plant_eng_components_v5',
  CHECKPOINTS:   'plant_eng_checkpoints_v5',
  EMPLOYEES:     'plant_eng_employees_v5',
  AUDITS:        'plant_eng_audits_v5',
  AUDIT_RESULTS: 'plant_eng_results_v5',
  ACTIONS:       'plant_eng_actions_v5',
  PHOTOS:        'plant_eng_photos_v5',
  SETTINGS:      'plant_eng_settings_v5',
  MAIL_CONFIGS:  'plant_eng_mail_configs_v5',
  DRAFTS:        'plant_eng_drafts_v5',
  AUTH_USER:     'plant_eng_current_auth_user_v5',
  FPR_MATRIX:    'plant_eng_fpr_matrix_v6',
};

// ──────────────────────────────────────────────────────────────────────────
// STORAGE LIMITS
// Browser localStorage is a ~5 MB cache only.
// Supabase PostgreSQL & Storage hold the permanent full copy.
// ──────────────────────────────────────────────────────────────────────────
const MAX_AUDIT_HEADERS = 30;   // last 30 audit summaries (headers only)
const MAX_LAST_RESULTS  = 1;    // keep results for only the LAST audit (PDF re-gen)
const MAX_ACTION_ITEMS  = 150;  // last 150 open action items

/** Slim an AuditResult down to only what the UI needs locally. */
function slimResult(r: AuditResult): Partial<AuditResult> {
  return {
    id: r.id,
    auditId: r.auditId,
    checkpointId: r.checkpointId,
    srNo: r.srNo,
    componentName: r.componentName,
    checkpointText: r.checkpointText,
    standardParameter: r.standardParameter,
    actualValue: r.actualValue,
    status: r.status,
    observationNotes: r.observationNotes,
    photoUrl: r.photoUrl,
    isCritical: r.isCritical,
    timestamp: r.timestamp,
  };
}

/** Nuke all audit result data from localStorage. Call on QuotaExceededError. */
function clearAuditResultsFromStorage(): void {
  try { localStorage.removeItem(STORAGE_KEYS.AUDIT_RESULTS); } catch (_) {}
}

function getItem<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (e) {
    console.error(`Error reading ${key} from storage:`, e);
    return fallback;
  }
}

function setItem<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(value);
  try {
    localStorage.setItem(key, serialized);
  } catch (e: any) {
    const isQuota = e?.name === 'QuotaExceededError' || e?.code === 22 || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED';
    if (isQuota) {
      console.warn(`[StorageEngine] Quota exceeded on "${key}" — clearing audit results and retrying.`);
      // Nuclear option: wipe all result data (it lives in Google Sheets)
      clearAuditResultsFromStorage();
      try { localStorage.removeItem(STORAGE_KEYS.AUDITS); } catch (_) {}
      try {
        localStorage.setItem(key, serialized);
      } catch (retryErr) {
        // Still failing — log but DO NOT crash the app
        console.error(`[StorageEngine] Cannot write "${key}" even after clearing results. Data is safe in Google Sheets.`, retryErr);
      }
    } else {
      console.error(`[StorageEngine] Error writing "${key}":`, e);
    }
  }
}

function removeItem(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.error(`Error removing ${key} from storage:`, e);
  }
}

export class StorageEngine {
  // Initialise plant structure (sections/subsections/lines) on first visit.
  // Checkpoints are NOT seeded — user must upload Excel.
  public static initializeDemoData(force: boolean = false): void {
    if (typeof window === 'undefined') return;
    const isInitialized = localStorage.getItem('plant_eng_portal_initialized_v7');
    if (!isInitialized || force) {
      if (!localStorage.getItem(STORAGE_KEYS.SECTIONS)) setItem(STORAGE_KEYS.SECTIONS, initialSections);
      if (!localStorage.getItem(STORAGE_KEYS.SUB_SECTIONS)) setItem(STORAGE_KEYS.SUB_SECTIONS, initialSubSections);
      if (!localStorage.getItem(STORAGE_KEYS.LINES)) setItem(STORAGE_KEYS.LINES, initialLines);
      if (!localStorage.getItem(STORAGE_KEYS.EQUIPMENT)) setItem(STORAGE_KEYS.EQUIPMENT, initialEquipment);
      if (!localStorage.getItem(STORAGE_KEYS.COMPONENTS)) setItem(STORAGE_KEYS.COMPONENTS, initialComponents);
      if (!localStorage.getItem(STORAGE_KEYS.CHECKPOINTS)) setItem(STORAGE_KEYS.CHECKPOINTS, initialCheckpoints);
      if (!localStorage.getItem(STORAGE_KEYS.EMPLOYEES)) setItem(STORAGE_KEYS.EMPLOYEES, initialEmployees);
      if (!localStorage.getItem(STORAGE_KEYS.MAIL_CONFIGS)) setItem(STORAGE_KEYS.MAIL_CONFIGS, initialMailConfigs);
      if (!localStorage.getItem(STORAGE_KEYS.FPR_MATRIX)) setItem(STORAGE_KEYS.FPR_MATRIX, initialFprMatrix);
      if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) setItem(STORAGE_KEYS.SETTINGS, defaultSettings);
      localStorage.setItem('plant_eng_portal_initialized_v7', 'true');
    }
  }

  // ── SECTIONS ──────────────────────────────────────────────────────────────
  public static getSections(): Section[] {
    return getItem(STORAGE_KEYS.SECTIONS, initialSections);
  }
  public static saveSections(sections: Section[]): void {
    setItem(STORAGE_KEYS.SECTIONS, sections);
  }

  // ── SUB-SECTIONS ──────────────────────────────────────────────────────────
  public static getSubSections(): SubSection[] {
    return getItem(STORAGE_KEYS.SUB_SECTIONS, initialSubSections);
  }
  public static saveSubSections(subSections: SubSection[]): void {
    setItem(STORAGE_KEYS.SUB_SECTIONS, subSections);
  }

  // ── LINES ─────────────────────────────────────────────────────────────────
  public static getLines(): Line[] {
    return getItem(STORAGE_KEYS.LINES, initialLines);
  }
  public static saveLines(lines: Line[]): void {
    setItem(STORAGE_KEYS.LINES, lines);
  }

  // ── EQUIPMENT ─────────────────────────────────────────────────────────────
  public static getEquipment(): Equipment[] {
    return getItem(STORAGE_KEYS.EQUIPMENT, initialEquipment);
  }
  public static saveEquipment(equip: Equipment[]): void {
    setItem(STORAGE_KEYS.EQUIPMENT, equip);
  }

  // ── COMPONENTS ────────────────────────────────────────────────────────────
  public static getComponents(): Component[] {
    return getItem(STORAGE_KEYS.COMPONENTS, initialComponents);
  }
  public static saveComponents(components: Component[]): void {
    setItem(STORAGE_KEYS.COMPONENTS, components);
  }

  // ── CHECKPOINTS ───────────────────────────────────────────────────────────
  public static getCheckpoints(): Checkpoint[] {
    return getItem(STORAGE_KEYS.CHECKPOINTS, initialCheckpoints);
  }
  public static saveCheckpoints(checkpoints: Checkpoint[]): void {
    setItem(STORAGE_KEYS.CHECKPOINTS, checkpoints);
  }

  /**
   * Process an approved import preview.
   * - NEW  → create checkpoint
   * - UPDATE → overwrite existing checkpoint (preserve id)
   * - DUPLICATE / ERROR → skip
   * - Active = No → keep in master but inactive
   */
  public static importCheckpoints(
    rows: CheckpointImportRow[],
    fileName: string
  ): { imported: number; updated: number; skipped: number } {
    const existing = this.getCheckpoints();
    const byId = new Map<string, Checkpoint>(existing.map((ck) => [ck.id, ck]));
    const now = new Date().toISOString();

    let imported = 0;
    let updated = 0;
    let skipped = 0;

    rows.forEach((row) => {
      if (row.action === 'ERROR' || row.action === 'DUPLICATE') {
        skipped++;
        return;
      }

      if (row.action === 'UPDATE' && row.existingId && byId.has(row.existingId)) {
        const existing = byId.get(row.existingId)!;
        byId.set(row.existingId, {
          ...existing,
          ...row.raw,
          id: existing.id,
          createdAt: existing.createdAt,
          updatedAt: now,
          importedFrom: fileName,
          applicableLines: row.raw.applicableLines || existing.applicableLines,
        } as Checkpoint);
        updated++;
        return;
      }

      if (row.action === 'NEW') {
        const id = `CKP-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
        const newCk: Checkpoint = {
          id,
          srNo: row.raw.srNo || existing.length + imported + 1,
          sectionId: row.raw.sectionId || '',
          sectionName: row.raw.sectionName || row.raw.sectionId || '',
          subSectionId: row.raw.subSectionId || 'General',
          subSectionName: row.raw.subSectionName || row.raw.subSectionId || 'General',
          lineId: row.raw.lineId || 'ALL',
          lineName: row.raw.lineName || row.raw.lineId || 'ALL',
          componentName: row.raw.componentName || '',
          functionOfComponent: row.raw.functionOfComponent,
          whatImpactIfThisPartGetsFail: row.raw.whatImpactIfThisPartGetsFail,
          checkpointText: row.raw.checkpointText || '',
          standardParameter: row.raw.standardParameter || '',
          parameterType: row.raw.parameterType || 'OK_NG',
          minimum: row.raw.minimum,
          maximum: row.raw.maximum,
          unit: row.raw.unit,
          applicableLines: row.raw.applicableLines || ['ALL'],
          department: row.raw.department || undefined,
          criticality: row.raw.criticality || 'Medium',
          isCritical: (row.raw.criticality || '').toLowerCase() === 'critical',
          active: row.raw.active !== undefined ? row.raw.active : true,
          importedFrom: fileName,
          createdAt: now,
          updatedAt: now,
        };
        byId.set(id, newCk);
        imported++;
      }
    });

    this.saveCheckpoints(Array.from(byId.values()));
    return { imported, updated, skipped };
  }

  /**
   * Deactivate a checkpoint — sets active = false.
   * Never deletes. Historical audits are unaffected.
   */
  public static deactivateCheckpoint(id: string): void {
    const checkpoints = this.getCheckpoints();
    const idx = checkpoints.findIndex((ck) => ck.id === id);
    if (idx >= 0) {
      checkpoints[idx] = { ...checkpoints[idx], active: false, updatedAt: new Date().toISOString() };
      this.saveCheckpoints(checkpoints);
    }
  }

  /**
   * Re-activate a checkpoint.
   */
  public static activateCheckpoint(id: string): void {
    const checkpoints = this.getCheckpoints();
    const idx = checkpoints.findIndex((ck) => ck.id === id);
    if (idx >= 0) {
      checkpoints[idx] = { ...checkpoints[idx], active: true, updatedAt: new Date().toISOString() };
      this.saveCheckpoints(checkpoints);
    }
  }

  // ── EMPLOYEES / USERS ─────────────────────────────────────────────────────
  public static getEmployees(): Employee[] {
    return getItem(STORAGE_KEYS.EMPLOYEES, initialEmployees);
  }

  public static saveEmployees(employees: Employee[]): void {
    setItem(STORAGE_KEYS.EMPLOYEES, employees);
  }

  public static requestAccess(name: string, email: string, department: string, password: string): { success: boolean; message: string } {
    const cleanEmail = email.trim().toLowerCase();
    const employees = this.getEmployees();
    const existing = employees.find((e) => e.email.toLowerCase() === cleanEmail);

    if (existing) {
      if (existing.status === 'Approved') {
        return { success: false, message: 'This email is already registered and approved. Please sign in directly.' };
      }
      if (existing.status === 'Pending') {
        existing.name = name.trim();
        existing.department = department.trim() || 'General / Plant';
        if (password) existing.password = password.trim();
        existing.requestedAt = new Date().toISOString();
        this.saveEmployees(employees);
        return { success: true, message: 'Access request refreshed! Your account is pending Admin approval.' };
      }
    }

    const newRequest: Employee = {
      id: `REQ-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      name: name.trim(),
      email: cleanEmail,
      department: department.trim() || 'General / Plant',
      password: password.trim(),
      role: 'Viewer',
      status: 'Pending',
      emailParticipation: 'NONE',
      sectionScope: 'ALL',
      triggerOn: 'ANY_NG',
      active: true,
      createdAt: new Date().toISOString(),
      requestedAt: new Date().toISOString(),
    };

    this.saveEmployees([newRequest, ...employees]);
    return { success: true, message: 'Access request submitted! Your account is pending Admin approval and role assignment.' };
  }

  public static approveUser(id: string, role: UserRole, department?: string, emailParticipation?: any, sectionScope?: string): void {
    const employees = this.getEmployees();
    const idx = employees.findIndex((e) => e.id === id);
    if (idx >= 0) {
      employees[idx] = {
        ...employees[idx],
        role,
        department: department || employees[idx].department,
        emailParticipation: emailParticipation || employees[idx].emailParticipation || 'NONE',
        sectionScope: sectionScope || employees[idx].sectionScope || 'ALL',
        status: 'Approved',
        approvedAt: new Date().toISOString(),
        approvedBy: 'Admin',
        updatedAt: new Date().toISOString(),
      };
      this.saveEmployees(employees);
    }
  }

  public static rejectUser(id: string): void {
    const employees = this.getEmployees();
    const idx = employees.findIndex((e) => e.id === id);
    if (idx >= 0) {
      employees[idx] = {
        ...employees[idx],
        status: 'Rejected',
        updatedAt: new Date().toISOString(),
      };
      this.saveEmployees(employees);
    }
  }

  // ── AUDITS ────────────────────────────────────────────────────────────────
  public static getAudits(): AuditHeader[] {
    return getItem(STORAGE_KEYS.AUDITS, initialAudits);
  }

  public static saveAudits(audits: AuditHeader[]): void {
    setItem(STORAGE_KEYS.AUDITS, audits);
  }

  public static getAuditResults(): AuditResult[] {
    return getItem(STORAGE_KEYS.AUDIT_RESULTS, initialAuditResults);
  }

  public static saveAuditResults(results: AuditResult[]): void {
    setItem(STORAGE_KEYS.AUDIT_RESULTS, results);
  }

  public static saveActions(actions: ActionItem[]): void {
    setItem(STORAGE_KEYS.ACTIONS, actions);
  }

  public static saveAudit(header: AuditHeader, results: AuditResult[], actions: ActionItem[]): void {
    // ── 1. Audit Headers (slim summaries, last 30) ─────────────────────────
    const audits = this.getAudits();
    const existingIndex = audits.findIndex((a) => a.auditId === header.auditId);
    if (existingIndex >= 0) {
      audits[existingIndex] = header;
    } else {
      audits.unshift(header);
    }
    setItem(STORAGE_KEYS.AUDITS, audits.slice(0, MAX_AUDIT_HEADERS));

    // ── 2. Audit Results ───
    const slimResults = results.map(slimResult);
    setItem(STORAGE_KEYS.AUDIT_RESULTS, slimResults);

    // ── 3. Action Items ───────────────────────────────────────────────────
    if (actions && actions.length > 0) {
      const allActions = this.getActions();
      const newActionIds = new Set(actions.map((a) => a.actionId));
      const filteredActions = allActions.filter((a) => !newActionIds.has(a.actionId));
      setItem(STORAGE_KEYS.ACTIONS, [...actions, ...filteredActions].slice(0, MAX_ACTION_ITEMS));
    }
  }

  /**
   * Emergency: wipe all audit result data from localStorage.
   * Run this in browser console if you ever see QuotaExceededError:
   *   StorageEngine.clearStorage()
   */
  public static clearStorage(): void {
    if (typeof window === 'undefined') return;
    clearAuditResultsFromStorage();
    try { localStorage.removeItem(STORAGE_KEYS.AUDITS); } catch (_) {}
    try { localStorage.removeItem(STORAGE_KEYS.ACTIONS); } catch (_) {}
    console.log('[StorageEngine] Audit cache cleared. Checkpoint master data preserved. Reload the page.');
  }

  // ── ACTIONS ───────────────────────────────────────────────────────────────
  public static getActions(): ActionItem[] {
    const rawActions: ActionItem[] = getItem(STORAGE_KEYS.ACTIONS, initialActions);
    return rawActions.map((act) => {
      if (act.closureRemark && act.closureRemark.includes('<!--CAPA_DATA:') && act.closureRemark.includes('-->')) {
        try {
          const match = act.closureRemark.match(/<!--CAPA_DATA:(.*?)-->/);
          if (match && match[1]) {
            const meta = JSON.parse(match[1]);
            const cleanText = act.closureRemark.replace(/<!--CAPA_DATA:.*?-->/, '').trim();
            return {
              ...act,
              closureRemark: cleanText || meta.rmk || '',
              rootCause: act.rootCause || meta.rc || undefined,
              correctiveAction: act.correctiveAction || meta.ca || undefined,
              preventiveAction: act.preventiveAction || meta.pa || undefined,
              targetClosureDate: act.targetClosureDate || meta.tcd || undefined,
              closedBy: act.closedBy || meta.cb || undefined,
              resolvedBy: act.resolvedBy || meta.rb || undefined,
              resolvedByDepartment: act.resolvedByDepartment || meta.rbd || undefined,
              resolvedDate: act.resolvedDate || meta.rd || undefined,
              verifiedBy: act.verifiedBy || meta.vb || undefined,
              verifiedByDepartment: act.verifiedByDepartment || meta.vbd || undefined,
              verifiedDate: act.verifiedDate || meta.vd || undefined,
              adminVerificationRemarks: act.adminVerificationRemarks || meta.vr || undefined,
            };
          }
        } catch (_) {}
      }
      return act;
    });
  }

  public static updateActionStatus(actionId: string, status: any, closureRemark?: string, closurePhotoUrl?: string): void {
    const actions = this.getActions();
    const idx = actions.findIndex((a) => a.actionId === actionId);
    if (idx >= 0) {
      actions[idx].status = status;
      if (closureRemark)   actions[idx].closureRemark   = closureRemark;
      if (closurePhotoUrl) actions[idx].closurePhotoUrl = closurePhotoUrl;
      if (status === 'Closed') actions[idx].closedDate = new Date().toISOString().substring(0, 10);
      setItem(STORAGE_KEYS.ACTIONS, actions);
    }
  }

  public static updateAction(actionId: string, status: any, closureRemark?: string, closurePhotoUrl?: string): void {
    this.updateActionStatus(actionId, status, closureRemark, closurePhotoUrl);
  }

  public static updateActionDetailed(actionId: string, updates: Partial<ActionItem>): void {
    const actions = this.getActions();
    const idx = actions.findIndex((a) => a.actionId === actionId);
    if (idx >= 0) {
      actions[idx] = {
        ...actions[idx],
        ...updates,
        closedDate: updates.status === 'Closed' ? (updates.closedDate || new Date().toISOString().substring(0, 10)) : (updates.status ? null : actions[idx].closedDate),
      };
      setItem(STORAGE_KEYS.ACTIONS, actions);
    }
  }

  public static getTemplates(): any[] { return []; }

  // ── MAIL CONFIGS ──────────────────────────────────────────────────────────
  public static getMailConfigs(): MailConfig[] {
    return getItem(STORAGE_KEYS.MAIL_CONFIGS, initialMailConfigs);
  }
  public static saveMailConfigs(configs: MailConfig[]): void {
    setItem(STORAGE_KEYS.MAIL_CONFIGS, configs);
  }

  // ── SETTINGS ──────────────────────────────────────────────────────────────
  public static getSettings(): SystemSettings {
    return getItem(STORAGE_KEYS.SETTINGS, defaultSettings);
  }
  public static saveSettings(settings: SystemSettings): void {
    setItem(STORAGE_KEYS.SETTINGS, settings);
  }
  public static getCurrentRole(): UserRole {
    return this.getSettings().currentUserRole || 'Admin';
  }

  // ── DRAFTS ────────────────────────────────────────────────────────────────
  public static getDrafts(): { header: Partial<AuditHeader>; states: any[] }[] {
    return getItem(STORAGE_KEYS.DRAFTS, []);
  }
  public static saveDraft(draft: { header: Partial<AuditHeader>; states: any[] }): { header: Partial<AuditHeader>; states: any[] } {
    const drafts = this.getDrafts();
    const draftId = draft.header.auditId || `DRAFT-${Date.now()}`;
    const cleanHeader = { ...draft.header, auditId: draftId, isDraft: true, updatedAt: new Date().toISOString() };

    // Slim each state to avoid localStorage QuotaExceededError from embedded SOP reference photos
    const slimStates = (draft.states || [])
      .filter(
        (st: any) =>
          st &&
          (st.status || st.actualValue || st.observationNotes || st.assignedDept || st.assignedTo || st.photoUrl)
      )
      .map((st: any) => ({
        checkpointId: st.checkpointId || st.checkpoint?.id || '',
        checkpointText: st.checkpointText || st.checkpoint?.checkpointText || '',
        componentName: st.componentName || st.component?.name || st.checkpoint?.componentName || '',
        status: st.status || '',
        actualValue: st.actualValue || '',
        observationNotes: st.observationNotes || '',
        recommendedAction: st.recommendedAction || '',
        assignedDept: st.assignedDept || '',
        assignedTo: st.assignedTo || '',
        photoUrl: st.photoUrl || undefined,
      }));

    const cleanDraft = { header: cleanHeader, states: slimStates };
    const filtered = drafts.filter((d) => d.header?.auditId !== draftId);
    setItem(STORAGE_KEYS.DRAFTS, [cleanDraft, ...filtered]);
    return cleanDraft;
  }
  public static deleteDraft(draftId: string): void {
    const drafts = this.getDrafts();
    setItem(STORAGE_KEYS.DRAFTS, drafts.filter((d) => d.header?.auditId !== draftId));
  }

  // ── AUTHENTICATION & LOGIN SESSION ───────────────────────────────────────
  public static getCurrentUser(): AuthUser | null {
    return getItem(STORAGE_KEYS.AUTH_USER, null);
  }

  public static setCurrentUser(user: AuthUser | null): void {
    if (user) {
      setItem(STORAGE_KEYS.AUTH_USER, user);
      const settings = this.getSettings();
      settings.currentUserRole = user.role;
      this.saveSettings(settings);
    } else {
      removeItem(STORAGE_KEYS.AUTH_USER);
    }
  }

  public static logout(): void {
    removeItem(STORAGE_KEYS.AUTH_USER);
  }

  // ── FPR MATRIX (Department × Section/Line → Person + CC) ─────────────────
  public static getFprMatrix(): FprEntry[] {
    const list = getItem<FprEntry[]>(STORAGE_KEYS.FPR_MATRIX, initialFprMatrix);
    return Array.isArray(list) ? list : initialFprMatrix;
  }

  public static saveFprMatrix(matrix: FprEntry[]): void {
    setItem(STORAGE_KEYS.FPR_MATRIX, matrix);
  }

  /**
   * Look up ALL matching FPR entries for a given department + section + line at the highest matching specificity tier.
   * Priority: exact dept+section+line > dept+section+ALL > dept+ALL+line > dept+ALL+ALL > all dept entries
   */
  public static lookupAllFprs(
    department: string,
    sectionId: string,
    lineId: string,
    matrixOverride?: FprEntry[]
  ): FprEntry[] {
    if (!department) return [];
    const cleanDept = department.trim().toLowerCase();
    const cleanSec = (sectionId || '').trim().toLowerCase();
    const cleanLine = (lineId || '').trim().toLowerCase();

    const secAliases = new Set<string>([cleanSec]);
    if (cleanSec === 'anneal' || cleanSec === 'an') {
      secAliases.add('an');
      secAliases.add('anneal');
    } else if (cleanSec === 'gr' || cleanSec.startsWith('grind')) {
      secAliases.add('gr');
      secAliases.add('grinding');
    } else if (cleanSec === 'ro' || cleanSec.startsWith('robot')) {
      secAliases.add('ro');
      secAliases.add('robot');
    }

    const sourceMatrix = matrixOverride && matrixOverride.length > 0 ? matrixOverride : this.getFprMatrix();
    let matrix = sourceMatrix.filter(
      (e) => e.active !== false && e.department && e.department.trim().toLowerCase() === cleanDept
    );

    // Fallback to common department aliases (e.g. Mechanical <-> Maintenance, Utility <-> Utilities)
    if (matrix.length === 0) {
      const deptAliasGroups = [
        ['mechanical', 'mech', 'maintenance', 'maint'],
        ['electrical', 'elec'],
        ['instrumentation', 'instrument', 'inst', 'i&c'],
        ['utilities', 'utility', 'util'],
        ['production', 'prod'],
        ['process qa', 'qa', 'quality'],
      ];
      const matchedGroup = deptAliasGroups.find((grp) => grp.includes(cleanDept));
      if (matchedGroup) {
        matrix = sourceMatrix.filter(
          (e) =>
            e.active !== false &&
            e.department &&
            matchedGroup.includes(e.department.trim().toLowerCase())
        );
      }
    }
    if (matrix.length === 0) return [];

    const secMatches = (eSec: string) => secAliases.has((eSec || '').trim().toLowerCase());
    const secIsAll = (eSec: string) => (eSec || '').trim().toUpperCase() === 'ALL' || !eSec;
    const lineMatches = (eLine: string) => (eLine || '').trim().toLowerCase() === cleanLine;
    const lineIsAll = (eLine: string) => (eLine || '').trim().toUpperCase() === 'ALL' || !eLine;

    // 1. Exact match (section & line)
    let matches = matrix.filter((e) => secMatches(e.sectionId) && lineMatches(e.lineId));
    // 2. Section match + ALL line
    if (matches.length === 0) {
      matches = matrix.filter((e) => secMatches(e.sectionId) && lineIsAll(e.lineId));
    }
    // 3. ALL section + Line match
    if (matches.length === 0) {
      matches = matrix.filter((e) => secIsAll(e.sectionId) && lineMatches(e.lineId));
    }
    // 4. Any section + any line (Global department FPR)
    if (matches.length === 0) {
      matches = matrix.filter((e) => secIsAll(e.sectionId) && lineIsAll(e.lineId));
    }
    // 5. Fallback: all active entries in this department
    if (matches.length === 0) {
      matches = matrix;
    }
    return matches;
  }

  /**
   * Look up the merged FPR entry (combining all matching rows at the highest specificity tier)
   * for a given department + section + line.
   */
  public static lookupFpr(
    department: string,
    sectionId: string,
    lineId: string,
    matrixOverride?: FprEntry[]
  ): FprEntry | null {
    const matches = this.lookupAllFprs(department, sectionId, lineId, matrixOverride);
    if (matches.length === 0) return null;
    if (matches.length === 1) return matches[0];

    const splitUnique = (vals: (string | undefined)[]) =>
      Array.from(
        new Set(
          vals
            .filter(Boolean)
            .flatMap((v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean))
        )
      ).join(', ');

    return {
      ...matches[0],
      fprName: Array.from(new Set(matches.map((m) => m.fprName?.trim()).filter(Boolean))).join(', '),
      fprEmail: splitUnique(matches.map((m) => m.fprEmail)),
      hodName: Array.from(new Set(matches.map((m) => m.hodName?.trim()).filter(Boolean))).join(', '),
      hodEmail: splitUnique(matches.map((m) => m.hodEmail)),
    };
  }
}
