'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Save, Play, Trash2, Calendar, User, RefreshCw, Cloud, HardDrive } from 'lucide-react';
import { StorageEngine } from '../lib/storageEngine';
import { SupabaseBackendClient } from '../lib/supabaseBackend';
import { AuditHeader } from '../lib/types';

interface DraftsViewProps {
  onResumeDraft: (draft: any) => void;
}

export const DraftsView: React.FC<DraftsViewProps> = ({ onResumeDraft }) => {
  const [drafts, setDrafts] = useState<{ header: Partial<AuditHeader>; states: any[] }[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadDrafts = useCallback(async () => {
    setLoading(true);
    try {
      const localDrafts = StorageEngine.getDrafts();
      if (localDrafts.length > 0) {
        setDrafts(localDrafts);
      }
      const merged = await SupabaseBackendClient.fetchDrafts();
      setDrafts(merged);
    } catch (err) {
      console.warn('[DraftsView] Failed to fetch cloud drafts:', err);
      setDrafts(StorageEngine.getDrafts());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDrafts();
  }, [loadDrafts]);

  const handleDeleteDraft = async (draftId?: string) => {
    if (!draftId) return;
    if (!confirm('Delete this saved draft?')) return;
    await SupabaseBackendClient.deleteDraft(draftId);
    setDrafts(StorageEngine.getDrafts());
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16 animate-fade-in font-sans">
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center space-x-2">
            <Save className="w-5 h-5 text-indigo-600" />
            <span>SAVED AUDIT DRAFTS</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-semibold">
            Incomplete audits synced to Supabase Cloud &amp; offline storage. Resume or finish anytime from any device.
          </p>
        </div>
        <button
          type="button"
          onClick={loadDrafts}
          disabled={loading}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs flex items-center space-x-1.5 transition self-start sm:self-auto disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Syncing...' : 'Refresh Cloud Drafts'}</span>
        </button>
      </div>

      <div className="space-y-4">
        {loading && drafts.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
            <h4 className="text-sm font-extrabold text-slate-700">Loading Saved Drafts...</h4>
          </div>
        ) : drafts.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 text-center space-y-3">
            <Save className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="text-base font-extrabold text-slate-800">No Drafts Saved</h4>
            <p className="text-xs text-slate-500 font-semibold">
              When starting an audit in New Audit Form, click &ldquo;Save Draft&rdquo; to preserve incomplete inspections in Cloud &amp; offline storage.
            </p>
          </div>
        ) : (
          drafts.map((d: any, idx) => {
            const evaluatedCount = (d.states || []).filter((s: any) => s.status && s.status !== '').length;
            const syncedCloud = d.header?.cloudSynced === true || SupabaseBackendClient.isConfigured();
            return (
              <div
                key={d.header.auditId || idx}
                className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-indigo-300 transition"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-indigo-700">{d.header.auditId}</span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-extrabold">Draft</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center space-x-1 ${
                        syncedCloud
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {syncedCloud ? <Cloud className="w-2.5 h-2.5" /> : <HardDrive className="w-2.5 h-2.5" />}
                      <span>{syncedCloud ? 'Cloud Synced' : 'Local Offline'}</span>
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {d.header.sectionName || d.header.sectionId} Section ({d.header.subSectionName || 'All Sub-Sections'})
                    {d.header.lineId ? ` • Line ${d.header.lineId}` : ''}
                  </h3>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 font-semibold">
                    <span className="flex items-center space-x-1">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>{d.header.auditorName || 'Auditor'}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{d.header.date}{d.header.time ? ` ${d.header.time}` : ''}</span>
                    </span>
                    <span className="text-indigo-600 font-bold">{evaluatedCount} Evaluated Checkpoints</span>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => onResumeDraft(d)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-md transition flex items-center space-x-1.5"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Resume Audit</span>
                  </button>

                  <button
                    onClick={() => handleDeleteDraft(d.header.auditId)}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition border border-rose-100"
                    title="Delete Draft"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
