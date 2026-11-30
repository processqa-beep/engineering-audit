'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Camera,
  ShieldCheck,
  Wrench,
  ArrowRight,
  ArrowLeft,
  Building,
  Clock,
  Sparkles,
  BookOpen,
  Info,
  Check,
  Copy,
  Sliders,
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

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen || typeof window === 'undefined') return null;

  const totalSteps = 6;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTemplate(key);
    setTimeout(() => setCopiedTemplate(null), 2500);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden animate-fade-in font-sans"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-4xl w-full max-h-[86vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* ── TOP HEADER (COMPACT) ─────────────────────────────────────────── */}
        <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 px-5 py-2.5 text-white flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-amber-400 shadow-inner">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[9px] font-black px-1.5 py-0.2 rounded uppercase tracking-wider">
                  Engineering SOP
                </span>
                <span className="text-indigo-200 text-[11px] font-bold hidden sm:inline">
                  Step-by-Step Closure Protocol
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-black tracking-wide text-white">
                How to Resolve &amp; Close Open Deviation Points
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition cursor-pointer"
            title="Close Guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── STEP NAVIGATION STRIP (COMPACT) ──────────────────────────────── */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-1.5 flex items-center justify-between gap-2 overflow-x-auto shrink-0 select-none">
          <div className="flex items-center space-x-1 shrink-0">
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
                className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activeStep === s.num
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : activeStep > s.num
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-black ${
                    activeStep === s.num
                      ? 'bg-white text-indigo-700'
                      : activeStep > s.num
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {activeStep > s.num ? '✓' : s.num}
                </span>
                <span className="hidden sm:inline">{s.title}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-1 shrink-0">
            <button
              type="button"
              disabled={activeStep <= 1}
              onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
              className="px-2 py-0.5 text-xs font-bold rounded border border-slate-300 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 flex items-center space-x-1"
            >
              <ArrowLeft className="w-3 h-3" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <button
              type="button"
              disabled={activeStep >= totalSteps}
              onClick={() => setActiveStep((s) => Math.min(totalSteps, s + 1))}
              className="px-2.5 py-0.5 text-xs font-bold rounded bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1 shadow-xs"
            >
              <span className="hidden sm:inline">Next</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* ── STEP BODY: TIGHT & SCROLL-FREE ON STANDARD SCREENS ───────────── */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 1: LOCATE YOUR ASSIGNED DEVIATION POINT */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 1 && (
            <div className="space-y-2.5 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-3">
                <span className="text-[10px] font-black uppercase text-indigo-600">Step 1 of 6</span>
                <h3 className="text-sm font-black text-slate-900">Locate Your Assigned Open Deviation Point</h3>
                <p className="text-[11px] text-slate-600">
                  Filter by your department ({currentUserDept || 'Maintenance, Electrical, Instrumentation, etc.'}) or click the <strong>Open / Pending</strong> card.
                </p>
              </div>

              {/* Visual Mockup */}
              <div className="bg-slate-900 rounded-xl p-3 text-white shadow-lg border border-slate-800">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-[10px]">
                  <span className="font-bold text-slate-300">Action Items &amp; Deviation Tracker Card</span>
                  <span className="text-indigo-400 font-mono">Screen Preview</span>
                </div>

                <div className="mt-2 bg-white text-slate-900 p-3 rounded-xl shadow-xs border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-1 text-[11px]">
                    <div className="flex items-center space-x-1.5">
                      <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black px-1.5 py-0.2 rounded">ACT-102</span>
                      <span className="text-slate-400 text-[10px] font-bold">Audit #ENG-2026-041</span>
                      <span className="bg-rose-100 text-rose-800 text-[9px] font-black px-1.5 py-0.2 rounded">Critical Priority</span>
                      <span className="bg-slate-100 text-slate-700 text-[9px] font-bold px-1.5 py-0.2 rounded flex items-center space-x-1">
                        <Building className="w-2.5 h-2.5 text-slate-400" />
                        <span>Maintenance</span>
                      </span>
                    </div>
                    <span className="bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-black px-2 py-0.5 rounded flex items-center space-x-1">
                      <AlertTriangle className="w-3 h-3 text-rose-600" />
                      <span>Open</span>
                    </span>
                  </div>

                  <div className="border-t border-slate-100 pt-1.5 grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase block">Component</span>
                      <span className="font-black text-slate-900 text-xs">Spindle Motor Drive Belt</span>
                    </div>
                    <div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase block">Standard Spec</span>
                      <span className="font-bold text-indigo-700 bg-indigo-50 px-1 py-0.2 rounded">Belt tension: 65 - 75 Hz</span>
                    </div>
                    <div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase block">Measured Finding</span>
                      <span className="font-bold text-rose-700">42 Hz (Slack, loose vibration &gt; 4.8 mm/s)</span>
                    </div>
                  </div>

                  {/* Callout */}
                  <div className="bg-indigo-50 border border-indigo-300 rounded-lg p-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-indigo-950">
                      Click the blue button on your card:
                    </span>
                    <span className="px-3 py-1 bg-indigo-600 text-white rounded-lg text-xs font-black shadow-xs flex items-center space-x-1">
                      <Wrench className="w-3 h-3" />
                      <span>Update RCA / Close →</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Compact Note */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between text-[11px] text-slate-700">
                <span>💡 <strong>Tip:</strong> Use the <strong>Dept</strong> filter at top to instantly display only deviations assigned to your engineering department.</span>
                <button type="button" onClick={() => setActiveStep(2)} className="text-indigo-600 font-bold hover:underline shrink-0 ml-2">Next Step →</button>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 2: OPEN CLOSURE DIALOG */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 2 && (
            <div className="space-y-2.5 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-3">
                <span className="text-[10px] font-black uppercase text-indigo-600">Step 2 of 6</span>
                <h3 className="text-sm font-black text-slate-900">Review Checkpoint &amp; Finding Details in the Dialog</h3>
                <p className="text-[11px] text-slate-600">
                  Review the audit checkpoint, standard parameter, and observation before taking action.
                </p>
              </div>

              <div className="bg-slate-900 rounded-xl p-3 text-white shadow-lg border border-slate-800 space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 text-[10px]">
                  <span className="font-bold text-slate-300">Dialog Header &amp; Finding Summary</span>
                  <span className="text-amber-400 font-bold">Popup Screen</span>
                </div>

                <div className="bg-white text-slate-900 rounded-xl p-3 space-y-2 text-[11px] border border-slate-200">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <div className="flex items-center space-x-2">
                      <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono text-[10px] font-black px-1.5 py-0.2 rounded">ACT-102</span>
                      <span className="text-slate-400 font-bold text-[10px]">Audit #ENG-2026-041</span>
                    </div>
                    <span className="text-xs font-black text-indigo-600 flex items-center space-x-1">
                      <Wrench className="w-3 h-3" />
                      <span>Spindle Motor Drive Belt</span>
                    </span>
                  </div>

                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 space-y-1">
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

                  <div className="p-2 bg-amber-50 border border-amber-300 rounded-lg text-[11px] text-amber-900 flex items-center space-x-2">
                    <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Always inspect the physical machine in the plant before filling RCA or updating status.</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 3: STATUS & TARGET CLOSURE DATE */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 3 && (
            <div className="space-y-2.5 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-3">
                <span className="text-[10px] font-black uppercase text-indigo-600">Step 3 of 6</span>
                <h3 className="text-sm font-black text-slate-900">Select Appropriate Status &amp; Target Closure Date (TCD)</h3>
                <p className="text-[11px] text-slate-600">
                  Choose the status matching the current physical condition on the shop-floor:
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-slate-900 rounded-xl p-3 text-white shadow-lg border border-slate-800 space-y-2">
                  <span className="text-[10px] font-bold text-slate-400 block border-b border-slate-800 pb-1">Status Dropdown Mockup</span>

                  <div className="bg-white text-slate-900 p-3 rounded-lg space-y-2 text-[11px] border border-slate-200">
                    <div>
                      <label className="text-slate-700 font-bold block mb-1">Action Status</label>
                      <div className="w-full bg-slate-50 border-2 border-indigo-500 rounded-lg p-2 font-bold text-xs text-slate-900 flex items-center justify-between">
                        <span className="text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded font-black text-[11px]">Pending Verification</span>
                        <span>▼</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-700 font-bold block mb-1">Target Closure Date (TCD)</label>
                      <div className="w-full bg-slate-50 border border-slate-300 rounded-lg p-1.5 font-mono text-xs text-slate-800">
                        2026-12-05 📅
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="p-2 rounded-xl bg-blue-50 border border-blue-200">
                    <span className="font-extrabold text-blue-900 block text-[11px]">1. In Progress</span>
                    <p className="text-slate-600 text-[10px]">Work is ongoing (spares ordered, maintenance scheduled). Keep TCD updated.</p>
                  </div>

                  <div className="p-2 rounded-xl bg-amber-50 border-2 border-amber-300">
                    <span className="font-black text-amber-950 flex items-center space-x-1 text-[11px]">
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
                      <span>2. Pending Verification (Recommended for FPR Leads)</span>
                    </span>
                    <p className="text-slate-700 text-[10px] mt-0.5">
                      Repair is completed on the machine. <strong>Alerts Process QA &amp; Admin to verify on shop-floor.</strong>
                    </p>
                  </div>

                  <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-300">
                    <span className="font-extrabold text-emerald-900 block text-[11px]">3. Verified in Actual &amp; Closed ✓</span>
                    <p className="text-slate-600 text-[10px]">
                      Physical check in production verified within standard specification. Officially closed.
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
            <div className="space-y-2.5 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-3">
                <span className="text-[10px] font-black uppercase text-indigo-600">Step 4 of 6</span>
                <h3 className="text-sm font-black text-slate-900">Fill in Root Cause Analysis (RCA) &amp; Immediate Action</h3>
                <p className="text-[11px] text-slate-600">
                  State clear technical reasons and exact repair actions taken:
                </p>
              </div>

              <div className="bg-slate-900 rounded-xl p-3 text-white shadow-lg border border-slate-800 space-y-2">
                <div className="bg-white text-slate-900 p-3 rounded-lg space-y-2 text-[11px] border border-slate-200">
                  <div>
                    <label className="text-slate-700 font-bold block mb-0.5">
                      Root Cause Analysis (RCA) <span className="text-rose-500">*</span>
                      <span className="text-slate-400 font-normal"> (Why did failure happen?)</span>
                    </label>
                    <div className="w-full bg-slate-50 border border-indigo-300 rounded-lg p-2 font-medium text-slate-800 text-[11px]">
                      Motor slide rail locking bolts loosened under machine vibration, causing drive motor to shift inward and slacken belt tension.
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-700 font-bold block mb-0.5">
                      Corrective Action Taken <span className="text-rose-500">*</span>
                      <span className="text-slate-400 font-normal"> (Immediate repair performed)</span>
                    </label>
                    <div className="w-full bg-slate-50 border border-indigo-300 rounded-lg p-2 font-medium text-slate-800 text-[11px]">
                      Re-aligned motor slide rail, retensioned belt to exactly 71 Hz with digital meter, applied Loctite threadlocker, and torqued bolts to 48 Nm.
                    </div>
                  </div>
                </div>
              </div>

              {/* Click to Copy Templates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-slate-800 text-[10px]">Mechanical (Bearing / Belt / Pump)</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('Motor slide rail locking bolts loosened under vibration. Re-aligned motor, retensioned to 70 Hz, torqued with Loctite.', 'mech')}
                      className="text-[9px] bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold px-1.5 py-0.2 rounded border border-indigo-200"
                    >
                      {copiedTemplate === 'mech' ? 'Copied ✓' : 'Copy Example'}
                    </button>
                  </div>
                  <p className="text-slate-600 text-[10px]">RCA: Bolts loosened under vibration. Fix: Re-aligned motor, retensioned to 70 Hz, torqued with Loctite.</p>
                </div>

                <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-slate-800 text-[10px]">Electrical / Instrumentation (Sensor / Cable)</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('Proximity sensor bracket bent during line washdown. Replaced with heavy-duty SS bracket, re-calibrated sensing distance to 4mm.', 'elec')}
                      className="text-[9px] bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold px-1.5 py-0.2 rounded border border-indigo-200"
                    >
                      {copiedTemplate === 'elec' ? 'Copied ✓' : 'Copy Example'}
                    </button>
                  </div>
                  <p className="text-slate-600 text-[10px]">RCA: Sensor bracket bent during washdown. Fix: Replaced with heavy-duty SS bracket, re-calibrated sensing distance to 4mm.</p>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* STEP 5: PREVENTIVE ACTION & AFTER PHOTO UPLOAD */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {activeStep === 5 && (
            <div className="space-y-2.5 animate-fade-in">
              <div className="border-l-4 border-indigo-600 pl-3">
                <span className="text-[10px] font-black uppercase text-indigo-600">Step 5 of 6</span>
                <h3 className="text-sm font-black text-slate-900">Add Preventive Action (CAPA) &amp; Upload After Photo</h3>
                <p className="text-[11px] text-slate-600">
                  Enter how to prevent recurrence, and attach photo proof of the rectified equipment:
                </p>
              </div>

              <div className="bg-slate-900 rounded-xl p-3 text-white shadow-lg border border-slate-800 space-y-2">
                <div className="bg-white text-slate-900 p-3 rounded-lg space-y-2 text-[11px] border border-slate-200">
                  <div>
                    <label className="text-slate-700 font-bold block mb-0.5">
                      Preventive Action (CAPA) <span className="text-slate-400 font-normal">(To prevent recurrence)</span>
                    </label>
                    <div className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-[11px] text-slate-800 font-medium">
                      Added belt tension acoustic check and slide-rail bolt torque verification into Weekly PM Checklist (Schedule PM-GR-04).
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-slate-100">
                    <label className="text-slate-700 font-bold block mb-1">Upload After Photo / Closure Evidence</label>
                    <div className="flex flex-col sm:flex-row items-center gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <div className="flex items-center space-x-2 shrink-0">
                        <div className="w-14 h-14 rounded-lg bg-rose-100 border-2 border-rose-400 flex flex-col items-center justify-center text-rose-800 font-bold text-[9px]">
                          <span>BEFORE</span>
                          <span className="text-[8px] font-normal">Slack</span>
                        </div>
                        <span className="text-slate-400 font-bold text-xs">➔</span>
                        <div className="w-14 h-14 rounded-lg bg-emerald-100 border-2 border-emerald-500 flex flex-col items-center justify-center text-emerald-800 font-bold text-[9px]">
                          <span>AFTER ✓</span>
                          <span className="text-[8px] font-normal">71 Hz</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1 shadow-xs">
                          <Camera className="w-3.5 h-3.5" />
                          <span>Use Camera</span>
                        </div>
                        <div className="bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1">
                          <span>Gallery / File</span>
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
            <div className="space-y-2.5 animate-fade-in">
              <div className="border-l-4 border-emerald-600 pl-3">
                <span className="text-[10px] font-black uppercase text-emerald-600">Step 6 of 6</span>
                <h3 className="text-sm font-black text-slate-900">Click &ldquo;Save Action Item&rdquo; &amp; Verification Complete</h3>
                <p className="text-[11px] text-slate-600">
                  The portal synchronizes to the cloud database and notifies Process QA and Admin for physical verification.
                </p>
              </div>

              <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 rounded-xl p-3.5 text-white shadow-lg border border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-white/10 rounded-lg p-2.5 border border-white/10 space-y-1">
                    <span className="font-bold text-white block text-[11px]">1. Instant Cloud Sync</span>
                    <p className="text-slate-300 text-[10px]">Updates immediately across all plant devices via Supabase.</p>
                  </div>

                  <div className="bg-white/10 rounded-lg p-2.5 border border-white/10 space-y-1">
                    <span className="font-bold text-white block text-[11px]">2. Email to HODs</span>
                    <p className="text-slate-300 text-[10px]">Alerts FPR Lead, HOD, and QA leads with RCA and Before/After photos.</p>
                  </div>

                  <div className="bg-white/10 rounded-lg p-2.5 border border-white/10 space-y-1">
                    <span className="font-bold text-white block text-[11px]">3. Shop-Floor Verification</span>
                    <p className="text-slate-300 text-[10px]">Process QA / Admin inspects the fix on shop-floor and marks official closure.</p>
                  </div>
                </div>

                <div className="bg-emerald-500/20 border border-emerald-400/40 rounded-lg p-2.5 flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs font-bold text-emerald-100">
                      You are all set! Click below to start closing open points.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-lg text-xs shadow-xs transition cursor-pointer shrink-0"
                  >
                    Start Closing →
                  </button>
                </div>
              </div>

              <div className="p-2 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-[11px]">
                <span className="text-slate-600">Support: <a href="mailto:mehul.chikhaliya@borosil.com" className="text-indigo-600 font-bold hover:underline">mehul.chikhaliya@borosil.com</a> | <a href="mailto:process.qa@borosil.com" className="text-indigo-600 font-bold hover:underline">process.qa@borosil.com</a></span>
                <button type="button" onClick={onClose} className="px-3 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-lg text-xs">Close</button>
              </div>
            </div>
          )}

        </div>

        {/* ── MODAL FOOTER (COMPACT) ───────────────────────────────────────── */}
        <div className="bg-slate-50 px-5 py-2 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-[10px] text-slate-500 font-bold">
            Step {activeStep} of {totalSteps} • Borosil Plant Engineering Audit System
          </div>

          <div className="flex items-center space-x-2">
            {activeStep > 1 && (
              <button
                type="button"
                onClick={() => setActiveStep((s) => s - 1)}
                className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 transition"
              >
                Previous
              </button>
            )}
            {activeStep < totalSteps ? (
              <button
                type="button"
                onClick={() => setActiveStep((s) => s + 1)}
                className="px-3 py-1 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition flex items-center space-x-1"
              >
                <span>Next</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition flex items-center space-x-1"
              >
                <span>Finish</span>
                <Check className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
};
