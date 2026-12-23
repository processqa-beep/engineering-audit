'use client';

import React, { useState, useEffect } from 'react';
import {
  History,
  FileText,
  Upload,
  Folder,
  Eye,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { StorageEngine } from '../lib/storageEngine';
import { SupabaseBackendClient } from '../lib/supabaseBackend';
import { canUserSeeAction, departmentsMatch, isEngineeringScopedUser } from '../lib/departmentAccess';
import { generateAuditPdfReport } from '../lib/pdfGenerator';
import { generateAuditExcelReport } from '../lib/excelGenerator';
import { AuditHeader, AuditResult, ActionItem, AuthUser, Checkpoint } from '../lib/types';
import { PhotoModal } from './PhotoModal';

interface AuditHistoryViewProps {
  currentUser?: AuthUser | null;
}

export const AuditHistoryView: React.FC<AuditHistoryViewProps> = ({ currentUser }) => {
  const [audits, setAudits] = useState<AuditHeader[]>([]);
  const [auditResults, setAuditResults] = useState<AuditResult[]>([]);
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<string>('ALL');

  const [selectedAuditHeader, setSelectedAuditHeader] = useState<AuditHeader | null>(null);
  const [activePhotoUrl, setActivePhotoUrl] = useState<string | undefined>();

  const [syncingCloud, setSyncingCloud] = useState<boolean>(false);
  const [loadingReportId, setLoadingReportId] = useState<string | null>(null);

  const loadAudits = async () => {
    setAudits(StorageEngine.getAudits());
    setAuditResults(StorageEngine.getAuditResults());
    setActions(StorageEngine.getActions());
    setCheckpoints(StorageEngine.getCheckpoints());

    if (SupabaseBackendClient.isConfigured()) {
      setSyncingCloud(true);
      try {
        const [cloudAudits, cloudResults, cloudActions, cloudCheckpoints] = await Promise.allSettled([
          SupabaseBackendClient.fetchAudits(),
          SupabaseBackendClient.fetchAuditResults(),
          SupabaseBackendClient.fetchActions(),
          SupabaseBackendClient.fetchCheckpoints(),
        ]);
        if (cloudAudits.status === 'fulfilled' && cloudAudits.value && cloudAudits.value.length > 0) {
          setAudits(cloudAudits.value);
        }
        if (cloudResults.status === 'fulfilled' && cloudResults.value && cloudResults.value.length > 0) {
          setAuditResults(cloudResults.value);
        }
        if (cloudActions.status === 'fulfilled' && cloudActions.value && cloudActions.value.length > 0) {
          setActions(cloudActions.value);
        }
        if (cloudCheckpoints.status === 'fulfilled' && cloudCheckpoints.value && cloudCheckpoints.value.length > 0) {
          setCheckpoints(cloudCheckpoints.value);
        }
      } catch (err) {
        console.warn('Audit history cloud fetch notice:', err);
      } finally {
        setSyncingCloud(false);
      }
    }
  };

  useEffect(() => {
    loadAudits();
  }, []);

  const sectionOptions = Array.from(
    new Set(audits.map((a) => (a.sectionName || a.sectionId || '').trim()).filter(Boolean))
  ).sort();

  const filteredAudits = audits.filter((a) => {
    if (selectedSectionFilter !== 'ALL') {
      const sel = selectedSectionFilter.trim().toLowerCase();
      const sId = (a.sectionId || '').trim().toLowerCase();
      const sName = (a.sectionName || '').trim().toLowerCase();
      if (sId !== sel && sName !== sel) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = (a.auditId || '').toLowerCase().includes(q);
      const matchAuditor = (a.auditorName || '').toLowerCase().includes(q);
      const matchSec = (a.sectionName || '').toLowerCase().includes(q);
      const matchSubSec = (a.subSectionName || '').toLowerCase().includes(q);
      const matchLine = (a.lineName || '').toLowerCase().includes(q);
      const matchEquip = (a.equipmentName || '').toLowerCase().includes(q);
      return matchId || matchAuditor || matchSec || matchSubSec || matchLine || matchEquip;
    }
    return true;
  });

  const getResultsForAudit = async (auditId: string): Promise<AuditResult[]> => {
    const existing = auditResults.filter((r) => r.auditId === auditId);
    if (existing.length > 0 || !SupabaseBackendClient.isConfigured()) return existing;
    setLoadingReportId(auditId);
    try {
      const fetched = await SupabaseBackendClient.fetchAuditResults(auditId);
      const matching = (fetched || []).filter((r) => r.auditId === auditId);
      if (matching.length > 0) {
        setAuditResults((prev) => {
          const other = prev.filter((r) => r.auditId !== auditId);
          return [...other, ...matching];
        });
      }
      return matching;
    } finally {
      setLoadingReportId(null);
    }
  };

  const isDeptScopedEngineering = isEngineeringScopedUser(currentUser);

  const isResultForUserDept = (r: AuditResult): boolean => {
    if (!isDeptScopedEngineering) return true;
    const userDept = currentUser?.department;
    if (!userDept) return false;

    const matchedAct = actions.find(
      (act) =>
        act.auditId === r.auditId &&
        (act.checkpointText || '').trim().toLowerCase() === (r.checkpointText || '').trim().toLowerCase() &&
        (!r.componentName || !act.componentName || act.componentName.trim().toLowerCase() === r.componentName.trim().toLowerCase())
    );
    if (matchedAct) {
      return canUserSeeAction(matchedAct, currentUser);
    }

    const matchedCk = checkpoints.find(
      (ck) =>
        (r.checkpointId && ck.id === r.checkpointId) ||
        ((ck.checkpointText || '').trim().toLowerCase() === (r.checkpointText || '').trim().toLowerCase() &&
          (!r.componentName || !ck.componentName || ck.componentName.trim().toLowerCase() === r.componentName.trim().toLowerCase()))
    );
    if (matchedCk?.department) {
      return departmentsMatch(matchedCk.department, userDept);
    }

    return false;
  };

  const selectedAuditResults = selectedAuditHeader
    ? auditResults.filter((r) => r.auditId === selectedAuditHeader.auditId && isResultForUserDept(r))
    : [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 animate-fade-in font-sans">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center space-x-2">
            <History className="w-5 h-5 text-indigo-600" />
            <span>AUDIT HISTORY &amp; REPORTS</span>
            <span className="text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 rounded-full">
              {filteredAudits.length === audits.length
                ? `All ${audits.length}`
                : `${filteredAudits.length} of ${audits.length}`}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-semibold">
            View all completed engineering audit snapshots, PDF reports, Excel downloads, and evaluation history across all devices.
          </p>
        </div>

        {/* Search, Section Filter & Cloud Refresh */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={loadAudits}
            disabled={syncingCloud}
            className="flex items-center space-x-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3.5 py-2 rounded-xl text-xs font-bold transition border border-indigo-200"
          >
            <History className={`w-3.5 h-3.5 ${syncingCloud ? 'animate-spin' : ''}`} />
            <span>{syncingCloud ? 'Syncing...' : 'Sync All Audits'}</span>
          </button>

          <select
            value={selectedSectionFilter}
            onChange={(e) => setSelectedSectionFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs font-bold focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Sections ({audits.length})</option>
            {sectionOptions.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search Audit ID, Line, Auditor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-900 rounded-xl pl-9 pr-3 py-2 text-xs font-bold focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs w-56"
            />
          </div>
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 overflow-hidden">
        {filteredAudits.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <History className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="text-base font-extrabold text-slate-800">No Audits Found</h4>
            <p className="text-xs text-slate-500 font-semibold">Perform an audit in New Audit Form to populate historical records.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 text-slate-700 font-extrabold text-xs uppercase tracking-wider border-b border-slate-200">
                  <th className="px-4 py-3.5">Audit ID</th>
                  <th className="px-4 py-3.5 w-28">Date</th>
                  <th className="px-4 py-3.5">Section</th>
                  <th className="px-4 py-3.5">Sub-Section</th>
                  <th className="px-4 py-3.5">Line</th>
                  <th className="px-4 py-3.5">Equipment</th>
                  <th className="px-4 py-3.5">Auditor</th>
                  <th className="px-4 py-3.5 text-center">Total Points</th>
                  <th className="px-4 py-3.5 text-center">OK</th>
                  <th className="px-4 py-3.5 text-center">NG</th>
                  <th className="px-4 py-3.5 text-center">Compliance %</th>
                  <th className="px-4 py-3.5 text-center">Overall Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-800">
                {filteredAudits.map((a) => (
                  <tr key={a.auditId} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-4 font-mono font-extrabold text-indigo-700">{a.auditId}</td>
                    <td className="px-4 py-4 font-semibold text-slate-600">{a.date}</td>
                    <td className="px-4 py-4 font-bold text-slate-900">{a.sectionName}</td>
                    <td className="px-4 py-4 font-extrabold text-slate-900">{a.subSectionName || 'General'}</td>
                    <td className="px-4 py-4 font-semibold text-slate-700">{a.lineName}</td>
                    <td className="px-4 py-4 font-semibold text-slate-700">{a.equipmentName}</td>
                    <td className="px-4 py-4 font-bold text-slate-900">{a.auditorName}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-700">{a.totalCheckpoints}</td>
                    <td className="px-4 py-4 text-center font-bold text-emerald-600">{a.okCount}</td>
                    <td className="px-4 py-4 text-center font-bold text-rose-600">{a.ngCount}</td>
                    <td className="px-4 py-4 text-center font-mono font-extrabold text-indigo-700">
                      {Number(a.compliancePercent ?? 0).toFixed(1)}%
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span
                        className={`px-2.5 py-1 text-[10px] font-extrabold rounded-xl inline-block ${
                          a.overallStatus === 'PASS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : a.overallStatus === 'PASS WITH OBSERVATIONS'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {a.overallStatus}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        <button
                          onClick={async () => {
                            await getResultsForAudit(a.auditId);
                            setSelectedAuditHeader(a);
                          }}
                          disabled={loadingReportId === a.auditId}
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-xl transition disabled:opacity-40"
                          title="View Audit Snapshot"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            const res = (await getResultsForAudit(a.auditId)).filter(isResultForUserDept);
                            const acts = actions.filter((act) => act.auditId === a.auditId && canUserSeeAction(act, currentUser));
                            generateAuditPdfReport(a, res, acts);
                          }}
                          disabled={loadingReportId === a.auditId}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-xl transition disabled:opacity-40"
                          title="Download PDF Report"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            const res = (await getResultsForAudit(a.auditId)).filter(isResultForUserDept);
                            const acts = actions.filter((act) => act.auditId === a.auditId && canUserSeeAction(act, currentUser));
                            generateAuditExcelReport(a, res, acts);
                          }}
                          disabled={loadingReportId === a.auditId}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-xl transition disabled:opacity-40"
                          title="Export Excel Data"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Detail Snapshot Modal */}
      {selectedAuditHeader && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-hidden select-none">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 space-y-4 shadow-2xl animate-fade-in border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
                  <span>Audit Snapshot: <span className="font-mono text-indigo-700">{selectedAuditHeader.auditId}</span></span>
                  {isDeptScopedEngineering && (
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black">
                      {currentUser?.department || 'Department'} Points Only
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500 font-semibold mt-0.5">
                  Auditor: {selectedAuditHeader.auditorName} | Date: {selectedAuditHeader.date} | Section: {selectedAuditHeader.sectionName} ({selectedAuditHeader.subSectionName})
                </p>
              </div>
              <button
                onClick={() => setSelectedAuditHeader(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs"
              >
                Close
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-3">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-extrabold uppercase border-b">
                    <th className="p-2 w-12 text-center">Sr</th>
                    <th className="p-2 w-36">Component</th>
                    <th className="p-2">Checkpoint</th>
                    <th className="p-2 w-28">Specification</th>
                    <th className="p-2 w-24">Actual</th>
                    <th className="p-2 w-20 text-center">Status</th>
                    <th className="p-2 w-32">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedAuditResults.map((r, i) => (
                    <tr key={r.id + '-' + i}>
                      <td className="p-2 text-center font-bold text-slate-500">{r.srNo || i + 1}</td>
                      <td className="p-2 font-bold text-slate-900">{r.componentName}</td>
                      <td className="p-2 font-semibold text-slate-800">{r.checkpointText}</td>
                      <td className="p-2 font-mono text-slate-600">{r.standardRange || r.standardParameter}</td>
                      <td className="p-2 font-semibold">{r.actualValue}</td>
                      <td className="p-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                            r.status === 'OK' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="p-2 text-slate-600">{r.observationNotes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
