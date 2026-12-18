import * as XLSX from 'xlsx';
import { AuditHeader, AuditResult, ActionItem } from './types';

export function generateAuditExcelReport(
  header: AuditHeader,
  results: AuditResult[],
  actions: ActionItem[]
): void {
  const wb = XLSX.utils.book_new();

  // 1. Audit Header Sheet
  const headerData = [
    { Property: 'Audit ID', Value: header.auditId },
    { Property: 'Date', Value: header.date },
    { Property: 'Time', Value: header.time },
    { Property: 'Section', Value: header.sectionName },
    { Property: 'Line', Value: header.lineName },
    { Property: 'Equipment', Value: header.equipmentName },
    { Property: 'Auditor', Value: header.auditorName },
    { Property: 'Overall Status', Value: header.overallStatus },
    { Property: 'Compliance %', Value: `${header.compliancePercent.toFixed(1)}%` },
    { Property: 'Total Points', Value: header.totalCheckpoints },
    { Property: 'OK Count', Value: header.okCount },
    { Property: 'NG Count', Value: header.ngCount },
    { Property: 'Observation Count', Value: header.obsCount },
    { Property: 'N/A Count', Value: header.naCount },
  ];
  const wsHeader = XLSX.utils.json_to_sheet(headerData);
  XLSX.utils.book_append_sheet(wb, wsHeader, 'Audit_Summary');

  // 2. Audit Results Sheet
  const resultsData = results.map((r) => ({
    'Audit ID': r.auditId,
    Level: r.level,
    Component: r.componentName,
    Checkpoint: r.checkpointText,
    'Standard Range': r.standardRange,
    'Actual Observation': r.actualValue,
    FPR: r.fpr,
    Status: r.status,
    'Observation Notes': r.observationNotes || '',
    'Recommended Action': r.recommendedAction || '',
    'Is Critical': r.isCritical ? 'YES' : 'NO',
    Timestamp: r.timestamp,
  }));
  const wsResults = XLSX.utils.json_to_sheet(resultsData);
  XLSX.utils.book_append_sheet(wb, wsResults, 'Audit_Results');

  // 3. Action Items Sheet
  if (actions.length > 0) {
    const actionsData = actions.map((a) => ({
      'Action ID': a.actionId,
      'Audit ID': a.auditId,
      Component: a.componentName,
      Checkpoint: a.checkpointText,
      Observation: a.observation,
      'Recommended Action': a.recommendedAction,
      'Responsible Person': a.responsiblePerson,
      'Target Date': a.targetDate,
      Priority: a.priority,
      Status: a.status,
      'Closure Remark': a.closureRemark || '',
      'Closed Date': a.closedDate || '',
    }));
    const wsActions = XLSX.utils.json_to_sheet(actionsData);
    XLSX.utils.book_append_sheet(wb, wsActions, 'Actions');
  }

  XLSX.writeFile(wb, `Audit_Data_${header.auditId}.xlsx`);
}

export interface DashboardExcelExportInput {
  audits: AuditHeader[];
  results: AuditResult[];
  actions: ActionItem[];
  exportedBy?: string;
  filterSummary?: {
    timeHorizon?: string;
    startDate?: string;
    endDate?: string;
    section?: string;
    line?: string;
    auditor?: string;
    status?: string;
    searchQuery?: string;
  };
}

function autoFitColumns(rows: Record<string, any>[], minWidth = 12, maxWidth = 52): { wch: number }[] {
  if (!rows || rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let longest = key.length;
    for (const row of rows) {
      const val = row[key];
      const len = val === null || val === undefined ? 0 : String(val).length;
      if (len > longest) longest = len;
    }
    return { wch: Math.min(maxWidth, Math.max(minWidth, longest + 3)) };
  });
}

function appendStyledSheet(wb: XLSX.WorkBook, name: string, rows: Record<string, any>[], emptyHeaders?: string[]) {
  const safeName = name.replace(/[\\/?*[\]:]/g, '').slice(0, 31);
  if (rows.length === 0) {
    const placeholder = emptyHeaders
      ? [Object.fromEntries(emptyHeaders.map((h) => [h, '']))]
      : [{ Info: 'No matching records for the current filter selection' }];
    const ws = XLSX.utils.json_to_sheet(placeholder);
    ws['!cols'] = autoFitColumns(placeholder);
    XLSX.utils.book_append_sheet(wb, ws, safeName);
    return;
  }
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = autoFitColumns(rows);
  XLSX.utils.book_append_sheet(wb, ws, safeName);
}

