'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  Filter,
  User,
  Calendar,
  Layers,
  Wrench,
  Search,
  ExternalLink,
  MessageSquare,
  Lock,
  Camera,
  Image as ImageIcon,
  Upload,
  X,
  ShieldCheck,
  Building,
  Target,
  FileCheck2,
  ChevronLeft,
  ChevronRight,
  Sliders,
  MapPin,
  FileText,
  HelpCircle,
  Sparkles,
  RefreshCw,
  Mail,
  BookOpen,
} from 'lucide-react';
import { StorageEngine } from '../lib/storageEngine';
import { SupabaseBackendClient } from '../lib/supabaseBackend';
import { DEFAULT_DIGEST_CONFIG, DigestScheduleConfig } from '../lib/digestConfig';
import { ActionItem, ActionStatus, AuthUser, FprEntry, Employee } from '../lib/types';
import { canUserManageAction, canUserSeeAction, isEngineeringScopedUser } from '../lib/departmentAccess';
import { EngineeringClosureHelpModal } from './EngineeringClosureHelpModal';

interface ActionTrackingViewProps {
  onNavigate: (tab: string) => void;
  currentUser?: AuthUser | null;
  initialAuditId?: string;
  initialActionId?: string;
  onClearDeepLink?: () => void;
}

// ── SANITIZER HELPER (NO DUMMY / AUTO-FILLED DATA) ────────────────────────────
function sanitizeAction(
  act: ActionItem,
  auditResults: any[],
  checkpoints: any[]
): ActionItem {
  const cleaned: ActionItem = { ...act };

  // 1. Clean up closureRemark and extract CAPA metadata without raw JSON tags
  if (
    cleaned.closureRemark &&
    cleaned.closureRemark.includes('<!--CAPA_DATA:') &&
    cleaned.closureRemark.includes('-->')
  ) {
    try {
      const match = cleaned.closureRemark.match(/<!--CAPA_DATA:(.*?)-->/);
      if (match && match[1]) {
        const meta = JSON.parse(match[1]);
        const cleanText = cleaned.closureRemark.replace(/<!--CAPA_DATA:.*?-->/, '').trim();
        cleaned.closureRemark = cleanText || meta.rmk || '';
        cleaned.rootCause = cleaned.rootCause || meta.rc || undefined;
        cleaned.correctiveAction = cleaned.correctiveAction || meta.ca || undefined;
        cleaned.preventiveAction = cleaned.preventiveAction || meta.pa || undefined;
        cleaned.targetClosureDate = cleaned.targetClosureDate || meta.tcd || undefined;
        cleaned.closedBy = cleaned.closedBy || meta.cb || undefined;
        cleaned.resolvedBy = cleaned.resolvedBy || meta.rb || undefined;
        cleaned.resolvedByDepartment = cleaned.resolvedByDepartment || meta.rbd || undefined;
        cleaned.resolvedDate = cleaned.resolvedDate || meta.rd || undefined;
        cleaned.verifiedBy = cleaned.verifiedBy || meta.vb || undefined;
        cleaned.verifiedByDepartment = cleaned.verifiedByDepartment || meta.vbd || undefined;
        cleaned.verifiedDate = cleaned.verifiedDate || meta.vd || undefined;
        cleaned.adminVerificationRemarks = cleaned.adminVerificationRemarks || meta.vr || undefined;
      }
    } catch (_) {}
  }

  // 2. Lookup standard spec, actual value, potential impact, and photoUrl from audit results or master checkpoints
  const norm = (s?: string | null) => (s || '').trim().toLowerCase();
  const cleanCpText = norm(cleaned.checkpointText);
  const cleanComp = norm(cleaned.componentName);
  const cleanObs = norm(cleaned.observation);

  let matchedRes: any = null;
  let bestScore = -1;
  for (const r of auditResults) {
    if (r.auditId !== cleaned.auditId) continue;
    const rCpText = norm(r.checkpointText);
    const cpMatched =
      (cleanCpText && rCpText && cleanCpText === rCpText) ||
      (cleaned.checkpointText && r.checkpointId && cleaned.checkpointText.trim() === String(r.checkpointId).trim());
    if (!cpMatched) continue;

    let score = 4;
    const rComp = norm(r.componentName);
    const rObs = norm(r.observationNotes);
    if (cleanComp && rComp && cleanComp === rComp) score += 8;
    if (cleanObs && rObs && (cleanObs === rObs || cleanObs.includes(rObs) || rObs.includes(cleanObs))) score += 6;
    if (r.status === 'NG') score += 2;
    if (r.photoUrl) score += 3;

    if (score > bestScore) {
      bestScore = score;
      matchedRes = r;
    }
  }

  const matchedCk = checkpoints.find((c) => {
    const cCpText = (c.checkpointText || '').trim().toLowerCase();
    if (cleanCpText && cCpText && cleanCpText === cCpText) return true;
    if (cleaned.checkpointText && c.id && cleaned.checkpointText.trim() === c.id.trim()) return true;
    return false;
  });

  if (!cleaned.photoUrl && matchedRes?.photoUrl) {
    cleaned.photoUrl = matchedRes.photoUrl;
  }

  if (!cleaned.standardParameter) {
    cleaned.standardParameter =
      matchedRes?.standardParameter ||
      matchedCk?.standardParameter ||
      (matchedCk?.minimum !== undefined && matchedCk?.maximum !== undefined
        ? `${matchedCk.minimum} - ${matchedCk.maximum} ${matchedCk.unit || ''}`.trim()
        : '');
  }

  if (!cleaned.actualValue) {
    cleaned.actualValue = matchedRes?.actualValue || '';
  }

  if (!cleaned.potentialImpact) {
    cleaned.potentialImpact =
      matchedRes?.whatImpactIfThisPartGetsFail ||
      matchedRes?.impactOfFailure ||
      matchedCk?.whatImpactIfThisPartGetsFail ||
      matchedCk?.impactOfFailure ||
      '';
  }

  return cleaned;
}

