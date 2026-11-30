'use client';

import React, { useState } from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Camera,
  ShieldCheck,
  Wrench,
  ArrowRight,
  ArrowLeft,
  Calendar,
  Building,
  MapPin,
  Clock,
  Layers,
  Sparkles,
  BookOpen,
  Info,
  Check,
  Copy,
  ExternalLink,
  Lock,
  FileCheck2,
  Sliders,
  Search,
} from 'lucide-react';

interface EngineeringClosureHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserDept?: string;
}

export const EngineeringClosureHelpModal: React.FC<EngineeringClosureHelpModalProps> = ({
  isOpen,
  onClose,
  currentUserDept,
}) => {
  const [activeStep, setActiveStep] = useState<number>(1);
  const [copiedTemplate, setCopiedTemplate] = useState<string | null>(null);

  if (!isOpen) return null;

  const totalSteps = 6;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTemplate(key);
    setTimeout(() => setCopiedTemplate(null), 2500);
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden animate-fade-in font-sans">
      <div className="bg-white rounded-3xl max-w-5xl w-full max-h-[94vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* ── TOP MODAL HEADER ────────────────────────────────────────────── */}
        <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 px-6 py-4 text-white flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-amber-400 shadow-inner">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Engineering SOP Guide
                </span>
                <span className="text-indigo-200 text-xs hidden sm:inline">
                  Plant Deviation Closure Protocol
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black tracking-wide text-white mt-0.5">
                How to Resolve &amp; Close Open Deviation Points
              </h2>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition cursor-pointer"
              title="Close Guide"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ── STEP PROGRESS BAR / NAVIGATION STRIP ─────────────────────────── */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2 overflow-x-auto shrink-0 select-none">
          <div className="flex items-center space-x-1 sm:space-x-2 shrink-0">
            {[
              { num: 1, title: 'Locate Point' },
              { num: 2, title: 'Open Dialog' },
              { num: 3, title: 'Status & TCD' },
              { num: 4, title: 'RCA & Fix' },
              { num: 5, title: 'CAPA & Photo' },
              { num: 6, title: 'Save & Verify' },
            ].map((s) => (
              <button
                key={s.num}
                type="button"
                onClick={() => setActiveStep(s.num)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeStep === s.num
                    ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-400/30'
                    : activeStep > s.num
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black ${
                    activeStep === s.num
                      ? 'bg-white text-indigo-700'
                      : activeStep > s.num
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {activeStep > s.num ? '✓' : s.num}
                </span>
                <span className="hidden md:inline">{s.title}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-1 shrink-0">
            <button
              type="button"
              disabled={activeStep <= 1}
              onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
              className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 flex items-center space-x-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <button
              type="button"
              disabled={activeStep >= totalSteps}
              onClick={() => setActiveStep((s) => Math.min(totalSteps, s + 1))}
              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1 shadow-sm"
            >
              <span className="hidden sm:inline">Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* ── SCROLLABLE BODY CONTENT ─────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 1: LOCATE YOUR ASSIGNED DEVIATION POINT */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 1 && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-4 py-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">Step 1 of 6</span>
                <h3 className="text-lg font-black text-slate-900">Locate Your Assigned Open Deviation Item</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Filter by your department ({currentUserDept || 'Maintenance, Electrical, Instrumentation, etc.'}) or click the <strong>Open / Pending</strong> card at the top.
                </p>
              </div>

              {/* Visual Mockup: The Action Tracker Header & Filter */}
              <div className="bg-slate-900 rounded-2xl p-3 sm:p-4 text-white shadow-xl border border-slate-800">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-[11px]">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                    <span className="font-bold text-slate-300">Screen View: Action Items &amp; Deviation Tracker</span>
                  </div>
                  <span className="text-indigo-400 font-mono text-[10px]">Portal URL: ?tab=actions</span>
                </div>

                {/* Simulated UI Card */}
                <div className="mt-3 bg-white text-slate-900 p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center space-x-2">
                      <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-black px-2 py-0.5 rounded-md">ACT-102</span>
                      <span className="text-slate-400 text-xs font-bold">Audit #ENG-2026-041</span>
                      <span className="bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-black px-2 py-0.5 rounded-md">Critical Priority</span>
                      <span className="bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center space-x-1">
                        <Building className="w-3 h-3 text-slate-400" />
                        <span>Maintenance</span>
                      </span>
                      <span className="bg-slate-50 text-slate-600 border border-slate-200 text-[10px] font-bold px-2 py-0.5 rounded-md">
                        Grinding Machine #1 (GR)
                      </span>
                    </div>
                    <span className="bg-rose-100 text-rose-800 border border-rose-300 text-xs font-black px-2.5 py-0.5 rounded-lg flex items-center space-x-1">
                      <AlertTriangle className="w-3 h-3 text-rose-600" />
                      <span>Open</span>
                    </span>
                  </div>

                  <div className="border-t border-slate-100 pt-2 grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Component</span>
                      <span className="font-black text-slate-900 text-sm">Spindle Motor Drive Belt</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Standard Spec</span>
                      <span className="font-black text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">Belt tension: 65 - 75 Hz (Optibelt)</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Measured Value / Finding</span>
                      <span className="font-black text-rose-700">42 Hz (Slack, loose vibration &gt; 4.8 mm/s)</span>
                    </div>
                  </div>

                  {/* Highlight Callout Pointer */}
                  <div className="bg-gradient-to-r from-indigo-50 to-amber-50 border-2 border-indigo-500 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center">1</div>
                      <span className="text-xs font-extrabold text-slate-900">
                        Click the &ldquo;Update RCA / Close&rdquo; button on your deviation card:
                      </span>
                    </div>
                    <div className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-extrabold flex items-center space-x-1 shadow-md animate-pulse">
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Update RCA / Close →</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actionable Tips */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3.5 space-y-1">
                  <span className="font-extrabold text-indigo-900 flex items-center space-x-1.5">
                    <Sliders className="w-4 h-4 text-indigo-600" />
                    <span>Quick Filter by Dept</span>
                  </span>
                  <p className="text-slate-600">Use the Department dropdown at the top to see only deviations assigned to your team.</p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-1">
                  <span className="font-extrabold text-amber-900 flex items-center space-x-1.5">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Watch TCD Overdue</span>
                  </span>
                  <p className="text-slate-600">Items past Target Closure Date turn red and trigger governance alerts to plant HODs.</p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 space-y-1">
                  <span className="font-extrabold text-emerald-900 flex items-center space-x-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Role Permissions</span>
                  </span>
                  <p className="text-slate-600">Engineers, Auditors, and Admins can update deviations. Viewers have read-only access.</p>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 2: OPEN CLOSURE DIALOG */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 2 && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-4 py-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">Step 2 of 6</span>
                <h3 className="text-lg font-black text-slate-900">Understanding the Update &amp; Closure Popup</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Clicking <strong>Update RCA / Close</strong> opens the popup where you review the audit checkpoint, standard parameter, and observation.
                </p>
              </div>

              {/* Visual Mockup of Dialog Header & Summary */}
              <div className="bg-slate-900 rounded-2xl p-3 sm:p-4 text-white shadow-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-[11px]">
                  <span className="font-bold text-slate-300">Dialog Header &amp; Finding Review</span>
                  <span className="text-amber-400 font-bold">Popup Window</span>
                </div>

                <div className="bg-white text-slate-900 rounded-2xl p-4 space-y-3 shadow-md border border-slate-200">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center space-x-2">
                      <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono text-xs font-black px-2.5 py-0.5 rounded-lg">ACT-102</span>
                      <span className="text-slate-400 font-bold text-xs">Audit #ENG-2026-041</span>
                    </div>
                    <span className="text-xs font-black text-indigo-600 flex items-center space-x-1">
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Spindle Motor Drive Belt</span>
                    </span>
                  </div>

                  {/* Gray Summary Box in Dialog */}
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1 text-xs">
                    <div className="font-bold text-slate-700">
                      <span className="text-slate-400 font-semibold">Checkpoint: </span>
                      Check motor drive belt tension, surface cracks &amp; alignment
                    </div>
                    <div className="font-bold text-rose-700">
                      <span className="text-slate-400 font-semibold">Audit Finding: </span>
                      Belt found slack at 42 Hz with excessive vibration marks on pulley face
                    </div>
                    <div className="font-bold text-indigo-800">
                      <span className="text-slate-400 font-semibold">Standard Parameter: </span>
                      65 - 75 Hz (Tension Meter)
                    </div>
                  </div>

                  <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-center space-x-2">
                    <Info className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong>Important:</strong> Always inspect the physical equipment on the shop-floor before entering RCA or changing status.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 3: STATUS & TARGET CLOSURE DATE */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 3 && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-4 py-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">Step 3 of 6</span>
                <h3 className="text-lg font-black text-slate-900">Select Appropriate Status &amp; Target Closure Date (TCD)</h3>
                <p className="text-xs text-slate-600 mt-1">
                  The portal supports strict quality governance. Choose the correct status matching the real-world condition:
                </p>
              </div>

              {/* Status Table & Mockup */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-900 rounded-2xl p-4 text-white shadow-xl border border-slate-800 space-y-3">
                  <span className="text-[11px] font-bold text-slate-400 block border-b border-slate-800 pb-2">Status Dropdown Options</span>

                  <div className="bg-white text-slate-900 p-4 rounded-xl space-y-3 text-xs border border-slate-200">
                    <label className="text-slate-700 font-bold block mb-1">Action Status</label>
                    <div className="w-full bg-slate-50 border-2 border-indigo-500 rounded-xl p-2.5 font-bold text-xs text-slate-900 shadow-xs flex items-center justify-between">
                      <span className="text-amber-800 bg-amber-100 px-2 py-0.5 rounded font-black">Pending Verification (Awaiting Shop-Floor Check)</span>
                      <span>▼</span>
                    </div>

                    <label className="text-slate-700 font-bold block mt-3 mb-1">Target Closure Date (TCD)</label>
                    <div className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono text-xs text-slate-800">
                      2026-12-05 📅
                    </div>
                  </div>
                </div>

                {/* Explanation of Statuses */}
                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
                    <span className="font-extrabold text-blue-900 block mb-0.5">1. In Progress</span>
                    <p className="text-slate-600 text-[11px]">Work has begun (spares requisitioned, work order scheduled, or maintenance ongoing). Always update the TCD to the expected completion date.</p>
                  </div>

                  <div className="p-3 rounded-2xl bg-amber-50 border-2 border-amber-300 shadow-xs">
                    <span className="font-black text-amber-950 flex items-center space-x-1.5">
                      <ShieldCheck className="w-4 h-4 text-amber-700" />
                      <span>2. Pending Verification (Recommended for FPR Leads)</span>
                    </span>
                    <p className="text-slate-700 text-[11px] mt-1">
                      Engineering has completed the repair/adjustment on the machine and uploaded the After photo. <strong>This alerts Process QA &amp; Admin to inspect on the shop-floor.</strong>
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-300">
                    <span className="font-extrabold text-emerald-900 block mb-0.5">3. Verified in Actual &amp; Closed ✓</span>
                    <p className="text-slate-600 text-[11px]">
                      The repair has been physically inspected in actual production conditions, parameter verified within standard specification, and signed off.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 4: ROOT CAUSE ANALYSIS & CORRECTIVE ACTION */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 4 && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-4 py-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">Step 4 of 6</span>
                <h3 className="text-lg font-black text-slate-900">Fill in Root Cause Analysis (RCA) &amp; Immediate Action</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Vague remarks like &ldquo;checked ok&rdquo; or &ldquo;done&rdquo; are rejected during plant audits. Provide specific technical reasons and actions:
                </p>
              </div>

              {/* Form Input Visual Mockup */}
              <div className="bg-slate-900 rounded-2xl p-4 text-white shadow-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-[11px]">
                  <span className="font-bold text-slate-300">Technical RCA Form Fields</span>
                  <span className="text-indigo-400">Live Input Simulation</span>
                </div>

                <div className="bg-white text-slate-900 p-4 rounded-xl space-y-3 text-xs border border-slate-200">
                  <div>
                    <label className="text-slate-700 font-bold block mb-1">
                      Root Cause Analysis (RCA) <span className="text-rose-500">*</span>
                      <span className="text-slate-400 font-normal"> (Why did this deviation occur?)</span>
                    </label>
                    <div className="w-full bg-slate-50 border-2 border-indigo-400 rounded-xl p-2.5 font-sans text-xs text-slate-800 leading-relaxed">
                      Motor slide rail locking bolts loosened under continuous high-torque grinding cycle, causing drive motor to shift 4mm inward and slacken belt tension.
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-700 font-bold block mb-1">
                      Corrective Action Taken <span className="text-rose-500">*</span>
                      <span className="text-slate-400 font-normal"> (Immediate repair / fix)</span>
                    </label>
                    <div className="w-full bg-slate-50 border-2 border-indigo-400 rounded-xl p-2.5 font-sans text-xs text-slate-800 leading-relaxed">
                      Re-aligned drive motor slide rail, retensioned belt to exactly 71 Hz using digital frequency meter, applied Loctite threadlocker, and torqued bolts to 48 Nm.
                    </div>
                  </div>
                </div>
              </div>

              {/* Real Plant Templates Ready to Copy */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 flex items-center space-x-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Real Borosil Plant RCA Examples (Click to Copy):</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-800 text-[11px]">Mechanical (Pump / Bearing / Belt)</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('Motor slide rail locking bolts loosened under vibration. Re-aligned motor, retensioned to 70 Hz, torqued locking bolts to 48 Nm with Loctite.', 'mech')}
                        className="text-[10px] bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold px-2 py-0.5 rounded flex items-center space-x-1 border border-indigo-200"
                      >
                        {copiedTemplate === 'mech' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedTemplate === 'mech' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <p className="text-slate-600 text-[11px]">RCA: Motor slide rail locking bolts loosened under vibration. Fix: Re-aligned motor, retensioned to 70 Hz, torqued with Loctite.</p>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-800 text-[11px]">Electrical / Instrumentation (Sensor / Cable)</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('Proximity sensor bracket bent during line washdown. Replaced with heavy-duty SS bracket, re-calibrated sensing distance to 4mm, and tested.', 'elec')}
                        className="text-[10px] bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold px-2 py-0.5 rounded flex items-center space-x-1 border border-indigo-200"
                      >
                        {copiedTemplate === 'elec' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedTemplate === 'elec' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <p className="text-slate-600 text-[11px]">RCA: Proximity sensor bracket bent during line washdown. Fix: Replaced with heavy-duty SS bracket, re-calibrated sensing distance to 4mm.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 5: PREVENTIVE ACTION & AFTER PHOTO UPLOAD */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 5 && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-4 py-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">Step 5 of 6</span>
                <h3 className="text-lg font-black text-slate-900">Add Preventive Action (CAPA) &amp; Upload After Photo</h3>
                <p className="text-xs text-slate-600 mt-1">
                  A complete deviation closure requires proof of correction. Take a clear photo of the repaired area on the plant floor.
                </p>
              </div>

              {/* Visual Mockup: Photo Upload & Before/After */}
              <div className="bg-slate-900 rounded-2xl p-4 text-white shadow-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-[11px]">
                  <span className="font-bold text-slate-300">Preventive Action &amp; Photo Evidence Section</span>
                  <span className="text-emerald-400 font-bold">Proof of Compliance</span>
                </div>

                <div className="bg-white text-slate-900 p-4 rounded-xl space-y-3 text-xs border border-slate-200">
                  <div>
                    <label className="text-slate-700 font-bold block mb-1">
                      Preventive Action (CAPA) <span className="text-slate-400 font-normal">(How to prevent recurrence?)</span>
                    </label>
                    <div className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-xs text-slate-800">
                      Added belt tension acoustic check and slide-rail bolt torque verification into Weekly PM Checklist (Schedule PM-GR-04).
                    </div>
                  </div>

                  {/* Photo Upload Row Mockup */}
                  <div className="pt-2 border-t border-slate-100">
                    <label className="text-slate-700 font-bold block mb-1.5">Upload After Photo / Closure Evidence</label>
                    <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
                      {/* Before / After Comparison */}
                      <div className="flex items-center space-x-3 shrink-0">
                        <div className="text-center space-y-1">
                          <div className="w-16 h-16 rounded-xl bg-rose-100 border-2 border-rose-400 flex items-center justify-center text-rose-800 font-bold text-[10px]">
                            BEFORE (Audit)
                          </div>
                          <span className="text-[10px] text-rose-700 font-bold">Slack belt</span>
                        </div>
                        <span className="text-slate-400 font-bold text-sm">➔</span>
                        <div className="text-center space-y-1">
                          <div className="w-16 h-16 rounded-xl bg-emerald-100 border-2 border-emerald-500 flex items-center justify-center text-emerald-800 font-bold text-[10px]">
                            AFTER (Closed ✓)
                          </div>
                          <span className="text-[10px] text-emerald-700 font-bold">71 Hz Torqued</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="bg-indigo-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1 shadow-sm">
                          <Camera className="w-3.5 h-3.5" />
                          <span>Use Camera (Mobile / Tab)</span>
                        </div>
                        <div className="bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1">
                          <span>Gallery / File Upload</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 6: SAVE & AUTOMATIC VERIFICATION ROUTING */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 6 && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-l-4 border-emerald-600 pl-4 py-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-600">Step 6 of 6</span>
                <h3 className="text-lg font-black text-slate-900">Click &ldquo;Save Action Item&rdquo; &amp; Complete Verification</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Once saved, the system synchronizes to Supabase Cloud and automatically alerts Process QA and Admin for physical verification.
                </p>
              </div>

              {/* Complete Workflow Diagram */}
              <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 rounded-2xl p-4 sm:p-5 text-white shadow-xl border border-slate-800 space-y-4">
                <div className="text-center space-y-1">
                  <h4 className="text-sm font-black text-amber-300">Automated Audit Governance Workflow</h4>
                  <p className="text-[11px] text-slate-300">What happens when you hit Save Action Item:</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/10 space-y-2">
                    <div className="w-7 h-7 rounded-lg bg-indigo-500 text-white font-black flex items-center justify-center text-xs">1</div>
                    <span className="font-extrabold text-white block">Real-time Cloud Sync</span>
                    <p className="text-slate-300 text-[11px]">Point updates instantly across all plant devices, laptops, and management dashboards via Supabase.</p>
                  </div>

                  <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/10 space-y-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500 text-white font-black flex items-center justify-center text-xs">2</div>
                    <span className="font-extrabold text-white block">Email Dispatch to HODs</span>
                    <p className="text-slate-300 text-[11px]">Automated notification sent to FPR, HOD, and QA leads with RCA and Before/After photos attached.</p>
                  </div>

                  <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/10 space-y-2">
                    <div className="w-7 h-7 rounded-lg bg-amber-500 text-white font-black flex items-center justify-center text-xs">3</div>
                    <span className="font-extrabold text-white block">Shop-Floor Verification</span>
                    <p className="text-slate-300 text-[11px]">Process QA / Admin verifies the fix during daily gemba rounds and marks official closure.</p>
                  </div>
                </div>

                <div className="bg-emerald-500/20 border border-emerald-400/40 rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span className="text-xs font-extrabold text-emerald-100">
                      Target Closure Rate: All Critical points must be closed within 7 days, Medium within 15 days.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs shadow-md transition cursor-pointer shrink-0"
                  >
                    Got It &amp; Start Closing →
                  </button>
                </div>
              </div>

              {/* Direct Support Notice */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-black text-slate-800">Need Help or Facing Issues?</span>
                  <p className="text-slate-500 text-[11px]">Contact Mehul Chikhaliya / Process QA: <a href="mailto:mehul.chikhaliya@borosil.com" className="text-indigo-600 font-bold hover:underline">mehul.chikhaliya@borosil.com</a> | <a href="mailto:process.qa@borosil.com" className="text-indigo-600 font-bold hover:underline">process.qa@borosil.com</a></p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs transition"
                >
                  Close Help Guide
                </button>
              </div>
            </div>
          )}

        </div>

        {/* ── MODAL FOOTER ────────────────────────────────────────────────── */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500 font-medium">
            Step <strong className="text-slate-900">{activeStep}</strong> of <strong className="text-slate-900">{totalSteps}</strong> • Borosil Plant Engineering Audit System
          </div>

          <div className="flex items-center space-x-2">
            {activeStep > 1 && (
              <button
                type="button"
                onClick={() => setActiveStep((s) => s - 1)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 transition"
              >
                Previous Step
              </button>
            )}
            {activeStep < totalSteps ? (
              <button
                type="button"
                onClick={() => setActiveStep((s) => s + 1)}
                className="px-4 py-1.5 text-xs font-extrabold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition flex items-center space-x-1"
              >
                <span>Next Step</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-extrabold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition flex items-center space-x-1"
              >
                <span>Finish &amp; Close</span>
                <Check className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