export function generateDashboardExcelReport({
  audits,
  results,
  actions,
  exportedBy,
  filterSummary,
}: DashboardExcelExportInput): void {
  const wb = XLSX.utils.book_new();
  const now = new Date();
  const todayStr = now.toISOString().substring(0, 10);

  const auditMap = new Map<string, AuditHeader>();
  audits.forEach((a) => auditMap.set(a.auditId, a));

  const totalAudits = audits.length;
  const totalChecked = audits.reduce((s, a) => s + (a.totalCheckpoints || 0), 0);
  const okPoints = audits.reduce((s, a) => s + (a.okCount || 0), 0);
  const ngPoints = audits.reduce((s, a) => s + (a.ngCount || 0), 0);
  const obsPoints = audits.reduce((s, a) => s + (a.obsCount || 0), 0);
  const naPoints = audits.reduce((s, a) => s + (a.naCount || 0), 0);
  const avgCompliance =
    totalAudits > 0
      ? Number((audits.reduce((s, a) => s + (a.compliancePercent || 0), 0) / totalAudits).toFixed(1))
      : 100;

  const openOnlyCount = actions.filter((a) => a.status === 'Open').length;
  const inProgressCount = actions.filter((a) => a.status === 'In Progress').length;
  const pendingVerifyCount = actions.filter((a) => a.status === 'Pending Verification').length;
  const overdueCount = actions.filter((a) => a.status === 'Overdue').length;
  const closedCount = actions.filter((a) => a.status === 'Closed').length;
  const totalUnclosedCount = actions.length - closedCount;

  // ── 1. Executive Summary Sheet ────────────────────────────────────────────
  const summaryRows = [
    { Metric: 'Portal', Value: 'Borosil Renewables Ltd | BRL Engineering Audit Portal' },
    { Metric: 'Exported At', Value: `${todayStr} ${now.toTimeString().substring(0, 8)}` },
    { Metric: 'Exported By', Value: exportedBy || 'Portal User' },
    { Metric: 'Time Horizon Filter', Value: filterSummary?.timeHorizon || 'ALL' },
    {
      Metric: 'Date Range Filter',
      Value:
        filterSummary?.startDate || filterSummary?.endDate
          ? `${filterSummary?.startDate || '...'} to ${filterSummary?.endDate || '...'}`
          : 'All Dates',
    },
    { Metric: 'Section Filter', Value: filterSummary?.section || 'ALL' },
    { Metric: 'Line Filter', Value: filterSummary?.line || 'ALL' },
    { Metric: 'Auditor Filter', Value: filterSummary?.auditor || 'ALL' },
    { Metric: 'Audit Status Filter', Value: filterSummary?.status || 'ALL' },
    { Metric: 'Search Filter', Value: filterSummary?.searchQuery || 'None' },
    { Metric: '---', Value: '---' },
    { Metric: 'Total Audits Conducted', Value: totalAudits },
    { Metric: 'Total Checkpoints Checked', Value: totalChecked },
    { Metric: 'Detailed Checked Rows Included', Value: results.length },
    { Metric: 'OK (Compliant) Points', Value: okPoints },
    { Metric: 'NG (Deviation) Points', Value: ngPoints },
    { Metric: 'Observation Points', Value: obsPoints },
    { Metric: 'N/A Points', Value: naPoints },
    { Metric: 'Average Compliance %', Value: `${avgCompliance}%` },
    { Metric: '---', Value: '---' },
    { Metric: 'Total Deviations / Action Items', Value: actions.length },
    { Metric: 'Total Open / Pending Actions (Not Closed)', Value: totalUnclosedCount },
    { Metric: '  - Open', Value: openOnlyCount },
    { Metric: '  - In Progress', Value: inProgressCount },
    { Metric: '  - Pending Verification', Value: pendingVerifyCount },
    { Metric: '  - Overdue', Value: overdueCount },
    { Metric: 'Closed / Verified Actions', Value: closedCount },
  ];
  appendStyledSheet(wb, 'Executive_Summary', summaryRows);

  // ── 2. Department-Wise Open & Deviation Summary ───────────────────────────
  const deptMap = new Map<
    string,
    {
      dept: string;
      fprs: Set<string>;
      total: number;
      open: number;
      inProgress: number;
      pendingVerify: number;
      overdue: number;
      closed: number;
      criticalOpen: number;
    }
  >();

  actions.forEach((a) => {
    const dept = (a.responsibleDepartment || 'Unassigned').trim() || 'Unassigned';
    if (!deptMap.has(dept)) {
      deptMap.set(dept, {
        dept,
        fprs: new Set<string>(),
        total: 0,
        open: 0,
        inProgress: 0,
        pendingVerify: 0,
        overdue: 0,
        closed: 0,
        criticalOpen: 0,
      });
    }
    const entry = deptMap.get(dept)!;
    if (a.responsiblePerson) entry.fprs.add(a.responsiblePerson.trim());
    entry.total += 1;
    if (a.status === 'Closed') {
      entry.closed += 1;
    } else {
      if (a.priority === 'Critical') entry.criticalOpen += 1;
      if (a.status === 'Open') entry.open += 1;
      else if (a.status === 'In Progress') entry.inProgress += 1;
      else if (a.status === 'Pending Verification') entry.pendingVerify += 1;
      else if (a.status === 'Overdue') entry.overdue += 1;
      else entry.open += 1;
    }
  });

  const deptRows = Array.from(deptMap.values())
    .map((d) => {
      const totalOpen = d.total - d.closed;
      const closurePct = d.total > 0 ? Math.round((d.closed / d.total) * 100) : 100;
      return {
        Department: d.dept,
        'FPR Lead(s)': Array.from(d.fprs).join(', ') || '-',
        'Total Points Assigned': d.total,
        'Total Open (Unclosed)': totalOpen,
        Open: d.open,
        'In Progress': d.inProgress,
        'Pending Verification': d.pendingVerify,
        Overdue: d.overdue,
        Closed: d.closed,
        'Critical Open': d.criticalOpen,
        'Closure Rate %': `${closurePct}%`,
      };
    })
    .sort((a, b) => b['Total Open (Unclosed)'] - a['Total Open (Unclosed)']);

  if (deptRows.length > 0) {
    const overallClosure = actions.length > 0 ? Math.round((closedCount / actions.length) * 100) : 100;
    deptRows.push({
      Department: 'TOTAL (ALL DEPARTMENTS)',
      'FPR Lead(s)': '-',
      'Total Points Assigned': actions.length,
      'Total Open (Unclosed)': totalUnclosedCount,
      Open: openOnlyCount,
      'In Progress': inProgressCount,
      'Pending Verification': pendingVerifyCount,
      Overdue: overdueCount,
      Closed: closedCount,
      'Critical Open': actions.filter((a) => a.status !== 'Closed' && a.priority === 'Critical').length,
      'Closure Rate %': `${overallClosure}%`,
    });
  }
  appendStyledSheet(wb, 'Department_Summary', deptRows, [
    'Department',
    'FPR Lead(s)',
    'Total Points Assigned',
    'Total Open (Unclosed)',
    'Open',
    'In Progress',
    'Pending Verification',
    'Overdue',
    'Closed',
    'Critical Open',
    'Closure Rate %',
  ]);

  // ── 3. Section & Line-Wise Summary ────────────────────────────────────────
  const lineMap = new Map<
    string,
    {
      section: string;
      line: string;
      audits: number;
      checked: number;
      ok: number;
      ng: number;
      obs: number;
      na: number;
      compSum: number;
      openActions: number;
      closedActions: number;
    }
  >();

  audits.forEach((a) => {
    const section = a.sectionName || a.sectionId || 'General';
    const line = a.lineName || a.lineId || 'Plant Line';
    const key = `${section}:::${line}`;
    if (!lineMap.has(key)) {
      lineMap.set(key, {
        section,
        line,
        audits: 0,
        checked: 0,
        ok: 0,
        ng: 0,
        obs: 0,
        na: 0,
        compSum: 0,
        openActions: 0,
        closedActions: 0,
      });
    }
    const item = lineMap.get(key)!;
    item.audits += 1;
    item.checked += a.totalCheckpoints || 0;
    item.ok += a.okCount || 0;
    item.ng += a.ngCount || 0;
    item.obs += a.obsCount || 0;
    item.na += a.naCount || 0;
    item.compSum += a.compliancePercent || 0;
  });

  actions.forEach((act) => {
    const hdr = auditMap.get(act.auditId);
    const section = act.sectionName || hdr?.sectionName || act.sectionId || 'General';
    const line = act.lineName || hdr?.lineName || act.lineId || 'Plant Line';
    const key = `${section}:::${line}`;
    if (!lineMap.has(key)) {
      lineMap.set(key, {
        section,
        line,
        audits: 0,
        checked: 0,
        ok: 0,
        ng: 0,
        obs: 0,
        na: 0,
        compSum: 0,
        openActions: 0,
        closedActions: 0,
      });
    }
    const item = lineMap.get(key)!;
    if (act.status === 'Closed') item.closedActions += 1;
    else item.openActions += 1;
  });

  const lineRows = Array.from(lineMap.values())
    .map((l) => ({
      Section: l.section,
      'Line / Area': l.line,
      'Audits Conducted': l.audits,
      'Total Checked': l.checked,
      'OK Count': l.ok,
      'NG Deviations': l.ng,
      'Observation Count': l.obs,
      'N/A Count': l.na,
      'Avg Compliance %': l.audits > 0 ? `${Math.round(l.compSum / l.audits)}%` : '-',
      'Open Actions': l.openActions,
      'Closed Actions': l.closedActions,
    }))
    .sort((a, b) => b['NG Deviations'] - a['NG Deviations']);

  appendStyledSheet(wb, 'Line_Section_Summary', lineRows);

  // ── 4. Auditor Activity Summary ───────────────────────────────────────────
  const auditorMap = new Map<
    string,
    { auditor: string; audits: number; checked: number; ok: number; ng: number; obs: number; compSum: number }
  >();
  audits.forEach((a) => {
    const name = a.auditorName || 'Auditor';
    if (!auditorMap.has(name)) {
      auditorMap.set(name, { auditor: name, audits: 0, checked: 0, ok: 0, ng: 0, obs: 0, compSum: 0 });
    }
    const item = auditorMap.get(name)!;
    item.audits += 1;
    item.checked += a.totalCheckpoints || 0;
    item.ok += a.okCount || 0;
    item.ng += a.ngCount || 0;
    item.obs += a.obsCount || 0;
    item.compSum += a.compliancePercent || 0;
  });

  const auditorRows = Array.from(auditorMap.values())
    .map((au) => ({
      Auditor: au.auditor,
      'Audits Taken': au.audits,
      'Points Checked': au.checked,
      'OK Points': au.ok,
      'NG Deviations Found': au.ng,
      'Observation Points': au.obs,
      'Avg Compliance %': au.audits > 0 ? `${Math.round(au.compSum / au.audits)}%` : '-',
    }))
    .sort((a, b) => b['Audits Taken'] - a['Audits Taken']);

  appendStyledSheet(wb, 'Auditor_Summary', auditorRows);

  // ── 5. Full Deviations & Action Points Detail ─────────────────────────────
  const nowMs = Date.now();
  const actionRows = actions.map((a) => {
    const hdr = auditMap.get(a.auditId);
    const createdStr = hdr?.date || (a.createdAt ? a.createdAt.substring(0, 10) : '');
    const daysOpen =
      a.status === 'Closed' || !createdStr
        ? 0
        : Math.max(0, Math.floor((nowMs - new Date(createdStr).getTime()) / (1000 * 60 * 60 * 24)));
    return {
      'Action ID': a.actionId,
      'Audit ID': a.auditId,
      'Audit Date': hdr?.date || createdStr,
      Auditor: hdr?.auditorName || a.auditorEmail || '',
      Section: a.sectionName || hdr?.sectionName || a.sectionId || '',
      'Sub-Section': a.subSectionName || hdr?.subSectionName || a.subSectionId || '',
      'Line / Area': a.lineName || hdr?.lineName || a.lineId || '',
      Equipment: a.equipmentName || hdr?.equipmentName || a.equipmentId || '',
      Component: a.componentName || '',
      Checkpoint: a.checkpointText || '',
      'Standard Parameter': a.standardParameter || '',
      'Actual Value': a.actualValue || '',
      'Observation / Deviation': a.observation || '',
      'Potential Impact': a.potentialImpact || '',
      'Recommended Action': a.recommendedAction || '',
      Department: a.responsibleDepartment || '',
      'FPR Lead': a.responsiblePerson || '',
      'FPR Email': a.assignedEmail || '',
      'HOD CC': a.ccPerson || '',
      'CC Email': a.ccEmail || '',
      Priority: a.priority || '',
      Status: a.status || '',
      'Days Open': a.status === 'Closed' ? 0 : daysOpen,
      'Target Date': a.targetDate || '',
      'TCD (Target Closure Date)': a.targetClosureDate || a.targetDate || '',
      'Root Cause (RCA)': a.rootCause || '',
      'Corrective Action': a.correctiveAction || '',
      'Preventive Action (CAPA)': a.preventiveAction || '',
      'Closure Remarks / SAP Order': a.closureRemark || '',
      'Resolved By': a.resolvedBy || '',
      'Resolved Date': a.resolvedDate || '',
      'Verified By': a.verifiedBy || '',
      'Verified Date': a.verifiedDate || '',
      'Admin Verification Remarks': a.adminVerificationRemarks || '',
      'Closed Date': a.closedDate || '',
      'Closed By': a.closedBy || '',
      'Before Photo URL': a.photoUrl || '',
      'After (Closure) Photo URL': a.closurePhotoUrl || '',
    };
  });
  appendStyledSheet(wb, 'Deviations_&_Open_Points', actionRows);

  // ── 6. All Checked Audit Points (Detailed Results) ────────────────────────
  const resultRows = results.map((r) => {
    const hdr = auditMap.get(r.auditId);
    return {
      'Audit ID': r.auditId,
      'Audit Date': hdr?.date || (r.timestamp ? r.timestamp.substring(0, 10) : ''),
      Auditor: r.auditor || hdr?.auditorName || '',
      Section: r.sectionName || hdr?.sectionName || '',
      'Sub-Section': r.subSectionName || hdr?.subSectionName || '',
      'Line / Area': r.lineName || hdr?.lineName || '',
      Equipment: r.equipmentName || hdr?.equipmentName || '',
      'Sr. No': r.srNo || '',
      Component: r.componentName || '',
      Checkpoint: r.checkpointText || '',
      'Standard Parameter': r.standardParameter || r.standardRange || '',
      'Actual Value': r.actualValue || '',
      Status: r.status,
      'Is Critical': r.isCritical ? 'YES' : 'NO',
      'Observation Notes': r.observationNotes || '',
      'Recommended Action': r.recommendedAction || '',
      'Photo URL': r.photoUrl || '',
      Timestamp: r.timestamp || '',
    };
  });
  appendStyledSheet(wb, 'All_Checked_Points', resultRows);

  // ── 7. Audit Headers Log ──────────────────────────────────────────────────
  const auditHeaderRows = audits.map((a) => ({
    'Audit ID': a.auditId,
    Date: a.date,
    Time: a.time,
    Section: a.sectionName || a.sectionId || '',
    'Sub-Section': a.subSectionName || a.subSectionId || '',
    'Line / Area': a.lineName || a.lineId || '',
    Equipment: a.equipmentName || a.equipmentId || '',
    Auditor: a.auditorName || '',
    'Total Checked': a.totalCheckpoints || 0,
    'OK Count': a.okCount || 0,
    'NG Deviations': a.ngCount || 0,
    'Observation Count': a.obsCount || 0,
    'N/A Count': a.naCount || 0,
    'Compliance %': `${Number(a.compliancePercent || 0).toFixed(1)}%`,
    'Overall Status': a.overallStatus,
  }));
  appendStyledSheet(wb, 'Audit_Headers', auditHeaderRows);

  XLSX.writeFile(wb, `BRL_Engineering_Audit_Dashboard_${todayStr}.xlsx`);
}