export const ActionTrackingView: React.FC<ActionTrackingViewProps> = ({
  onNavigate,
  currentUser,
  initialAuditId,
  initialActionId,
  onClearDeepLink,
}) => {
  const [actions, setActions] = useState<ActionItem[]>(() => StorageEngine.getActions());
  const [auditResults, setAuditResults] = useState<any[]>(() => StorageEngine.getAuditResults());
  const [checkpoints, setCheckpoints] = useState<any[]>(() => StorageEngine.getCheckpoints());
  const [fprMatrix, setFprMatrix] = useState<FprEntry[]>(() => StorageEngine.getFprMatrix());
  const [employees, setEmployees] = useState<Employee[]>(() => StorageEngine.getEmployees());

  // Deep-link scoping from Email Links (?auditId=... or ?actionId=...)
  const [scopedAuditId, setScopedAuditId] = useState<string | null>(initialAuditId || null);
  const [scopedActionId, setScopedActionId] = useState<string | null>(initialActionId || null);
  const [autoOpenedActionId, setAutoOpenedActionId] = useState<string | null>(null);

  // Filter States
  const [activeSubTab, setActiveSubTab] = useState<'ALL' | 'Open' | 'In Progress' | 'Pending Verification' | 'Overdue' | 'Closed'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>(() =>
    !initialAuditId && !initialActionId && currentUser?.role === 'Engineering' && currentUser?.department
      ? currentUser.department
      : 'ALL'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (initialAuditId) {
      setScopedAuditId(initialAuditId);
      if (!isEngineeringScopedUser(currentUser)) {
        setDepartmentFilter('ALL');
      }
      setActiveSubTab('ALL');
      setPriorityFilter('ALL');
    }
    if (initialActionId) {
      setScopedActionId(initialActionId);
      if (!isEngineeringScopedUser(currentUser)) {
        setDepartmentFilter('ALL');
      }
      setActiveSubTab('ALL');
      setPriorityFilter('ALL');
    }
  }, [initialAuditId, initialActionId, currentUser]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Edit / Closure Modal State
  const [editingAction, setEditingAction] = useState<ActionItem | null>(null);
  const [newDepartment, setNewDepartment] = useState<string>('');
  const [newResponsiblePerson, setNewResponsiblePerson] = useState<string>('');
  const [newAssignedEmail, setNewAssignedEmail] = useState<string>('');
  const [newCcPerson, setNewCcPerson] = useState<string>('');
  const [newCcEmail, setNewCcEmail] = useState<string>('');
  const [newStatus, setNewStatus] = useState<ActionStatus>('Open');
  const [newTcd, setNewTcd] = useState<string>('');
  const [newRootCause, setNewRootCause] = useState<string>('');
  const [newCorrectiveAction, setNewCorrectiveAction] = useState<string>('');
  const [newPreventiveAction, setNewPreventiveAction] = useState<string>('');
  const [newRemarks, setNewRemarks] = useState<string>('');
  const [newClosurePhoto, setNewClosurePhoto] = useState<string>('');
  const [allowCloseWithoutPhoto, setAllowCloseWithoutPhoto] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [newAdminRemarks, setNewAdminRemarks] = useState<string>('');
  const [activePhotoModal, setActivePhotoModal] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string>('');
  const [sendingDigest, setSendingDigest] = useState<boolean>(false);
  const [digestSuccessMsg, setDigestSuccessMsg] = useState<string | null>(null);
  const [showHelpGuide, setShowHelpGuide] = useState<boolean>(false);
  const [digestConfig, setDigestConfig] = useState<DigestScheduleConfig>({ ...DEFAULT_DIGEST_CONFIG });

  const handleSendDigestNow = async () => {
    const coreListText = (digestConfig.coreCcEmails || []).map((e) => `• ${e}`).join('\n');
    const escListText = (digestConfig.escalationCcEmails || []).map((e) => `• ${e}`).join('\n');
    const ok = window.confirm(
      `Send ${digestConfig.frequencyDays}-Day Open Points Governance Digest Emails?\n\n` +
      'Emails will be dispatched to each respective department FPR with their HOD in CC.\n\n' +
      `Included in CC of each mail:\n${coreListText}\n\n` +
      `Escalation CC (when any point is open ≥ ${digestConfig.escalationDays} days):\n${escListText || '• None'}`
    );
    if (!ok) return;

    setSendingDigest(true);
    setDigestSuccessMsg(null);
    try {
      const currentActionList = sanitizedActions || actions || [];
      const res = await fetch('/api/cron/open-points-digest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actions: currentActionList }),
      });
      const data = await res.json();
      if (data.skipped) {
        setDigestSuccessMsg(data.reason || 'Digest already sent recently.');
        setTimeout(() => setDigestSuccessMsg(null), 8000);
      } else if (data.success) {
        setDigestSuccessMsg(`Governance digest emails sent to all departments (${data.totalOpenPoints || 0} open points)!`);
        setTimeout(() => setDigestSuccessMsg(null), 8000);
      } else {
        alert('Failed to send digest: ' + (data.error || 'Server error'));
      }
    } catch (err: any) {
      alert('Error sending digest: ' + err.message);
    } finally {
      setSendingDigest(false);
    }
  };

  const refreshActionsFromCloud = async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const freshActions = await SupabaseBackendClient.fetchActions();
      if (freshActions && freshActions.length > 0) {
        setActions(freshActions);
      }
      setLastSyncedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (err) {
      console.warn('[Action sync refresh notice]:', err);
    } finally {
      if (!silent) setIsRefreshing(false);
    }
  };

  // Initial Sync from Supabase Cloud + Auto-polling & Focus Listener for Multi-Device Real-Time Sync
  useEffect(() => {
    if (SupabaseBackendClient.isConfigured()) {
      Promise.allSettled([
        SupabaseBackendClient.fetchActions(),
        SupabaseBackendClient.fetchAuditResults(),
        SupabaseBackendClient.fetchCheckpoints(),
        SupabaseBackendClient.fetchDigestConfig(),
        SupabaseBackendClient.fetchFprMatrix(),
        SupabaseBackendClient.fetchEmployees(),
      ]).then(([actRes, resRes, ckRes, cfgRes, fprRes, empRes]) => {
        if (actRes.status === 'fulfilled' && actRes.value && actRes.value.length > 0) {
          setActions(actRes.value);
        }
        if (resRes.status === 'fulfilled' && resRes.value && resRes.value.length > 0) {
          setAuditResults(resRes.value);
        }
        if (ckRes.status === 'fulfilled' && ckRes.value && ckRes.value.length > 0) {
          setCheckpoints(ckRes.value);
        }
        if (cfgRes.status === 'fulfilled' && cfgRes.value?.config) {
          setDigestConfig(cfgRes.value.config);
        }
        if (fprRes.status === 'fulfilled' && fprRes.value && fprRes.value.length > 0) {
          setFprMatrix(fprRes.value);
        }
        if (empRes.status === 'fulfilled' && empRes.value && empRes.value.length > 0) {
          setEmployees(empRes.value);
        }
        setLastSyncedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      });

      // Poll Supabase every 12 seconds so updates made by Admin/Engineers on another PC/laptop reflect automatically
      const pollTimer = setInterval(() => {
        refreshActionsFromCloud(true);
      }, 12000);

      // Instantly sync when switching back to this browser tab or window
      const handleWindowFocus = () => {
        refreshActionsFromCloud(true);
      };
      window.addEventListener('focus', handleWindowFocus);

      return () => {
        clearInterval(pollTimer);
        window.removeEventListener('focus', handleWindowFocus);
      };
    }
  }, []);

  // Lock body scroll when popup/modal is open
  useEffect(() => {
    if (editingAction || activePhotoModal || showHelpGuide) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [editingAction, activePhotoModal, showHelpGuide]);

  // Clean actions
  const sanitizedActions = useMemo(() => {
    return actions.map((act) => sanitizeAction(act, auditResults, checkpoints));
  }, [actions, auditResults, checkpoints]);

  const isDeptScopedEngineering = isEngineeringScopedUser(currentUser);

  // Strict department isolation: Engineering users can only see points belonging to their own department
  const visibleActions = useMemo(() => {
    if (!isDeptScopedEngineering) return sanitizedActions;
    return sanitizedActions.filter((act) => canUserSeeAction(act, currentUser));
  }, [sanitizedActions, isDeptScopedEngineering, currentUser]);

  const isAdmin = currentUser?.role === 'Admin' || currentUser?.role === 'QA';
  const isStrictAdmin = currentUser?.role === 'Admin';
  const canChangeDepartment =
    currentUser?.role === 'Admin' || currentUser?.role === 'Engineering';
  const canVerifyAndClose =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Auditor' ||
    currentUser?.role === 'QA';

  const allDepartmentOptions = useMemo(() => {
    return Array.from(
      new Set(
        [
          ...fprMatrix.filter((f) => f.active !== false).map((f) => f.department),
          ...employees.filter((e) => e.active !== false).map((e) => e.department),
          ...sanitizedActions.map((a) => a.responsibleDepartment),
          'Maintenance',
          'Instrumentation',
          'Electrical',
          'Production',
          'Quality',
          'Utilities',
          'EHS / Safety',
          'Process QA',
          'Engineering',
        ]
          .map((d) => (d || '').trim())
          .filter(Boolean)
      )
    );
  }, [fprMatrix, employees, sanitizedActions]);

  // Check user edit permissions (Engineering users can ONLY manage their own department's points)
  const canUserEditAction = (act: ActionItem): boolean => {
    return canUserManageAction(act, currentUser);
  };

  const departmentsList = useMemo(() => {
    return Array.from(new Set(visibleActions.map((a) => a.responsibleDepartment).filter(Boolean))) as string[];
  }, [visibleActions]);

  // Filtered Actions
  const filteredActions = useMemo(() => {
    const tokens = searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return visibleActions.filter((act) => {
      if (scopedActionId && (act.actionId || '').toLowerCase() !== scopedActionId.toLowerCase()) return false;
      if (scopedAuditId && (act.auditId || '').toLowerCase() !== scopedAuditId.toLowerCase()) return false;
      if (activeSubTab !== 'ALL' && act.status !== activeSubTab) return false;
      if (priorityFilter !== 'ALL' && act.priority !== priorityFilter) return false;
      if (!isDeptScopedEngineering && departmentFilter !== 'ALL' && act.responsibleDepartment !== departmentFilter) return false;
      if (tokens.length > 0) {
        const haystack = [
          act.actionId,
          act.auditId,
          act.componentName,
          act.checkpointText,
          act.sectionName,
          act.subSectionName,
          act.lineName,
          act.equipmentName,
          act.responsiblePerson,
          act.responsibleDepartment,
          act.ccPerson,
          act.observation,
          act.recommendedAction,
          act.rootCause,
          act.correctiveAction,
          act.preventiveAction,
          act.closureRemark,
          act.verifiedBy,
          act.verifiedByDepartment,
          act.closedBy,
          act.status,
          act.priority,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!tokens.every((t) => haystack.includes(t))) {
          return false;
        }
      }
      return true;
    });
  }, [visibleActions, isDeptScopedEngineering, scopedActionId, scopedAuditId, activeSubTab, priorityFilter, departmentFilter, searchQuery]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [scopedActionId, scopedAuditId, activeSubTab, priorityFilter, departmentFilter, searchQuery, pageSize]);

  // Auto-open action modal when opened via ?actionId= direct email link (only if visible to user's department)
  useEffect(() => {
    if (!scopedActionId || autoOpenedActionId === scopedActionId) return;
    const target = visibleActions.find(
      (a) => (a.actionId || '').toLowerCase() === scopedActionId.toLowerCase()
    );
    if (target) {
      handleOpenStatusModal(target);
      setAutoOpenedActionId(scopedActionId);
    }
  }, [scopedActionId, autoOpenedActionId, visibleActions]);

  // Counts for Sub-Tabs (strictly scoped to visibleActions)
  const totalCount = visibleActions.length;
  const openCount = visibleActions.filter((a) => a.status === 'Open').length;
  const inProgressCount = visibleActions.filter((a) => a.status === 'In Progress').length;
  const pendingVerificationCount = visibleActions.filter((a) => a.status === 'Pending Verification').length;
  const closedCount = visibleActions.filter((a) => a.status === 'Closed').length;
  const overdueCount = visibleActions.filter((a) => a.status === 'Overdue').length;

  // Pagination Slice
  const totalPages = Math.ceil(filteredActions.length / pageSize) || 1;
  const paginatedActions = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return filteredActions.slice(startIdx, startIdx + pageSize);
  }, [filteredActions, currentPage, pageSize]);

  const handleOpenStatusModal = (act: ActionItem) => {
    setEditingAction(act);
    setNewDepartment(act.responsibleDepartment || '');
    setNewResponsiblePerson(act.responsiblePerson || '');
    setNewAssignedEmail(act.assignedEmail || '');
    setNewCcPerson(act.ccPerson || '');
    setNewCcEmail(act.ccEmail || '');
    setNewStatus(act.status || 'Open');
    setNewTcd(act.targetClosureDate || act.targetDate || '');
    setNewRootCause(act.rootCause || '');
    setNewCorrectiveAction(act.correctiveAction || '');
    setNewPreventiveAction(act.preventiveAction || '');
    setNewRemarks(act.closureRemark || '');
    setNewClosurePhoto(act.closurePhotoUrl || '');
    setAllowCloseWithoutPhoto(false);
    setModalError(null);
    setNewAdminRemarks(act.adminVerificationRemarks || '');
  };

  const handleDepartmentReassign = (dept: string) => {
    setNewDepartment(dept);
    if (!editingAction || !dept) return;

    const fprSource = fprMatrix.length > 0 ? fprMatrix : StorageEngine.getFprMatrix();
    const fprMatch = StorageEngine.lookupFpr(
      dept,
      editingAction.sectionId || editingAction.sectionName || '',
      editingAction.lineId || editingAction.lineName || '',
      fprSource
    );

    // Strictly resolve FPR & HOD from FPR Responsibility Matrix (no individual employee fallback or stale old-dept CC)
    const nextPerson = fprMatch?.fprName || `${dept} FPR`;
    const nextEmail = fprMatch?.fprEmail || '';
    const nextCcPerson = fprMatch?.hodName || 'Process QA Admin';
    const nextCcEmail = fprMatch?.hodEmail || 'mehul.chikhaliya@borosil.com';

    setNewResponsiblePerson(nextPerson);
    setNewAssignedEmail(nextEmail);
    setNewCcPerson(nextCcPerson);
    setNewCcEmail(nextCcEmail);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const rawDataUrl = evt.target?.result as string;
      if (!rawDataUrl) return;

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 600;
        let w = img.width;
        let h = img.height;
        if (w > h && w > MAX_DIM) {
          h = Math.round((h * MAX_DIM) / w);
          w = MAX_DIM;
        } else if (h > MAX_DIM) {
          w = Math.round((w * MAX_DIM) / h);
          h = MAX_DIM;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.45);
          setNewClosurePhoto(compressed);
          setModalError(null);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveStatusUpdate = async () => {
    if (!editingAction) return;
    setModalError(null);

    // 1. STRICT ROLE GUARD: Engineering & Viewer users CANNOT set status to Verified & Closed (Admin, Auditor & QA only)
    if (newStatus === 'Closed' && !canVerifyAndClose) {
      const msg =
        'Access Denied: Engineering and Viewer roles cannot mark a point as "Verified in Actual & Closed". Please select "Pending Verification" so Admin or Auditor can inspect and close it.';
      setModalError(msg);
      alert(msg);
      return;
    }

    // 2. MANDATORY AFTER PHOTO CHECK: Required on resolution/closure (Admin may explicitly override for special cases)
    const requiresAfterPhoto = newStatus === 'Pending Verification' || newStatus === 'Closed';
    if (requiresAfterPhoto && !newClosurePhoto) {
      if (!isStrictAdmin) {
        const msg =
          'After Photo Required: Please upload an After Photo / Closure Evidence before submitting for verification or closure.';
        setModalError(msg);
        alert(msg);
        return;
      }
      if (!allowCloseWithoutPhoto) {
        const msg =
          'After Photo is missing! Please upload an After Photo / Closure Evidence, OR check "Admin Exception: Allow verify & close without After Photo" if passing without photo in a special case.';
        setModalError(msg);
        alert(msg);
        return;
      }
    }

    setSaving(true);

    const updates: Partial<ActionItem> = {
      status: newStatus,
      targetClosureDate: newTcd,
      rootCause: newRootCause,
      correctiveAction: newCorrectiveAction,
      preventiveAction: newPreventiveAction,
      closureRemark: newRemarks,
      closurePhotoUrl: newClosurePhoto,
    };

    const deptChanged =
      canChangeDepartment &&
      newDepartment.trim() !== '' &&
      newDepartment.trim().toLowerCase() !== (editingAction.responsibleDepartment || '').trim().toLowerCase();

    if (canChangeDepartment && newDepartment.trim()) {
      updates.responsibleDepartment = newDepartment.trim();
      updates.responsiblePerson = newResponsiblePerson || editingAction.responsiblePerson;
      updates.assignedEmail = newAssignedEmail !== undefined ? newAssignedEmail : editingAction.assignedEmail;
      updates.ccPerson = newCcPerson || editingAction.ccPerson;
      updates.ccEmail = newCcEmail !== undefined ? newCcEmail : editingAction.ccEmail;
    }

    const allEmpListForDept = employees.length > 0 ? employees : StorageEngine.getEmployees();
    const resolveEmpDepartment = (personName?: string | null): string | undefined => {
      const clean = (personName || '').trim().toLowerCase();
      if (!clean) return undefined;
      return (
        allEmpListForDept.find((e) => (e.name || '').trim().toLowerCase() === clean)?.department ||
        allEmpListForDept.find((e) => {
          const n = (e.name || '').trim().toLowerCase();
          return n && (n.includes(clean) || clean.includes(n));
        })?.department
      );
    };

    if (newStatus === 'Pending Verification') {
      updates.resolvedBy = editingAction.resolvedBy || currentUser?.name || 'Department Engineer';
      updates.resolvedByDepartment =
        editingAction.resolvedByDepartment ||
        currentUser?.department ||
        resolveEmpDepartment(updates.resolvedBy) ||
        editingAction.responsibleDepartment;
      updates.resolvedDate = editingAction.resolvedDate || new Date().toISOString().substring(0, 10);
      if (newAdminRemarks) {
        updates.adminVerificationRemarks = newAdminRemarks;
      }
    } else if (newStatus === 'Closed') {
      updates.closedDate = new Date().toISOString().substring(0, 10);
      updates.closedBy = currentUser?.name || 'Admin';
      updates.verifiedBy = currentUser?.name || 'Admin';
      updates.verifiedByDepartment =
        currentUser?.department || resolveEmpDepartment(currentUser?.name) || undefined;
      if (!editingAction.resolvedByDepartment) {
        updates.resolvedByDepartment =
          resolveEmpDepartment(editingAction.resolvedBy || editingAction.responsiblePerson) ||
          editingAction.responsibleDepartment;
      }
      updates.verifiedDate = new Date().toISOString().substring(0, 10);
      updates.adminVerificationRemarks =
        newAdminRemarks ||
        (allowCloseWithoutPhoto && !newClosurePhoto
          ? 'Physically inspected on shop floor and verified by Admin (approved without after photo).'
          : 'Physically inspected on shop floor and verified.');
    } else if (newStatus === 'In Progress' && editingAction.status === 'Pending Verification' && canVerifyAndClose) {
      updates.adminVerificationRemarks = newAdminRemarks || 'Returned after verification review for re-work.';
    }

    // Match audit, result, and exact Auditor email who conducted the audit
    const norm = (s?: string | null) => (s || '').trim().toLowerCase();
    const matchedAudit = StorageEngine.getAudits().find((a) => a.auditId === editingAction.auditId);
    const allEmpList = employees.length > 0 ? employees : StorageEngine.getEmployees();
    const auditAuditorName = matchedAudit?.auditorName || '';
    const auditAuditorId = matchedAudit?.auditorId || '';
    const matchedAuditorEmp: Employee | undefined =
      (auditAuditorId ? allEmpList.find((e) => e.id === auditAuditorId && e.email) : undefined) ||
      (auditAuditorName ? allEmpList.find((e) => norm(e.name) === norm(auditAuditorName) && e.email) : undefined) ||
      (auditAuditorName
        ? allEmpList.find(
            (e) => e.email && (norm(e.name).includes(norm(auditAuditorName)) || norm(auditAuditorName).includes(norm(e.name)))
          )
        : undefined);
    const resolvedAuditorEmail =
      (editingAction.auditorEmail || matchedAudit?.auditorEmail || matchedAuditorEmp?.email || '')
        .trim()
        .toLowerCase();

    const matchedResult =
      auditResults.find(
        (r) =>
          r.auditId === editingAction.auditId &&
          norm(r.componentName) === norm(editingAction.componentName) &&
          norm(r.checkpointText) === norm(editingAction.checkpointText) &&
          Boolean(r.photoUrl)
      ) ||
      auditResults.find(
        (r) =>
          r.auditId === editingAction.auditId &&
          norm(r.componentName) === norm(editingAction.componentName) &&
          norm(r.checkpointText) === norm(editingAction.checkpointText)
      ) ||
      auditResults.find(
        (r) =>
          r.auditId === editingAction.auditId &&
          norm(r.checkpointText) === norm(editingAction.checkpointText)
      );

    const emailPayloadAction: any = {
      ...editingAction,
      ...updates,
      photoUrl: editingAction.photoUrl || matchedResult?.photoUrl || undefined,
      auditorName: auditAuditorName || editingAction.auditorEmail || 'Auditor',
      auditorEmail: resolvedAuditorEmail || undefined,
    };

    // 1. Instantly update React local state so UI updates immediately without lag
    setActions((prev) =>
      prev.map((a) => (a.actionId === editingAction.actionId ? { ...a, ...updates, ...emailPayloadAction } : a))
    );

    // 2. Save immediately to local storage engine
    StorageEngine.updateActionDetailed(editingAction.actionId, updates);

    const rawToEmails = (updates.assignedEmail !== undefined ? updates.assignedEmail : editingAction.assignedEmail) || '';
    const toList = Array.from(
      new Set(
        [rawToEmails]
          .filter(Boolean)
          .flatMap((c) => (c || '').split(',').map((x: string) => x.trim().toLowerCase()).filter(Boolean))
      )
    );
    if (toList.length === 0) {
      toList.push('mehul.chikhaliya@borosil.com');
    }
    const ccList = Array.from(
      new Set(
        [
          updates.ccEmail || editingAction.ccEmail,
          resolvedAuditorEmail,
          'process.qa@borosil.com',
        ]
          .filter(Boolean)
          .flatMap((c) => (c || '').split(',').map((x: string) => x.trim().toLowerCase()).filter(Boolean))
      )
    );

    // 3. Dispatch email notifications (include auditorEmail explicitly on BOTH Verification & Closure mails, and notify new FPR when reassigned)
    if (newStatus === 'Pending Verification') {
      fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toList,
          cc: ccList,
          auditorEmail: resolvedAuditorEmail || undefined,
          type: 'ACTION_PENDING_VERIFICATION',
          actionClosure: emailPayloadAction,
          subject: `[VERIFICATION REQUIRED] Action Resolved: ${editingAction.componentName} (Audit #${editingAction.auditId}) - Awaiting Admin Shop-Floor Verification`,
        }),
      }).catch((mailErr) => console.warn('[Verification request email dispatch notice]:', mailErr));
    } else if (newStatus === 'Closed') {
      fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toList,
          cc: ccList,
          auditorEmail: resolvedAuditorEmail || undefined,
          type: 'ACTION_CLOSURE',
          actionClosure: emailPayloadAction,
          subject: `[ACTION CLOSED & VERIFIED] ${editingAction.componentName} - ${editingAction.lineName || editingAction.sectionName} (Audit #${editingAction.auditId})`,
        }),
      }).catch((mailErr) => console.warn('[Closure email dispatch notice]:', mailErr));
    } else if (deptChanged && updates.responsibleDepartment) {
      fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toList,
          cc: ccList,
          auditorEmail: resolvedAuditorEmail || undefined,
          department: updates.responsibleDepartment,
          header: {
            auditId: editingAction.auditId,
            auditDate: (editingAction.createdAt || new Date().toISOString()).slice(0, 10),
            sectionId: editingAction.sectionId || '',
            sectionName: editingAction.sectionName || editingAction.sectionId || '',
            lineId: editingAction.lineId || '',
            lineName: editingAction.lineName || editingAction.lineId || '',
            equipmentName: editingAction.equipmentName || '',
            auditorName: auditAuditorName || currentUser?.name || 'Engineering Team',
          },
          results: [],
          actions: [emailPayloadAction],
          subject: `[DEPT REASSIGNED: ${updates.responsibleDepartment}] ${editingAction.componentName} - ${editingAction.lineName || editingAction.sectionName} (${editingAction.actionId})`,
        }),
      }).catch((mailErr) => console.warn('[Department reassignment email dispatch notice]:', mailErr));
    }

    try {
      await SupabaseBackendClient.updateActionDetailed(editingAction.actionId, updates, emailPayloadAction);
      refreshActionsFromCloud(true).catch(() => {});
    } catch (err) {
      console.warn('Action sync notice:', err);
    } finally {
      setSaving(false);
      setEditingAction(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 animate-fade-in font-sans">
      {/* ── TOP BANNER ────────────────────────────────────────────────────── */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
            <span>ACTION ITEMS &amp; DEVIATION CLOSURE TRACKER</span>
            {isDeptScopedEngineering && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-black">
                <Lock className="w-3 h-3" />
                <span>{currentUser?.department || 'Your Department'} Points Only</span>
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-semibold">
            Track Deviation Observations, Standard Parameters, Measured Values, Potential Impacts, RCA, and CAPA Resolutions.
          </p>
        </div>

        {/* Sync Button, Help Guide & Global Search Box */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowHelpGuide(true)}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 text-amber-900 text-xs font-black transition shadow-xs cursor-pointer shrink-0"
            title="Step-by-step visual SOP guide on how to close open deviation points"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
            <span>Closure Guide (SOP)</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={handleSendDigestNow}
              disabled={sendingDigest}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition shadow-xs cursor-pointer shrink-0 disabled:opacity-60"
              title={`Send ${digestConfig.frequencyDays}-Day Open Points Infographic Digest email immediately`}
            >
              <Mail className={`w-3.5 h-3.5 text-rose-600 ${sendingDigest ? 'animate-bounce' : ''}`} />
              <span>{sendingDigest ? 'Sending Digest...' : `${digestConfig.frequencyDays}-Day Digest Email`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => refreshActionsFromCloud(false)}
            disabled={isRefreshing}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition shadow-xs cursor-pointer shrink-0 disabled:opacity-60"
            title="Fetch live updates from Supabase Cloud database"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Sync Cloud'}</span>
            {lastSyncedTime && (
              <span className="text-[10px] text-indigo-500 font-semibold hidden sm:inline">
                ({lastSyncedTime})
              </span>
            )}
          </button>

          <div className="relative min-w-[260px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search Point ID, Component, Audit..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-8 py-1.5 text-xs text-slate-800 font-semibold focus:outline-none focus:border-indigo-500 transition shadow-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                title="Clear Search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Digest Sent Success Notice */}
      {digestSuccessMsg && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3.5 text-emerald-900 text-xs font-bold flex items-center space-x-2 animate-fade-in shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{digestSuccessMsg}</span>
        </div>
      )}

      {/* ── ENGINEERING SOP QUICK GUIDE BANNER (SLIM 70% HEIGHT) ───────────────── */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 text-white rounded-xl py-2 px-3.5 shadow-sm border border-indigo-700/40 flex items-center justify-between gap-2.5">
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <BookOpen className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-center space-x-2 truncate">
            <span className="text-[9px] font-black uppercase tracking-wider text-amber-300 bg-amber-400/15 px-1.5 py-0.5 rounded border border-amber-400/25 shrink-0">
              SOP Guide
            </span>
            <span className="text-xs font-extrabold text-white truncate">
              How to Close Open Deviation Points (RCA &bull; CAPA &bull; After Photos)
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowHelpGuide(true)}
          className="px-3 py-1 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-lg text-xs font-black transition shadow-xs flex items-center space-x-1 shrink-0 cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5 text-slate-950" />
          <span>View Guide →</span>
        </button>
      </div>

      {/* ── DEEP LINK / DIRECT SCOPE BANNER ─────────────────────────────────── */}
      {(scopedActionId || scopedAuditId) && (
        <div className="bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-300 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center space-x-2.5 text-xs font-bold text-sky-900">
            <Target className="w-4 h-4 text-sky-600 shrink-0" />
            <span>
              {scopedActionId
                ? `Focused on Point ID: ${scopedActionId}`
                : `Showing Audit Deviation Points for Audit #${scopedAuditId} (${filteredActions.length} point${filteredActions.length === 1 ? '' : 's'})`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setScopedAuditId(null);
              setScopedActionId(null);
              setAutoOpenedActionId(null);
              onClearDeepLink?.();
            }}
            className="px-3 py-1.5 bg-white hover:bg-sky-100 text-sky-800 border border-sky-300 rounded-xl text-[11px] font-extrabold transition cursor-pointer shadow-xs"
          >
            Show All Action Points
          </button>
        </div>
      )}

      {/* ── SUB-TABS & KPI STATUS BAR ────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <button
          type="button"
          onClick={() => setActiveSubTab('ALL')}
          className={`p-3 rounded-2xl border text-left transition flex items-center justify-between shadow-xs cursor-pointer ${
            activeSubTab === 'ALL'
              ? 'bg-indigo-600 border-indigo-700 text-white ring-2 ring-indigo-400/30'
              : 'bg-white border-slate-200/90 hover:bg-slate-50 text-slate-700'
          }`}
        >
          <div>
            <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${activeSubTab === 'ALL' ? 'text-indigo-100' : 'text-slate-400'}`}>
              All Actions
            </span>
            <div className={`text-xl font-black mt-0.5 ${activeSubTab === 'ALL' ? 'text-white' : 'text-slate-900'}`}>
              {totalCount}
            </div>
          </div>
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${activeSubTab === 'ALL' ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
            <Layers className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('Open')}
          className={`p-3 rounded-2xl border text-left transition flex items-center justify-between shadow-xs cursor-pointer ${
            activeSubTab === 'Open'
              ? 'bg-rose-600 border-rose-700 text-white ring-2 ring-rose-400/30'
              : 'bg-white border-slate-200/90 hover:bg-rose-50/50 text-slate-700'
          }`}
        >
          <div>
            <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${activeSubTab === 'Open' ? 'text-rose-100' : 'text-slate-400'}`}>
              Open / Pending
            </span>
            <div className={`text-xl font-black mt-0.5 ${activeSubTab === 'Open' ? 'text-white' : 'text-rose-600'}`}>
              {openCount}
            </div>
          </div>
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${activeSubTab === 'Open' ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-600'}`}>
            <AlertTriangle className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('In Progress')}
          className={`p-3 rounded-2xl border text-left transition flex items-center justify-between shadow-xs cursor-pointer ${
            activeSubTab === 'In Progress'
              ? 'bg-blue-600 border-blue-700 text-white ring-2 ring-blue-400/30'
              : 'bg-white border-slate-200/90 hover:bg-blue-50/50 text-slate-700'
          }`}
        >
          <div>
            <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${activeSubTab === 'In Progress' ? 'text-blue-100' : 'text-slate-400'}`}>
              In Progress
            </span>
            <div className={`text-xl font-black mt-0.5 ${activeSubTab === 'In Progress' ? 'text-white' : 'text-blue-600'}`}>
              {inProgressCount}
            </div>
          </div>
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${activeSubTab === 'In Progress' ? 'bg-blue-500 text-white' : 'bg-blue-50 text-blue-600'}`}>
            <Clock className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('Pending Verification')}
          className={`p-3 rounded-2xl border text-left transition flex items-center justify-between shadow-xs cursor-pointer ${
            activeSubTab === 'Pending Verification'
              ? 'bg-amber-600 border-amber-700 text-white ring-2 ring-amber-400/30'
              : 'bg-white border-slate-200/90 hover:bg-amber-50/50 text-slate-700'
          }`}
        >
          <div>
            <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${activeSubTab === 'Pending Verification' ? 'text-amber-100' : 'text-amber-700 font-black'}`}>
              Pending Verify
            </span>
            <div className={`text-xl font-black mt-0.5 ${activeSubTab === 'Pending Verification' ? 'text-white' : 'text-amber-600'}`}>
              {pendingVerificationCount}
            </div>
          </div>
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${activeSubTab === 'Pending Verification' ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-600'}`}>
            <ShieldCheck className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('Overdue')}
          className={`p-3 rounded-2xl border text-left transition flex items-center justify-between shadow-xs cursor-pointer ${
            activeSubTab === 'Overdue'
              ? 'bg-red-700 border-red-800 text-white ring-2 ring-red-400/30'
              : 'bg-white border-slate-200/90 hover:bg-red-50/50 text-slate-700'
          }`}
        >
          <div>
            <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${activeSubTab === 'Overdue' ? 'text-red-100' : 'text-slate-400'}`}>
              Overdue
            </span>
            <div className={`text-xl font-black mt-0.5 ${activeSubTab === 'Overdue' ? 'text-white' : 'text-red-700'}`}>
              {overdueCount}
            </div>
          </div>
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${activeSubTab === 'Overdue' ? 'bg-red-600 text-white' : 'bg-red-100 text-red-700'}`}>
            <Clock className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('Closed')}
          className={`p-3 rounded-2xl border text-left transition flex items-center justify-between shadow-xs cursor-pointer ${
            activeSubTab === 'Closed'
              ? 'bg-emerald-600 border-emerald-700 text-white ring-2 ring-emerald-400/30'
              : 'bg-white border-slate-200/90 hover:bg-emerald-50/50 text-slate-700'
          }`}
        >
          <div>
            <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${activeSubTab === 'Closed' ? 'text-emerald-100' : 'text-slate-400'}`}>
              Closed / Done
            </span>
            <div className={`text-xl font-black mt-0.5 ${activeSubTab === 'Closed' ? 'text-white' : 'text-emerald-600'}`}>
              {closedCount}
            </div>
          </div>
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${activeSubTab === 'Closed' ? 'bg-emerald-500 text-white' : 'bg-emerald-50 text-emerald-600'}`}>
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* ── SECONDARY FILTERS, GLOBAL SEARCH & PAGINATION CONTROLS ──────────── */}
      <div className="bg-white px-5 py-3.5 rounded-2xl border border-slate-200/90 shadow-sm space-y-3 text-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-indigo-500 absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="Global Search: Enter Point ID (e.g. PT-261223-...), Audit ID, Component, Checkpoint, Section, Line, FPR Name, RCA or Remarks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-24 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1.5 inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-extrabold cursor-pointer transition"
            >
              <X className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Department Filter (Locked for Engineering users to their own department only) */}
          {isDeptScopedEngineering ? (
            <div className="flex items-center space-x-1.5 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200 text-indigo-800">
              <Lock className="w-3.5 h-3.5 text-indigo-600" />
              <span className="font-bold">Dept:</span>
              <span className="font-black">{currentUser?.department || 'Assigned Dept'} Only</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <Building className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-500 font-bold">Dept:</span>
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="bg-transparent text-slate-800 font-bold focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Departments</option>
                {departmentsList.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          )}

          {/* Priority Filter */}
          <div className="flex items-center space-x-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <Sliders className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-500 font-bold">Priority:</span>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="bg-transparent text-slate-800 font-bold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
            </select>
          </div>

          {/* Page Size Selector */}
          <div className="flex items-center space-x-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <span className="text-slate-500 font-bold">Per Page:</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="bg-transparent text-slate-800 font-bold focus:outline-none cursor-pointer"
            >
              <option value={10}>10 items</option>
              <option value={25}>25 items</option>
              <option value={50}>50 items</option>
            </select>
          </div>
        </div>

        {/* Pagination Summary & Buttons */}
        <div className="flex items-center space-x-3 ml-auto">
          <span className="text-slate-500 font-bold text-[11px]">
            Showing <strong className="text-slate-800">{filteredActions.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}-{Math.min(currentPage * pageSize, filteredActions.length)}</strong> of <strong className="text-slate-800">{filteredActions.length}</strong>
          </span>

          <div className="flex items-center space-x-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-600 transition"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="px-2.5 py-1 bg-slate-100 text-slate-800 rounded-lg font-bold text-xs">
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-600 transition"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        </div>
      </div>

      {/* ── ACTION ITEMS LIST CARDS ──────────────────────────────────────────── */}
      <div className="space-y-4">
        {paginatedActions.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-3 shadow-sm">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="text-base font-extrabold text-slate-900">No Action Items Found</h3>
            <p className="text-xs text-slate-500 font-semibold">
              No deviation actions match your selected tab &amp; filter criteria.
            </p>
          </div>
        ) : (
          paginatedActions.map((act, idx) => {
            const hasPermission = canUserEditAction(act);

            return (
              <div
                key={`${act.actionId}-${act.auditId}-${idx}`}
                className={`p-5 md:p-6 rounded-3xl border transition shadow-md ${
                  act.status === 'Closed'
                    ? 'bg-slate-50/90 border-slate-200 opacity-90'
                    : act.status === 'Overdue'
                    ? 'bg-rose-50/50 border-rose-300'
                    : 'bg-white border-slate-200/90'
                }`}
              >
                {/* ── Card Header Row ─────────────────────────────────────────── */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5 mb-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-black text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-lg border border-indigo-200">
                      {act.actionId}
                    </span>
                    <span className="text-xs text-slate-400 font-semibold">
                      Audit #{act.auditId}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 text-[10px] font-black rounded-lg ${
                        act.priority === 'Critical'
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : act.priority === 'High'
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-blue-100 text-blue-800 border border-blue-300'
                      }`}
                    >
                      {act.priority} Priority
                    </span>

                    {(act.responsibleDepartment || canChangeDepartment) && (
                      <span className="bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold px-2.5 py-0.5 rounded-lg inline-flex items-center space-x-1.5">
                        <Building className="w-3 h-3 text-slate-400" />
                        <span>{act.responsibleDepartment || 'Unassigned'}</span>
                        {canChangeDepartment && canUserManageAction(act, currentUser) && (
                          <button
                            type="button"
                            onClick={() => handleOpenStatusModal(act)}
                            className="text-indigo-600 hover:text-indigo-800 underline font-extrabold ml-1 cursor-pointer"
                            title="Modify assigned department"
                          >
                            Edit Dept
                          </button>
                        )}
                      </span>
                    )}

                    {(act.lineName || act.sectionName) && (
                      <span className="bg-slate-50 text-slate-600 border border-slate-200 text-[10px] font-bold px-2 py-0.5 rounded-lg flex items-center space-x-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{act.lineName || act.sectionName}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    {/* Status Pill */}
                    <span
                      className={`px-3 py-1 text-xs font-black rounded-xl shadow-xs flex items-center space-x-1.5 ${
                        act.status === 'Closed'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : act.status === 'Pending Verification'
                          ? 'bg-amber-100 text-amber-900 border border-amber-400 ring-2 ring-amber-300/40'
                          : act.status === 'In Progress'
                          ? 'bg-blue-100 text-blue-800 border border-blue-300'
                          : act.status === 'Overdue'
                          ? 'bg-rose-200 text-rose-900 border border-rose-400'
                          : 'bg-rose-100 text-rose-800 border border-rose-300'
                      }`}
                    >
                      {act.status === 'Pending Verification' && <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />}
                      <span>{act.status}</span>
                    </span>
                  </div>
                </div>

                {/* ── Pending Verification Alert Banner (Shop-Floor Inspection Required) ── */}
                {act.status === 'Pending Verification' && (
                  <div className="mb-3.5 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-start sm:items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-amber-950 flex items-center space-x-2">
                          <span>Awaiting Admin Shop-Floor Physical Verification</span>
                          <span className="bg-amber-200/80 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-md">
                            Action Resolved
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-amber-800 mt-0.5">
                          Resolved by <strong className="text-amber-950">{act.resolvedBy || act.responsiblePerson || 'Department Engineer'}</strong> on <strong className="text-amber-950">{act.resolvedDate || 'recently'}</strong>. Official closure requires Admin physical inspection in actual.
                        </div>
                      </div>
                    </div>
                    {canVerifyAndClose && (
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenStatusModal(act);
                          setNewStatus('Closed');
                        }}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold transition shadow-md shadow-emerald-600/20 flex items-center space-x-1.5 self-start sm:self-center cursor-pointer shrink-0"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Verify &amp; Close Point</span>
                      </button>
                    )}
                  </div>
                )}

                {/* ── Component & Checkpoint Details Grid ────────────────────── */}
                <div className="space-y-3 text-xs">
                  {/* Title */}
                  <div className="flex items-center space-x-2">
                    <h3 className="text-base font-black text-slate-900">
                      {act.componentName}
                    </h3>
                  </div>

                  {/* Complete Specification & Finding Matrix */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200">
                    {/* Checkpoint */}
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Audit Checkpoint
                      </span>
                      <p className="font-bold text-slate-900">{act.checkpointText || '-'}</p>
                    </div>

                    {/* Standard Parameter / Spec */}
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Standard Parameter / Spec
                      </span>
                      <p className="font-extrabold text-indigo-700 bg-indigo-50/60 px-2 py-0.5 rounded-md border border-indigo-100 inline-block">
                        {act.standardParameter || '-'}
                      </p>
                    </div>

                    {/* Actual Value Measured */}
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Actual Value Measured
                      </span>
                      <p className="font-extrabold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block">
                        {act.actualValue || '-'}
                      </p>
                    </div>

                    {/* Observation / Deviation Finding */}
                    <div className="space-y-0.5 md:col-span-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500 block">
                        Observation / Finding Remarks
                      </span>
                      <p className="font-bold text-rose-800 bg-rose-50/50 p-2 rounded-xl border border-rose-100">
                        {act.observation || '-'}
                      </p>
                    </div>

                    {/* Potential Impact */}
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">
                        Potential Impact / Failure Risk
                      </span>
                      <p className="font-bold text-amber-900 bg-amber-50/60 p-2 rounded-xl border border-amber-100">
                        {act.potentialImpact || '-'}
                      </p>
                    </div>

                    {/* Recommended Action */}
                    <div className="space-y-0.5 md:col-span-2 lg:col-span-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 block">
                        Recommended Action
                      </span>
                      <p className="font-bold text-emerald-900 bg-emerald-50/70 p-2 rounded-xl border border-emerald-100">
                        {act.recommendedAction || '-'}
                      </p>
                    </div>
                  </div>

                  {/* ── Photo Evidence Box (Finding / Before & Closure / After) ── */}
                  <div className="bg-slate-50/90 p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block shrink-0 flex items-center space-x-1">
                        <Camera className="w-3.5 h-3.5 text-slate-400" />
                        <span>Evidence Photos:</span>
                      </span>

                      {act.photoUrl ? (
                        <button
                          type="button"
                          onClick={() => setActivePhotoModal(act.photoUrl || null)}
                          className="flex items-center space-x-2 bg-white px-3 py-1.5 rounded-xl border border-rose-200 shadow-2xs hover:border-rose-400 hover:bg-rose-50/30 cursor-pointer transition text-left group"
                        >
                          <img
                            src={act.photoUrl}
                            alt="Finding photo"
                            className="w-8 h-8 object-cover rounded-lg border border-rose-200 group-hover:scale-105 transition"
                          />
                          <div>
                            <span className="text-[10px] font-black text-rose-700 block uppercase">
                              Finding (Before Photo)
                            </span>
                            <span className="text-[9px] text-slate-400 font-semibold flex items-center space-x-0.5">
                              <span>Click to enlarge</span>
                              <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                            </span>
                          </div>
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400 bg-white px-2.5 py-1 rounded-lg border border-slate-200 inline-flex items-center space-x-1">
                          <Camera className="w-3 h-3 text-slate-300" />
                          <span>No initial finding photo attached during audit</span>
                        </span>
                      )}

                      {act.closurePhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setActivePhotoModal(act.closurePhotoUrl || null)}
                          className="flex items-center space-x-2 bg-white px-3 py-1.5 rounded-xl border border-emerald-200 shadow-2xs hover:border-emerald-400 hover:bg-emerald-50/30 cursor-pointer transition text-left group"
                        >
                          <img
                            src={act.closurePhotoUrl}
                            alt="Closure evidence"
                            className="w-8 h-8 object-cover rounded-lg border border-emerald-300 group-hover:scale-105 transition"
                          />
                          <div>
                            <span className="text-[10px] font-black text-emerald-700 block uppercase">
                              Resolved (After Photo)
                            </span>
                            <span className="text-[9px] text-slate-400 font-semibold flex items-center space-x-0.5">
                              <span>Click to enlarge</span>
                              <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                            </span>
                          </div>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* ── CAPA & Root Cause Analysis (RCA) Section ── */}
                  {(act.status === 'Closed' || act.status === 'Pending Verification' || activeSubTab === 'Closed' || activeSubTab === 'Pending Verification' || Boolean(act.rootCause) || Boolean(act.correctiveAction) || Boolean(act.preventiveAction) || Boolean(act.closureRemark) || Boolean(act.targetClosureDate)) && (
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-black text-slate-800 uppercase tracking-wider flex items-center space-x-1.5">
                          <Wrench className="w-3.5 h-3.5 text-indigo-600" />
                          <span>CAPA &amp; Root Cause Analysis (RCA)</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {act.closedDate && (
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-md border border-emerald-200 flex items-center space-x-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Closed on {act.closedDate} {act.closedBy ? `by ${act.closedBy}` : ''}</span>
                            </span>
                          )}
                          {act.status === 'Pending Verification' && (
                            <span className="text-[10px] font-black text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-md border border-amber-300 flex items-center space-x-1">
                              <ShieldCheck className="w-3 h-3 text-amber-700" />
                              <span>Submitted on {act.resolvedDate || 'recently'} {act.resolvedBy ? `by ${act.resolvedBy}` : ''} (Awaiting Admin Verification)</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2 text-xs">
                        {/* Target Closure Date (TCD) */}
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                          <strong className="text-slate-500 font-bold block text-[10px] uppercase tracking-wider">
                            Target Closure Date (TCD):
                          </strong>
                          <p className="text-slate-900 font-bold mt-0.5">
                            {act.targetClosureDate || act.targetDate || '-'}
                          </p>
                        </div>

                        {/* Root Cause Analysis (RCA) */}
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                          <strong className="text-slate-500 font-bold block text-[10px] uppercase tracking-wider">
                            Root Cause Analysis (RCA):
                          </strong>
                          <p className="text-slate-900 font-semibold mt-0.5 whitespace-pre-wrap">
                            {act.rootCause || '-'}
                          </p>
                        </div>

                        {/* Corrective Action Taken */}
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                          <strong className="text-slate-500 font-bold block text-[10px] uppercase tracking-wider">
                            Corrective Action Taken:
                          </strong>
                          <p className="text-slate-900 font-semibold mt-0.5 whitespace-pre-wrap">
                            {act.correctiveAction || '-'}
                          </p>
                        </div>

                        {/* Preventive Action (CAPA) */}
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                          <strong className="text-slate-500 font-bold block text-[10px] uppercase tracking-wider">
                            Preventive Action (CAPA):
                          </strong>
                          <p className="text-slate-900 font-semibold mt-0.5 whitespace-pre-wrap">
                            {act.preventiveAction || '-'}
                          </p>
                        </div>

                        {/* Maintenance Remarks / SAP Order */}
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                          <strong className="text-slate-500 font-bold block text-[10px] uppercase tracking-wider">
                            Maintenance Remarks / SAP Order:
                          </strong>
                          <p className="text-slate-900 font-semibold mt-0.5 whitespace-pre-wrap">
                            {act.closureRemark || '-'}
                          </p>
                        </div>

                        {/* Admin Physical Verification Details */}
                        {(Boolean(act.verifiedBy) || Boolean(act.adminVerificationRemarks)) && (
                          <div className="bg-emerald-50/90 p-2.5 rounded-xl border border-emerald-200">
                            <strong className="text-emerald-800 font-black block text-[10px] uppercase tracking-wider flex items-center space-x-1">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Admin Physical Shop-Floor Verification:</span>
                            </strong>
                            <p className="text-emerald-950 font-semibold mt-0.5">
                              {act.verifiedBy && (
                                <span>Verified on <strong className="text-emerald-900">{act.verifiedDate || act.closedDate}</strong> by <strong className="text-emerald-900">{act.verifiedBy}</strong>. </span>
                              )}
                              {act.adminVerificationRemarks && (
                                <span className="text-emerald-900 block mt-0.5 italic">
                                  &ldquo;{act.adminVerificationRemarks}&rdquo;
                                </span>
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ── Footer Bar: FPR, Dates, Evidence Photos & Update Button ── */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-3 text-slate-500 text-[11px] font-semibold">
                      <span className="flex items-center space-x-1">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>FPR Lead: <strong className="text-slate-800">{act.responsiblePerson || '-'}</strong></span>
                      </span>

                      <span className="flex items-center space-x-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Target: <strong className="text-slate-800">{act.targetDate || '-'}</strong></span>
                      </span>

                      {act.targetClosureDate && (
                        <span className="text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-md flex items-center space-x-1">
                          <Target className="w-3.5 h-3.5 text-indigo-600" />
                          <span>TCD: {act.targetClosureDate}</span>
                        </span>
                      )}

                      {act.status === 'Pending Verification' && (
                        <span className="text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded-md flex items-center space-x-1 border border-amber-200">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span>Awaiting Admin Inspection</span>
                        </span>
                      )}

                      {act.closedDate && (
                        <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-md flex items-center space-x-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Closed: {act.closedDate} {act.closedBy ? `(${act.closedBy})` : ''}</span>
                        </span>
                      )}

                      {act.verifiedBy && (
                        <span className="text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-md flex items-center space-x-1 border border-indigo-200">
                          <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Verified: {act.verifiedBy}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-3 shrink-0 self-end sm:self-center">
                      {/* Department-Protected Action Button */}
                      {act.status === 'Closed' && !canVerifyAndClose ? (
                        <div
                          className="px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-xl text-[11px] font-bold border border-emerald-200 flex items-center space-x-1.5"
                          title="Verified & Closed by Admin / Auditor"
                        >
                          <Lock className="w-3 h-3 text-emerald-600" />
                          <span>Closed (Verified)</span>
                        </div>
                      ) : hasPermission ? (
                        <button
                          onClick={() => handleOpenStatusModal(act)}
                          className={`px-4 py-2 text-white rounded-xl text-xs font-extrabold transition shadow-md flex items-center space-x-1.5 cursor-pointer ${
                            act.status === 'Closed'
                              ? 'bg-slate-700 hover:bg-slate-600 shadow-slate-600/20'
                              : act.status === 'Pending Verification' && canVerifyAndClose
                              ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/20'
                              : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/20'
                          }`}
                        >
                          {act.status === 'Closed' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span>View / Edit Closure</span>
                            </>
                          ) : act.status === 'Pending Verification' && canVerifyAndClose ? (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Verify &amp; Close</span>
                            </>
                          ) : act.status === 'Pending Verification' ? (
                            <>
                              <Wrench className="w-3.5 h-3.5" />
                              <span>Update Submission</span>
                            </>
                          ) : (
                            <>
                              <Wrench className="w-3.5 h-3.5" />
                              <span>Update RCA / Submit</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <div
                          className="px-3 py-1.5 bg-slate-100 text-slate-500 rounded-xl text-[11px] font-bold border border-slate-200 flex items-center space-x-1.5"
                          title="Only the assigned department lead or Admin can edit this action"
                        >
                          <Lock className="w-3 h-3 text-slate-400" />
                          <span>{act.responsibleDepartment || 'Assigned Dept'} Only</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ── BOTTOM PAGINATION BAR ───────────────────────────────────────────── */}
      {filteredActions.length > pageSize && (
        <div className="bg-white px-5 py-3.5 rounded-2xl border border-slate-200/90 shadow-sm flex items-center justify-between text-xs">
          <span className="text-slate-500 font-bold text-[11px]">
            Page <strong className="text-slate-800">{currentPage}</strong> of <strong className="text-slate-800">{totalPages}</strong> ({filteredActions.length} total items)
          </span>

          <div className="flex items-center space-x-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(1)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-600 font-bold transition"
            >
              First
            </button>

            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-600 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum = i + 1;
              if (totalPages > 5 && currentPage > 3) {
                pageNum = currentPage - 3 + i;
                if (pageNum > totalPages) pageNum = totalPages - (4 - i);
              }
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-7 h-7 rounded-lg font-bold text-xs transition ${
                    currentPage === pageNum
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'border border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-600 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(totalPages)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-600 font-bold transition"
            >
              Last
            </button>
          </div>
        </div>
      )}

      {/* ── FULL-SCREEN PHOTO ZOOM MODAL ─────────────────────────────────────── */}
      {activePhotoModal && typeof window !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-hidden animate-fade-in"
          onClick={() => setActivePhotoModal(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh] p-2 bg-white rounded-2xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <img src={activePhotoModal} alt="Enlarged finding / evidence" className="max-w-full max-h-[82vh] object-contain rounded-xl" />
            <button
              onClick={() => setActivePhotoModal(null)}
              className="absolute top-4 right-4 bg-slate-900/80 hover:bg-slate-900 text-white p-2 rounded-full shadow-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* ── UPDATE / CLOSURE / RCA MODAL (CENTERED POPUP) ────────────────────── */}
      {editingAction && typeof window !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden animate-fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            {/* Sticky Header */}
            <div className="bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="space-y-0.5">
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-xs font-black text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-lg border border-indigo-200">
                    {editingAction.actionId}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    Audit #{editingAction.auditId}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center space-x-2">
                  <Wrench className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="truncate">{editingAction.componentName}</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingAction(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
              {/* Deviation Details Summary */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-800">
                  <span className="text-slate-400 font-semibold">Checkpoint: </span>
                  {editingAction.checkpointText}
                </div>
                <div className="font-bold text-rose-700">
                  <span className="text-slate-400 font-semibold">Finding / Observation: </span>
                  {editingAction.observation}
                </div>
                {editingAction.standardParameter && (
                  <div className="font-bold text-indigo-800">
                    <span className="text-slate-400 font-semibold">Standard Spec: </span>
                    {editingAction.standardParameter}
                  </div>
                )}
              </div>

              {/* Admin & Engineering: Modify Responsible Department & Auto-Resolve FPR */}
              {canChangeDepartment && (
                <div className="bg-indigo-50/70 p-3.5 rounded-2xl border border-indigo-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-indigo-950 font-extrabold flex items-center space-x-1.5">
                      <Building className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Responsible Department (Change / Reassign)</span>
                    </label>
                    <span className="text-[10px] font-bold text-indigo-700 bg-white px-2 py-0.5 rounded-md border border-indigo-100">
                      {isStrictAdmin ? 'Admin Control' : 'Engineering Control'}
                    </span>
                  </div>
                  <select
                    value={newDepartment}
                    onChange={(e) => handleDepartmentReassign(e.target.value)}
                    className="w-full bg-white border border-indigo-300 rounded-xl px-3 py-2 text-xs font-extrabold text-indigo-950 focus:outline-none focus:border-indigo-500 shadow-xs cursor-pointer"
                  >
                    <option value="">-- Select Department --</option>
                    {allDepartmentOptions.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                  {newDepartment && (
                    <div className="text-[11px] text-indigo-900 bg-white/90 px-3 py-2 rounded-xl border border-indigo-100 space-y-0.5">
                      <div>
                        <span className="text-slate-500 font-semibold">Auto FPR Lead: </span>
                        <strong>{newResponsiblePerson || `${newDepartment} Team`}</strong>
                        {newAssignedEmail ? ` (${newAssignedEmail})` : ''}
                      </div>
                      {newCcPerson && (
                        <div className="text-[10px] text-slate-600">
                          <span className="font-semibold">HOD CC: </span>
                          {newCcPerson}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Status & TCD in 2 Columns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 font-bold block mb-1">
                    Action Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => {
                      setNewStatus(e.target.value as any);
                      setModalError(null);
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500 shadow-xs cursor-pointer"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Pending Verification">Pending Verification (Awaiting Shop-Floor Check)</option>
                    {canVerifyAndClose && (
                      <option value="Closed">Verified in Actual &amp; Closed ✓ (Admin / Auditor)</option>
                    )}
                    <option value="Overdue">Overdue</option>
                  </select>
                  {!canVerifyAndClose && (
                    <span className="text-[10px] text-amber-700 font-semibold block mt-1">
                      Submit as &ldquo;Pending Verification&rdquo; with After Photo. Only Admin or Auditor can physically verify &amp; mark Closed.
                    </span>
                  )}
                </div>

                <div>
                  <label className="text-slate-700 font-bold block mb-1">Target Closure Date (TCD)</label>
                  <input
                    type="date"
                    value={newTcd}
                    onChange={(e) => setNewTcd(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500 shadow-xs"
                  />
                </div>
              </div>

              {/* Root Cause Analysis (RCA) */}
              <div>
                <label className="text-slate-700 font-bold block mb-1">
                  Root Cause Analysis (RCA) <span className="text-slate-400 font-normal">(Why did the failure occur?)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Explain the root mechanism or reason for deviation..."
                  value={newRootCause}
                  onChange={(e) => setNewRootCause(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-indigo-500 transition shadow-xs"
                />
              </div>

              {/* Corrective Action Taken */}
              <div>
                <label className="text-slate-700 font-bold block mb-1">
                  Corrective Action Taken <span className="text-slate-400 font-normal">(Immediate repair / fix)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Immediate repair, replacement, or calibration completed..."
                  value={newCorrectiveAction}
                  onChange={(e) => setNewCorrectiveAction(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-indigo-500 transition shadow-xs"
                />
              </div>

              {/* Preventive Action (CAPA) */}
              <div>
                <label className="text-slate-700 font-bold block mb-1">
                  Preventive Action (CAPA) <span className="text-slate-400 font-normal">(To prevent recurrence)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="PM schedule update, design modification, or SOP training..."
                  value={newPreventiveAction}
                  onChange={(e) => setNewPreventiveAction(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-indigo-500 transition shadow-xs"
                />
              </div>

              {/* Upload After Photo (Closure Evidence — Mandatory on Verification/Closure) */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <label className="text-slate-700 font-bold flex items-center justify-between">
                  <span>
                    Upload After Photo / Closure Evidence{' '}
                    {(newStatus === 'Pending Verification' || newStatus === 'Closed') && (
                      <span className="text-rose-600 font-black">* (Mandatory)</span>
                    )}
                  </span>
                </label>
                <div className="flex items-center space-x-3">
                  {newClosurePhoto ? (
                    <div className="relative group">
                      <img
                        src={newClosurePhoto}
                        alt="After evidence"
                        className="w-16 h-16 object-cover rounded-xl border-2 border-emerald-400 shadow-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setNewClosurePhoto('')}
                        className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full p-0.5 shadow hover:bg-rose-700"
                        title="Remove Photo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-xl border border-dashed border-slate-300 flex items-center justify-center text-slate-400 bg-slate-50">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Camera */}
                    <label className="cursor-pointer inline-flex items-center space-x-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-3 py-1.5 rounded-xl text-xs font-extrabold transition shadow-xs">
                      <Camera className="w-3.5 h-3.5" />
                      <span>Camera</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>

                    {/* Gallery */}
                    <label className="cursor-pointer inline-flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-extrabold transition shadow-xs">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Gallery / File</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Admin Exception Toggle when closing/verifying without After Photo */}
                {isStrictAdmin && !newClosurePhoto && (newStatus === 'Closed' || newStatus === 'Pending Verification') && (
                  <label className="flex items-center space-x-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-[11px] font-bold text-amber-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowCloseWithoutPhoto}
                      onChange={(e) => {
                        setAllowCloseWithoutPhoto(e.target.checked);
                        setModalError(null);
                      }}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>Admin Exception: Allow verifying / closing this point without After Photo</span>
                  </label>
                )}
              </div>

              {/* Maintenance Remarks / SAP Order */}
              <div>
                <label className="text-slate-700 font-bold block mb-1">Maintenance Remarks / SAP Order</label>
                <textarea
                  rows={2}
                  placeholder="Enter SAP work order number, spares consumed, or team notes..."
                  value={newRemarks}
                  onChange={(e) => setNewRemarks(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-indigo-500 transition shadow-xs"
                />
              </div>

              {/* Admin / Auditor Shop-Floor Physical Verification Remarks */}
              {(canVerifyAndClose || Boolean(editingAction.adminVerificationRemarks) || Boolean(editingAction.verifiedBy)) && (
                <div className="bg-indigo-50/70 p-3.5 rounded-2xl border border-indigo-200 space-y-2">
                  <div className="flex items-center space-x-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-700" />
                    <span className="font-extrabold text-indigo-950 text-xs">
                      Shop-Floor Physical Verification &amp; Sign-off
                    </span>
                  </div>
                  {canVerifyAndClose ? (
                    <div>
                      <label className="text-indigo-900 font-bold block mb-1 text-[11px]">
                        Physical Verification Remarks / Shop-Floor Findings
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Confirm physical observation on shop floor, e.g. Checked on machine in actual, correct alignment/no vibration observed, verified OK..."
                        value={newAdminRemarks}
                        onChange={(e) => setNewAdminRemarks(e.target.value)}
                        className="w-full bg-white border border-indigo-200 rounded-xl p-2.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-indigo-500 transition shadow-xs"
                      />
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-700 font-semibold bg-white p-2.5 rounded-xl border border-indigo-100">
                      <div><strong className="text-indigo-900">Verified By: </strong>{editingAction.verifiedBy || 'Pending Admin Physical Verification'}</div>
                      {editingAction.verifiedDate && <div><strong className="text-indigo-900">Date: </strong>{editingAction.verifiedDate}</div>}
                      {editingAction.adminVerificationRemarks && <div className="mt-1"><strong className="text-indigo-900">Remarks: </strong>{editingAction.adminVerificationRemarks}</div>}
                    </div>
                  )}
                </div>
              )}
              {modalError && (
                <div className="bg-rose-50 border border-rose-300 text-rose-800 rounded-xl p-3 text-xs font-bold flex items-start space-x-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}
            </div>

            {/* Sticky Footer */}
            <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-100 flex items-center justify-end space-x-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setEditingAction(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveStatusUpdate}
                className={`px-5 py-2 text-white rounded-xl text-xs font-extrabold transition shadow-md disabled:opacity-50 flex items-center space-x-1.5 cursor-pointer ${
                  newStatus === 'Closed'
                    ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/20'
                    : newStatus === 'Pending Verification'
                    ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-500/20'
                    : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/20'
                }`}
              >
                <FileCheck2 className="w-4 h-4" />
                <span>
                  {saving
                    ? 'Saving...'
                    : newStatus === 'Closed'
                    ? 'Verify & Close Action Point ✓'
                    : newStatus === 'Pending Verification'
                    ? 'Submit for Verification'
                    : 'Save & Update Action'}
                </span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── STEP-BY-STEP ENGINEERING CLOSURE HELP MODAL ───────────────────────── */}
      <EngineeringClosureHelpModal
        isOpen={showHelpGuide}
        onClose={() => setShowHelpGuide(false)}
        currentUserDept={currentUser?.department}
      />
    </div>
  );
};
