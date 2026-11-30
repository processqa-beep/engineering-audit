'use client';

import React from 'react';
import { X, CheckCircle2, Camera, Wrench, ArrowRight } from 'lucide-react';

interface EngineeringClosureHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserDept?: string;
}

export const EngineeringClosureHelpModal: React.FC<EngineeringClosureHelpModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-hidden animate-fade-in font-sans">
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="bg-indigo-900 px-5 py-3 text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold flex items-center space-x-2">
              <Wrench className="w-4 h-4 text-amber-400" />
              <span>How to Close an Open Point</span>
            </h2>
            <p className="text-[11px] text-indigo-200 mt-0.5">
              Follow these simple steps to update and close your assigned points.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/20 text-slate-200 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content: Fits on First View (2 Columns) */}
        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start overflow-y-auto">
          
          {/* Left Column: 4 Simple Steps */}
          <div className="md:col-span-5 space-y-3 text-xs">
            
            {/* Step 1 */}
            <div className="flex items-start space-x-2.5 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div>
                <strong className="text-slate-900 block text-xs">Click &ldquo;Update RCA / Close&rdquo;</strong>
                <p className="text-slate-600 text-[11px] mt-0.5">
                  Find your open point in the list and click the blue <span className="text-indigo-700 font-bold">Update RCA / Close</span> button.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex items-start space-x-2.5 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                <strong className="text-slate-900 block text-xs">Change Action Status</strong>
                <p className="text-slate-600 text-[11px] mt-0.5">
                  Select <span className="bg-amber-100 text-amber-900 font-bold px-1.5 py-0.2 rounded">Pending Verification</span> if repair is done, or <span className="bg-emerald-100 text-emerald-900 font-bold px-1.5 py-0.2 rounded">Verified &amp; Closed ✓</span>.
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex items-start space-x-2.5 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div>
                <strong className="text-slate-900 block text-xs">Write Root Cause &amp; Action Taken</strong>
                <p className="text-slate-600 text-[11px] mt-0.5">
                  &bull; <strong>RCA:</strong> Why did the problem happen?<br />
                  &bull; <strong>Action:</strong> What did you fix or replace?<br />
                  &bull; <strong>Preventive:</strong> How to avoid it again?
                </p>
              </div>
            </div>

            {/* Step 4 */}
            <div className="flex items-start space-x-2.5 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                4
              </span>
              <div>
                <strong className="text-slate-900 block text-xs">Add After Photo &amp; Save</strong>
                <p className="text-slate-600 text-[11px] mt-0.5">
                  Click <span className="text-indigo-700 font-bold">Camera</span> or <span className="text-indigo-700 font-bold">Gallery</span> to attach photo proof, then click green <span className="text-emerald-700 font-bold">Save Action Item</span> button. Done!
                </p>
              </div>
            </div>

          </div>

          {/* Right Column: Screenshot Mockup showing the exact popup */}
          <div className="md:col-span-7 bg-slate-900 rounded-xl p-3 text-white shadow-lg border border-slate-800">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-[10px]">
              <span className="text-slate-300 font-bold">Popup Screen (What to fill in):</span>
              <span className="text-emerald-400 font-bold">Screenshot Guide</span>
            </div>

            {/* Simulated Dialog Window */}
            <div className="mt-2 bg-white text-slate-900 rounded-lg p-3 text-[11px] space-y-2 border border-slate-200">
              
              {/* Item Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <span className="font-mono text-[10px] font-black text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">ACT-102</span>
                <span className="font-extrabold text-slate-800">Spindle Motor Drive Belt</span>
              </div>

              {/* Status Row with Callout 1 */}
              <div className="relative p-1.5 bg-amber-50/70 rounded-lg border border-amber-300">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">1. Action Status:</span>
                  <span className="bg-amber-100 text-amber-900 border border-amber-400 font-black px-2 py-0.5 rounded text-[10px]">
                    Pending Verification ▼
                  </span>
                </div>
              </div>

              {/* RCA & Corrective Action with Callout 2 */}
              <div className="space-y-1.5 p-1.5 bg-indigo-50/50 rounded-lg border border-indigo-200">
                <div>
                  <span className="font-bold text-slate-700 block">2. Root Cause (RCA):</span>
                  <div className="bg-white border border-slate-300 rounded px-2 py-1 text-[10px] text-slate-700 font-medium">
                    Slide rail bolt loosened under machine vibration.
                  </div>
                </div>
                <div>
                  <span className="font-bold text-slate-700 block">3. Corrective Action Taken:</span>
                  <div className="bg-white border border-slate-300 rounded px-2 py-1 text-[10px] text-slate-700 font-medium">
                    Re-aligned motor, retensioned belt to 71 Hz, torqued bolts with Loctite.
                  </div>
                </div>
              </div>

              {/* After Photo & Save with Callout 3 & 4 */}
              <div className="flex items-center justify-between p-1.5 bg-emerald-50/50 rounded-lg border border-emerald-200">
                <div className="flex items-center space-x-1.5">
                  <span className="font-bold text-slate-700">4. After Photo:</span>
                  <span className="bg-indigo-600 text-white font-bold text-[9px] px-2 py-1 rounded flex items-center space-x-1">
                    <Camera className="w-2.5 h-2.5" />
                    <span>Camera</span>
                  </span>
                </div>

                <div className="bg-emerald-600 text-white font-black text-[10px] px-3 py-1 rounded shadow-xs flex items-center space-x-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>5. Save Action Item</span>
                </div>
              </div>

            </div>

            <p className="text-[10px] text-slate-400 text-center mt-2 font-medium">
              Once saved, Admin and QA will receive an email and verify your fix on the shop-floor.
            </p>
          </div>

        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-5 py-2.5 border-t border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-500 font-medium">
            Support: <a href="mailto:mehul.chikhaliya@borosil.com" className="text-indigo-600 font-bold hover:underline">mehul.chikhaliya@borosil.com</a> | <a href="mailto:process.qa@borosil.com" className="text-indigo-600 font-bold hover:underline">process.qa@borosil.com</a>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs transition cursor-pointer"
          >
            Close Guide
          </button>
        </div>

      </div>
    </div>
  );
};
