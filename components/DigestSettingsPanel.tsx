'use client';

import React, { useState, useEffect } from 'react';
import {
  Clock,
  Check,
  Lock,
  Calendar,
  AlertTriangle,
  AlertCircle,
  Mail,
} from 'lucide-react';
import { SupabaseBackendClient } from '../lib/supabaseBackend';
import {
  DEFAULT_DIGEST_CONFIG,
  DigestLockInfo,
  DigestScheduleConfig,
  PORTAL_OWNER_EMAIL,
  isPortalOwner,
  parseEmailListInput,
} from '../lib/digestConfig';
import { AuthUser } from '../lib/types';

interface DigestSettingsPanelProps {
  currentUser?: AuthUser | null;
  standalone?: boolean;
}

export const DigestSettingsPanel: React.FC<DigestSettingsPanelProps> = ({
  currentUser,
  standalone = false,
}) => {
  const isOwner = isPortalOwner(currentUser?.email);
  const [digestConfig, setDigestConfig] = useState<DigestScheduleConfig>({ ...DEFAULT_DIGEST_CONFIG });
  const [digestLock, setDigestLock] = useState<DigestLockInfo>({});
  const [coreCcInput, setCoreCcInput] = useState<string>(DEFAULT_DIGEST_CONFIG.coreCcEmails.join(', '));
  const [escalationCcInput, setEscalationCcInput] = useState<string>(DEFAULT_DIGEST_CONFIG.escalationCcEmails.join(', '));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    SupabaseBackendClient.fetchDigestConfig()
      .then(({ config, lock }) => {
        if (!active) return;
        setDigestConfig(config);
        setCoreCcInput((config.coreCcEmails || []).join(', '));
        setEscalationCcInput((config.escalationCcEmails || []).join(', '));
        setDigestLock(lock || {});
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) {
      setNotice({
        type: 'error',
        text: `Only the Portal Owner (${PORTAL_OWNER_EMAIL}) can modify Digest & Escalation settings.`,
      });
      return;
    }

    const parsedCore = parseEmailListInput(coreCcInput);
    const parsedEsc = parseEmailListInput(escalationCcInput);
    if (parsedCore.length === 0) {
      setNotice({
        type: 'error',
        text: 'Please provide at least one valid email in Always Included CC Recipients.',
      });
      return;
    }

    setSaving(true);
    setNotice(null);
    const updatedCfg: DigestScheduleConfig = {
      ...digestConfig,
      frequencyDays: Math.min(90, Math.max(1, Number(digestConfig.frequencyDays) || 7)),
      escalationDays: Math.min(180, Math.max(1, Number(digestConfig.escalationDays) || 15)),
      coreCcEmails: parsedCore,
      escalationCcEmails: parsedEsc,
    };

    const res = await SupabaseBackendClient.saveDigestConfig(updatedCfg, currentUser?.email || '');
    setSaving(false);

    if (res.success && res.config) {
      setDigestConfig(res.config);
      setCoreCcInput(res.config.coreCcEmails.join(', '));
      setEscalationCcInput(res.config.escalationCcEmails.join(', '));
      setNotice({
        type: 'success',
        text: `✓ Digest Schedule (${res.config.frequencyDays}-day cycle) & Escalation (${res.config.escalationDays}-day threshold) saved!`,
      });
      setTimeout(() => setNotice(null), 5000);
    } else {
      setNotice({
        type: 'error',
        text: res.message || 'Failed to save digest configuration.',
      });
    }
  };

  return (
    <div className={standalone ? 'space-y-6 max-w-6xl mx-auto pb-16 animate-fade-in font-sans' : ''}>
      {standalone && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 flex items-center space-x-2">
              <Mail className="w-5 h-5 text-rose-600" />
              <span>OPEN POINTS MAIL &amp; ESCALATION SETTINGS</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-semibold">
              Set open-points reminder interval, permanent CC list, and 15-day escalation recipients. Only Owner can modify.
            </p>
          </div>
          {isOwner ? (
            <span className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-extrabold self-start md:self-auto">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>Owner Access ({PORTAL_OWNER_EMAIL})</span>
            </span>
          ) : (
            <span className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-extrabold self-start md:self-auto">
              <Lock className="w-4 h-4 text-amber-600" />
              <span>Read-Only — Owner Only</span>
            </span>
          )}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center space-x-2">
              <Clock className="w-5 h-5 text-rose-600" />
              <span>OPEN POINTS DIGEST SCHEDULE &amp; 15-DAY ESCALATION</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-semibold">
              Configure automated open-points reminder interval (10:00 AM IST), mandatory CC list, and overdue escalation rules.
            </p>
          </div>

          <div className="shrink-0">
            {loading ? (
              <span className="text-xs font-bold text-slate-400">Loading settings...</span>
            ) : isOwner ? (
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-extrabold">
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Owner Access — Editable</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-extrabold">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>Read-Only (Owner Only: {PORTAL_OWNER_EMAIL})</span>
              </span>
            )}
          </div>
        </div>

        {/* Last Sent & Next Scheduled Summary Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Auto-Digest Status</span>
              <span className={`font-extrabold text-xs mt-0.5 block ${digestConfig.enabled ? 'text-emerald-700' : 'text-rose-700'}`}>
                {digestConfig.enabled ? 'Active (10:00 AM IST)' : 'Paused'}
              </span>
            </div>
            <button
              type="button"
              disabled={!isOwner}
              onClick={() => setDigestConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition border ${
                !isOwner
                  ? 'opacity-60 cursor-not-allowed bg-slate-100 text-slate-500 border-slate-200'
                  : digestConfig.enabled
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200 cursor-pointer'
                  : 'bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-200 cursor-pointer'
              }`}
            >
              {digestConfig.enabled ? 'Enabled ✓' : 'Disabled'}
            </button>
          </div>

          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Last Digest Sent</span>
            <p className="font-bold text-slate-800 text-xs mt-0.5">
              {digestLock.lastSentAt
                ? new Date(digestLock.lastSentAt).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  }) + ' IST'
                : 'Not recorded yet'}
            </p>
          </div>

          <div className="bg-indigo-50/70 p-3.5 rounded-2xl border border-indigo-200">
            <span className="text-[10px] font-extrabold text-indigo-500 uppercase tracking-wider block">Next Scheduled Send</span>
            <p className="font-extrabold text-indigo-900 text-xs mt-0.5 flex items-center space-x-1">
              <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>
                {!digestConfig.enabled
                  ? 'Paused'
                  : digestLock.lastSentAt
                  ? new Date(
                      new Date(digestLock.lastSentAt).getTime() +
                        Math.max(1, Number(digestConfig.frequencyDays) || 7) * 24 * 60 * 60 * 1000
                    ).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      weekday: 'short',
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    }) + ' at 10:00 AM IST'
                  : `Every ${digestConfig.frequencyDays} days at 10:00 AM IST`}
              </span>
            </p>
          </div>
        </div>

        {/* Schedule & Core CC Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
          <div className="md:col-span-4 space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <label className="text-[11px] font-extrabold text-slate-700 block">
              Send Digest Every (Days)
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="number"
                min={1}
                max={90}
                disabled={!isOwner}
                value={digestConfig.frequencyDays}
                onChange={(e) =>
                  setDigestConfig((prev) => ({
                    ...prev,
                    frequencyDays: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="w-24 bg-white border border-indigo-200 rounded-xl px-3 py-2 text-sm font-black text-indigo-900 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
              />
              <span className="text-xs font-bold text-slate-600">Days (at 10:00 AM IST)</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[7, 15, 30].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={!isOwner}
                  onClick={() => setDigestConfig((prev) => ({ ...prev, frequencyDays: preset }))}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition ${
                    digestConfig.frequencyDays === preset
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  } disabled:opacity-60 disabled:cursor-not-allowed`}
                >
                  {preset} Days
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-8 space-y-1.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <label className="text-[11px] font-extrabold text-slate-700 block">
              Always Included CC Emails (Sent in ALL Open Points Mails)
            </label>
            <textarea
              rows={2}
              disabled={!isOwner}
              value={coreCcInput}
              onChange={(e) => setCoreCcInput(e.target.value)}
              placeholder="Comma-separated emails..."
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
            <p className="text-[10px] text-slate-500 font-medium">
              Includes Plant QA, Management &amp; Owner stakeholders automatically in CC of every department digest.
            </p>
          </div>
        </div>

        {/* Escalation Rule Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
          <div className="md:col-span-4 space-y-2 bg-rose-50/60 p-4 rounded-2xl border border-rose-200">
            <label className="text-[11px] font-extrabold text-rose-900 flex items-center space-x-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              <span>Escalation Threshold (Days Open)</span>
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="number"
                min={1}
                max={180}
                disabled={!isOwner}
                value={digestConfig.escalationDays}
                onChange={(e) =>
                  setDigestConfig((prev) => ({
                    ...prev,
                    escalationDays: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="w-24 bg-white border border-rose-300 rounded-xl px-3 py-2 text-sm font-black text-rose-900 focus:border-rose-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
              />
              <span className="text-xs font-bold text-rose-800">Days Not Closed</span>
            </div>
            <p className="text-[10px] text-rose-700 font-medium">
              Triggers automatically if any department point remains open ≥ {digestConfig.escalationDays} days.
            </p>
          </div>

          <div className="md:col-span-8 space-y-1.5 bg-rose-50/60 p-4 rounded-2xl border border-rose-200">
            <label className="text-[11px] font-extrabold text-rose-900 block">
              Escalation CC Emails (Added when point not closed within {digestConfig.escalationDays} days)
            </label>
            <textarea
              rows={2}
              disabled={!isOwner}
              value={escalationCcInput}
              onChange={(e) => setEscalationCcInput(e.target.value)}
              placeholder="ajay.singh@borosil.com, melwyn.moses@borosil.com"
              className="w-full bg-white border border-rose-200 rounded-xl px-3 py-2 text-xs font-mono font-semibold text-slate-800 focus:border-rose-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
            <p className="text-[10px] text-rose-700 font-medium">
              Comma-separated escalation emails notified when open points exceed {digestConfig.escalationDays} days.
            </p>
          </div>
        </div>

        {notice && (
          <div
            className={`p-3.5 rounded-2xl text-xs font-bold flex items-center space-x-2 ${
              notice.type === 'success'
                ? 'bg-emerald-50 border border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border border-rose-300 text-rose-900'
            }`}
          >
            {notice.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="text-[11px] text-slate-500 font-medium">
            {digestConfig.updatedAt
              ? `Last updated by ${digestConfig.updatedBy || PORTAL_OWNER_EMAIL} on ${new Date(digestConfig.updatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`
              : `Configured by Owner (${PORTAL_OWNER_EMAIL})`}
          </div>

          {isOwner ? (
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-extrabold text-xs shadow-md shadow-indigo-500/20 transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50 self-end sm:self-auto"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving Settings...' : 'Save Digest & Escalation Settings'}</span>
            </button>
          ) : (
            <div className="flex items-center space-x-1.5 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3.5 py-2 rounded-xl self-end sm:self-auto">
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              <span>Locked — Only Owner ({PORTAL_OWNER_EMAIL}) can save changes</span>
            </div>
          )}
        </div>
      </form>
    </div>
  );
};
